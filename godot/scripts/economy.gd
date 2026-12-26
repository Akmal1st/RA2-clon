class_name Economy
## Ruda, pul, energiya, ishlab chiqarish navbatlari, qurilish va ta'mir

const T := U.TILE

static func cat_of(kind: String) -> String:
	if DB.buildings.has(kind): return "defense" if DB.buildings[kind].get("defense", false) else "building"
	return DB.units[kind].cat

static func is_struct(cat: String) -> bool:
	return cat == "building" or cat == "defense"

static func cost_of(kind: String) -> int:
	return int(DB.def_of(kind).cost)

static func count_and_power(S: Sim) -> void:
	for p in S.players:
		p.counts = {}
		p.power = 0
		p.power_used = 0
	var prod: Array[float] = []
	prod.resize(S.players.size())
	prod.fill(0.0)
	S.domes.clear()
	for e in S.entities:
		if e.is_unit and e.def.has("dome") and not e.dead: S.domes.append(e)
		if e.is_unit or e.dead: continue
		var p := S.players[e.owner]
		p.counts[e.kind] = p.counts.get(e.kind, 0) + 1
		var pw: float = e.def.power
		# Qurilayotgan bino energiya bermaydi, lekin iste'moli darhol hisobga olinadi
		if pw > 0:
			if e.built >= 1: prod[e.owner] += pw * (0.5 + 0.5 * e.hp / e.max_hp)
		else: p.power_used -= int(pw)
	for p in S.players:
		p.power = roundi(prod[p.owner])
		p.low_power = p.power_used > prod[p.owner]

## Bo'sh satr — mumkin, aks holda sababi ("-" — umuman qurilmaydi)
static func blocked(S: Sim, owner: int, kind: String, producing := false) -> String:
	var p := S.players[owner]
	var d := DB.def_of(kind)
	var cat := cat_of(kind)
	if is_struct(cat) and not d.get("buildable", true): return "-"
	if d.has("faction") and int(d.faction) != p.faction: return "Boşqa fraksiyaniki"
	if d.has("superweapon") and not S.supers: return "Superqurollar öçirilgan"
	if d.has("superweapon") and p.counts.has(kind): return "Faqat bitta superqurol"
	if d.has("colony") and d.colony != p.colony: return "Boşqa koloniyaniki"
	var prod: String = DB.c.PRODUCER[cat]
	if not p.counts.has(prod): return "Kerak: " + DB.buildings[prod].name
	for r: String in d.req:
		if not has(p, r): return "Kerak: " + DB.buildings[r].name
	if d.get("plane", false) and plane_room(S, owner, producing) <= 0: return "Aerodromda joy yöq"
	return ""

## Talab bajarilganmi. Eski alohida Radar (saqlashlar va missiyalarda) Aerodrom o'rnini bosadi, faqat unda samolyot joyi yo'q
static func has(p: Player, kind: String) -> bool:
	return p.counts.has(kind) or kind == "airfield" and p.counts.has("radar")

static func plane_room(S: Sim, owner: int, producing := false) -> int:
	var n: int = S.players[owner].counts.get("airfield", 0) * 4
	for e in S.entities:
		if e.plane and e.owner == owner and not e.dead: n -= 1
	if not producing:
		for k: String in S.players[owner].queues.air.list:
			if DB.units[k].get("plane", false): n -= 1
	return n

static func build_time(S: Sim, owner: int, kind: String) -> float:
	var p := S.players[owner]
	var n: int = p.counts.get(DB.c.PRODUCER[cat_of(kind)], 1)
	var t := cost_of(kind) / 75.0 / (1 + 0.4 * (n - 1)) / p.build_mult
	return maxf(1.5, t * 2 if p.low_power else t)

