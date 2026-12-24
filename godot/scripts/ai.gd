class_name AI
extends RefCounted
## Kompyuter raqib (js/ai.js). Tuman bilan cheklangan: faqat o'zi ko'rgan nishonlarni biladi.

const T := U.TILE
const PLAN: Array[Array] = [
	["power", 1], ["refinery", 1], ["barracks", 1], ["power", 2], ["factory", 1], ["turret", 1],
	["refinery", 2], ["depot", 1], ["radar", 1], ["power", 3], ["turret", 2], ["cannon", 1], ["AA", 1], ["tech", 1],
	["power", 4], ["airfield", 1], ["shipyard", 1], ["cannon", 2], ["LAB", 1], ["SUPP", 1], ["howitzer", 1], ["seafort", 1], ["AA", 2], ["power", 5], ["power", 6], ["SUPER", 1], ["barracks", 2],
	["power", 7], ["factory", 2], ["turret", 3], ["cannon", 3], ["power", 8],
]

## Kuchli raqib rejasi: avval iqtisod, keyin qo'shin bilan birga o'sadi (_short: qo'shin yetmasa bino kutadi)
const SMART_PLAN: Array[Array] = [
	["power", 1], ["refinery", 1], ["barracks", 1], ["factory", 1], ["power", 2], ["refinery", 2], ["turret", 1], ["radar", 1], ["power", 3], ["refinery", 3],
	["depot", 1], ["cannon", 1], ["AA", 1], ["tech", 1], ["power", 4], ["LAB", 1], ["airfield", 1], ["SUPP", 1], ["howitzer", 1], ["factory", 2], ["cannon", 2], ["shipyard", 1], ["seafort", 1],
	["power", 5], ["AA", 2], ["SUPER", 1], ["power", 6], ["barracks", 2], ["turret", 3], ["cannon", 3], ["power", 7], ["power", 8],
]
const CORE: Array[String] = ["power", "refinery", "barracks", "factory"]
const ARMY_SHARE := 0.4   # yig'ilgan pulning shu ulushi qiymatidagi tirik qo'shin bo'lishi kerak

var S: Sim
var me := 1               # qaysi tomon (0: faqat sinovda, ikki AI o'zaro o'ynaganda)
var foe := 0
var enabled := true
var mode := ""            # "off": qurmaydi va hujum qilmaydi, faqat himoyalanadi; "defend": hujum qilmaydi
var wave_every := 60.0
var attacked := Vector2.INF
var attacked_t := -99.0
var wave_size: int
var next_wave: float
var waves := 0
var skip := {}            # bino turi -> qachongacha rejadan chiqarilgan
var made := {}
var seen := {}
var in_sight := {}
var enemy := {}           # ko'rilgan dushman birliklari: tur -> taxminiy son (asta unutiladi)
var raid := {}            # yig'uvchilarni ovlayotgan birliklar: id -> true
var raid_until := 0.0
var next_raid := 210.0
var fallbacks := 0
var raids := 0
var flanks := 0
var off: Array = []        # sinov: o'chirilgan taktikalar (raid, flank, fall, pick, wait)
var tactics := true       # sinov: false bo'lsa faqat iqtisod yangi, taktika eskicha
var _broke := false       # yig'uvchi qolmagan: hamma pul yangisiga
var _short := false       # qo'shin yoki yig'uvchi yetishmaydi
var _hill := Vector2.INF  # tepalikdagi yig'ilish joyi
var _t := 0.0
var _gar_t := 0.0
var _water := -1

func _init(sim: Sim, side := 1) -> void:
	S = sim
	me = side
	foe = 1 - side
	var d: Dictionary = DB.c.DIFFICULTY[S.difficulty]
	wave_size = int(d.wave)
	next_wave = d.firstWave

