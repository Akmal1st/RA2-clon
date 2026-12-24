class_name Sim
extends RefCounted
## O'yin holati va simulyatsiya (js/game.js, js/entities.js). Renderdan mustaqil.
## 1-bosqich: xarita, boshlang'ich joylashuv, harakat. Iqtisod, jang va AI keyingi bosqichda.

const T := U.TILE

var seed_: int
var size: int
var faction: int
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

func _init(p_seed: int, p_size: int, p_faction := 0) -> void:
	seed_ = p_seed
	size = p_size
	faction = p_faction
	DB.set_factions(faction)
	var m := MapGen.new(seed_, size)
	W = m.W; H = m.H
	terrain = m.terrain; ore = m.ore; height = m.height; ramp = m.ramp
	wells = m.wells; starts = m.starts; rect = m.rect; bridge_spots = m.bridges
	bld.resize(W * H)
	brg.resize(W * H)
	path = Pathfinder.new(self)
	_place_start()
	_place_neutral()
	for t in bridge_spots: create_bridge(t)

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

func _pair_ok(kind: String, p: Vector2i, far: float) -> bool:
	var m := Vector2i(W - 2 - p.x, H - 2 - p.y)
	if absi(p.x - m.x) < 4 and absi(p.y - m.y) < 4: return false
	for s in starts:
		if U.hyp(s.x - p.x, s.y - p.y) < far or U.hyp(s.x - m.x, s.y - m.y) < far: return false
	return can_place(kind, p.x, p.y) and can_place(kind, m.x, m.y)

## Yer sharti (o'z binolariga yaqinlik sharti qurilish bilan birga 2-bosqichda qo'shiladi)
func can_place(kind: String, tx: int, ty: int) -> bool:
	var d: Dictionary = DB.buildings[kind]
	var bw := int(d.w)
	var bh := int(d.h)
	var naval: bool = d.get("naval", false)
	if tx < 0 or ty < 0 or tx + bw > W or ty + bh > H: return false
	for y in range(ty, ty + bh):
		for x in range(tx, tx + bw):
			var i := y * W + x
			if bld[i] or ore[i] > 0 or wells.has(i): return false
			if (terrain[i] != U.Ter.WATER) if naval else (terrain[i] >= 2): return false
			if not naval and (ramp[i] or height[i] != height[ty * W + tx]): return false
	for e in entities:
		if not e.is_unit or e.is_air(): continue
		if Rect2i(tx, ty, bw, bh).has_point(Vector2i(floori(e.x / T), floori(e.y / T))): return false
	return true

func _add(e: Ent) -> void:
	e.id = next_id
	next_id += 1
	entities.append(e)
	by_id[e.id] = e

func create_building(owner: int, kind: String, tx: int, ty: int) -> Ent:
	var e := Ent.new()
	e.def = DB.buildings[kind]
	e.kind = kind; e.owner = owner
	e.tx = tx; e.ty = ty
	e.w = int(e.def.w); e.h = int(e.def.h)
	e.x = (tx + e.w / 2.0) * T; e.y = (ty + e.h / 2.0) * T
	e.hp = e.def.hp
	e.tdir = -PI / 4 if owner == 0 else PI * 3 / 4
	_add(e)
	if kind != "bridge":
		for y in range(ty, ty + e.h):
			for x in range(tx, tx + e.w): bld[y * W + x] = e.id
	bld_ver += 1
	return e

func create_bridge(tiles: PackedInt32Array) -> Ent:
	var a := Vector2i(W, H)
	var b := Vector2i.ZERO
	for t in tiles:
		var p := Vector2i(t % W, t / W)
		a = a.min(p)
		b = b.max(p)
		brg[t] = 1
	var e := create_building(2, "bridge", a.x, a.y)
	e.w = b.x - a.x + 1; e.h = b.y - a.y + 1
	e.x = (e.tx + e.w / 2.0) * T; e.y = (e.ty + e.h / 2.0) * T
	e.tiles = tiles
	return e