static func enqueue(S: Sim, owner: int, kind: String, count := 1) -> bool:
	if blocked(S, owner, kind) != "": return false
	var cat := cat_of(kind)
	var q: Player.Queue = S.players[owner].queues[cat]
	var added := false
	for k in count:
		if q.list.size() >= (1 if is_struct(cat) else 10): break
		if k > 0 and DB.def_of(kind).get("plane", false) and plane_room(S, owner) <= 0: break
		q.list.append(kind)
		added = true
	return added

static func cancel(S: Sim, owner: int, kind: String) -> bool:
	var q: Player.Queue = S.players[owner].queues[cat_of(kind)]
	var i := q.list.rfind(kind)
	if i < 0: return false
	if i == 0:
		S.players[owner].credits += q.progress
		q.progress = 0
		q.ready = false
	q.list.remove_at(i)
	return true

static func production(S: Sim, owner: int, dt: float) -> void:
	var p := S.players[owner]
	for cat in Player.CATS:
		var q: Player.Queue = p.queues[cat]
		if q.list.is_empty() or q.ready: continue
		var why := blocked(S, owner, q.list[0], true)
		if why != "":
			# Talab binosi yo'qolgan: pul qaytariladi, navbat to'xtab qolmaydi
			if is_struct(cat):
				if owner == 0: S.alert("%s bekor qilindi: %s" % [DB.buildings[q.list[0]].name, why])
				cancel(S, owner, q.list[0])
				continue
			var i := -1
			for k in q.list.size():
				if blocked(S, owner, q.list[k], true) == "":
					i = k
					break
			if i < 0: continue
			if q.progress > 0:
				p.credits += q.progress
				if owner == 0: S.alert("%s navbati vaqtinça töxtatildi: %s" % [DB.units[q.list[0]].name, why])
				q.progress = 0
			q.list.push_front(q.list.pop_at(i))
		var kind := q.list[0]
		var cost := float(cost_of(kind))
		if q.progress >= cost - 0.01:
			if is_struct(cat):
				q.progress = cost
				q.ready = true
				if owner == 0: S.notify("ready", DB.buildings[kind].name + " qurilişga tayyor", "ready")
				continue
			# Chiqish joyi yo'q bo'lsa pul ham, birlik ham yo'qolmaydi
			q.retry_t -= dt
			if q.retry_t > 0: continue
			q.retry_t = 0.5
			if spawn(S, owner, kind):
				q.list.remove_at(0)
				q.progress = 0
				q.retry_t = 0
				q.warned = false
			elif owner == 0 and not q.warned:
				q.warned = true
				S.alert(DB.units[kind].name + ": çiqiş joyi yöq")
			continue
		var spend := minf(minf(cost / build_time(S, owner, kind) * dt, cost - q.progress), p.credits)
		if spend > 0:
			p.credits -= spend
			q.progress += spend

# ---------- Yaxshilashlar (Tadqiqot markazi) ----------
static func has_tech(S: Sim, owner: int) -> bool:
	return S.players[owner].counts.has("tech") and S.entities.any(func(e: Ent) -> bool: return e.kind == "tech" and e.owner == owner and e.built >= 1 and not e.dead)

static func research_blocked(S: Sim, owner: int, id: String) -> String:
	var p := S.players[owner]
	if p.upgrades.has(id): return "Ötkazib bölingan"
	if p.research != "": return "Bir vaqtda faqat bitta yaxşilaş"
	return "" if has_tech(S, owner) else "Kerak: " + DB.buildings.tech.name

static func start_research(S: Sim, owner: int, id: String) -> bool:
	if research_blocked(S, owner, id) != "": return false
	S.players[owner].research = id
	S.players[owner].research_p = 0.0
	return true

static func cancel_research(S: Sim, owner: int) -> void:
	var p := S.players[owner]
	p.credits += p.research_p
	p.research = ""
	p.research_p = 0.0

