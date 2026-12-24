class_name Sim
extends RefCounted
## O'yin holati, harakat va asosiy qadam (js/game.js, js/entities.js). Renderdan mustaqil.
## Jang: combat.gd, iqtisod va qurilish: economy.gd, raqib: ai.gd.

const T := U.TILE

var seed_: int
var size: int
var faction: int
var difficulty: String
var relief := true
var mission := {}                       # {id, done, failed}: kampaniya; bo'sh — tezkor jang
var players: Array[Player] = []
var ai: AI
var rival: AI = null       # sinov: o'yinchi o'rnida o'ynaydigan ikkinchi AI
var projectiles: Array[Dictionary] = []
var effects: Array[Dictionary] = []     # {type, x, y, z, t, dur, r, ...}: faqat ko'rinish uchun
var strikes: Array[Dictionary] = []     # superqurol zarbalari
var ruins: Array[Dictionary] = []       # buzilgan ko'priklar
var events: Array[Dictionary] = []      # {type, text, x, y}: interfeys o'qib tozalaydi
var sounds: Array[Array] = []           # [nom, x, y]: ovoz qismi uchun
var explored := PackedByteArray()
var visible := PackedByteArray()         # o'yinchi ko'rayotgan kataklar
var visible_ai := PackedByteArray()      # raqib ko'rayotgan kataklar
var cover := PackedByteArray()           # o'rmon yonidagi kataklar: piyodaga himoya
var vis_ver := 0
var over := ""                          # "win" / "loss"
var shake := 0.0
var last_alert := -99.0
var _rep_t := 0.0
var _vis_t := 0.0
var _well_t := 0.0
var _win_t := 1.0
var W: int
var H: int
var terrain: PackedByteArray
var ore: PackedInt32Array
var height: PackedInt32Array
var ramp: PackedByteArray
var wells: PackedInt32Array
var starts: Array[Vector2i]
var rect: Rect2
var bridge_spots: Array[PackedInt32Array]
var bld := PackedInt32Array()
var brg := PackedByteArray()
var bld_ver := 0
var entities: Array[Ent] = []
var by_id := {}
var next_id := 1
var time := 0.0
var path: Pathfinder

func _init(p_seed: int, p_size: int, p_faction := 0, p_difficulty := "normal", colony := "", ai_colony := "", place := true, p_relief := true) -> void:
	seed_ = p_seed
	size = p_size
	faction = p_faction
	difficulty = p_difficulty
	DB.set_factions(faction)
	var mine := DB.colonies_of(faction)
	var theirs := DB.colonies_of(1 - faction)
	if not mine.has(colony): colony = mine[0]
	if not theirs.has(ai_colony): ai_colony = theirs[absi(seed_ * 7 + 3) % theirs.size()]
	players = [Player.new(0, difficulty, faction, colony), Player.new(1, difficulty, 1 - faction, ai_colony), Player.new(2, difficulty, 2, "")]
	ai = AI.new(self)
	relief = p_relief
	var m := MapGen.new(seed_, size, relief)
	W = m.W; H = m.H
	terrain = m.terrain; ore = m.ore; height = m.height; ramp = m.ramp
	wells = m.wells; starts = m.starts; rect = m.rect; bridge_spots = m.bridges
	bld.resize(W * H)
	brg.resize(W * H)
	explored.resize(W * H)
	visible.resize(W * H)
	visible_ai.resize(W * H)
	_make_cover()
	_make_rich()
	path = Pathfinder.new(self)
	if not place: return
	_place_start()
	if DB.buildings.has("derrick"): _fill_wells()
	_place_neutral()
	for t in bridge_spots: create_bridge(t)
	_place_points()
	compute_visibility()

## Kampaniya missiyasi (tekis xaritada, koloniyalar bobga bog'langan)
static func for_mission(m: Dictionary, p_difficulty: String) -> Sim:
	var f := Campaign.faction_of(m)
	var S := Sim.new(int(m.seed), int(m.size), f, p_difficulty, DB.colonies_of(f)[0], DB.colonies_of(1 - f)[0], false, false)
	Campaign.setup(S, m)
	S._place_neutral()
	S.compute_visibility()
	return S

# ---------- Saqlash ----------
const SAVE_V := 1
const SAVED: Array[String] = ["time", "next_id", "ore", "explored", "mission", "ruins", "strikes", "projectiles", "last_alert", "_rep_t", "_vis_t", "_well_t", "_win_t"]
static var _props := {}

static func _prop_names(o: Object, skip: Array) -> Array:
	var key: Variant = o.get_script()
	if not _props.has(key):
		_props[key] = o.get_property_list().filter(func(p: Dictionary) -> bool: return p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE).map(func(p: Dictionary) -> String: return p.name)
	return _props[key].filter(func(n: String) -> bool: return not n in skip)

static func _pack(o: Object, skip: Array = []) -> Dictionary:
	var d := {}
	for n: String in _prop_names(o, skip): d[n] = o.get(n)
	return d

## Saqlashda yo'q maydonlar standart qiymatida qoladi (eski saqlashlar buzilmaydi)
static func _unpack(o: Object, d: Dictionary, skip: Array = []) -> void:
	for n: String in _prop_names(o, skip): if d.has(n): _put(o, n, d[n])

static func _put(o: Object, n: String, v: Variant) -> void:
	if v is Array: o.get(n).assign(v)
	else: o.set(n, v)