func _find(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == me and not e.dead: return e
	return null

func _find_spot(kind: String, cx: int, cy: int, toward: Vector2) -> Vector2i:
	var d: Dictionary = DB.buildings[kind]
	var bw := int(d.w)
	var bh := int(d.h)
	var best := Vector2i(-1, -1)
	var bd := 1e9
	for r in range(2, 17):
		for y in range(cy - r, cy + r + 1):
			for x in range(cx - r, cx + r + 1, 1 if absi(y - cy) == r else 2 * r):
				var tx := x - bw / 2
				var ty := y - bh / 2
				# arzon baho avval: yutqazgan katak uchun qimmat tekshiruv qilinmaydi
				var score := r + randf() * 2
				if toward != Vector2.INF: score += U.hyp(x - toward.x / T, y - toward.y / T) * 0.35
				if score >= bd: continue
				# Binolar orasida yo'lak qoldirish
				if bw > 1 and not _clear(tx - 1, ty - 1, tx + bw, ty + bh): continue
				if not S.can_place(kind, tx, ty, me, true): continue
				if _cuts(tx, ty, bw, bh): continue
				bd = score
				best = Vector2i(tx, ty)
		if best.x >= 0 and r > 4: break
	return best

## Bino yo'lakni berkitadimi: atrofidagi yuriladigan kataklar binosiz ham yaqin orada bog'langan bo'lishi kerak
func _cuts(tx: int, ty: int, bw: int, bh: int) -> bool:
	var W := S.W
	var foot := Rect2i(tx, ty, bw, bh)
	var ring: Array[int] = []
	for y in range(ty - 1, ty + bh + 1):
		for x in range(tx - 1, tx + bw + 1):
			if x < 0 or y < 0 or x >= W or y >= S.H or foot.has_point(Vector2i(x, y)): continue
			if S.path.passable(y * W + x, Pathfinder.LAND): ring.append(y * W + x)
	if ring.is_empty(): return false
	var box := foot.grow(9).intersection(Rect2i(0, 0, W, S.H))
	var seen_ := {ring[0]: true}
	var todo: Array[int] = [ring[0]]
	while not todo.is_empty():
		var i: int = todo.pop_back()
		for d: int in [1, -1, W, -W]:
			var j := i + d
			var p := Vector2i(j % W, j / W)
			if seen_.has(j) or not box.has_point(p) or foot.has_point(p): continue
			if not S.path.passable(j, Pathfinder.LAND) or not S.path.step_ok(i, j, Pathfinder.LAND): continue
			seen_[j] = true
			todo.append(j)
	var lab := S.path.regions(Pathfinder.LAND)
	return ring.any(func(i: int) -> bool: return lab[i] == lab[ring[0]] and not seen_.has(i))

func _clear(x0: int, y0: int, x1: int, y1: int) -> bool:
	for y in range(maxi(0, y0), mini(S.H - 1, y1) + 1):
		for x in range(maxi(0, x0), mini(S.W - 1, x1) + 1):
			if S.bld[y * S.W + x]: return false
	return true

## seen (binolar) Sim.compute_visibility da yangilanadi
func _update_vision() -> void:
	in_sight.clear()
	for e in S.entities:
		if e.owner == foe and e.is_unit and not e.dead and S.spots(me, e): in_sight[e.id] = true

## Kuchli raqib: tarkibni moslaydi, saf bilan ikki tomondan hujum qiladi, yutqazsa chekinadi, yig'uvchilarni ovlaydi.
## Oson darajada va kampaniyada (missiya balansi o'zgarmasin) o'chiq.
func smart() -> bool:
	return S.difficulty != "easy" and S.mission.is_empty()

func _remember() -> void:
	var now := {}
	for id: int in in_sight:
		var e := S.get_ent(id)
		if e and not e.weapon.is_empty(): now[e.kind] = now.get(e.kind, 0) + 1
	for k: String in enemy: enemy[k] *= 0.995   # ~2.5 daqiqada yarmi unutiladi
	for k: String in now: enemy[k] = maxf(enemy.get(k, 0), now[k])

## Ro'yxatdan tanlash (takror = asosiy vazn). Ko'rilgan qo'shinga qarshi kuchlilar ko'proq, zaiflar kamroq tanlanadi
func _pick(opts: Array[String]) -> String:
	if not smart() or not tactics or "pick" in off: return opts.pick_random()
	var total := 0.0
	for k: String in enemy: total += enemy[k] * DB.units[k].cost
	var w: Array[float] = []
	var sum := 0.0
	for o in opts:
		var d: Dictionary = DB.units[o]
		var v := 1.0
		if total > 0:
			for k: String in enemy:
				var share: float = enemy[k] * DB.units[k].cost / total
				if k in d.get("strong", []) or (DB.units[k].get("air", false) and d.get("weapon", {}).get("canAir", false)): v += 3 * share
				elif k in d.get("weak", []): v -= 0.9 * share
		w.append(maxf(0.1, v))
		sum += w[-1]
	var r := randf() * sum
	for i in opts.size():
		r -= w[i]
		if r <= 0: return opts[i]
	return opts[-1]

func _worth(e: Ent) -> float:
	return e.def.cost * e.hp / e.max_hp

func _known(e: Ent) -> bool:
	if e.def.has("hold"): return false   # buzib bo'lmaydi
	return in_sight.has(e.id) or (not e.is_unit and e.owner == foe and (seen.has(e.id) if me == 1 else e.seen))

func _player_home() -> Vector2:
	return Vector2(S.starts[foe]) * T + Vector2(T, T) / 2

func _near_water(x: float, y: float, r: int) -> bool:
	var cx := floori(x / T)
	var cy := floori(y / T)
	for yy in range(maxi(0, cy - r), mini(S.H - 1, cy + r) + 1):
		for xx in range(maxi(0, cx - r), mini(S.W - 1, cx + r) + 1):
			if S.terrain[yy * S.W + xx] == U.Ter.WATER: return true
	return false

## Ma'lum bo'lgan eng yaqin nishon; topilmasa o'yinchining boshlang'ich joyi (kemalar uchun INF)
func _target(from: Vector2, naval := false) -> Vector2:
	var best := Vector2.INF
	var bd := 1e9
	for e in S.entities:
		if e.owner != foe or e.dead or e.is_air() or not _known(e): continue
		if naval and not _near_water(e.x, e.y, 4): continue
		var d := U.hyp(e.x - from.x, e.y - from.y) + (300.0 if e.is_unit else 0.0)
		if d < bd:
			bd = d
			best = Vector2(e.x, e.y)
	return best if best != Vector2.INF or naval else _player_home()

func update(dt: float) -> void:
	if not enabled: return
	_t -= dt
	if _t > 0: return
	_t = 1
	var p := S.players[me]
	if mode == "off":
		_repair(p)
		return
	_update_vision()
	_remember()
	var hq := _find("hq")
	var base := hq
	if base == null:
		for e in S.entities:
			if e.owner == me and not e.is_unit and not e.dead and not e.def.has("point"):
				base = e
				break
	for u in S.entities:
		if u.kind == "mcv" and u.owner == me and not u.dead and not Economy.deploy(S, u) and not u.moving():
			S.order_move(u, u.x + (randf() - 0.5) * T * 6, u.y + (randf() - 0.5) * T * 6)
	if base == null: return
	if _water < 0: _water = 1 if _near_water(base.x, base.y, 14) else 0
	var home := _player_home()
	var bpos := Vector2(base.x, base.y)
	if smart():
		var worth := 0.0
		var miners := 0
		var built := 0.0
		for e in S.entities:
			if e.owner != me or e.dead: continue
			if not e.is_unit:
				if not e.def.has("point"): built += e.def.cost
				continue
			if e.kind == "harvester": miners += 1
			elif not e.weapon.is_empty(): worth += e.def.cost
		_short = p.counts.has("factory") and (miners < mini(5, p.counts.get("refinery", 0) * 2) or worth < minf(16000, 400 + p.stats.harvested * ARMY_SHARE))
		# qo'shin doim yo'qotilib tursa ham texnologiya butunlay to'xtamasin
		if miners >= 3 and built < 9000 + p.stats.harvested * 0.35: _short = false
		_broke = miners == 0 and p.counts.has("factory") and p.counts.has("refinery") and p.credits < 1400
		if _broke:
			var vq: Player.Queue = p.queues.vehicle
			if vq.list.is_empty() or vq.list[0] != "harvester":
				p.credits += vq.progress
				vq.progress = 0
				vq.list.clear()
				vq.list.push_front("harvester")
			for cat: String in ["building", "defense", "infantry", "air", "naval"]:
				var q: Player.Queue = p.queues[cat]
				if q.ready or q.list.is_empty(): continue
				p.credits += q.progress
				q.progress = 0
				q.list.clear()
			# yetmasa, eng keraksiz binolar sotiladi
			for k: String in ["cannon", "turret", "depot", "airfield", "barracks", "radar"]:
				if p.credits + vq.progress >= 1400: break
				for b in S.entities:
					if b.kind == k and b.owner == me and not b.dead and b.built >= 1 and p.credits + vq.progress < 1400: Economy.sell(S, b)
	if not _broke: for cat: String in ["building", "defense"]: _build(p, cat, hq, bpos, home)
	var army: Array[Ent] = []
	var harvesters := 0
	for e in S.entities:
		if not e.is_unit or e.owner != me or e.dead: continue
		if e.kind == "harvester": harvesters += 1
		elif not e.weapon.is_empty() or e.def.has("healer"): army.append(e)
	if not _broke: _train(p, harvesters)
	_super()
	_engineers()
	# Kuchli raqib boshida askarlarini tarqatmaydi: yagona yig'uvchini qo'riqlaydi
	if not smart() or S.time > 150:
		_garrison(bpos)
		_towers(army)
	if smart(): _save_miners()
	if smart() and tactics:
		_raids(army)
		_smart_army(army, bpos, _gather(bpos, home))
	else: _army(p, army, bpos, bpos.lerp(home, 0.22))
	# Shtab yo'q bo'lsa — Ko'chma shtab
	var vq: Player.Queue = p.queues.vehicle
	if hq == null and p.counts.has("factory") and not vq.list.has("mcv") and _find("mcv") == null:
		p.credits += vq.progress
		vq.list.push_front("mcv")
		vq.progress = 0
	_repair(p)

func _repair(p: Player) -> void:
	for e in S.entities:
		if e.owner == me and not e.is_unit and not e.dead and e.hp < e.max_hp * 0.6 and p.credits > 500: e.repairing = true

func _build(p: Player, cat: String, hq: Ent, base: Vector2, home: Vector2) -> void:
	var q: Player.Queue = p.queues[cat]
	var c := p.counts
	if q.ready:
		var kind := q.list[0]
		var def := cat == "defense"
		var at := base.lerp(home, 0.18) if def else base
		var spot := _find_spot(kind, floori(at.x / T), floori(at.y / T), home if def else Vector2.INF)
		if spot.x < 0 or Economy.place(S, me, spot.x, spot.y, cat) == null:
			Economy.cancel(S, me, kind)
			skip[kind] = S.time + 240
		return
	if not q.list.is_empty() or hq == null: return
	var next := ""
	if cat == "building" and p.power_used + 40 > p.power and c.get("power", 0) < 10: next = "power"
	else:
		var f := p.faction
		var names := {SUPER = ["orbital", "missile"][f], LAB = ["railgun", "vortex"][f], AA = ["ironshield", "flak"][f], SUPP = ["forcegen", "bazaar"][f]}
		for step in (SMART_PLAN if smart() else PLAN):
			var k: String = names.get(step[0], step[0])
			if Economy.cat_of(k) != cat or S.time < skip.get(k, 0): continue
			if (k == "shipyard" or k == "seafort") and _water == 0: continue
			if c.get(k, 0) < step[1] and Economy.blocked(S, me, k) == "":
				if _short and not k in CORE: return
				next = k
				break
		if next == "" and p.credits > 2500:
			if cat == "defense" and c.get("turret", 0) + c.get("cannon", 0) < 12: next = "turret" if randf() < 0.5 else "cannon"
			elif cat == "building" and c.get("power", 0) < 10: next = "power"
	if next != "": Economy.enqueue(S, me, next)

func _free_point() -> bool:
	return S.entities.any(func(e: Ent) -> bool: return e.def.has("point") and not e.def.has("hold") and e.owner == 2)

func _can(k: String) -> bool:
	return Economy.blocked(S, me, k) == ""

func _train(p: Player, harvesters: int) -> void:
	var c := p.counts
	var vq: Player.Queue = p.queues.vehicle
	var iq: Player.Queue = p.queues.infantry
	if c.has("factory") and harvesters + vq.list.count("harvester") < (mini(7, c.get("refinery", 0) * 2) if smart() else mini(6, ceili(c.get("refinery", 0) * 1.5))): Economy.enqueue(S, me, "harvester")
	# Qurilish navbatda bo'lsa, pulni binolar uchun saqlash
	var reserve := 0
	for cat: String in ["building", "defense"]:
		if not p.queues[cat].list.is_empty() and not p.queues[cat].ready: reserve = 1200
	if _short: reserve = -200
	var tech := c.has("tech")
	var f := p.faction
	if tech:
		for k: String in DB.units:
			if DB.units[k].get("colony", "") == p.colony and _find(k) == null and _can(k) and not p.queues[DB.units[k].cat].list.has(k): Economy.enqueue(S, me, k)
	if c.has("barracks") and iq.list.size() < 2 and p.credits > 300 + reserve:
		var inf: Array[String] = ["rifle", "rifle", "rocket"]
		if f == 1: inf.append_array(["grenad", "grenad"])
		elif c.has("radar"): inf.append("sniper")
		var sig := "shadow" if f == 0 else "guard"
		if tech: inf.append_array([sig, "rifle" if f == 0 else "guard"])
		var medics := 0
		for e in S.entities: medics += 1 if e.kind == "medic" and e.owner == me and not e.dead else 0
		if tech and medics < 2 and _can("medic"): inf.append("medic")
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, me, sig)
			made[sig] = true
		elif S.time > 120 and _find("engineer") == null and p.credits > (700 if _free_point() else 1200) and randf() < (0.8 if smart() and _free_point() else 0.25): Economy.enqueue(S, me, "engineer")
		else: Economy.enqueue(S, me, _pick(inf))
	if c.has("factory") and vq.list.size() < 2 and p.credits > 800 + reserve:
		var opts: Array[String] = ["ltank", "ltank", "scout"]
		var sig := "laser" if f == 0 else "flame"
		if tech: opts.append_array(["htank", "htank", sig, sig])
		if c.has("radar"): opts.append("arty")
		for k: String in ["cryo", "rtruck"]:
			if tech and _can(k): opts.append_array([k, k])
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, me, sig)
			made[sig] = true
		else: Economy.enqueue(S, me, _pick(opts))
	if c.has("airfield") and p.queues.air.list.is_empty() and p.credits > 1500 and randf() < 0.5:
		var planes: Array[String] = ["jet" if f == 0 else "bomber"]
		if _can("drone"): planes.append("drone")
		var k: String = planes.pick_random()
		Economy.enqueue(S, me, k if tech and randf() < 0.5 and _can(k) else "heli")
	if c.has("shipyard") and p.queues.naval.list.is_empty() and p.credits > 1200 and randf() < 0.4:
		var ships: Array[String] = ["gunboat"]
		if c.has("radar"): ships.append("destroyer")
		if tech: ships.append("cruiser" if f == 0 else "sub")
		Economy.enqueue(S, me, ships.pick_random())