## Pul asta-sekin sarflanadi; markaz yo'qolsa to'xtab turadi, energiya yetmasa ikki baravar sekin
static func research(S: Sim, owner: int, dt: float) -> void:
	var p := S.players[owner]
	if p.research == "" or not has_tech(S, owner): return
	var d: Dictionary = DB.upgrades[p.research]
	var spend := minf(minf(d.cost / d.time * dt * (0.5 if p.low_power else 1.0), d.cost - p.research_p), p.credits)
	p.credits -= spend
	p.research_p += spend
	if p.research_p < d.cost - 0.01: return
	p.upgrades[p.research] = true
	if p.research == "engine":
		for e in S.entities: if e.is_unit and e.owner == owner and not e.infantry: e.speed = e.def.speed * p.up("engine")
	p.research = ""
	p.research_p = 0.0
	if owner == 0: S.notify("ready", d.name + ": yaxşilaş tayyor", "upgrade")

static func spawn(S: Sim, owner: int, kind: String) -> Ent:
	var d: Dictionary = DB.units[kind]
	var prod: String = DB.c.PRODUCER[d.cat]
	var p := S.players[owner]
	var b := S.get_ent(p.primary.get(d.cat, 0))
	if b == null or b.dead or b.kind != prod or b.owner != owner or b.built < 1:
		b = null
		for e in S.entities:
			if e.kind == prod and e.owner == owner and not e.dead and e.built >= 1:
				b = e
				break
	if b == null: return null
	var u: Ent
	if d.get("air", false):
		u = S.create_unit(owner, kind, b.x, b.y)
		if u.plane: u.home = b.id
	else:
		var c := S.path.nearest_free(b.tx + b.w / 2, b.ty + b.h, b.tx, b.ty, 6, Pathfinder.WATER if d.get("naval", false) else Pathfinder.LAND)
		if c.x < 0: return null
		u = S.create_unit(owner, kind, c.x * T + T / 2.0, c.y * T + T / 2.0)
	p.stats.units_built += 1
	if b.rally != Vector2.INF and kind != "harvester" and not u.plane: S.order_move(u, b.rally.x, b.rally.y)
	if owner == 0:
		S.notify("unit", d.name + " tayyor")
		S.sound("new_" + u.kind)
	return u

# ---------- Qurilish ----------
static func place(S: Sim, owner: int, tx: int, ty: int, cat: String) -> Ent:
	var q: Player.Queue = S.players[owner].queues[cat]
	if not q.ready or q.list.is_empty() or not S.can_place(q.list[0], tx, ty, owner, true): return null
	var kind := q.list[0]
	var b := S.create_building(owner, kind, tx, ty, false)
	if Combat.role(b.def) != "": b.tdir = default_face(S, owner, b.x, b.y)
	q.list.remove_at(0)
	q.ready = false
	q.progress = 0
	S.players[owner].stats.buildings_built += 1
	if kind == "refinery":
		var c := S.path.nearest_free(tx + 1, ty + b.h, tx, ty, 5)
		if c.x >= 0:
			var h := S.create_unit(owner, "harvester", c.x * T + T / 2.0, c.y * T + T / 2.0)
			h.hs = "wait"
			h.htimer = 1.5
	S.sound("build", b.x, b.y)
	return b

const WALL_MAX := 60   # bir chizishda eng ko'pi

## Devor chizig'i: asosiy o'q bo'ylab, keyin burchak (L shakl). box: a va b burchakli to'rtburchak halqa
static func wall_line(a: Vector2i, b: Vector2i, box := false) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	var d := b - a
	if box and d.x and d.y:
		out = wall_line(a, b)
		for q in wall_line(b, a): if not out.has(q): out.append(q)
		return out.slice(0, WALL_MAX)
	var s := d.sign()
	if absi(d.x) >= absi(d.y):
		for i in absi(d.x) + 1: out.append(Vector2i(a.x + s.x * i, a.y))
		for i in range(1, absi(d.y) + 1): out.append(Vector2i(b.x, a.y + s.y * i))
	else:
		for i in absi(d.y) + 1: out.append(Vector2i(a.x, a.y + s.y * i))
		for i in range(1, absi(d.x) + 1): out.append(Vector2i(a.x + s.x * i, b.y))
	return out.slice(0, WALL_MAX)