## Obyektsiz lug'at. Ichida jonli massivlar bor: darhol faylga yozish kerak.
func serialize() -> Dictionary:
	var d := {v = SAVE_V, seed = seed_, size = size, faction = faction, difficulty = difficulty, relief = relief, ai = _pack(ai, ["S"])}
	for n in SAVED: d[n] = get(n)
	d.entities = entities.filter(func(e: Ent) -> bool: return not e.dead).map(func(e: Ent) -> Dictionary: return _pack(e, ["def", "weapon", "vis_key", "vis_list"]))
	d.players = players.map(func(p: Player) -> Dictionary:
		var q := _pack(p, ["queues"])
		q.queues = {}
		for c: String in p.queues: q.queues[c] = _pack(p.queues[c])
		return q)
	return d

static func restore(d: Dictionary) -> Sim:
	var S := Sim.new(int(d.seed), int(d.size), int(d.faction), d.difficulty, d.players[0].colony, d.players[1].colony, false, d.relief)
	for n in SAVED: if d.has(n): _put(S, n, d[n])
	_unpack(S.ai, d.ai, ["S"])
	for i in S.players.size():
		var p: Dictionary = d.players[i]
		_unpack(S.players[i], p, ["queues"])
		for c: String in p.queues: if S.players[i].queues.has(c): _unpack(S.players[i].queues[c], p.queues[c])
	for q: Dictionary in d.entities:
		if not DB.buildings.has(q.kind) and not DB.units.has(q.kind): continue
		var e := Ent.new()
		_unpack(e, q)
		e.def = DB.def_of(e.kind)
		e.weapon = e.def.get("weapon", {})
		S.entities.append(e)
		S.by_id[e.id] = e
		if not e.is_unit: S.mark_bld(e, e.id)
	S.compute_visibility()
	return S

func _place_start() -> void:
	for owner in 2:
		var s := starts[owner]
		create_building(owner, "hq", s.x - 1, s.y - 1)
		var dx := 1 if owner == 0 else -1
		var spots := [[3, 2], [3, 3], [2, 3], [4, 2], [2, 4]]
		var kinds := ["ltank", "rifle", "rifle", "rifle", "rocket"]
		for i in 5:
			var p := path.nearest_free(s.x + spots[i][0] * dx, s.y - spots[i][1] * dx, s.x, s.y, 5)
			if p.x >= 0: create_unit(owner, kinds[i], p.x * T + T / 2.0, p.y * T + T / 2.0)

## Neytral fuqaro binolari va Ustaxona (simmetrik juftlar)
func _place_neutral() -> void:
	var R := U.Rng.new(seed_ + 99)
	var want := 4 if size >= 64 else 2
	var placed := 0
	for tries in 80:
		if placed >= want: break
		var fx := 0.2 + R.next() * 0.6
		var fy := 0.35 + R.next() * 0.55
		var p := Vector2i(floori(fx * W), floori(fy * H))
		if not _pair_ok("house", p, 12): continue
		var floors := 1 + floori(R.next() * 3)
		create_building(2, "house", p.x, p.y).floors = floors
		create_building(2, "house", W - 2 - p.x, H - 2 - p.y).floors = floors
		placed += 2
	for tries in 80:
		var fx := 0.3 + R.next() * 0.15
		var fy := 0.4 + R.next() * 0.2
		var p := Vector2i(floori(fx * W), floori(fy * H))
		if not _pair_ok("workshop", p, 14): continue
		create_building(2, "workshop", p.x, p.y)
		create_building(2, "workshop", W - 2 - p.x, H - 2 - p.y)
		break

## Xarita nuqtalari (faqat Godot): Neft va Kuzatuv minoralari, simmetrik juftlar. Kampaniyada yo'q.
func _place_points() -> void:
	if not DB.buildings.has("derrick"): return   # sinovdagi JS balansi
	var R := U.Rng.new(seed_ + 177)
	var pairs := 2 if size >= 64 else 1
	for kind: String in ["derrick", "watchtower"]:
		var w := int(DB.buildings[kind].w)
		for n in pairs:
			var best := Vector2i(-1, -1)
			var bs := -1e9
			for tries in 150:
				var fx := 0.15 + R.next() * 0.7
				var p := Vector2i(floori(fx * W), floori((0.15 + R.next() * 0.7) * H))
				var sc := R.next() * 3
				if not _pair_ok(kind, p, 15) or not _point_open(p, w): continue
				# kuzatuv minorasi tepalikda va markazga yaqin bo'lgani ma'qul
				if kind == "watchtower": sc += height[p.y * W + p.x] * 4 - U.hyp(p.x - W / 2.0, p.y - H / 2.0) * 0.15
				if sc > bs:
					bs = sc
					best = p
			if best.x < 0: continue
			create_building(2, kind, best.x, best.y)
			create_building(2, kind, W - w - best.x, H - w - best.y)

## Atrofi ochiq, bazadan borib bo'ladi va boshqa nuqtaga yaqin emas
func _point_open(p: Vector2i, w: int) -> bool:
	var lab := path.regions(Pathfinder.LAND)
	var home := path.nearest_free(starts[0].x, starts[0].y + 3, starts[0].x, starts[0].y + 3, 6)
	for y in range(p.y - 1, p.y + w + 1):
		for x in range(p.x - 1, p.x + w + 1):
			if x < 0 or y < 0 or x >= W or y >= H: return false
			var i := y * W + x
			if ramp[i] or lab[i] != lab[home.y * W + home.x]: return false
	for e in entities:
		if not e.is_unit and e.def.get("point", false) and U.hyp(e.tx - p.x, e.ty - p.y) < 8: return false
	return true

