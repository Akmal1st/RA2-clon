extends Node
## Oynali sinov: haqiqiy sichqoncha hodisalari bilan tanlash, yurgizish, qurish va jang; skrinshotlar va FPS.
##   npm run godot:shot        (rasmlar tests/output/ ga; "-- jang" yoki "-- menyu": bitta qism)

var m: Node
var fails := 0

func ok(c: bool, msg: String) -> void:
	print("  ", "OK   " if c else "XATO ", msg)
	if not c: fails += 1

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute("res://tests/output")
	seed(5)
	# haqiqiy sichqoncha harakati soxta bosishlarni buzmasin (parse_input_event bunga bog'liq emas)
	get_window().mouse_passthrough = true
	get_window().unfocusable = true
	Store.dir = "res://tests/output/store_shot"   # haqiqiy saqlashlarga tegilmaydi
	_clean()
	m = load("res://main.tscn").instantiate()
	add_child(m)
	m.edge_scroll = false
	await _wait(0.3)
	var args := OS.get_cmdline_user_args()
	if args.is_empty() or "menyu" in args: await _menus()
	if args.is_empty() or "jang" in args: await _battle()
	_clean()
	print("NATIJA: ", "hammasi o'tdi" if fails == 0 else "%d ta xato" % fails)
	get_tree().quit(1 if fails else 0)

func _clean() -> void:
	if not DirAccess.dir_exists_absolute(Store.dir): return
	for f in DirAccess.get_files_at(Store.dir): DirAccess.remove_absolute(Store.dir.path_join(f))

func _press(text: String) -> void:
	for b: Button in m.menu.find_children("*", "Button", true, false):
		if b.text.begins_with(text) and b.is_visible_in_tree() and not b.disabled:
			await _click(MOUSE_BUTTON_LEFT, b.get_global_rect().get_center())
			await _wait(0.1)
			return
	ok(false, "tugma topilmadi: " + text)