## Superqurol: o'yinchining eng zich to'plamiga
func _super() -> void:
	for b in S.entities:
		if b.is_unit or b.owner != me or b.dead or not b.def.has("superweapon") or b.charge < b.def.superweapon.charge: continue
		var list: Array[Ent] = []
		for e in S.entities:
			if e.owner == foe and not e.dead and (not e.is_unit or not e.weapon.is_empty()) and _known(e): list.append(e)
		var best: Ent = null
		var bs := 0
		for c in list:
			var sc := 0
			for e in list:
				if U.hyp(e.x - c.x, e.y - c.y) < T * 3.5: sc += 1 if e.is_unit else 3
			if sc > bs:
				bs = sc
				best = c
		if best: Combat.fire_super(S, b, best.x, best.y)

func _engineers() -> void:
	for u in S.entities:
		if u.kind != "engineer" or u.owner != me or u.dead or u.order == "capture": continue
		var best: Ent = null
		var bd := 1e9
		for e in S.entities:
			if e.is_unit or e.dead or e.kind == "wall" or e.owner == me: continue
			if e.def.has("hold"): continue
			# bepul nuqtalar turganda muhandis dushman bazasida behuda o'lmaydi
			if smart() and e.owner == foe and not e.def.has("point") and _free_point(): continue
			var shop: bool = e.kind == "workshop" or e.def.has("point")
			if (e.owner == 2 and not shop) or (e.owner == foe and not _known(e)): continue
			var d := U.hyp(e.x - u.x, e.y - u.y) + (2000.0 if e.kind == "turret" or e.kind == "cannon" else 0.0) - (1500.0 if shop else 0.0)
			if d < bd:
				bd = d
				best = e
		if best: S.order_enter(u, best)