## Xarita generatori (JS dagi kabi) simmetriya paytida ko'p konlarning rudasini o'chirib yuboradi:
## bo'sh konlar boshlang'ich ruda bilan to'ldiriladi. JS bilan bir xil xarita uchun map_gen.gd o'zgartirilmaydi.
func _fill_wells() -> void:
	for w in wells:
		var m := W * H - 1 - w
		if w > m: continue
		var cx := w % W
		var cy := w / W
		var r := 3.5 if _rich[w] else 3.0
		var tiles: Array[int] = []
		var full := false
		for y in range(maxi(0, cy - 4), mini(H, cy + 5)):
			for x in range(maxi(0, cx - 4), mini(W, cx + 5)):
				var i := y * W + x
				full = full or ore[i] > 0
				if U.hyp(x - cx, y - cy) <= r: tiles.append(i)
		if full: continue
		for i in tiles:
			var d := U.hyp(i % W - cx, i / W - cy)
			if U.hash2(i % W, i / W, 71) >= 1.1 - d / (r + 1): continue
			var v := U.jround((300 if _rich[w] else 200) + U.hash2(i % W, i / W, 72) * 150 - d * 25)
			for k: int in [i, W * H - 1 - i]: if terrain[k] < 2 and not ramp[k]: ore[k] = v

## Boy ruda: ikkala bazadan ham uzoq konlar. Yig'uvchi undan 1.5 baravar pul oladi
const RICH_BONUS := 0.5
var _rich := PackedByteArray()

func _make_rich() -> void:
	_rich.resize(W * H)
	for w in wells:
		var x := w % W
		var y := w / W
		if starts.any(func(s: Vector2i) -> bool: return U.hyp(s.x - x, s.y - y) < 14): continue
		for yy in range(maxi(0, y - 5), mini(H, y + 6)):
			for xx in range(maxi(0, x - 5), mini(W, x + 6)): _rich[yy * W + xx] = 1

func is_rich(i: int) -> bool:
	return _rich[i] == 1 and mission.is_empty()

func _pair_ok(kind: String, p: Vector2i, far: float) -> bool:
	var bw := int(DB.buildings[kind].w)
	var m := Vector2i(W - bw - p.x, H - bw - p.y)
	if absi(p.x - m.x) < 4 and absi(p.y - m.y) < 4: return false
	for s in starts:
		if U.hyp(s.x - p.x, s.y - p.y) < far or U.hyp(s.x - m.x, s.y - m.y) < far: return false
	return can_place(kind, p.x, p.y) and can_place(kind, m.x, m.y)

## Yer sharti: neytral (owner 2) binolar uchun o'z bazasiga yaqinlik talab qilinmaydi
func can_place(kind: String, tx: int, ty: int, owner := 2, near_base := false, ignore_unit := 0) -> bool:
	var d: Dictionary = DB.buildings[kind]
	var bw := int(d.w)
	var bh := int(d.h)
	var on_water: bool = d.get("naval", false)
	if tx < 0 or ty < 0 or tx + bw > W or ty + bh > H: return false
	var h0 := height[ty * W + tx]
	for y in range(ty, ty + bh):
		for x in range(tx, tx + bw):
			var i := y * W + x
			if bld[i] or ore[i] > 0: return false
			if (terrain[i] != U.Ter.WATER) if on_water else (terrain[i] >= 2): return false
			if owner == 0 and not explored[i]: return false
			if not on_water and (ramp[i] or height[i] != h0): return false
			if wells.has(i): return false
	if near_base and not _near_own_base(owner, tx, ty, bw, bh, 8 if on_water else 6 if d.get("wall", false) else 3): return false
	if d.get("coastal", false) and not _touches_water(tx, ty, bw, bh): return false
	var r := Rect2(tx * T, ty * T, bw * T, bh * T)
	for e in entities:
		if e.is_unit and not e.dead and e.id != ignore_unit and e.mode != Pathfinder.AIR and r.has_point(Vector2(e.x, e.y)): return false
	return true

func _near_own_base(owner: int, tx: int, ty: int, bw: int, bh: int, r: int) -> bool:
	for e in entities:
		if e.is_unit or e.dead or e.owner != owner or e.kind == "house" or e.kind == "wall" or e.kind == "workshop" or e.def.has("point"): continue
		if maxi(maxi(e.tx - tx - bw, tx - e.tx - e.w), maxi(e.ty - ty - bh, ty - e.ty - e.h)) <= r: return true
	return false

func _touches_water(tx: int, ty: int, bw: int, bh: int) -> bool:
	for y in range(maxi(0, ty - 1), mini(H, ty + bh + 1)):
		for x in range(maxi(0, tx - 1), mini(W, tx + bw + 1)):
			if terrain[y * W + x] == U.Ter.WATER: return true
	return false

func _add(e: Ent) -> void:
	e.id = next_id
	next_id += 1
	entities.append(e)
	by_id[e.id] = e

func create_building(owner: int, kind: String, tx: int, ty: int, instant := true) -> Ent:
	var e := Ent.new()
	e.def = DB.buildings[kind]
	e.kind = kind; e.owner = owner
	e.tx = tx; e.ty = ty
	e.w = int(e.def.w); e.h = int(e.def.h)
	e.x = (tx + e.w / 2.0) * T; e.y = (ty + e.h / 2.0) * T
	_common(e)
	e.tdir = -PI / 4 if owner == 0 else PI * 3 / 4
	e.built = 1.0 if instant else 0.0
	e.seen = owner == 0
	e.coast = _touches_water(tx, ty, e.w, e.h)
	_add(e)
	if kind != "bridge": mark_bld(e, e.id)
	return e