func _touch(i: int, p: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = i; e.position = p * get_window().content_scale_factor; e.pressed = down
	Input.parse_input_event(e)
	await _wait(0.05)

func _move(i: int, p: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = i; e.position = p * get_window().content_scale_factor
	Input.parse_input_event(e)
	await _wait(0.03)

func _tap(p: Vector2) -> void:
	await _touch(0, p, true)
	await _touch(0, p, false)

func _at(e: Ent) -> Vector2:
	return (U.to_screen(e.x, e.y, 7) - m.cam) * m.zoom

func _menus() -> void:
	_shot("menu")
	for q in [["Statistika", "stats"], ["Sozlamalar", "settings"], ["Qöllanma", "help"], ["Yuklaş", "load"], ["Tezkor jang", "new"]]:
		await _press(q[0])
		ok(m.menu.page == q[1], "sahifa: " + q[0])
		_shot("menu_" + q[1])
		await _press("Orqaga")
	await _press("Kampaniya")
	_shot("menu_campaign")
	await _press("1. Birinçi uçqun")
	_shot("menu_briefing")
	await _press("Boşlaş")
	await _wait(0.4)
	var S: Sim = m.S
	ok(S != null and S.mission.id == "it1" and not m.menu.visible, "missiya boshlandi")
	_shot("missiya")
	# saqlash va yuklash
	m.show_menu()
	await _wait(0.15)
	await _press("Saqlaş")
	await _press("Saqlaş")
	_shot("menu_save")
	await _press("Orqaga")
	var n := S.entities.size()
	await _press("Yuklaş")
	for b: Button in m.menu.find_children("*", "Button", true, false):
		if b.text == "Yuklaş" and not b.disabled:
			await _click(MOUSE_BUTTON_LEFT, b.get_global_rect().get_center())
			break
	await _wait(0.2)
	S = m.S
	ok(not m.menu.visible and S.entities.size() == n and S.mission.id == "it1", "saqlash va yuklash")
	# missiya g'alabasi
	for e in S.entities: if e.owner == 1: e.dead = true
	S.mission.done[0] = true
	await _wait(1.6)
	ok(m.menu.page == "end" and Campaign.progress().stars.has("it1"), "missiya g'alabasi va yulduzlar")
	_shot("menu_end")
	await _press("Keyingi missiya")
	ok(m.menu.page == "briefing", "keyingi missiya")
	# telefon o'lchamida sensor
	get_window().content_scale_factor = get_window().size.y / 540.0   # telefon: mantiqiy balandlik 540
	await _wait(0.3)
	m.new_game(4242, 48, 0, "normal", "arctic")
	S = m.S
	await _wait(0.3)
	var u: Ent = null
	for e in S.entities: if e.kind == "ltank" and e.owner == 0: u = e
	await _tap(_at(u))
	ok(m.touch and m.world.selected.keys() == [u.id], "sensor: tanlash")
	await _tap(Vector2(450, 180))
	ok(u.order == "move", "sensor: yurish")
	var c0: Vector2 = m.cam
	await _touch(0, Vector2(500, 250), true)
	for i in 5: await _move(0, Vector2(500 - i * 20, 250 - i * 8))
	await _touch(0, Vector2(420, 218), false)
	ok(m.cam.distance_to(c0) > 40, "sensor: kamera surildi (%.0f)" % m.cam.distance_to(c0))
	m.home()
	await _touch(0, Vector2(400, 250), true)
	await _touch(1, Vector2(500, 250), true)
	for i in 6: await _move(1, Vector2(500 + i * 30, 250))
	await _touch(1, Vector2(650, 250), false)
	await _touch(0, Vector2(400, 250), false)
	ok(m.zoom == m.ZOOMS[-1], "sensor: ikki barmoq bilan yaqinlashtirish")
	m.set_zoom(-1, Vector2(480, 270))
	m.home()
	await _wait(0.1)
	await _tap(m._touch_btn.clear.get_global_rect().get_center())
	ok(m.world.selected.is_empty(), "sensor: Bekor tugmasi")
	await _tap(m._touch_btn.all.get_global_rect().get_center())
	ok(m._own_units().size() == 5, "sensor: Hammasi tugmasi (%d)" % m._own_units().size())
	await _tap(m._touch_btn.clear.get_global_rect().get_center())
	# uzoq bosib surish: ramka
	await _touch(0, Vector2(180, 40), true)
	await _wait(0.5)
	for i in 6: await _move(0, Vector2(180 + i * 95, 40 + i * 70))
	await _touch(0, Vector2(655, 390), false)
	ok(m._own_units().size() >= 3, "sensor: ramka (%d)" % m._own_units().size())
	var pb: Vector2 = m.side._btn.power.get_global_rect().get_center()
	await _tap(pb)
	ok(S.players[0].queues.building.list == ["power"], "sensor: qurish")
	_shot("telefon")
	await _touch(0, pb, true)
	await _wait(0.55)
	await _touch(0, pb, false)
	ok(S.players[0].queues.building.list.is_empty(), "sensor: uzoq bosib bekor qilish")
	S.create_building(0, "power", S.starts[0].x - 5, S.starts[0].y)
	S.create_building(0, "radar", S.starts[0].x - 5, S.starts[0].y + 4)
	await _wait(0.3)
	await _tap(m.side.mini.get_global_rect().get_center())
	await _wait(0.2)
	ok(m._radar.visible, "sensor: katta radar")
	_shot("telefon_radar")
	m.toggle_radar()
	m.quit_to_menu()
	ok(m.S == null and not Store.meta("auto").is_empty(), "asosiy menyu va avtosaqlash")
	await _wait(0.2)
	_shot("telefon_menu")
	await _press("Oxirgi öyinni")
	ok(m.S != null, "oxirgi o'yinni davom ettirish")
	for q in ["campaign", "stats", "help", "new", "pause", "settings", "load"]:
		m.menu.open(q)
		await _wait(0.1)
		var h: float = m.menu._box.get_parent().size.y
		ok(h <= 540, "telefon: %s sahifasi sig'adi (%.0f)" % [q, h])
		if q == "campaign" or q == "stats": _shot("telefon_" + q)
	get_window().content_scale_factor = 1
	await _wait(0.3)

func _battle() -> void:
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

	# Shift bilan navbat, patrul, holat tugmalari
	await _click(MOUSE_BUTTON_RIGHT, Vector2(700, 300))
	for p in [Vector2(800, 420), Vector2(560, 470)]:
		_btn(MOUSE_BUTTON_RIGHT, p, true)
		await _wait(0.06)
		_btn(MOUSE_BUTTON_RIGHT, p, false, true)
		await _wait(0.06)
	ok(units.all(func(e: Ent) -> bool: return e.queue.size() == 2), "Shift bilan navbat (%d)" % units[0].queue.size())
	await _wait(0.2)
	_shot("navbat")
	for q in [["patrol", "patrul rejimi"], ["hold", "joyida tur"]]:
		await _click(MOUSE_BUTTON_LEFT, m.side._act_btn[q[0]].get_global_rect().get_center())
		if q[0] == "patrol":
			ok(m.patrol_mode, q[1])
			await _click(MOUSE_BUTTON_LEFT, Vector2(700, 420))
			ok(units.all(func(e: Ent) -> bool: return e.patrol), "patrul buyrug'i")
		else: ok(units.all(func(e: Ent) -> bool: return e.stance == Ent.HOLD), q[1])
	await _wait(0.2)
	_shot("patrul")

	# xarita nuqtalari: neft va kuzatuv minorasi
	var cam0: Vector2 = m.cam
	S.explored.fill(1)
	for k in ["derrick", "watchtower"]:
		var pts := S.entities.filter(func(e: Ent) -> bool: return e.kind == k)
		pts[0].owner = 0
		S.create_unit(0, "rifle", pts[0].x + 40, pts[0].y + 40)
		S.compute_visibility()
		m.cam = U.to_screen(pts[0].x, pts[0].y) - m._view_size() / 2
		await _wait(0.35)
		_shot("nuqta_" + k)
	m.cam = cam0

	# ikonkalar: bitta birlik, qurilish izohi, bo'sh tanlov
	var keep: Dictionary = m.world.selected.duplicate()
	m.world.selected.clear()
	m.world.selected[units[0].id] = true
	await _wait(0.3)
	_shot("panel_bitta")
	m.side.set_tab("vehicle")
	m.side._set_hover("ltank")
	await _wait(0.3)
	_shot("panel_izoh")
	m.side.set_tab("building")
	m.world.selected.clear()
	await _wait(0.3)
	_shot("panel_bosh")
	m.world.selected.assign(keep)
	await _wait(0.2)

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
	ok(S.over == "win" and m.menu.visible, "g'alaba ekrani")
	_shot("galaba")

func _fast(sec: float) -> void:
	for i in int(sec * 30): m.S.step(U.TICK)

func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout

func _btn(b: MouseButton, p: Vector2, down: bool, shift := false) -> void:
	var e := InputEventMouseButton.new()
	p *= get_window().content_scale_factor
	e.shift_pressed = shift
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