## Kuzatuv minoralariga bittadan birlik yuboradi (birlik -> minora)
var _tower_t := 40.0
var guards := {}
func _towers(army: Array[Ent]) -> void:
	for id: int in guards.keys():
		var u := S.get_ent(id)
		var b := S.get_ent(guards[id])
		if u == null or u.dead or u.wave or b == null or b.owner == me:
			guards.erase(id)
			continue
		if u.order == "idle" and u.target == 0:
			if U.hyp(u.x - b.x, u.y - b.y) > T * 2.4: S.order_move(u, b.x, b.y + T, true)
	_tower_t -= 1
	if _tower_t > 0: return
	_tower_t = 15
	var best: Ent = null
	var who: Ent = null
	var bd := 1e9
	for b in S.entities:
		if not b.def.has("hold") or b.owner == me or guards.values().has(b.id): continue
		for u in army:
			if u.mode != Pathfinder.LAND or u.weapon.is_empty() or u.wave or u.retreat or u.order != "idle" or u.target or guards.has(u.id): continue
			var d := U.hyp(u.x - b.x, u.y - b.y)
			if d < bd:
				bd = d
				best = b
				who = u
	if best: guards[who.id] = best.id

func _garrison(base: Vector2) -> void:
	_gar_t -= 1
	if _gar_t > 0: return
	_gar_t = 20
	for h in S.entities:
		if h.kind != "house" or h.dead or h.owner == foe or h.garrison.size() >= h.gar_cap() or U.hyp(h.x - base.x, h.y - base.y) >= T * 26: continue
		var n := mini(2, h.gar_cap() - h.garrison.size())
		for u in S.entities:
			if n <= 0: break
			if u.infantry and u.owner == me and not u.dead and not u.weapon.is_empty() and not u.flag("big") and not u.wave and u.order == "idle":
				S.order_enter(u, h)
				n -= 1
		return