func _common(e: Ent) -> void:
	e.hp = e.def.hp
	e.max_hp = e.hp
	e.armor = e.def.armor
	e.sight = e.def.sight
	e.weapon = e.def.get("weapon", {})
	e.has_turret = e.def.get("turret", false)

## Katakni band qilish; ko'prik esa aksincha jarlik ustidan yo'l ochadi
func mark_bld(e: Ent, val: int) -> void:
	bld_ver += 1
	if e.kind == "bridge":
		for t in e.tiles: brg[t] = 1 if val else 0
		return
	for y in range(e.ty, e.ty + e.h):
		for x in range(e.tx, e.tx + e.w): bld[y * W + x] = val

func create_bridge(tiles: PackedInt32Array) -> Ent:
	var a := Vector2i(W, H)
	var b := Vector2i.ZERO
	for t in tiles:
		var p := Vector2i(t % W, t / W)
		a = a.min(p)
		b = b.max(p)
	var e := create_building(2, "bridge", a.x, a.y)
	e.w = b.x - a.x + 1; e.h = b.y - a.y + 1
	e.x = (e.tx + e.w / 2.0) * T; e.y = (e.ty + e.h / 2.0) * T
	e.tiles = tiles
	mark_bld(e, e.id)
	return e

func create_unit(owner: int, kind: String, x: float, y: float) -> Ent:
	var e := Ent.new()
	var d: Dictionary = DB.units[kind]
	e.is_unit = true
	e.def = d
	e.kind = kind; e.owner = owner
	e.x = x; e.y = y; e.lx = x; e.ly = y
	_common(e)
	e.radius = d.radius; e.speed = d.speed
	e.gx = x; e.gy = y
	e.cool = randf() * 0.5; e.scan_t = randf() * 0.5
	e.hs = "seek" if kind == "harvester" else ""
	e.plane = d.get("plane", false)
	e.ammo = int(d.get("ammo", 0))
	e.still_t = time
	if d.has("shield"): e.shield = d.shield.max
	e.infantry = d.get("infantry", false)
	e.naval = d.get("naval", false)
	e.mode = Pathfinder.AIR if d.get("air", false) else Pathfinder.WATER if e.naval else Pathfinder.LAND
	e.dir = -PI / 4 if owner == 0 else PI * 3 / 4
	e.tdir = e.dir
	e.anim = randf() * 10
	_add(e)
	return e

# ---------- Harakat ----------
func tile_of(x: float, y: float) -> int:
	return floori(y / T) * W + floori(x / T)

func set_path(u: Ent, px: float, py: float, avoid := PackedByteArray()) -> bool:
	var gx := clampi(floori(px / T), 0, W - 1)
	var gy := clampi(floori(py / T), 0, H - 1)
	u.pi = 0
	if u.mode == Pathfinder.AIR:
		if terrain[gy * W + gx] == U.Ter.EDGE:
			var n := path.nearest_free(gx, gy, gx, gy, 40, Pathfinder.AIR)
			if n.x >= 0:
				px = n.x * T + T / 2.0
				py = n.y * T + T / 2.0
		u.path = PackedVector2Array([Vector2(clampf(px, 4, W * T - 4), clampf(py, 4, H * T - 4))])
		return true
	var p: Variant = path.find(floori(u.x / T), floori(u.y / T), gx, gy, u.mode, not u.infantry and u.radius >= 11, avoid)
	if p == null:
		u.path = PackedVector2Array()
		return false
	var pts := PackedVector2Array()
	for i: int in p: pts.append(Vector2((i % W) * T + T / 2.0, (i / W) * T + T / 2.0))
	u.stuck_t = 0
	if pts.is_empty():
		# bo'sh yo'l: shu katakda turibdi yoki manzilga borib bo'lmaydi (u holda joyida qoladi)
		if tile_of(u.x, u.y) == gy * W + gx: pts.append(Vector2(px, py))
	elif tile_of(pts[-1].x, pts[-1].y) == gy * W + gx:
		pts[-1] = Vector2(px, py)   # oxirgi nuqta aniq maqsad
	u.path = path.smooth(Vector2(u.x, u.y), pts, 3.0 if u.infantry else u.radius * 0.6, u.mode)
	return true

## Yaqindagi to'xtab turgan birliklar egallagan kataklar
func _occupied(u: Ent) -> PackedByteArray:
	var m := PackedByteArray()
	m.resize(W * H)
	for v in entities:
		if not v.is_unit or v.dead or v == u or v.is_air() != u.is_air() or v.moving(): continue
		if absf(v.x - u.x) > T * 8 or absf(v.y - u.y) > T * 8: continue
		m[tile_of(v.x, v.y)] = 1
	return m

func speed_mult(u: Ent) -> float:
	if u.frozen_t > time: return 0.0
	var k := 1.0 - u.slow_k if u.slow_t > time else 1.0
	return k * 0.75 if u.mode == Pathfinder.LAND and ramp[tile_of(u.x, u.y)] else k

func _arrive(u: Ent) -> bool:
	u.path = PackedVector2Array()
	u.stuck_n = 0
	u.last = Vector2.INF
	u.best_d = INF
	return true

