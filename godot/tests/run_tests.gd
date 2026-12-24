extends Node
## Oynasiz sinov: godot --headless --path godot res://tests/tests.tscn
## JS etalonlari (golden.json) bilan solishtiradi va harakat simulyatsiyasini tekshiradi.

var fails := 0

func ok(c: bool, msg: String) -> void:
	if not c:
		fails += 1
		print("  XATO: ", msg)

func h(a: Variant) -> int:
	var r := 7
	for v: int in a: r = (r * 31 + v + 5) % 2147483647
	return r

func _ready() -> void:
	var g: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden.json"))
	var R := U.Rng.new(42)
	for v: float in g.rng: ok(absf(R.next() - v) < 1e-12, "rng")
	for v: Array in g.hash: ok(absf(U.hash2(int(v[0]), int(v[1]), int(v[2])) - v[3]) < 1e-12, "hash")
	for m: Dictionary in g.maps: _test_map(m)
	_test_move()
	_test_sprites()
	print("NATIJA: ", "hammasi o'tdi" if fails == 0 else "%d ta xato" % fails)
	get_tree().quit(1 if fails else 0)

func _test_map(m: Dictionary) -> void:
	var t0 := Time.get_ticks_msec()
	var S := Sim.new(int(m.seed), int(m.size))
	var t1 := Time.get_ticks_msec()
	var name_ := "seed %d, %d: " % [m.seed, m.size]
	ok(S.W == int(m.W), name_ + "o'lcham")
	for k: String in ["terrain", "ore", "height", "ramp"]: ok(h(S.get(k)) == int(m[k]), name_ + k)
	ok(Array(S.wells) == m.wells.map(func(v: float) -> int: return int(v)), name_ + "quduqlar")
	ok(S.bridge_spots.size() == m.bridges.size(), name_ + "ko'priklar soni")
	ok(S.entities.size() == m.ents.size(), name_ + "obyektlar soni %d / %d" % [S.entities.size(), m.ents.size()])
	for i in mini(S.entities.size(), m.ents.size()):
		var e := S.entities[i]
		var q: Array = m.ents[i]
		ok(e.kind == q[0] and e.owner == int(q[1]) and is_equal_approx(e.x, q[2]) and is_equal_approx(e.y, q[3]) and e.floors == int(q[4]), name_ + "obyekt " + str(q))
	var bad := 0
	var t2 := Time.get_ticks_msec()
	for k in m.paths.size():
		var q: Array = m.paths[k]
		var a := int(q[0])
		var b := int(q[1])
		var f: Variant = S.path.find(a % S.W, a / S.W, b % S.W, b / S.W, Pathfinder.LAND, k % 2 == 1)
		if (f.size() if f != null else -1) != int(q[2]) or (h(f) if f != null else 0) != int(q[3]): bad += 1
	ok(bad == 0, name_ + "%d / %d yo'l JS dan farq qiladi" % [bad, m.paths.size()])
	S.close()
	print(name_, "yaratish %d ms, yo'l o'rtacha %.1f ms" % [t1 - t0, float(Time.get_ticks_msec() - t2) / m.paths.size()])

func _test_move() -> void:
	var S := Sim.new(12345, 64)
	var goal := S.starts[1]
	var units: Array[Ent] = []
	for i in 40:
		var p := S.path.nearest_free(S.starts[0].x + i % 7 - 3, S.starts[0].y + i / 7 + 3, S.starts[0].x, S.starts[0].y)
		units.append(S.create_unit(0, ["rifle", "htank", "scout", "harvester"][i % 4], p.x * 32 + 16, p.y * 32 + 16))
	S.order_group(units, goal.x * 32 - 160, goal.y * 32 + 160)
	var t0 := Time.get_ticks_usec()
	var worst := 0
	var illegal := 0
	var n := 0
	for i in 30 * 150:
		var t := Time.get_ticks_usec()
		S.step(U.TICK)
		n += 1
		worst = maxi(worst, Time.get_ticks_usec() - t)
		var busy := false
		for u in units:
			if not S.path.passable(S.tile_of(u.x, u.y), u.mode): illegal += 1
			busy = busy or u.moving()
		if not busy: break
	var arrived := 0
	var still := units.filter(func(u: Ent) -> bool: return u.moving())
	for u: Ent in still: print("  hali yurmoqda: ", u.kind, " ", Vector2(u.x, u.y), " -> ", u.path, " pi=", u.pi, " stuck=", u.stuck_t, " n=", u.stuck_n)
	ok(still.is_empty(), "%d birlik to'xtamadi" % still.size())
	for u in units:
		if U.hyp(u.x - goal.x * 32 + 160, u.y - goal.y * 32 - 160) < 32 * 8: arrived += 1
	ok(arrived == units.size(), "yetib borgan birliklar %d / %d" % [arrived, units.size()])
	ok(illegal == 0, "%d marta o'tib bo'lmaydigan katakda" % illegal)
	S.close()
	print("harakat: 40 birlik, %.0f s o'yin vaqti, qadam o'rtacha %.2f ms, eng yomoni %.1f ms" % [S.time, (Time.get_ticks_usec() - t0) / 1000.0 / n, worst / 1000.0])

func _test_sprites() -> void:
	for kind: String in DB.units:
		var e := Ent.new()
		e.is_unit = true; e.kind = kind; e.def = DB.units[kind]; e.infantry = e.def.get("infantry", false)
		for owner in 2:
			e.owner = owner
			ok(Sprites.has(Sprites.unit_key(e, 0.0)), "sprite yo'q: " + Sprites.unit_key(e, 0.0))
	for kind: String in DB.buildings:
		if kind == "bridge": continue
		var k := kind if kind != "wall" else "wall0"
		ok(Sprites.has("b|%s|0|5|0|0|0" % k), "bino sprite'i yo'q: " + k)