## Devor navbatsiz: chiziqdagi hamma bo'sh kataklar pul yetguncha birdan quriladi. Qurilgan bo'laklar soni
static func place_walls(S: Sim, owner: int, a: Vector2i, b: Vector2i, box := false) -> int:
	var p := S.players[owner]
	if blocked(S, owner, "wall") != "": return 0
	while p.queues.defense.list.has("wall"): cancel(S, owner, "wall")   # eski saqlashda navbatda qolgan devor
	var n := 0
	var cost := cost_of("wall")
	for c in wall_line(a, b, box):
		if p.credits < cost: break
		if not S.can_place("wall", c.x, c.y, owner, true): continue
		p.credits -= cost
		S.create_building(owner, "wall", c.x, c.y, false)
		n += 1
	if n: S.sound("wall", (b.x + 0.5) * T, (b.y + 0.5) * T)
	return n

## Minora qurilganda qaraydigan tomon (faqat ko'rinish va devor joyi uchun; hamma tomonga otadi): shtabdan tashqariga, biroz dushman tomonga
static func default_face(S: Sim, owner: int, x: float, y: float) -> float:
	var p := Vector2(x, y)
	var out := Vector2.ZERO
	for e in S.entities:
		if e.kind == "hq" and e.owner == owner and not e.dead: out = (p - Vector2(e.x, e.y)).normalized()
	var foe := (S.foe_start(owner, p / T) * T - p).normalized()
	var v := out + foe * 0.8
	return (v if v.length() > 0.1 else foe).angle()

## Sotilgan summa yoki -1 (sotib bo'lmaydi)
static func sell(S: Sim, b: Ent) -> int:
	if b.dead or b.is_unit or b.kind == "house" or b.kind == "bridge" or b.def.has("point"): return -1
	var refund := int(b.def.get("sellValue", b.def.cost) * 0.5 * (b.hp / b.max_hp))
	var crew := b.built >= 1 and refund >= 200
	if crew: refund -= cost_of("rifle")
	S.players[b.owner].credits += refund
	b.dead = true
	S.mark_bld(b, 0)
	S.fx("exp", b.x, b.y, 0.5, 20)
	if crew:
		var c := S.path.nearest_free(b.tx + b.w / 2, b.ty + b.h, b.tx, b.ty, 4)
		if c.x >= 0: S.create_unit(b.owner, "rifle", c.x * T + T / 2.0, c.y * T + T / 2.0)
	S.sound("sell", b.x, b.y)
	return refund

static func deploy(S: Sim, u: Ent) -> bool:
	if u.kind != "mcv" or u.dead: return false
	var tx := floori(u.x / T) - 1
	var ty := floori(u.y / T) - 1
	if not S.can_place("hq", tx, ty, u.owner, false, u.id): return false
	u.dead = true
	S.create_building(u.owner, "hq", tx, ty, false)
	S.sound("deploy", u.x, u.y)
	return true

# ---------- Zaxira yig'uvchi ----------
const AID_WAIT := 30.0

## Tomon boshi berk holatda: Shtab va Ruda zavodi bor, yig'uvchi yo'q, yangisiga (yoki yangi Ruda zavodiga) pul ham yo'q.
## Ikkala tomonga teng qoida; kampaniyada yo'q
static func aid_due(S: Sim, p: Player) -> bool:
	if p.aid_used or not S.mission.is_empty() or p.stats.harvested <= 0 or not p.counts.has("hq") or not p.counts.has("refinery"): return false
	var money := p.credits
	for c: String in p.queues: if not p.queues[c].ready: money += p.queues[c].progress
	if money >= cost_of("harvester" if p.counts.has("factory") else "refinery"): return false
	return not S.entities.any(func(e: Ent) -> bool: return e.kind == "harvester" and e.owner == p.owner and not e.dead)