## true — manzilga yetdi
func move_along(u: Ent, dt: float) -> bool:
	if u.pi >= u.path.size(): return _arrive(u)
	var wp := u.path[u.pi]
	var dx := wp.x - u.x
	var dy := wp.y - u.y
	var dist := U.hyp(dx, dy)
	var ang := atan2(dy, dx) if dist > 0.001 else u.dir
	var full := (minf(u.speed, u.pace) if u.pace > 0 else u.speed) * speed_mult(u)
	var sp := full
	if u.infantry: u.dir = ang
	else:
		var diff := absf(U.ang_diff(u.dir, ang))
		u.dir = U.turn(u.dir, ang, 5 * dt)
		if diff > 1.3: sp *= 0.25
		if not u.has_turret or u.target == 0: u.tdir = U.turn(u.tdir, u.dir, 6 * dt)
	var step := sp * dt
	u.anim += dt * sp * 0.15
	# Tiqilib qolish: oldinga qarab turib ham deyarli siljimasa
	if u.last != Vector2.INF and u.mode != Pathfinder.AIR and sp >= full * 0.9:
		if U.hyp(u.x - u.last.x, u.y - u.last.y) < step * 0.3: u.stuck_t += dt
		else: u.stuck_t = maxf(0, u.stuck_t - dt * 0.5)
		if u.stuck_t > 1.1:
			var goal := u.path[-1]
			u.stuck_n += 1
			u.stuck_t = 0
			u.last = Vector2.INF
			if U.hyp(goal.x - u.x, goal.y - u.y) < T * (1.2 + u.stuck_n * 0.4): return _arrive(u)
			set_path(u, goal.x, goal.y, _occupied(u))
			return false
	# Olomon ichida nuqtaga aniq yetolmay tebranib turgan birlik yetib kelgan hisoblanadi
	if u.pi == u.path.size() - 1 and dist < T * 1.5:
		if dist < u.best_d - 0.5:
			u.best_d = dist
			u.best_t = 0
		else:
			u.best_t += dt
			if u.best_t > 1.1: return _arrive(u)
	else:
		u.best_d = INF
		u.best_t = 0
	u.last = Vector2(u.x, u.y)
	if u.mode != Pathfinder.AIR:
		var la := minf(dist, T * 0.8) / maxf(dist, 0.001)
		if bld[tile_of(wp.x, wp.y)] or bld[tile_of(u.x + dx * la, u.y + dy * la)]:
			set_path(u, u.path[-1].x, u.path[-1].y)
			return false
	if dist <= step:
		u.x = wp.x; u.y = wp.y
		u.pi += 1
		if u.pi >= u.path.size(): return _arrive(u)
	else:
		var nx := u.x + dx / dist * step
		var ny := u.y + dy / dist * step
		var here := tile_of(u.x, u.y)
		var next := tile_of(nx, ny)
		if u.mode != Pathfinder.AIR and next != here and path.passable(here, u.mode) and not (path.passable(next, u.mode) and path.step_ok(here, next, u.mode)):
			# jarlikdan ham sakramasin (yopiq pastlikka tushib qolmaydi)
			# itarilgan birlik burchakni kesib o'tmasin: katak markazidan qayta yo'l
			set_path(u, u.path[-1].x, u.path[-1].y)
			u.path.insert(0, Vector2((here % W) * T + T / 2.0, (here / W) * T + T / 2.0))
			return false
		u.x = nx
		u.y = ny
	return false

func order_move(u: Ent, px: float, py: float, attack := false) -> void:
	u.target = 0
	u.tries = 0
	u.stuck_n = 0
	if u.kind == "harvester": u.hs = "idle"
	u.order = "amove" if attack else "move"
	u.ox = px; u.oy = py
	u.pace = 0
	set_path(u, px, py)

func order_attack(u: Ent, t: Ent) -> void:
	if u.weapon.is_empty() or not Combat.can_hit(u.weapon, t):
		order_move(u, t.x, t.y)
		return
	u.order = "attack"
	u.otarget = t.id
	u.target = t.id
	u.clear_path()
	u.repath_t = 0

func order_stop(u: Ent) -> void:
	u.queue.clear()
	u.patrol = false
	go_idle(u)
	if u.kind == "harvester": u.hs = "idle"

func go_idle(u: Ent) -> void:
	u.order = "idle"
	u.target = 0
	u.gx = u.x; u.gy = u.y
	_arrive(u)

## Muhandis: binoni egallash yoki ta'mirlash; piyoda: binoga kirish
func order_enter(u: Ent, b: Ent) -> void:
	u.order = "capture" if u.flag("engineer") else "enter"
	u.otarget = b.id
	u.target = 0
	u.clear_path()
	u.repath_t = 0

func order_harvest(u: Ent, tile: int) -> void:
	u.order = "idle"
	u.pref_tile = tile
	u.hs = "seek"
	u.clear_path()

func order_return(u: Ent, ref: Ent) -> void:
	u.order = "idle"
	u.ref_id = ref.id
	u.hs = "return"
	u.clear_path()

# ---------- Buyruqlar navbati ----------
## O'yinchi buyrug'i. append: navbat oxiriga (Shift), aks holda avvalgilari bekor bo'ladi
func give(u: Ent, q: Dictionary, append := false) -> void:
	if append and not u.patrol and (u.order != "idle" or not u.queue.is_empty()):
		if u.queue.size() < 20: u.queue.append(q)
		return
	u.queue.clear()
	u.patrol = false
	_execute(u, q)

## Birlik bo'shaganda chaqiriladi (Combat.update_unit)
func next_order(u: Ent) -> void:
	while not u.queue.is_empty():
		var q: Dictionary = u.queue.pop_front()
		if u.patrol: u.queue.append(q)
		if _execute(u, q): return