func _army(p: Player, army: Array[Ent], base: Vector2, gather: Vector2) -> void:
	var depot := _built("depot")
	var shop := depot if depot else _built("factory")
	var idle: Array[Ent] = []
	var ships: Array[Ent] = []
	for u in army:
		# Og'ir shikastlanganlar ta'mirga chekinadi
		if u.mode == Pathfinder.LAND:
			var s := depot if u.infantry else shop
			if not u.retreat and s and u.hp < u.max_hp * 0.3:
				u.retreat = true
				u.wave = false
				S.order_move(u, (s.tx + s.w / 2.0) * T + (randf() - 0.5) * T * 3, (s.ty + s.h + 1.5) * T)
			elif u.retreat and (u.hp >= u.max_hp * 0.9 or s == null): u.retreat = false
			if u.retreat: continue
		if guards.has(u.id): continue
		if u.wave:
			# Hujumdagi birliklarga yangi nishon
			if u.order == "idle" and u.target == 0:
				var t := _target(Vector2(u.x, u.y), u.naval)
				if t != Vector2.INF and U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)
				elif u.naval: u.wave = false
			continue
		# Mudofaa
		if S.time - attacked_t < 4 and u.order == "idle" and U.hyp(u.x - base.x, u.y - base.y) < T * 22: S.order_move(u, attacked.x, attacked.y, true)
		if u.naval:
			if u.order == "idle" and u.target == 0: ships.append(u)
			continue
		idle.append(u)
		if u.order == "idle" and u.target == 0 and U.hyp(u.x - gather.x, u.y - gather.y) > T * 5:
			S.order_move(u, gather.x + (randf() - 0.5) * T * 4, gather.y + (randf() - 0.5) * T * 4, true)
	if not ships.is_empty() and S.time >= next_wave - 1:
		var t := _target(Vector2(ships[0].x, ships[0].y), true)
		if t != Vector2.INF: _send(ships, t)
	if mode != "defend" and S.time >= next_wave and idle.size() >= wave_size:
		var d: Dictionary = DB.c.DIFFICULTY[S.difficulty]
		_send(idle, _target(base))
		waves += 1
		wave_size = mini(int(d.waveMax), wave_size + int(d.waveGrow))
		next_wave = S.time + wave_every
		if me == 1: S.alert("Duşman hujumga ötdi!")

