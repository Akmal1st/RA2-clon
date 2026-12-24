extends Node
## Oynali sinov: haqiqiy sichqoncha hodisalari bilan tanlash/yurgizish, skrinshotlar va FPS.
##   godot --path godot res://tests/shot.tscn        (rasmlar tests/output/ ga)

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute("res://tests/output")
	var m: Node = load("res://main.tscn").instantiate()
	add_child(m)
	await _wait(0.3)
	_shot("menu")
	var t := Time.get_ticks_msec()
	m.new_game(12345, 64, 0, true)
	print("yangi o'yin: %d ms" % (Time.get_ticks_msec() - t))
	await _wait(0.5)
	m.world.terrain.image().save_png("res://tests/output/terrain.png")
	_shot("baza")
	# ramka bilan tanlash, keyin o'ng tugma
	_btn(MOUSE_BUTTON_LEFT, Vector2(60, 60), true)
	await _wait(0.1)
	_btn(MOUSE_BUTTON_LEFT, Vector2(1000, 700), false)
	await _wait(0.1)
	var units: Array[Ent] = m._own_units()
	print("ramka: %d birlik tanlandi" % units.size())
	var before := units.map(func(u: Ent) -> Vector2: return Vector2(u.x, u.y))
	_btn(MOUSE_BUTTON_RIGHT, Vector2(800, 250), true)
	_btn(MOUSE_BUTTON_RIGHT, Vector2(800, 250), false)
	await _wait(2.5)
	var moved := 0
	for i in units.size(): if Vector2(units[i].x, units[i].y).distance_to(before[i]) > 20: moved += 1
	print("yurdi: %d" % moved)
	_shot("yurish")
	m.set_zoom(1, Vector2(500, 380))
	await _wait(0.2)
	_shot("yaqin")
	m.set_zoom(-1, Vector2(500, 380))
	m.set_zoom(-1, Vector2(500, 380))
	await _wait(0.2)
	_shot("uzoq")
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	await _wait(0.5)
	var f0 := Engine.get_frames_drawn()
	await _wait(2.0)
	print("FPS (uzoq masshtab): %.0f" % ((Engine.get_frames_drawn() - f0) / 2.0))
	get_tree().quit(0 if units.size() > 5 and moved > units.size() / 2 else 1)

func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout

func _btn(b: MouseButton, p: Vector2, down: bool) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = b; e.pressed = down; e.position = p; e.global_position = p
	Input.parse_input_event(e)

func _shot(n: String) -> void:
	get_viewport().get_texture().get_image().save_png("res://tests/output/%s.png" % n)
