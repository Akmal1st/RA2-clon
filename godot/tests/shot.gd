extends Node
## Oynali sinov: haqiqiy sichqoncha hodisalari bilan tanlash, yurgizish, qurish va jang; skrinshotlar va FPS.
##   godot --path godot res://tests/shot.tscn        (rasmlar tests/output/ ga)

var m: Node
var fails := 0

func ok(c: bool, msg: String) -> void:
	print("  ", "OK   " if c else "XATO ", msg)
	if not c: fails += 1

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute("res://tests/output")
	seed(5)
	m = load("res://main.tscn").instantiate()
	add_child(m)
	m.edge_scroll = false
	await _wait(0.3)
	_shot("menu")
	m.new_game(12345, 64, 0, "normal", "sky")
	await _wait(0.4)
	m.world.terrain.image().save_png("res://tests/output/terrain.png")
	_shot("baza")
	var S: Sim = m.S

	# ramka bilan tanlash va yurish
	await _drag(Vector2(420, 200), Vector2(1000, 640))
	var units: Array[Ent] = m._own_units()
	ok(units.size() == 5, "ramka: %d birlik" % units.size())
	var from := Vector2(units[0].x, units[0].y)
	await _click(MOUSE_BUTTON_RIGHT, Vector2(800, 250))
	await _wait(1.5)
	ok(Vector2(units[0].x, units[0].y).distance_to(from) > 15, "birlik yurdi")

	# panel orqali Elektr stansiyasi buyurtma qilish va joylash
	await _click(MOUSE_BUTTON_LEFT, m.side._btn.power.get_global_rect().get_center())
	var q: Player.Queue = S.players[0].queues.building
	ok(q.list == ["power"], "panel buyurtmasi")
	_fast(10)
	ok(q.ready, "bino tayyor")
	await _wait(0.2)
	await _click(MOUSE_BUTTON_LEFT, m.side._btn.power.get_global_rect().get_center())
	ok(m.placing == "power", "joylash rejimi")
	var spot := Vector2i(S.starts[0].x - 5, S.starts[0].y - 1)
	var sp: Vector2 = (U.to_screen((spot.x + 1) * 32, (spot.y + 1) * 32) - m.cam) * m.zoom
	Input.warp_mouse(sp)
	await _wait(0.2)
	_shot("joylash")
	await _click(MOUSE_BUTTON_LEFT, sp)
	ok(S.entities.any(func(e: Ent) -> bool: return e.kind == "power" and e.owner == 0), "bino joylandi")

	# to'liq baza va jang sahnasi
	var st := S.starts[0]
	for b: Array in [["refinery", 4, -2], ["barracks", -1, -6], ["factory", 3, 3], ["radar", -5, 3], ["power", -5, -5], ["power", -8, 0], ["power", -8, 3], ["tech", -2, 4], ["airfield", 0, 8], ["turret", 8, 1], ["cannon", 8, 3]]:
		if S.can_place(b[0], st.x + b[1], st.y + b[2]): S.create_building(0, b[0], st.x + b[1], st.y + b[2])
	var spot2 := Vector2i(-1, -1)
	for r in range(6, 14):
		for i in 4 * r:
			var c := st + (Vector2i(i - r, -r) if i < 2 * r else Vector2i(i - 3 * r, r))
			if spot2.x < 0 and S.can_place("orbital", c.x, c.y): spot2 = c
	S.create_building(0, "orbital", spot2.x, spot2.y)
	for i in 5: S.create_building(0, "wall", st.x + 10, st.y + i, true)
	var kinds := ["htank", "laser", "cryo", "arty", "rifle", "sniper", "heli", "jet", "drone"]
	for i in kinds.size(): S.create_unit(0, kinds[i], (st.x + 6 + i % 3) * 32, (st.y - 2 + i / 3) * 32)
	for i in 12: S.create_unit(1, ["htank", "flame", "grenad", "guard", "rtruck", "ltank"][i % 6], (st.x + 13 + i % 3) * 32, (st.y - 4 + i / 3) * 32)
	for u in S.entities: if u.is_unit and u.owner == 1 and u.wave == false and u.x < 2000: S.order_move(u, st.x * 32, st.y * 32, true)
	S.players[0].credits = 20000
	m.center_on((st.x + 7) * 32, st.y * 32)
	await _wait(2.5)
	_shot("jang")
	m.set_zoom(1, Vector2(500, 380))
	await _wait(0.6)
	_shot("yaqin")
	m.set_zoom(-1, Vector2(500, 380))
	# superqurol
	for e in S.entities: if e.kind == "orbital": e.charge = 300
	await _wait(0.3)
	await _click(MOUSE_BUTTON_LEFT, m.side._super.get_global_rect().get_center())
	ok(m.super_mode, "superqurol rejimi")
	await _click(MOUSE_BUTTON_LEFT, Vector2(640, 330))
	ok(S.strikes.size() == 1, "superqurol uchdi")
	await _wait(2.0)
	_shot("superqurol")
	m.set_zoom(-1, Vector2(500, 380))
	await _wait(0.5)
	_shot("uzoq")
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	await _wait(0.3)
	var f0 := Engine.get_frames_drawn()
	await _wait(2.0)
	print("FPS (uzoq masshtab, %d obyekt): %.0f" % [S.entities.size(), (Engine.get_frames_drawn() - f0) / 2.0])
	# g'alaba ekrani
	for e in S.entities: if e.owner == 1: Combat.kill(S, e, 0, null)
	_fast(2)
	await _wait(0.4)
	ok(S.over == "win" and m._menu.visible, "g'alaba ekrani")
	_shot("galaba")
	S.close()
	print("NATIJA: ", "hammasi o'tdi" if fails == 0 else "%d ta xato" % fails)
	get_tree().quit(1 if fails else 0)

func _fast(sec: float) -> void:
	for i in int(sec * 30): m.S.step(U.TICK)

func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout

func _btn(b: MouseButton, p: Vector2, down: bool) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = b; e.pressed = down; e.position = p; e.global_position = p
	Input.parse_input_event(e)

func _click(b: MouseButton, p: Vector2) -> void:
	_btn(b, p, true)
	await _wait(0.06)
	_btn(b, p, false)
	await _wait(0.06)

func _drag(a: Vector2, b: Vector2) -> void:
	_btn(MOUSE_BUTTON_LEFT, a, true)
	await _wait(0.06)
	_btn(MOUSE_BUTTON_LEFT, b, false)
	await _wait(0.06)

func _shot(n: String) -> void:
	get_viewport().get_texture().get_image().save_png("res://tests/output/%s.png" % n)