static func miner_aid(S: Sim, p: Player, dt: float) -> void:
	if p.aid_used or floorf(S.time) == floorf(S.time - dt): return   # soniyada bir marta
	p.aid_t = p.aid_t + 1 if aid_due(S, p) else 0.0
	if p.aid_t < AID_WAIT: return
	for h in S.entities:
		if h.kind != "hq" or h.owner != p.owner or h.dead or h.built < 1: continue
		var c := S.path.nearest_free(h.tx + h.w / 2, h.ty + h.h, h.tx, h.ty, 6)
		if c.x < 0: continue
		S.create_unit(p.owner, "harvester", c.x * T + T / 2.0, c.y * T + T / 2.0)
		p.aid_used = true
		if p.owner == 0: S.notify("unit", "Ştab zaxira yiğuvçisini yubordi (bir marta)")
		return

# ---------- Ta'mir va daromad ----------
static func repair(p: Player, b: Ent, dt: float) -> void:
	if b.hp >= b.max_hp:
		b.repairing = false
		return
	var heal := minf(b.max_hp - b.hp, 40 * dt)
	var cost: float = heal / b.max_hp * b.def.cost * 0.3
	if p.credits >= cost:
		p.credits -= cost
		b.hp += heal

static func income(S: Sim, p: Player, b: Ent, dt: float) -> void:
	b.inc_t += dt
	if b.inc_t < b.def.income.every: return
	b.inc_t = 0
	p.credits += b.def.income.amount
	p.stats.harvested += b.def.income.amount
	if b.owner == 0 and not b.def.has("point"): S.sound("cash", b.x, b.y)

## Ustaxona: Temir qo'l yaqindagi o'z texnikasini bepul ta'mirlaydi
static func repair_arm(S: Sim, b: Ent, dt: float) -> void:
	b.arm_t -= dt
	if b.arm_t > 0: return
	b.arm_t = 0.5
	var best: Ent = null
	var bd: float = b.def.repairArm.radius * T
	for u in S.entities:
		if not u.is_unit or u.dead or u.owner != b.owner or u.mode != Pathfinder.LAND or u.hp >= u.max_hp: continue
		var d := Combat.dist_to(u, b)
		if d <= bd:
			bd = d
			best = u
	if best == null: return
	best.hp = minf(best.max_hp, best.hp + best.max_hp * b.def.repairArm.rate * 0.5)
	b.tdir = atan2(best.y - b.y, best.x - b.x)
	S.fx("spark", best.x, best.y, 0.3, 3, 8)

## Har soniyada: ustaxona (3 katak, 12%, narxning 15%) va zavod yonidagi dala ta'miri (4.5 katak, 4%, 30%)
static func field_repair(S: Sim) -> void:
	for p in S.players:
		var k := p.up("nano", 0.0)
		if k <= 0: continue
		for u in S.entities:
			if u.is_unit and u.owner == p.owner and not u.dead and u.hp < u.max_hp and S.time - u.hit_t > 8: u.hp = minf(u.max_hp, u.hp + u.max_hp * k)
	var shops: Array[Ent] = []
	for e in S.entities:
		if (e.kind == "depot" or e.kind == "factory") and not e.dead and e.built >= 1 and e.owner != 2: shops.append(e)
	if shops.is_empty(): return
	for u in S.entities:
		if not u.is_unit or u.dead or u.owner == 2 or u.hp >= u.max_hp or u.naval: continue
		var depot := false
		var shop := false
		for b in shops:
			if b.owner != u.owner: continue
			var d := U.hyp(u.x - b.x, u.y - b.y)
			if b.kind == "depot": depot = depot or d < T * (4 if u.is_air() else 3)
			else: shop = shop or d < T * 4.5
		var p := S.players[u.owner]
		if depot and _pay_repair(p, u, 0.12, 0.15):
			if randf() < 0.6: S.fx("spark", u.x, u.y, 0.3, 3, maxf(8, u.alt()))
		elif shop and not u.infantry and not u.is_air() and u.target == 0 and not u.moving() and _pay_repair(p, u, 0.04, 0.3):
			if randf() < 0.5: S.fx("spark", u.x, u.y, 0.3, 3, 8)

