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

var S: Sim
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
var _t := 0.0
var _gar_t := 0.0
var _water := -1

func _init(sim: Sim) -> void:
	S = sim
	var d: Dictionary = DB.c.DIFFICULTY[S.difficulty]
	wave_size = int(d.wave)
	next_wave = d.firstWave

func _find(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == 1 and not e.dead: return e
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
				if not S.can_place(kind, tx, ty, 1, true): continue
				bd = score
				best = Vector2i(tx, ty)
		if best.x >= 0 and r > 4: break
	return best

func _clear(x0: int, y0: int, x1: int, y1: int) -> bool:
	for y in range(maxi(0, y0), mini(S.H - 1, y1) + 1):
		for x in range(maxi(0, x0), mini(S.W - 1, x1) + 1):
			if S.bld[y * S.W + x]: return false
	return true

## seen (binolar) Sim.compute_visibility da yangilanadi
func _update_vision() -> void:
	in_sight.clear()
	for e in S.entities:
		if e.owner == 0 and e.is_unit and not e.dead and S.spots(1, e): in_sight[e.id] = true

func _known(e: Ent) -> bool:
	if e.def.has("hold"): return false   # buzib bo'lmaydi
	return in_sight.has(e.id) or (not e.is_unit and e.owner == 0 and seen.has(e.id))

func _player_home() -> Vector2:
	return Vector2(S.starts[0]) * T + Vector2(T, T) / 2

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
		if e.owner != 0 or e.dead or e.is_air() or not _known(e): continue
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
	var p := S.players[1]
	if mode == "off":
		_repair(p)
		return
	_update_vision()
	var hq := _find("hq")
	var base := hq
	if base == null:
		for e in S.entities:
			if e.owner == 1 and not e.is_unit and not e.dead and not e.def.has("point"):
				base = e
				break
	for u in S.entities:
		if u.kind == "mcv" and u.owner == 1 and not u.dead and not Economy.deploy(S, u) and not u.moving():
			S.order_move(u, u.x + (randf() - 0.5) * T * 6, u.y + (randf() - 0.5) * T * 6)
	if base == null: return
	if _water < 0: _water = 1 if _near_water(base.x, base.y, 14) else 0
	var home := _player_home()
	var bpos := Vector2(base.x, base.y)
	for cat: String in ["building", "defense"]: _build(p, cat, hq, bpos, home)
	var army: Array[Ent] = []
	var harvesters := 0
	for e in S.entities:
		if not e.is_unit or e.owner != 1 or e.dead: continue
		if e.kind == "harvester": harvesters += 1
		elif not e.weapon.is_empty() or e.def.has("healer"): army.append(e)
	_train(p, harvesters)
	_super()
	_engineers()
	_garrison(bpos)
	_towers(army)
	_army(p, army, bpos, bpos.lerp(home, 0.22))
	# Shtab yo'q bo'lsa — Ko'chma shtab
	var vq: Player.Queue = p.queues.vehicle
	if hq == null and p.counts.has("factory") and not vq.list.has("mcv") and _find("mcv") == null:
		p.credits += vq.progress
		vq.list.push_front("mcv")
		vq.progress = 0
	_repair(p)

func _repair(p: Player) -> void:
	for e in S.entities:
		if e.owner == 1 and not e.is_unit and not e.dead and e.hp < e.max_hp * 0.6 and p.credits > 500: e.repairing = true

func _build(p: Player, cat: String, hq: Ent, base: Vector2, home: Vector2) -> void:
	var q: Player.Queue = p.queues[cat]
	var c := p.counts
	if q.ready:
		var kind := q.list[0]
		var def := cat == "defense"
		var at := base.lerp(home, 0.18) if def else base
		var spot := _find_spot(kind, floori(at.x / T), floori(at.y / T), home if def else Vector2.INF)
		if spot.x < 0 or Economy.place(S, 1, spot.x, spot.y, cat) == null:
			Economy.cancel(S, 1, kind)
			skip[kind] = S.time + 240
		return
	if not q.list.is_empty() or hq == null: return
	var next := ""
	if cat == "building" and p.power_used + 40 > p.power and c.get("power", 0) < 10: next = "power"
	else:
		var f := p.faction
		var names := {SUPER = ["orbital", "missile"][f], LAB = ["railgun", "vortex"][f], AA = ["ironshield", "flak"][f], SUPP = ["forcegen", "bazaar"][f]}
		for step in PLAN:
			var k: String = names.get(step[0], step[0])
			if Economy.cat_of(k) != cat or S.time < skip.get(k, 0): continue
			if (k == "shipyard" or k == "seafort") and _water == 0: continue
			if c.get(k, 0) < step[1] and Economy.blocked(S, 1, k) == "":
				next = k
				break
		if next == "" and p.credits > 2500:
			if cat == "defense" and c.get("turret", 0) + c.get("cannon", 0) < 12: next = "turret" if randf() < 0.5 else "cannon"
			elif cat == "building" and c.get("power", 0) < 10: next = "power"
	if next != "": Economy.enqueue(S, 1, next)

func _free_point() -> bool:
	return S.entities.any(func(e: Ent) -> bool: return e.def.has("point") and not e.def.has("hold") and e.owner == 2)

func _can(k: String) -> bool:
	return Economy.blocked(S, 1, k) == ""

func _train(p: Player, harvesters: int) -> void:
	var c := p.counts
	var vq: Player.Queue = p.queues.vehicle
	var iq: Player.Queue = p.queues.infantry
	if c.has("factory") and harvesters + vq.list.count("harvester") < mini(6, ceili(c.get("refinery", 0) * 1.5)): Economy.enqueue(S, 1, "harvester")
	# Qurilish navbatda bo'lsa, pulni binolar uchun saqlash
	var reserve := 0
	for cat: String in ["building", "defense"]:
		if not p.queues[cat].list.is_empty() and not p.queues[cat].ready: reserve = 1200
	var tech := c.has("tech")
	var f := p.faction
	if tech:
		for k: String in DB.units:
			if DB.units[k].get("colony", "") == p.colony and _find(k) == null and _can(k) and not p.queues[DB.units[k].cat].list.has(k): Economy.enqueue(S, 1, k)
	if c.has("barracks") and iq.list.size() < 2 and p.credits > 300 + reserve:
		var inf: Array[String] = ["rifle", "rifle", "rocket"]
		if f == 1: inf.append_array(["grenad", "grenad"])
		elif c.has("radar"): inf.append("sniper")
		var sig := "shadow" if f == 0 else "guard"
		if tech: inf.append_array([sig, "rifle" if f == 0 else "guard"])
		var medics := 0
		for e in S.entities: medics += 1 if e.kind == "medic" and e.owner == 1 and not e.dead else 0
		if tech and medics < 2 and _can("medic"): inf.append("medic")
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, 1, sig)
			made[sig] = true
		elif S.time > 120 and _find("engineer") == null and p.credits > (800 if _free_point() else 1200) and randf() < 0.25: Economy.enqueue(S, 1, "engineer")
		else: Economy.enqueue(S, 1, inf.pick_random())
	if c.has("factory") and vq.list.size() < 2 and p.credits > 800 + reserve:
		var opts: Array[String] = ["ltank", "ltank", "scout"]
		var sig := "laser" if f == 0 else "flame"
		if tech: opts.append_array(["htank", "htank", sig, sig])
		if c.has("radar"): opts.append("arty")
		for k: String in ["cryo", "rtruck"]:
			if tech and _can(k): opts.append_array([k, k])
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, 1, sig)
			made[sig] = true
		else: Economy.enqueue(S, 1, opts.pick_random())
	if c.has("airfield") and p.queues.air.list.is_empty() and p.credits > 1500 and randf() < 0.5:
		var planes: Array[String] = ["jet" if f == 0 else "bomber"]
		if _can("drone"): planes.append("drone")
		var k: String = planes.pick_random()
		Economy.enqueue(S, 1, k if tech and randf() < 0.5 and _can(k) else "heli")
	if c.has("shipyard") and p.queues.naval.list.is_empty() and p.credits > 1200 and randf() < 0.4:
		var ships: Array[String] = ["gunboat"]
		if c.has("radar"): ships.append("destroyer")
		if tech: ships.append("cruiser" if f == 0 else "sub")
		Economy.enqueue(S, 1, ships.pick_random())