## false: nishon yo'qolgan, navbatdagi buyruqqa o'tiladi
func _execute(u: Ent, q: Dictionary) -> bool:
	if q.type == "move" or q.type == "amove":
		order_move(u, q.x, q.y, q.type == "amove")
		u.pace = q.get("pace", 0.0)
		return true
	if q.type == "harvest":
		u.queue.clear()   # yig'uvchi bundan keyin o'zi ishlayveradi
		order_harvest(u, q.target)
		return true
	var t := get_ent(q.target)
	if t == null or t.dead: return false
	match q.type:
		"attack": order_attack(u, t)
		"enter": order_enter(u, t)
		"return":
			u.queue.clear()
			order_return(u, t)
	return true

## Birlik navbatdagi buyruqlardan keyin turadigan joy
func _last_pos(u: Ent) -> Vector2:
	for i in range(u.queue.size() - 1, -1, -1): if u.queue[i].has("x"): return Vector2(u.queue[i].x, u.queue[i].y)
	return Vector2(u.ox, u.oy) if u.order == "move" or u.order == "amove" else Vector2(u.x, u.y)

## Guruh buyrug'i: yurish yo'nalishiga qaragan saf (texnika oldinda, piyoda ortida, uzoqqa otadigan va qurolsizlar orqada).
## march: hamma bir vaqtda yetib boradigan tezlikda yuradi. patrol: hozirgi joy bilan nuqta orasida aylanma qo'riqlash.
func order_group(units: Array[Ent], wx: float, wy: float, attack := false, append := false, patrol := false, march := true) -> void:
	for mode: int in [Pathfinder.LAND, Pathfinder.WATER, Pathfinder.AIR]:
		var list := units.filter(func(u: Ent) -> bool: return u.mode == mode)
		if not list.is_empty(): _order_formation(list, Vector2(wx, wy), attack, append, patrol, march)

static func _role(u: Ent) -> int:
	if u.weapon.is_empty(): return 3
	return 2 if u.weapon.range >= 7 else 1 if u.infantry else 0

func _order_formation(units: Array[Ent], goal: Vector2, attack: bool, append: bool, patrol: bool, march: bool) -> void:
	var n := units.size()
	var from := {}
	var center := Vector2.ZERO
	for u in units:
		from[u] = _last_pos(u) if append else Vector2(u.x, u.y)
		center += from[u] / n
	var fwd := (goal - center).normalized()
	if fwd == Vector2.ZERO: fwd = Vector2.RIGHT
	var lat := fwd.orthogonal()
	var sorted := units.duplicate()
	sorted.sort_custom(func(a: Ent, b: Ent) -> bool:
		var ra := _role(a)
		var rb := _role(b)
		return a.id < b.id if ra == rb else ra < rb)
	var cols := ceili(sqrt(n))
	var rows := ceili(float(n) / cols)
	var slot := {}
	for r in rows:
		var row := sorted.slice(r * cols, (r + 1) * cols)
		# qatorda yonma-yon tartib saqlanadi: yo'llar kesishmaydi
		row.sort_custom(func(a: Ent, b: Ent) -> bool: return from[a].dot(lat) < from[b].dot(lat))
		for i in row.size():
			slot[row[i]] = goal + (fwd * ((rows - 1) / 2.0 - r) + lat * (i - (row.size() - 1) / 2.0)) * T * 0.9
	var orders := {}
	for u in units:
		var q := {type = "amove" if attack or patrol else "move", x = slot[u].x, y = slot[u].y, pace = 0.0}
		orders[u] = q
		if not patrol: give(u, q, append)
		elif append and u.patrol: u.queue.append(q)
		else:
			u.queue.assign([q, {type = "amove", x = u.x, y = u.y, pace = 0.0}])
			u.patrol = true
			next_order(u)
	if not march or n < 2: return
	# Eng kech yetadigan jangovar birlikning vaqti hammaga umumiy; qurolsizlar safni sekinlashtirmaydi
	var dist := {}
	var time_ := 0.0
	for u in units:
		var d: float = from[u].distance_to(slot[u])
		if not u.moving() or (not u.queue.is_empty() and is_same(orders[u], u.queue.back())): pass
		else:
			d = 0
			var p := Vector2(u.x, u.y)
			for w in u.path:
				d += p.distance_to(w)
				p = w
		dist[u] = d
		if not u.weapon.is_empty(): time_ = maxf(time_, d / u.speed)
	if time_ <= 0: return
	for u in units:
		var pc := clampf(dist[u] / time_, u.speed * 0.3, u.speed)
		orders[u].pace = pc
		if u.queue.is_empty() or patrol: u.pace = pc if not append else u.pace

func _try_shift(u: Ent, dx: float, dy: float) -> void:
	var nx := u.x + dx
	var ny := u.y + dy
	if nx < 0 or ny < 0 or nx >= W * T or ny >= H * T: return
	var ni := tile_of(nx, ny)
	if not path.passable(ni, u.mode): return
	var ci := tile_of(u.x, u.y)
	if ci != ni and not path.step_ok(ci, ni, u.mode): return
	u.x = nx; u.y = ny

func _near_goal(m: Ent) -> bool:
	return m.moving() and U.hyp(m.path[-1].x - m.x, m.path[-1].y - m.y) < T * 2.5

## Birliklar bir-birining ustiga chiqmaydi
func separate() -> void:
	var grid := {}
	var units: Array[Ent] = []
	for e in entities:
		if not e.is_unit or e.dead: continue
		units.append(e)
		var k := Vector2i(int(e.x / 48), int(e.y / 48))
		if grid.has(k): grid[k].append(e)
		else: grid[k] = [e]
	for u in units:
		var c := Vector2i(int(u.x / 48), int(u.y / 48))
		for oy in range(-1, 2):
			for ox in range(-1, 2):
				var cell: Variant = grid.get(c + Vector2i(ox, oy))
				if cell == null: continue
				for v: Ent in cell:
					if v.id > u.id and v.mode == u.mode: _separate_pair(u, v)