## Hujumga uchragan yig'uvchi zavodga qochadi
func _save_miners() -> void:
	for e in S.entities:
		if e.kind == "harvester" and e.owner == me and not e.dead and S.time - e.hit_t < 1.5 and e.hs in ["goto", "mine", "seek"]:
			e.hs = "return"
			e.ore_tile = -1

## Yig'ilish joyi: dushman tomondagi yaqin tepalik (pastdagilarga ustunlik)
func _gather(base: Vector2, home: Vector2) -> Vector2:
	if _hill != Vector2.INF: return _hill
	_hill = base.lerp(home, 0.22)
	var c := Vector2i(_hill / T)
	var lab := S.path.regions(Pathfinder.LAND)
	var b := S.path.nearest_free(c.x, c.y, c.x, c.y, 8)
	if b.x < 0: return _hill
	var bs := 0.0
	for y in range(maxi(1, c.y - 8), mini(S.H - 1, c.y + 9)):
		for x in range(maxi(1, c.x - 8), mini(S.W - 1, c.x + 9)):
			var i := y * S.W + x
			if lab[i] != lab[b.y * S.W + b.x] or S.ramp[i]: continue
			var v := S.height[i] * 6.0 - U.hyp(x - c.x, y - c.y)
			if v > bs:
				bs = v
				_hill = Vector2(x + 0.5, y + 0.5) * T
	return _hill