static func _pay_repair(p: Player, u: Ent, rate: float, price: float) -> bool:
	var heal := minf(u.max_hp - u.hp, u.max_hp * rate)
	var cost: float = heal / u.max_hp * u.def.cost * price
	if p.credits < cost: return false
	p.credits -= cost
	u.hp += heal
	return true

# ---------- Ruda ----------
static func regrow(S: Sim) -> void:
	for w in S.wells:
		for k in 2:
			var x := w % S.W + U.jround((randf() - 0.5) * 5)
			var y := w / S.W + U.jround((randf() - 0.5) * 5)
			if x < 0 or y < 0 or x >= S.W or y >= S.H: continue
			var i := y * S.W + x
			if S.path.passable(i, Pathfinder.LAND): 
				S.ore[i] = mini(450, S.ore[i] + 35)
				S.ore_seen[i] = true

static func _find_ore(S: Sim, cx: int, cy: int, max_r: int, u: Ent) -> int:
	var claimed := {}
	var lab := S.path.regions(Pathfinder.LAND)
	var home := lab[S.tile_of(u.x, u.y)]
	for e in S.entities:
		if e.kind == "harvester" and e.owner == u.owner and e != u and not e.dead and e.ore_tile >= 0: claimed[e.ore_tile] = true
	for r in max_r + 1:
		var best := -1
		var bd := 1e9
		var fallback := -1
		for y in range(maxi(0, cy - r), mini(S.H - 1, cy + r) + 1):
			var stp := 1 if absi(y - cy) == r else maxi(1, 2 * r)
			for x in range(cx - r, cx + r + 1, stp):
				if x < 0 or x >= S.W: continue
				var i := y * S.W + x
				if S.ore[i] <= 0 or lab[i] != home or not S.path.passable(i, Pathfinder.LAND): continue
				if claimed.has(i):
					if fallback < 0: fallback = i
					continue
				var d := U.hyp(x - cx, y - cy)
				if d < bd:
					bd = d
					best = i
		if best >= 0: return best
		if fallback >= 0 and r > 3: return fallback
	return -1

static func _nearest_ref(S: Sim, u: Ent) -> Ent:
	var best: Ent = null
	var bd := 1e9
	for e in S.entities:
		if e.is_unit or e.dead or e.owner != u.owner or e.built < 1 or not (e.kind == "refinery" or e.def.has("dock")): continue
		var d := U.hyp(e.x - u.x, e.y - u.y)
		if d < bd:
			bd = d
			best = e
	return best