func create_unit(owner: int, kind: String, x: float, y: float) -> Ent:
	var e := Ent.new()
	var d: Dictionary = DB.units[kind]
	e.is_unit = true
	e.def = d
	e.kind = kind; e.owner = owner
	e.x = x; e.y = y; e.lx = x; e.ly = y
	e.hp = d.hp; e.radius = d.radius; e.speed = d.speed
	e.infantry = d.get("infantry", false)
	e.naval = d.get("naval", false)
	e.has_turret = d.get("turret", false)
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
		if path.passable(gy * W + gx, u.mode): pts.append(Vector2(px, py))
	elif tile_of(pts[-1].x, pts[-1].y) == gy * W + gx:
		pts[-1] = Vector2(px, py)   # oxirgi nuqta aniq maqsad
	u.path = path.smooth(Vector2(u.x, u.y), pts, 3.0 if u.infantry else u.radius * 0.6, u.mode)
	return true

## Yaqindagi to'xtab turgan birliklar egallagan kataklar
func _occupied(u: Ent) -> PackedByteArray:
	var m := PackedByteArray()
	m.resize(W * H)
	for v in entities:
		if not v.is_unit or v == u or v.is_air() != u.is_air() or v.moving(): continue
		if absf(v.x - u.x) > T * 8 or absf(v.y - u.y) > T * 8: continue
		m[tile_of(v.x, v.y)] = 1
	return m

func speed_mult(u: Ent) -> float:
	return 0.75 if u.mode == Pathfinder.LAND and ramp[tile_of(u.x, u.y)] else 1.0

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
	var full := u.speed * speed_mult(u)
	var sp := full
	if u.infantry: u.dir = ang
	else:
		var diff := absf(U.ang_diff(u.dir, ang))
		u.dir = U.turn(u.dir, ang, 5 * dt)
		if diff > 1.3: sp *= 0.25
		u.tdir = U.turn(u.tdir, u.dir, 6 * dt)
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
		if u.mode != Pathfinder.AIR and tile_of(nx, ny) != here and not path.passable(tile_of(nx, ny), u.mode) and path.passable(here, u.mode):
			# itarilgan birlik burchakni kesib o'tmasin: katak markazidan qayta yo'l
			set_path(u, u.path[-1].x, u.path[-1].y)
			u.path.insert(0, Vector2((here % W) * T + T / 2.0, (here / W) * T + T / 2.0))
			return false
		u.x = nx
		u.y = ny
	return false

func order_move(u: Ent, px: float, py: float) -> void:
	u.order = "move"
	u.stuck_n = 0
	set_path(u, px, py)

func order_stop(u: Ent) -> void:
	u.order = "idle"
	_arrive(u)

## Guruh buyrug'i: maqsad atrofida kvadrat saf
func order_group(units: Array[Ent], wx: float, wy: float) -> void:
	var n := units.size()
	if n == 0: return
	var cols := ceili(sqrt(n))
	var rows := ceili(float(n) / cols)
	var sorted := units.duplicate()
	sorted.sort_custom(func(a: Ent, b: Ent) -> bool: return U.hyp(a.x - wx, a.y - wy) < U.hyp(b.x - wx, b.y - wy))
	for i in n:
		order_move(sorted[i], wx + (i % cols - (cols - 1) / 2.0) * T * 0.9, wy + (i / cols - (rows - 1) / 2.0) * T * 0.9)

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
		if not e.is_unit: continue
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

func step(dt: float) -> void:
	time += dt
	for e in entities:
		if not e.is_unit: continue
		e.lx = e.x; e.ly = e.y
		if e.moving() and move_along(e, dt): e.order = "idle"
	separate()

## Sim <-> Pathfinder halqasini uzadi (RefCounted o'zi tozalanmaydi)
func close() -> void:
	path.S = null