func _separate_pair(u: Ent, v: Ent) -> void:
	var dx := v.x - u.x
	var dy := v.y - u.y
	var d := U.hyp(dx, dy)
	var sum := u.radius + v.radius
	var min_d := sum * 0.8
	if d >= min_d: return
	if d < 0.01:
		dx = randf() - 0.5
		dy = randf() - 0.5
		d = maxf(0.001, U.hyp(dx, dy))
	var push := min_d - d
	var nx := dx / d
	var ny := dy / d
	var mu := u.moving()
	var mv := v.moving()
	if mu != mv and not (u.owner == v.owner and _near_goal(u if mu else v)):
		# faqat harakatdagisi chetga suriladi va yon tomonga sirpanib aylanib o'tadi
		var m := u if mu else v
		var sgn := -1.0 if mu else 1.0
		var px := nx * sgn
		var py := ny * sgn
		var wp := m.path[mini(m.pi, m.path.size() - 1)]
		var hd := (wp - Vector2(m.x, m.y)).normalized()
		var sx := -hd.y
		var sy := hd.x
		if sx * px + sy * py < 0:
			sx = -sx
			sy = -sy
		var slide := push * 0.9 if -(px * hd.x + py * hd.y) > 0.3 else 0.0
		_try_shift(m, px * push + sx * slide, py * push + sy * slide)
		return
	var k := (0.5 if mu else 0.25) * 2 / sum
	_try_shift(u, -nx * push * v.radius * k, -ny * push * v.radius * k)
	_try_shift(v, nx * push * u.radius * k, ny * push * u.radius * k)

# ---------- Umumiy yordamchilar ----------
static func is_enemy(a: int, b: int) -> bool:
	return a != b and a != 2 and b != 2

func get_ent(id: int) -> Ent:
	return by_id.get(id) if id else null

func fx(type: String, x: float, y: float, dur: float, r := 0.0, z := 0.0, t := 0.0) -> Dictionary:
	var f := {type = type, x = x, y = y, z = z, t = t, dur = dur, r = r}
	effects.append(f)
	return f

func sound(n: String, x := INF, y := INF) -> void:
	sounds.append([n, x, y])

func alert(text: String, x := INF, y := INF) -> void:
	events.append({type = "alert", text = text, x = x, y = y})

func notify(type: String, text: String) -> void:
	events.append({type = type, text = text})

# ---------- Joy: balandlik va o'rmon ----------
const HIGH_RANGE := 1.0     # tepadan pastga: +katak masofa
const HIGH_DMG := 1.15
const HIGH_SIGHT := 1       # tepalikda ko'rish +katak
const NEAR_SIGHT := 2.5     # shu masofada balandlik ko'rishga xalaqit bermaydi
const COVER_MULT := 0.75

func _make_cover() -> void:
	cover.resize(W * H)
	for i in W * H:
		if terrain[i] != U.Ter.TREE: continue
		var x := i % W
		var y := i / W
		for yy in range(maxi(0, y - 1), mini(H, y + 2)):
			for xx in range(maxi(0, x - 1), mini(W, x + 2)):
				if terrain[yy * W + xx] < 2: cover[yy * W + xx] = 1

## Obyekt turgan balandlik. Kemalar suvda past tursa ham qirg'oqni ko'radi
func level(e: Ent) -> int:
	var i := tile_of(e.x, e.y)
	return maxi(0, height[i]) if e.naval or e.flag("naval") else height[i]

## a tepada, b pastda (havodagilarga tegishli emas)
func above(a: Ent, b: Ent) -> bool:
	return relief and not a.is_air() and not b.is_air() and level(a) > level(b)

func in_cover(e: Ent) -> bool:
	return e.infantry and not e.is_air() and cover[tile_of(e.x, e.y)] == 1

## Nishonga olish mumkinmi: ko'rinib turgan (yoki tepadan otib o'zini fosh qilgan) dushman
func spots(viewer: int, e: Ent) -> bool:
	if viewer != 1 or e.owner == 1: return seen_by(viewer, e)
	if e.cloaked and not e.rev[1]: return false
	if not e.is_unit: return ai.seen.has(e.id) or e.owner == 2
	return visible_ai[tile_of(e.x, e.y)] == 1 or e.spot[1] > time

func visible_to_player(e: Ent) -> bool:
	if e.owner == 0: return true
	if not e.is_unit: return e.seen
	if e.cloaked and not e.rev[0]: return false
	return visible[tile_of(e.x, e.y)] == 1 or e.spot[0] > time

func seen_by(viewer: int, e: Ent) -> bool:
	if viewer == 0: return visible_to_player(e)
	return not (e.cloaked and e.owner != viewer and not (viewer < 2 and e.rev[viewer]))

# ---------- Ko'rinish (tuman) ----------
func map_revealed(owner := 0) -> bool:
	if players[owner].low_power: return false
	for e in entities:
		if not e.is_unit and e.owner == owner and not e.dead and e.built >= 1 and e.def.get("revealMap", false): return true
	return false