static func harvester(S: Sim, u: Ent, dt: float) -> void:
	var cap: float = u.def.capacity
	if u.order != "idle":
		if S.move_along(u, dt):
			# qo'lda yurgizilgan yig'uvchi biroz kutib, ishiga qaytadi ("Joyida tur" yoki "To'xta" buni bekor qiladi)
			u.order = "idle"
			u.hs = "idle" if u.stance == Ent.HOLD else "wait"
			u.htimer = 3
		return
	match u.hs:
		"seek":
			var here := S.tile_of(u.x, u.y)
			var c := u.pref_tile if u.pref_tile >= 0 else here
			var i := _find_ore(S, c % S.W, c / S.W, 14, u)
			if i < 0:
				var r := _nearest_ref(S, u)
				if r: i = _find_ore(S, floori(r.x / T), floori(r.y / T), maxi(S.W, S.H), u)
			u.ore_tile = i
			if i < 0:
				u.hs = "wait"
				u.htimer = 4
				return
			S.set_path(u, (i % S.W) * T + T / 2.0, (i / S.W) * T + T / 2.0)
			u.hs = "goto"
		"goto":
			var arrived := S.move_along(u, dt)
			if u.ore_tile < 0 or S.ore[u.ore_tile] <= 0:
				u.hs = "seek"
				u.pref_tile = u.ore_tile
			elif arrived:
				var here := S.tile_of(u.x, u.y)
				if S.ore[here] > 0:
					u.hs = "mine"
					u.htimer = 0.3
					u.ore_tile = here
				else:
					u.pref_tile = u.ore_tile
					u.hs = "seek"
					u.tries += 1
					if u.tries > 4:
						u.hs = "wait"
						u.htimer = 3
						u.tries = 0
		"mine":
			var i := S.tile_of(u.x, u.y)
			u.dir += dt * 0.6
			if S.ore[i] <= 0:
				u.pref_tile = i
				u.hs = "return" if u.cargo >= cap * 0.8 else "seek"
				return
			u.htimer -= dt
			if u.htimer <= 0:
				u.htimer = 0.35
				var take := minf(minf(45, S.ore[i]), cap - u.cargo)
				S.ore[i] -= int(take)
				u.cargo += take
				if S.is_rich(i): u.bonus += take * Sim.RICH_BONUS
				u.tries = 0
				if randf() < 0.5: S.fx("dust", u.x + (randf() - 0.5) * 20, u.y + (randf() - 0.5) * 20, 0.5)
			if u.cargo >= cap:
				u.pref_tile = i
				u.hs = "return"
				u.ore_tile = -1
		"return":
			var r := S.get_ent(u.ref_id)
			if r == null or r.dead or r.owner != u.owner: r = _nearest_ref(S, u)
			if r == null:
				u.hs = "wait"
				u.htimer = 3
				return
			u.ref_id = r.id
			S.set_path(u, (r.tx + 1) * T + T / 2.0, (r.ty + r.h) * T + T / 2.0)
			u.hs = "toref"
		"toref":
			var r := S.get_ent(u.ref_id)
			if r == null or r.dead or r.owner != u.owner:   # buzilgan yoki egallab olingan
				u.hs = "return"
				u.ref_id = 0
				return
			var arrived := S.move_along(u, dt)
			if Combat.dist_to(u, r) < T * 0.9:
				u.hs = "unload"
				u.htimer = 0.3
				u.clear_path()
			elif arrived:
				u.tries += 1
				u.hs = "wait" if u.tries > 5 else "return"
				u.htimer = 2
		"unload":
			var r := S.get_ent(u.ref_id)
			if r == null or r.dead or r.owner != u.owner:   # buzilgan yoki egallab olingan
				u.hs = "return"
				return
			u.dir = U.turn(u.dir, -PI / 2, dt * 3)
			u.htimer -= dt
			if u.htimer <= 0:
				u.htimer = 0.15
				var amt := minf(40, u.cargo)
				var extra := u.bonus * amt / u.cargo if u.cargo > 0 else 0.0
				u.bonus -= extra
				u.cargo -= amt
				var p := S.players[u.owner]
				var gain: float = (amt + extra) * p.income_mult * r.def.get("dock", 1.0) * p.up("mining")
				p.credits += gain
				p.stats.harvested += gain
				if u.owner == 0: S.sound("unload", u.x, u.y)
			if u.cargo <= 0:
				if u.owner == 0: S.sound("cash", u.x, u.y)
				u.cargo = 0
				u.hs = "seek"
				u.tries = 0
		"wait":
			u.htimer -= dt
			if u.htimer <= 0: u.hs = "return" if u.cargo >= cap * 0.5 else "seek"
		_:
			if u.moving(): S.move_along(u, dt)
