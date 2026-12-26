extends Node
## Chidamlilik sinovi: 8 kompyuter 30 daqiqa (o'yin vaqti) jang qiladi, `npm run godot:soak` (~5 daqiqa).
## Hisob tezlashtiriladi, ko'rinish esa odatdagidek chizib boriladi. Har 3 daqiqada FPS, qadam narxi va xotira o'lchanadi.
## Kadr tezligi obyektlar soniga bog'liq, shuning uchun oxirida boshidagi holat qayta yuklanib o'lchanadi: farq — yig'ilib qolgan yuk.

const MIN := 30
var m: Node

func _ready() -> void: go.call_deferred()
func _wait(t: float) -> void: await get_tree().create_timer(t).timeout

func _fps(sec: float) -> float:
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	var c0: Vector2 = m.cam
	var t0 := Time.get_ticks_usec()
	var n := 0
	while Time.get_ticks_usec() - t0 < sec * 1e6:
		var k := (Time.get_ticks_usec() - t0) / 1e6
		m.cam = c0 + Vector2(sin(k * 1.5) * 400, sin(k * 2.5) * 200)
		m._clamp_cam()
		await get_tree().process_frame
		n += 1
	m.cam = c0
	return n / ((Time.get_ticks_usec() - t0) / 1e6)

## O'yin holatida va ko'rinishda yig'ilib qolishi mumkin bo'lgan ro'yxatlar
func _sizes() -> String:
	var out := []
	for o: Object in [m.S, m.world, m.S.path, m]:
		for p in o.get_property_list():
			if not p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE: continue
			var v: Variant = o.get(p.name)
			if (v is Array or v is Dictionary) and v.size() > 150: out.append([v.size(), p.name])
	out.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	return ", ".join(out.slice(0, 9).map(func(q: Array) -> String: return "%s %d" % [q[1], q[0]]))

func _focus() -> void:   # kamera eng gavjum joyga
	var best := Vector2.ZERO
	var most := -1
	for e: Ent in m.S.entities:
		if not e.is_unit: continue
		var c := 0
		for l: Array in m.S.near(e.x, e.y, 400): c += l.size()
		if c > most:
			most = c
			best = Vector2(e.x, e.y)
	m.cam = U.to_screen(best.x, best.y) - m._view_size() / 2
	m._clamp_cam()

func _open(S: Sim) -> void:
	S.rival = AI.new(S, 0)
	S._win_t = 1e9
	S.show_all = true
	m.start_sim(S)
	while not m.world.terrain.done(): await get_tree().process_frame

func go() -> void:
	Store.dir = ProjectSettings.globalize_path("res://tests/output/soak")
	DirAccess.make_dir_recursive_absolute(Store.dir)
	m = load("res://main.tscn").instantiate()
	add_child(m)
	await _wait(0.3)
	seed(11)
	var lobby := []
	for i in 8: lobby.append({faction = i % 2, colony = DB.colonies_of(i % 2)[(i / 2 + 3) % 5], difficulty = "hard", team = i, color = i, pos = i})
	await _open(Sim.new(77, 160, 0, "hard", "", "", true, true, 3, lobby))
	var S: Sim = m.S
	var first: Variant = null
	var fps0 := 0.0
	for part in MIN / 3:
		var goal := (part + 1) * 180.0
		var cost := []
		while S.time < goal:
			var t := Time.get_ticks_usec()
			if m._begun:
				S.finish()
				m._begun = false
			while S.time < goal and Time.get_ticks_usec() - t < 60000:
				var a := Time.get_ticks_usec()
				S.step(U.TICK)
				S._win_t = 1e9
				cost.append((Time.get_ticks_usec() - a) / 1000.0)
				if S.sounds.size() > 200: S.sounds.clear()
				if S.events.size() > 200: S.events.clear()
			await get_tree().process_frame
		_focus()
		await _wait(0.3)
		var f := await _fps(3)
		cost.sort()
		print("%2d daqiqa: %3d obyekt, FPS %3.0f | qadam %4.1f, p99 %5.1f, eng og'iri %5.1f ms | xotira %d MB, obyektlar %d, tugunlar %d, yetim %d, video %d MB" % [(part + 1) * 3, S.entities.size(), f, cost.reduce(func(x: float, y: float) -> float: return x + y) / cost.size(), cost[cost.size() * 99 / 100], cost[-1], Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576, Performance.get_monitor(Performance.OBJECT_COUNT), Performance.get_monitor(Performance.OBJECT_NODE_COUNT), Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT), Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576])
		if part == 1:
			fps0 = f
			first = bytes_to_var(var_to_bytes(S.serialize()))
	print("ro'yxatlar: ", _sizes())
	print("tirik tomonlar: ", S.sides.filter(func(o: int) -> bool: return not S.players[o].lost).size())
	await _open(Sim.restore(first))
	_focus()
	await _wait(0.5)
	var f1 := await _fps(3)
	print("6-daqiqadagi holat qayta ochildi: FPS %.0f (o'sha paytda %.0f edi), xotira %d MB, obyektlar %d" % [f1, fps0, Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576, Performance.get_monitor(Performance.OBJECT_COUNT)])
	print("NATIJA: ", "o'tdi" if f1 > fps0 * 0.85 else "SEKINLASHGAN")
	Store.flush()
	get_tree().quit()