## Obyekt ko'radigan kataklar. Pastdan tepalik ustini faqat yonida turib ko'rish mumkin; havodan hammasi ko'rinadi.
## Ro'yxat obyekt boshqa katakka o'tgandagina qayta hisoblanadi.
func _view_tiles(e: Ent) -> PackedInt32Array:
	var cx := floori(e.x / T)
	var cy := floori(e.y / T)
	var key := (cy * W + cx) * 2 + (1 if e.landed else 0)
	if e.vis_key == key: return e.vis_list
	e.vis_key = key
	var out := PackedInt32Array()
	var flat := not relief or (e.is_unit and e.mode == Pathfinder.AIR)
	var lv := 99 if flat else level(e) + (1 if ramp[cy * W + cx] else 0)
	var r := int(e.sight) + (HIGH_SIGHT if not flat and lv > 0 else 0)
	for y in range(maxi(0, cy - r), mini(H - 1, cy + r) + 1):
		var hw := int(sqrt(r * r - (y - cy) * (y - cy)))
		for x in range(maxi(0, cx - hw), mini(W - 1, cx + hw) + 1):
			var i := y * W + x
			if height[i] <= lv or U.hyp(x - cx, y - cy) <= NEAR_SIGHT + e.w / 2.0: out.append(i)
	e.vis_list = out
	if e.owner == 0: for i in out: explored[i] = 1
	return out

func compute_visibility() -> void:
	vis_ver += 1
	_see(0, visible)
	_see(1, visible_ai)
	var all := map_revealed()
	if all: explored.fill(1)
	for e in entities:
		if e.is_unit or e.dead: continue
		if not e.seen: e.seen = all or _any_visible(e, visible)
		if e.owner == 0 and not ai.seen.has(e.id) and _any_visible(e, visible_ai): ai.seen[e.id] = true

func _see(owner: int, vis: PackedByteArray) -> void:
	if map_revealed(owner):
		vis.fill(1)
		return
	vis.fill(0)
	for e in entities:
		if e.owner == owner and not e.dead: for i in _view_tiles(e): vis[i] = 1

func _any_visible(e: Ent, vis: PackedByteArray) -> bool:
	for y in range(e.ty, e.ty + e.h):
		for x in range(e.tx, e.tx + e.w): if vis[y * W + x]: return true
	return false

func _alive(owner: int) -> bool:
	for e in entities:
		if e.dead or e.owner != owner: continue
		if e.kind == "mcv" or (not e.is_unit and e.kind != "house" and e.kind != "wall" and not e.def.has("point")): return true
	return false

# ---------- Simulyatsiya qadami ----------
func step(dt: float) -> void:
	time += dt
	Economy.count_and_power(self)
	Economy.production(self, 0, dt)
	Economy.production(self, 1, dt)
	ai.update(dt)
	if rival: rival.update(dt)
	for e in entities:
		if e.dead: continue
		if e.is_unit:
			e.lx = e.x; e.ly = e.y
			Combat.update_unit(self, e, dt)
		else: Combat.update_building(self, e, dt)
	separate()
	_rep_t -= dt
	if _rep_t <= 0:
		_rep_t = 1
		Economy.field_repair(self)
	Combat.update_projectiles(self, dt)
	Combat.update_strikes(self, dt)
	if not ruins.is_empty(): Combat.update_ruins(self, dt)
	_building_fx(dt)
	_cleanup(dt)
	_vis_t -= dt
	if _vis_t <= 0:
		_vis_t = 0.2
		compute_visibility()
	_well_t -= dt
	if _well_t <= 0:
		_well_t = 3
		Economy.regrow(self)
	_win_t -= dt
	if _win_t <= 0 and over == "":
		_win_t = 1
		if not mission.is_empty(): over = Campaign.check(self)
		elif not _alive(1): over = "win"
		elif not _alive(0): over = "loss"

func _building_fx(dt: float) -> void:
	for e in entities:
		if e.is_unit or e.dead: continue
		var f := e.hp / e.max_hp
		if f < 0.5 and randf() < (0.6 - f) * dt * 8:
			fx("smoke", (e.tx + randf() * e.w) * T, (e.ty + randf() * e.h) * T, 1.6, 6, 14)
		if f < 0.3 and e.built >= 1 and randf() < dt * 4:
			fx("fire", (e.tx + 0.2 + randf() * (e.w - 0.4)) * T, (e.ty + 0.2 + randf() * (e.h - 0.4)) * T, 0.9, 7, 8)
		if e.kind == "power" and e.built >= 1 and randf() < dt * 2:
			var left := randf() < 0.5
			fx("smoke", e.tx * T + 18.0 if left else (e.tx + e.w) * T - 18.0, e.ty * T + (18.0 if left else 20.0), 2, 5, 36).light = true

func _cleanup(dt: float) -> void:
	var fx_dead := false
	for f in effects:
		f.t += dt
		fx_dead = fx_dead or f.t >= f.dur
	if fx_dead: effects = effects.filter(func(f: Dictionary) -> bool: return f.t < f.dur)
	var any := false
	for e in entities:
		if e.dead:
			by_id.erase(e.id)
			any = true
	if any: entities = entities.filter(func(e: Ent) -> bool: return not e.dead)

func score() -> int:
	var s := players[0].stats
	var v: float = s.units_killed * 10 + s.buildings_destroyed * 50 + s.harvested / 20 + s.buildings_built * 5 - s.units_lost * 3
	if over == "win": v += 1000 + maxf(0, 1800 - time)
	return maxi(0, roundi(v * {easy = 1.0, normal = 1.5, hard = 2.2}[difficulty]))

## Sim <-> Pathfinder/AI halqasini uzadi (RefCounted o'zi tozalanmaydi)
func close() -> void:
	path.S = null
	ai.S = null
	if rival: rival.S = null