## Tezkor guruh dushman yig'uvchilarini ovlaydi
func _raids(army: Array[Ent]) -> void:
	for id: int in raid.keys():
		var u := S.get_ent(id)
		if u == null or u.dead or S.time > raid_until or u.hp < u.max_hp * 0.4:
			raid.erase(id)
			if u and not u.dead: S.order_move(u, _hill.x, _hill.y)
			continue
		var prey: Ent = null
		var bd := T * 14.0
		for k: int in in_sight:
			var e := S.get_ent(k)
			if e == null or e.dead or e.kind != "harvester": continue
			var d := U.hyp(e.x - u.x, e.y - u.y)
			if d < bd:
				bd = d
				prey = e
		if prey and u.otarget != prey.id: S.order_attack(u, prey)
		elif prey == null and u.order == "idle" and u.target == 0:
			raid.erase(id)
	if S.time < next_raid or "raid" in off: return
	next_raid = S.time + 80
	var team: Array[Ent] = []
	for kind: String in ["scout", "heli", "ltank"]:
		for u in army:
			if team.size() < 3 and u.kind == kind and not u.wave and not u.retreat and u.target == 0 and not guards.has(u.id): team.append(u)
	if team.size() < 2: return
	# konlar xaritadan ma'lum: dushman bazasiga eng yaqinlari
	var home := _player_home()
	var spots: Array[Vector2] = []
	for w in S.wells: spots.append(Vector2(w % S.W + 0.5, w / S.W + 0.5) * T)
	spots.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.distance_to(home) < b.distance_to(home))
	var at: Vector2 = spots[randi() % mini(3, spots.size())]
	raid_until = S.time + 70
	raids += 1
	for u in team:
		raid[u.id] = true
		S.order_move(u, at.x, at.y, u.kind != "scout")

