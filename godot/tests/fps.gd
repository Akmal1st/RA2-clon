extends Node
## Tezlik o'lchovi: doim bir xil saqlangan 8 tomonlama jang (battle.dat). `npm run godot:fps`, qatlamlar narxi: `npm run godot:fps -- qatlam`, grafika sifatlari: `-- sifat`
## Vaqt o'zgaruvchan: ikki natijani solishtirganda kamida ikki martadan o'lchang va boshqa dasturlarni yoping.

const DIR := "res://tests/output/fps"
var m: Node

func _ready() -> void: go.call_deferred()

func _wait(t: float) -> void: await get_tree().create_timer(t).timeout

## Kadr vaqtlari (ms); move — kamera to'xtovsiz siljiydi
func _meas(sec: float, move: bool) -> Array:
	var a := []
	var gpu := 0.0
	var calls := 0.0
	var rid := get_tree().root.get_viewport_rid()
	var c0: Vector2 = m.cam
	var t0 := Time.get_ticks_usec()
	var last := t0
	while last - t0 < sec * 1e6:
		var k := (last - t0) / 1e6
		if move:
			m.cam = c0 + Vector2(sin(k * 0.8) * 500, sin(k * 1.3) * 250)
			m._clamp_cam()
		await get_tree().process_frame
		var n := Time.get_ticks_usec()
		a.append((n - last) / 1000.0)
		last = n
		gpu += RenderingServer.viewport_get_measured_render_time_gpu(rid)
		calls += Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
	m.cam = c0
	a.sort()
	return [a, gpu / a.size(), calls / a.size()]

func _show(name_: String, r: Array) -> void:
	var a: Array = r[0]
	var n := a.size()
	var sum := 0.0
	for x: float in a: sum += x
	print("%-26s FPS %4.0f | o'rtacha %4.1f  p99 %4.1f  eng uzun %4.1f ms | >25 ms: %d | GPU %.1f ms, chaqiruv %d" % [name_, n / sum * 1000, sum / n, a[n * 99 / 100], a[-1], a.filter(func(x: float) -> bool: return x > 25).size(), r[1], r[2]])

func go() -> void:
	Store.dir = ProjectSettings.globalize_path(DIR)
	DirAccess.make_dir_recursive_absolute(Store.dir)
	m = load("res://main.tscn").instantiate()
	add_child(m)
	await _wait(0.3)
	seed(5)
	var f := FileAccess.open("res://tests/battle.dat", FileAccess.READ)
	var S := Sim.restore(f.get_var())
	f.close()
	m.start_sim(S)
	S.over = ""
	S._win_t = 1e9
	S.show_all = true
	while not m.world.terrain.done(): await get_tree().process_frame
	await _wait(0.5)
	var best := Vector2.ZERO   # eng gavjum joy
	var most := -1
	for e in S.entities:
		if not e.is_unit: continue
		var c := 0
		for l: Array in S.near(e.x, e.y, 400): c += l.size()
		if c > most:
			most = c
			best = Vector2(e.x, e.y)
	m.cam = U.to_screen(best.x, best.y) - m._view_size() / 2
	m._clamp_cam()
	RenderingServer.viewport_set_measure_render_time(get_tree().root.get_viewport_rid(), true)
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	print("%d obyekt, oyna %s, %s" % [S.entities.size(), get_window().size, RenderingServer.get_video_adapter_name()])
	if "qatlam" in OS.get_cmdline_user_args(): await _layers()
	else:
		m.paused = true
		await _wait(0.3)
		_show("pauza", await _meas(4, false))
		_show("pauza, kamera siljiydi", await _meas(4, true))
		m.paused = false
		for q: int in ([0, 1, 2] if "sifat" in OS.get_cmdline_user_args() else [2]):
			m.world.set_quality(q)
			_show("jang, sifat: " + ["past", "o'rta", "yuqori"][q], await _meas(8, true))
		DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED)
		await _wait(0.3)
		_show("jang, ekranga moslab", await _meas(15, true))
		m.set_process(false)
		var t := Time.get_ticks_usec()
		m.autosave(false)
		var worst := Time.get_ticks_usec() - t
		var parts := 1
		while Store.saving():
			t = Time.get_ticks_usec()
			Store.save_step(t + 5000)
			worst = maxi(worst, Time.get_ticks_usec() - t)
			parts += 1
		print("avtosaqlash: %d kadrga bo'lingan, eng og'iri %.1f ms; videoxotira %d MB" % [parts, worst / 1000.0, Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1e6])
	Store.flush()
	get_tree().quit()

## Har qatlam yashirilganda kadr qancha yengillashadi (pauzada, kamera siljib)
func _layers() -> void:
	await _wait(3)   # effektlar yig'ilsin
	m.paused = true
	await _wait(0.3)
	var w: WorldView = m.world
	var all := {yer = w.terrain, kopriklar = w._bridges, soyalar = w._sh_group, ruda_va_izlar = w._decals, obyektlar = w._objects, havo = w._upper, nurlar = w._glow, effektlar = w._fx, tuman = w._fog, belgilar = w._over, panel = m.side}
	for n: String in all:
		var with := [0.0, 0.0]
		var gone := [0.0, 0.0]
		for turn in 2:   # navbatma-navbat: qizish va fon yuklamasi ikkalasiga teng tushsin
			all[n].visible = true
			var a := await _meas(1, true)
			all[n].visible = false
			var b := await _meas(1, true)
			with[0] += 1000.0 / a[0].size(); with[1] += a[1]
			gone[0] += 1000.0 / b[0].size(); gone[1] += b[1]
		all[n].visible = true
		print("%-14s kadr %+.2f ms, GPU %+.2f ms" % [n, (with[0] - gone[0]) / 2, (with[1] - gone[1]) / 2])