## Superqurol: o'yinchining eng zich to'plamiga
func _super() -> void:
	for b in S.entities:
		if b.is_unit or b.owner != 1 or b.dead or not b.def.has("superweapon") or b.charge < b.def.superweapon.charge: continue
		var list: Array[Ent] = []
		for e in S.entities:
			if e.owner == 0 and not e.dead and (not e.is_unit or not e.weapon.is_empty()) and _known(e): list.append(e)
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
		if u.kind != "engineer" or u.owner != 1 or u.dead or u.order == "capture": continue
		var best: Ent = null
		var bd := 1e9
		for e in S.entities:
			if e.is_unit or e.dead or e.kind == "wall" or e.owner == 1: continue
			if e.def.has("hold"): continue
			var shop: bool = e.kind == "workshop" or e.def.has("point")
			if (e.owner == 2 and not shop) or (e.owner == 0 and not _known(e)): continue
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
		if u == null or u.dead or u.wave or b == null or b.owner == 1:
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
		if not b.def.has("hold") or b.owner == 1 or guards.values().has(b.id): continue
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
		if h.kind != "house" or h.dead or h.owner == 0 or h.garrison.size() >= h.gar_cap() or U.hyp(h.x - base.x, h.y - base.y) >= T * 26: continue
		var n := mini(2, h.gar_cap() - h.garrison.size())
		for u in S.entities:
			if n <= 0: break
			if u.infantry and u.owner == 1 and not u.dead and not u.weapon.is_empty() and not u.flag("big") and not u.wave and u.order == "idle":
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
		S.alert("Duşman hujumga ötdi!")

func _send(list: Array[Ent], t: Vector2) -> void:
	for u in list:
		u.wave = true
		S.order_move(u, t.x, t.y, true)

func _built(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == 1 and not e.dead and e.built >= 1: return e
	return null