func _smart_army(army: Array[Ent], base: Vector2, gather: Vector2) -> void:
	var depot := _built("depot")
	var shop := depot if depot else _built("factory")
	var idle: Array[Ent] = []
	var ships: Array[Ent] = []
	var wave: Array[Ent] = []
	var center := Vector2.ZERO
	for u in army:
		if u.mode == Pathfinder.LAND:
			var s := depot if u.infantry else shop
			if not u.retreat and s and u.hp < u.max_hp * 0.3 and u.def.cost >= 300:
				u.retreat = true
				u.wave = false
				raid.erase(u.id)
				S.order_move(u, (s.tx + s.w / 2.0) * T + (randf() - 0.5) * T * 3, (s.ty + s.h + 1.5) * T)
			elif u.retreat and (u.hp >= u.max_hp * 0.9 or s == null): u.retreat = false
			if u.retreat: continue
		if guards.has(u.id) or raid.has(u.id): continue
		if u.naval:
			if u.wave:
				if u.order == "idle" and u.target == 0:
					var t := _target(Vector2(u.x, u.y), true)
					if t != Vector2.INF and U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)
					else: u.wave = false
			elif u.order == "idle" and u.target == 0: ships.append(u)
			continue
		if u.wave:
			wave.append(u)
			center += Vector2(u.x, u.y)
			continue
		# faqat o'z hududi: kichik xaritada dushman bazasigacha quvib ketmaydi
		if S.time - attacked_t < 4 and u.target == 0 and attacked.distance_to(base) < minf(T * 20.0, base.distance_to(_player_home()) * 0.45) and U.hyp(u.x - base.x, u.y - base.y) < T * 24: S.order_move(u, attacked.x, attacked.y, true)
		idle.append(u)
		if u.order == "idle" and u.target == 0 and U.hyp(u.x - gather.x, u.y - gather.y) > T * 5:
			S.order_move(u, gather.x + (randf() - 0.5) * T * 4, gather.y + (randf() - 0.5) * T * 4, true)
	if not wave.is_empty(): _lead(wave, center / wave.size(), gather)
	if not ships.is_empty() and S.time >= next_wave - 1:
		var t := _target(Vector2(ships[0].x, ships[0].y), true)
		if t != Vector2.INF: _send(ships, t)
	if mode == "defend" or S.time < next_wave or idle.size() < wave_size: return
	# Ko'rilgan qo'shindan ancha kuchsiz bo'lsa, to'plana turadi (2 daqiqadan ortiq kutmaydi)
	var mine := 0.0
	for u in idle: mine += _worth(u)
	var theirs := 0.0
	for k: String in enemy: theirs += enemy[k] * DB.units[k].cost
	if not "wait" in off and mine < theirs * 0.8 and S.time < next_wave + 120: return
	var d: Dictionary = DB.c.DIFFICULTY[S.difficulty]
	var t := _target(base)
	var main := idle
	if idle.size() >= 14 and not "flank" in off:
		# ikkinchi guruh yondan aylanib boradi
		var fast := idle.duplicate()
		fast.sort_custom(func(a: Ent, b: Ent) -> bool: return a.speed > b.speed)
		var flank: Array[Ent] = []
		flank.assign(fast.slice(0, idle.size() / 3))
		main = idle.filter(func(u: Ent) -> bool: return not flank.has(u))
		var dir := (t - gather).normalized()
		var via := t - dir * T * 7 + dir.orthogonal() * T * 11 * (1 if randf() < 0.5 else -1)
		via = via.clamp(Vector2(T, T) * 2, Vector2(S.W - 2, S.H - 2) * T)
		flanks += 1
		S.order_group(flank, via.x, via.y, true)
		for u in flank:
			u.wave = true
			S.give(u, {type = "amove", x = t.x, y = t.y}, true)
	for u in main: u.wave = true
	S.order_group(main, t.x, t.y, true)
	waves += 1
	wave_size = mini(int(d.waveMax), wave_size + int(d.waveGrow))
	next_wave = S.time + wave_every
	if me == 1: S.alert("Duşman hujumga ötdi!")

## Hujumdagi qo'shin: yangi nishon yoki yutqazayotganda chekinish
func _lead(wave: Array[Ent], center: Vector2, gather: Vector2) -> void:
	var mine := 0.0
	for u in wave: if U.hyp(u.x - center.x, u.y - center.y) < T * 12: mine += _worth(u)
	var theirs := 0.0
	for e in S.entities:
		if e.owner != foe or e.dead or e.weapon.is_empty() or not _known(e): continue
		if U.hyp(e.x - center.x, e.y - center.y) < T * 9: theirs += _worth(e)
	if not "fall" in off and theirs > mine * 2.0 and U.hyp(center.x - gather.x, center.y - gather.y) > T * 12:
		fallbacks += 1
		for u in wave:
			u.wave = false
			S.give(u, {type = "move", x = gather.x + (randf() - 0.5) * T * 4, y = gather.y + (randf() - 0.5) * T * 4})
		next_wave = maxf(next_wave, S.time + 30)
		return
	var free: Array[Ent] = []
	for u in wave: if u.order == "idle" and u.target == 0 and u.queue.is_empty(): free.append(u)
	if free.is_empty(): return
	var t := _target(center)
	for u in free:
		if U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)

func _send(list: Array[Ent], t: Vector2) -> void:
	for u in list:
		u.wave = true
		S.order_move(u, t.x, t.y, true)

func _built(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == me and not e.dead and e.built >= 1: return e
	return null
