extends Node
## Oynali sinov: haqiqiy sichqoncha hodisalari bilan tanlash, yurgizish, qurish va jang; skrinshotlar va FPS.
##   npm run godot:shot        (rasmlar tests/output/ ga; tools/godot-shot.sh uch qismni parallel ishlatadi: menyu, ranglar, jang)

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
	var args := OS.get_cmdline_user_args()
	# haqiqiy saqlashlarga tegilmaydi; har qismning papkasi alohida, shunda ular parallel ishlay oladi
	Store.dir = "res://tests/output/store_shot" + "_".join(args)
	_clean()
	m = load("res://main.tscn").instantiate()
	add_child(m)
	m.edge_scroll = false
	await _wait(0.3)
	if args.is_empty() or "menyu" in args: await _menus()
	if args.is_empty() or "ranglar" in args: await _colors()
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

func _menus() -> void:
	while m._job >= 0: await get_tree().process_frame
	ok(m.demo != null and m.S == null, "menyu fonidagi jang")
	await _wait(1.0)
	ok(m.demo.time > 0.5, "fon jangi yuradi")
	_shot("menu")
	for q in [["Statistika", "stats"], ["Sozlamalar", "settings"], ["Qöllanma", "help"], ["Yuklaş", "load"], ["Tezkor jang", "new"]]:
		await _press(q[0])
		ok(m.menu.page == q[1], "sahifa: " + q[0])
		_shot("menu_" + q[1])
		await _press("Orqaga")
	await _press("Kampaniya")
	_shot("menu_campaign")
	var op: OptionButton = m.menu.find_children("*", "OptionButton", true, false)[0]
	op.show_popup()
	await _wait(0.2)
	_shot("menu_royxat")
	op.get_popup().hide()
	await _wait(0.1)
	await _press("1. Birinçi uçqun")
	_shot("menu_briefing")
	await _press("Boşlaş")
	ok((m._battle_job or m.S != null) and m._veil.visible, "jang fonda tayyorlanadi, oyna qotmaydi")
	while m.S == null: await get_tree().process_frame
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
	await _wait(0.1)
	ok(m.menu.page == "confirm", "yuklashdan oldin so'raladi")
	await _press("Ha")
	while m.S == null: await get_tree().process_frame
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
	_shot("zavod_brifing")
	await _press("Boşlaş")
	await _wait(2.5)
	ok(m._cut != null and m.S == null, "missiya oldi sahnasi")
	_shot("zavod_sahna")
	await _hit(KEY_SPACE)
	while m.S == null: await get_tree().process_frame
	await get_tree().process_frame
	S = m.S
	var t0: float = S.time
	ok(m._loading and m._veil.visible and m._wait_text.visible, "yer chizilguncha yuklash yozuvi")
	_shot("yuklash")
	await _wait(0.1)
	ok(not m._loading or S.time == t0, "yuklashda jang kutadi")
	while m._loading: await get_tree().process_frame
	await _wait(1.5)
	ok(not m._veil.visible and S.time > t0, "yuklash tugadi, jang boshlandi")
	ok(m._cut == null and S != null and S.mission.id == "zavod", "sahna o'tkazib yuborildi, missiya boshlandi")
	ok(m.talk.visible and m.talk.busy(), "dialog oynasi")
	await _wait(1.5)
	_shot("zavod_dialog")
	m.talk.clear()
	S.mission.done[1] = true
	S.mission.done[2] = true
	var late := Time.get_ticks_msec() + 12000   # yer qayta chiziladi: vaqti kompyuter bandligiga bog'liq
	while (S.mission.stage != 1 or m._look != "shom" or m._veil.visible) and Time.get_ticks_msec() < late: await get_tree().process_frame
	ok(S.mission.stage == 1 and m._look == "shom" and not m._veil.visible, "bosqich almashdi, kun vaqti o'zgardi")
	S.mission.since = S.time - 200
	m.talk.clear()
	await _wait(1.2)
	for i in 6:
		await _click(MOUSE_BUTTON_LEFT, m.talk.global_position + Vector2(40, 40))
		await _wait(0.15)
		if m.talk._now.has("choice"): break
	await _wait(0.8)
	ok(m.talk._now.has("choice"), "tanlov oynasi")
	_shot("zavod_tanlov")
	var tanks: int = S.entities.filter(func(e: Ent) -> bool: return e.kind == "htank" and e.owner == 0).size()
	var opts: Array = m.talk.find_children("*", "Button", true, false).filter(func(b: Button) -> bool: return not b.is_queued_for_deletion())
	if opts.size() == 2: await _click(MOUSE_BUTTON_LEFT, opts[1].get_global_rect().get_center())
	await _wait(0.4)
	ok(S.entities.filter(func(e: Ent) -> bool: return e.kind == "htank" and e.owner == 0).size() == tanks + 1, "tanlov tugmasi: og'ir tank")
	for i in S.mission.done.size(): if i < 8: S.mission.done[i] = true
	S.mission.stage = 3
	await _wait(1.8)
	ok(m.menu.page == "end" and not m.talk.visible, "zavod g'alabasi, dialog yashirindi")
	_shot("zavod_yakun")
	# "Temir yurak siri": uch ustunli sahifa, joy belgisi va chetdagi strelka
	var pr := Campaign.progress()
	pr.stars.merge({it2 = 2, it3 = 2, kor1 = 3})
	Store.write("campaign", pr)
	m.menu.open("campaign")
	await _wait(0.4)
	_shot("siri_boblar")
	m.start_mission("kor1", "normal")
	while m.S == null: await get_tree().process_frame
	await _wait(2.5)
	S = m.S
	ok(S.mission.id == "kor1" and m.world.marks.size() == 1 and m.hud.marks.size() == 1, "vazifa joyi belgisi")
	_shot("siri_strelka")
	m.talk.clear()
	m.center_on(m.world.marks[0].x, m.world.marks[0].y)
	Campaign._add_units(S, 0, [["ltank", 2]], int(m.world.marks[0].x / 32), int(m.world.marks[0].y / 32))
	await _wait(2.5)
	_shot("siri_belgi")
	# past oyna: masshtabsiz, oynaning o'zi kichrayadi
	var full := get_window().size
	get_window().size = Vector2i(960, 540)
	await _wait(0.5)
	ok(get_window().size.y == 540 and get_viewport().get_visible_rect().size.y == 540, "past oyna o'lchami: %s" % get_window().size)
	m.new_game(4242, 48, 0, "normal", "arctic")
	S = m.S
	await _wait(0.3)
	m.side.build_clicked.emit("power", 1, false)
	ok(S.players[0].queues.building.list == ["power"], "qurish buyurtmasi")
	m.side.build_clicked.emit("power", 2, false)
	ok(S.players[0].queues.building.list.is_empty(), "buyurtmani bekor qilish")
	S.create_building(0, "power", S.starts[0].x - 5, S.starts[0].y)
	S.create_building(0, "radar", S.starts[0].x - 5, S.starts[0].y + 4)
	await _wait(0.3)
	m.toggle_radar()
	await _wait(0.2)
	ok(m._radar.visible, "katta radar")
	_shot("past_radar")
	m.toggle_radar()
	m.quit_to_menu()
	ok(m.S == null and not Store.meta("auto").is_empty(), "asosiy menyu va avtosaqlash")
	await _wait(0.2)
	_shot("past_menu")
	await _press("Oxirgi öyinni")
	while m._job >= 0: await get_tree().process_frame
	ok(m.S != null, "oxirgi o'yinni davom ettirish")
	# tezkor jang: 8 o'yinchi qo'shish, rang, koloniya, joy
	m.quit_to_menu()
	m.menu.open("new")
	await _wait(0.1)
	var lb: Lobby = m.menu._box.get_children().filter(func(c: Node) -> bool: return c is Lobby)[0]
	_shot("lobbi2")
	await _click(MOUSE_BUTTON_LEFT, lb._list.get_child(5).get_global_rect().get_center())
	ok(lb.rows.size() == 3 and lb._list.get_child_count() == 8, "bo'sh joy bosilganda raqib qo'shildi: %d" % lb.rows.size())
	lb.remove(1)
	for i in 8: lb.add(); lb._refresh()
	lb.rows[3].team = 0
	lb.sel = 2
	lb._refresh()
	await _wait(0.2)
	ok(lb.rows.size() == 8 and lb.size_i == 3 and lb._add.disabled, "8 o'yinchi: %d, o'lcham %d" % [lb.rows.size(), lb.size_i])
	var cs := {}
	var ps := {}
	for r in lb.rows: cs[r.color] = 1; ps[r.pos] = 1
	ok(cs.size() == 8 and ps.size() == 8, "ranglar va joylar takrorlanmaydi")
	ok(m.menu._box.get_parent().size.y <= 540 and m.menu._box.get_parent().size.x <= 960, "lobbi sig'adi: %s" % m.menu._box.get_parent().size)
	_shot("lobbi8")
	await _click(MOUSE_BUTTON_LEFT, lb._map.global_position + lb.spot_at(5))
	ok(lb.rows[2].pos == 5 and lb.moved, "xaritada joy tanlash")
	for i in 5: lb.remove(1)
	lb._refresh()
	ok(lb.rows.size() == 3, "o'yinchini olib tashlash")
	# xarita turi: cho'lda kun vaqti tanlanmaydi
	var kinds: OptionButton = lb.find_child("Tur", true, false)
	kinds.select(1)
	kinds.item_selected.emit(1)
	await _wait(0.1)
	ok(lb.land == 1 and lb._time.disabled, "cho'l xaritasi tanlandi")
	_shot("lobbi_chol")
	kinds.select(3)
	kinds.item_selected.emit(3)
	await _wait(0.1)
	ok(lb.land == 3 and not lb._time.disabled and lb._size.is_item_disabled(0) and not lb._size.is_item_disabled(1), "yarim orol: kun vaqti bor, 3 o'yinchiga kichik xarita yo'q")
	ok(m.menu._box.get_parent().size.x <= 960, "yarim orol sahifasi sig'adi: %s" % m.menu._box.get_parent().size)
	_shot("lobbi_orol")
	kinds.select(1)
	kinds.item_selected.emit(1)
	var sup: CheckBox = lb.find_child("Super", true, false)
	await _wait(0.1)
	await _click(MOUSE_BUTTON_LEFT, sup.global_position + Vector2(12, sup.size.y / 2))
	ok(not lb.supers, "superqurollar o'chirildi")
	lb.go()
	await _wait(0.6)
	while m._job >= 0: await get_tree().process_frame
	ok(m.S != null and m.S.sides.size() == 3 and m.S.size == 124 and m.S.gen == 4 and m.S.theme == "chol", "uch tomonli jang cho'lda boshlandi")
	ok(m.settings.last.players.size() == 3 and m.settings.last.land == 1, "tanlov eslab qolindi")
	ok(not m.S.supers and not m.settings.last.supers and not m.side._btn.has("orbital") and not m.side._btn.has("missile"), "superqurolsiz jang: panelda ham yo'q")
	ok(m.side._btn.shipyard.visible == m.S.possible("shipyard") and m.side._btn.factory.visible, "qurib bo'lmaydigan bino panelda yo'q")
	_shot("uch_tomon")
	for q in ["campaign", "stats", "help", "new", "pause", "settings", "load"]:
		m.menu.open(q)
		await _wait(0.1)
		var h: float = m.menu._box.get_parent().size.y
		ok(h <= 540, "past oyna: %s sahifasi sig'adi (%.0f)" % [q, h])
		if q == "campaign" or q == "stats": _shot("past_" + q)
	get_window().size = full
	await _wait(0.5)
	ok(get_window().size == full, "oyna o'lchami qaytdi: %s" % get_window().size)

## 8 rang yonma-yon
func _colors() -> void:
	var list := []
	for i in 8: list.append({faction = i % 2, colony = DB.colonies_of(i % 2)[3 + i / 2 % 2], difficulty = "normal", team = i, color = i, pos = i})
	m.new_battle(77, 128, list)
	var S: Sim = m.S
	for b in S.bots + [S.ai]: b.mode = "off"
	for k in 8:
		var o: int = S.sides[k]
		var x := S.starts[0].x * 32.0 - 60 + k * 44
		var y := S.starts[0].y * 32.0 + 190 - k * 44
		var kinds := ["aegis", "seismic", "scorpion", "htank"]
		for j in 4: S.create_unit(o, kinds[j], x - j * 50 + 60, y - j * 50 + 20).stance = Ent.CEASE
	S.create_building(0, "geotherm", S.starts[0].x - 6, S.starts[0].y - 3)
	S.compute_visibility()
	m.paused = true
	m.cam = U.to_screen(S.starts[0].x * 32.0, S.starts[0].y * 32.0) - m._view_size() / 2
	await _wait(0.5)
	_shot("ranglar")
	m.paused = false
	# 8 tomonlama jang o'rtasi: yuklanish va kadr tezligi
	seed(63305)   # raqib tasodifi: ayrim janglarda qo'mondonsiz tomon 300 soniyadan oldin yutqazadi
	var t0 := Time.get_ticks_msec()
	m.new_battle(77, 128, list)
	var load_ms := Time.get_ticks_msec() - t0
	S = m.S
	for i in 3000:
		if S.over != "": break
		S.step(0.1)
		S.events.clear(); S.sounds.clear(); S.effects.clear()
	ok(S.over == "", "8 tomon: 300 soniyada tugab qoldi")
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	# yer bo'lak-bo'lak chiziladi: shu vaqt alohida o'lchanadi, FPS esa undan keyin
	var t1 := Time.get_ticks_msec()
	while not m.world.terrain.done() and Time.get_ticks_msec() - t1 < 10000: await get_tree().process_frame
	var land_ms := Time.get_ticks_msec() - t1
	ok(land_ms < 5000, "yer %d ms da chizildi" % land_ms)
	await _wait(0.5)
	var f0 := Engine.get_frames_drawn()
	await _wait(3.0)
	print("FPS (8 tomon, %d obyekt): %.0f, yuklash %d ms, yer %d ms" % [S.entities.size(), (Engine.get_frames_drawn() - f0) / 3.0, load_ms, land_ms])
	_shot("sakkiz")
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED)

func _battle() -> void:
	m.new_game(12345, 64, 0, "normal", "sky")
	await _wait(0.4)
	while not m.world.terrain.done(): await get_tree().process_frame
	var land: Image = m.world.terrain.image()
	land.save_png("res://tests/output/terrain.png")
	var empty := 0   # yerning hamma joyi chizilgan bo'lsin (chetlari ham)
	for gx in 40: for gy in 40: if land.get_pixel((land.get_width() - 1) * gx / 39, (land.get_height() - 1) * gy / 39).to_rgba32() == 255: empty += 1
	ok(empty == 0, "yer rasmida %d bo'sh nuqta" % empty)
	_shot("baza")
	var S: Sim = m.S
	ok(m.world.terrain.done(), "yer to'liq chizildi")
	S.show_all = true
	S.compute_visibility()
	var home: Vector2 = m.cam
	for id: String in Look.NAMES:
		S.theme = id
		m.world.start(S)
		for k in 2:
			m.cam = home + Vector2(0, 0 if k == 0 else 620)
			m._clamp_cam()
			await _wait(0.4)
			_shot("vaqt_%s%d" % [id, k])
	m.new_game(12345, 64, 0, "normal", "sky")
	S = m.S
	await _wait(0.4)

	# FPS hisoblagichi: ko'rinadi, F3 o'chiradi va qayta yoqadi
	await _wait(1.0)
	ok(m.fps.visible and m.fps.text.contains("FPS") and m.fps.get_global_rect().end.x <= m.side.get_global_rect().position.x, "FPS hisoblagichi: " + m.fps.text)
	_shot("fps")
	for on in [false, true]:
		await _hit(KEY_F3)
		ok(m.fps.visible == on and Store.settings().fps == on, "F3: hisoblagich " + ("yoqildi" if on else "o'chdi"))

	# F4: HP chizig'i hamma obyektda, qayta bosilsa odatdagidek
	for on in [true, false]:
		await _hit(KEY_F4)
		ok(m.world.all_hp == on and Store.settings().hp == on, "F4: HP " + ("hammada" if on else "odatdagidek"))
		await _wait(0.1)
		if on: _shot("hp")

	# ramka bilan tanlash va yurish
	await _drag(Vector2(420, 200), Vector2(1000, 640))
	var units: Array[Ent] = m._own_units()
	ok(units.size() == 5, "ramka: %d birlik" % units.size())
	var from := Vector2(units[0].x, units[0].y)
	await _click(MOUSE_BUTTON_RIGHT, Vector2(800, 250))
	await _wait(1.5)
	ok(Vector2(units[0].x, units[0].y).distance_to(from) > 15, "birlik yurdi")

	await _convenience(S, units)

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
		m.world.selected = {pts[0].id: true}
		await _wait(0.3)
		_shot("nuqta_" + k)
		m.world.selected.clear()
		for u in units: m.world.selected[u.id] = true
	m.cam = cam0

	# bo'lim tugmalari paneldagi tartibda
	var keys: Array[Key] = [KEY_Q, KEY_W, KEY_E, KEY_R, KEY_T]
	for i in keys.size():
		await _hit(keys[i])
		var id: String = Sidebar.TABS.keys()[i]
		ok(m.side.tab == id and Sidebar.TABS[id][1] == OS.get_keycode_string(keys[i]), "bo'lim tugmasi " + id)

	# ikonkalar: bitta birlik, qurilish izohi, bo'sh tanlov
	var keep: Dictionary = m.world.selected.duplicate()
	m.world.selected.clear()
	m.world.selected[units[0].id] = true
	await _wait(0.3)
	_shot("panel_bitta")
	m.side.set_tab("vehicle")
	m.side._set_hover("ltank")
	var t0 := Time.get_ticks_msec()
	while not m.side.card.visible and Time.get_ticks_msec() - t0 < 3000:
		await get_tree().process_frame
	ok(m.side.card.visible and m.side.card.kind == "ltank" and m.side.card.get_global_rect().end.x <= m.side.global_position.x, "tasvir kartochkasi")
	_shot("panel_izoh")
	# tanlangan obyekt: ma'lumot oynasi ustida ham ochiladi
	m.side.set_tab("vehicle")
	t0 = Time.get_ticks_msec()
	while m.side.card.kind != units[0].kind and Time.get_ticks_msec() - t0 < 3000:
		var mm := InputEventMouseMotion.new()
		mm.position = m.side._info.get_global_rect().get_center()
		mm.global_position = mm.position
		Input.parse_input_event(mm)
		await get_tree().process_frame
	ok(m.side.card.visible and m.side.card.kind == units[0].kind, "tanlangan obyekt tasviri")
	m.side.set_tab("building")
	m.side._set_hover("tech")
	await _wait(0.4)
	_shot("panel_tasvir")
	m.side.set_tab("vehicle")
	m.side._set_hover("ltank")
	m.side.set_tab("building")
	m.world.selected.clear()
	await _wait(0.3)
	_shot("panel_bosh")
	# guruh oynasidagi rasm: faqat shu tur qoladi, Shift bilan chiqariladi
	m.world.selected.assign(keep)
	await _wait(0.3)
	var cell: Array = m.side._cells[1]
	var many: int = m.selected().size()
	var at: Vector2 = m.side._info.get_global_rect().position + cell[0].get_center()
	_btn(MOUSE_BUTTON_LEFT, at, true, true)
	await _wait(0.2)
	ok(m.selected().size() < many and m.selected().all(func(e: Ent) -> bool: return e.kind != cell[1]), "panelda tur chiqarildi")
	m.world.selected.assign(keep)
	await _wait(0.3)
	await _click(MOUSE_BUTTON_LEFT, at)
	ok(not m.selected().is_empty() and m.selected().all(func(e: Ent) -> bool: return e.kind == cell[1]), "panelda bitta tur qoldi")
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
	m._cancel_modes()
	await _hit(KEY_Q)
	ok(m.placing == "power", "Q: tayyor bino joylashga olindi")
	var spot := Vector2i(S.starts[0].x - 5, S.starts[0].y - 1)
	var sp: Vector2 = (U.to_screen((spot.x + 1) * 32, (spot.y + 1) * 32) - m.cam)
	Input.warp_mouse(sp)
	await _wait(0.2)
	_shot("joylash")
	await _click(MOUSE_BUTTON_LEFT, sp)
	ok(S.entities.any(func(e: Ent) -> bool: return e.kind == "power" and e.owner == 0), "bino joylandi")

	# qat'iy saf: tanklar va piyodalar ochiq yerda yuradi
	var free: Vector2i = S.starts[0]
	var best_ := -1
	for y in range(6, S.H - 6): for x in range(6, S.W - 18):
		var k := 0
		for yy in range(-3, 4): for xx in range(-1, 14):
			var i: int = (y + yy) * S.W + x + xx
			if S.path.passable(i, 0) and S.height[i] == S.height[y * S.W + x] and not S.ramp[i]: k += 1
		if mini(absi(x + 6 - S.starts[1].x), 99) + absi(y - S.starts[1].y) < 22: continue
		if k > best_:
			best_ = k
			free = Vector2i(x, y)
	var squad: Array[Ent] = []
	for i in 12: squad.append(S.create_unit(0, "htank" if i < 6 else "ltank" if i < 9 else "rifle", (free.x + i % 3 * 0.8) * 32, (free.y - 1.5 + i / 3) * 32))
	for e in squad: e.stance = Ent.CEASE
	S.order_group(squad, (free.x + 11) * 32, free.y * 32)
	m.center_on((free.x + 6) * 32, free.y * 32)
	await _wait(4.0)
	_shot("saf")
	for e in squad: e.dead = true
	m.center_on(S.starts[0].x * 32, S.starts[0].y * 32)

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
	ok(not m.world._tracks.is_empty() and m.world._tracks.size() <= WorldView.TRACK_MAX, "texnika izlari: %d" % m.world._tracks.size())
	# zavod tanlansa bo'limi ochiladi, navbati ko'rinadi; tanlov bo'sh bo'lsa umumiy hisob
	var fac: Ent = S.entities.filter(func(e: Ent) -> bool: return e.kind == "factory" and e.owner == 0)[0]
	for i in 3: Economy.enqueue(S, 0, "ltank", 1)
	m.world.selected = {fac.id: true}
	await _wait(0.6)
	ok(m.side.tab == "vehicle", "zavod bo'limi ochildi")
	_shot("panel_zavod")
	while Economy.cancel(S, 0, "ltank"): pass
	m.world.selected.clear()
	var t1 := S.time
	S.time = 70
	m.side._earned.assign([Vector2(20, S.players[0].stats.harvested - 900)])
	await _wait(0.3)
	_shot("panel_hisob")
	S.time = t1
	m.side._earned.clear()
	m.side.set_tab("building")
	m.side._set_hover("workshop" if m.side._btn.has("workshop") else "shipyard")
	await _wait(0.3)
	_shot("panel_qulf")
	m.side._hover = ""
	# yaxshilash: markaz tanlanadi, ikonka bosiladi
	var tc: Ent = S.entities.filter(func(e: Ent) -> bool: return e.kind == "tech" and e.owner == 0)[0]
	m.world.selected = {tc.id: true}
	await _wait(0.4)
	await _click(MOUSE_BUTTON_LEFT, m.side._act_btn["up:armor"].get_global_rect().get_center())
	await _wait(1.0)
	ok(S.players[0].research == "armor" and S.players[0].research_p > 0, "yaxshilash boshlandi")
	S.players[0].upgrades.mining = true
	await _wait(0.4)
	_shot("yaxshilash")
	# otish masofasi: minora, keyin guruh va raqib birligi
	var tw: Ent = null
	for r in range(4, 14): for y in range(st.y - r, st.y + r): for x in range(st.x - r, st.x + r): if tw == null and S.can_place("cannon", x, y): tw = S.create_building(0, "cannon", x, y)
	m.center_on(tw.x, tw.y)
	await _wait(0.2)
	await _click(MOUSE_BUTTON_LEFT, (U.to_screen(tw.x, tw.y) - m.cam))
	await _wait(0.2)
	ok(m.world.selected.has(tw.id) and m.world.ranges_of(tw)[0][0] == DB.buildings.cannon.weapon.range, "minora masofasi")
	_shot("masofa1")
	var arty := S.create_unit(0, "arty", tw.x - 64, tw.y + 32)
	ok(m.world.ranges_of(arty).size() == 2 and m.world.ranges_of(tc).is_empty(), "artilleriya ichki doirasi")
	m.world.selected = {arty.id: true}
	await _wait(0.2)
	_shot("masofa2")
	m.world.selected = {}
	for e in S.entities: if e.is_unit and e.owner == 0 and not e.is_air(): m.world.selected[e.id] = true
	await _wait(0.2)
	_shot("masofa3")
	m.world.selected = {}
	# guruhlar qatori, hujum strelkasi va bosiladigan xabar
	var old_groups: Dictionary = m.groups
	var tank := S.create_unit(0, "htank", tw.x - 90, tw.y + 90)
	m.groups = {KEY_1: [tank.id], KEY_4: [arty.id, tank.id]}
	S.alert("Sinov hujumi", 200, 200)
	m.center_on(tw.x, tw.y)
	await _wait(0.4)
	ok(m.hud._bar.size() == 2, "guruhlar qatori: %d" % m.hud._bar.size())
	var press := InputEventMouseButton.new()
	press.button_index = MOUSE_BUTTON_LEFT
	press.pressed = true
	press.position = m.hud._rect(1).get_center()
	ok(m.hud._has_point(press.position) and not m.hud._has_point(Vector2(300, 300)), "guruh qatori faqat o'z joyida sichqonchani ushlaydi")
	m.hud._gui_input(press)
	ok(m.world.selected.size() == 2 and m.world.selected.has(tank.id), "guruh bosilganda tanlandi")
	_shot("hud")
	var was: Vector2 = m.cam
	for note: Hud.Note in m._notes.get_children(): if note.text == "Sinov hujumi": note.clicked.emit()
	ok(m.cam != was, "xabar bosilganda kamera voqea joyiga bordi")
	m.cam = was
	m.groups = old_groups
	m.world.selected = {}
	# joylashtirishda ham doira ko'rinadi (sichqoncha bilan birga yuradi)
	for k: String in ["cannon", "howitzer"]:
		m.placing = k
		await _wait(0.1)
		var gp := Vector2(430 if k == "cannon" else 560, 350)
		# haqiqiy sichqoncha shu payt qimirlasa, joyi buziladi: bir necha marta uriniladi
		for i in 8:
			Input.warp_mouse(gp)
			var mv := InputEventMouseMotion.new()
			mv.position = gp
			mv.global_position = gp
			Input.parse_input_event(mv)
			await _wait(0.1)
			if m.world.ghost == k: break
		ok(m.world.ghost == k, "joylash sharpasi %s: sichqoncha %s" % [k, get_viewport().get_mouse_position()])
		_shot("masofa_" + k)
	m.placing = ""
	await _wait(0.1)
	ok(m.world.ghost == "", "joylash tugadi")
	await _defence(st)
	# robot + mashina: o'ng tugma bilan chiqish, B bilan tushirish, hamma turlar rasmga
	var hq0 := S.starts[0]
	var spot3 := Vector2i.ZERO
	for r in range(5, 30): for y in range(hq0.y - r, hq0.y + r): for x in range(hq0.x - r, hq0.x + r): if spot3 == Vector2i.ZERO and range(-3, 4).all(func(i: int) -> bool: return range(-3, 4).all(func(j: int) -> bool: return S.path.passable((y + j) * S.W + x + i, Pathfinder.LAND) and S.height[(y + j) * S.W + x + i] == S.height[y * S.W + x])): spot3 = Vector2i(x, y)
	var sc := Vector2(spot3) * 32
	var car := S.create_unit(0, "scout", sc.x + 40, sc.y)
	var bot := S.create_unit(0, "rocket", sc.x - 20, sc.y)
	m.center_on(sc.x, sc.y)
	m.world.selected = {bot.id: true}
	await _wait(0.2)
	# ichiga kirish belgisi: mashina, fuqaro binosi (joy bor va to'la), muhandis; mos kelmasa oddiy kursor
	var cp: Vector2 = U.to_screen(car.x, car.y, 7) - m.cam
	ok(m._enter_state(m.pick(cp)) == "enter", "mashinaga kirish belgisi")
	ok(m._cursor(car, false) == m.ENTER_CURSOR.enter and m._cursor(null, false) == Input.CURSOR_ARROW, "mashinaga kirish kursori")
	var hs := S.create_building(2, "house", spot3.x, spot3.y + 2)
	ok(m._enter_state(hs) == "enter", "binoga kirish belgisi")
	for i in hs.gar_cap(): hs.garrison.append({kind = "rifle", owner = 0, hp = 1.0, kills = 0, cool = 0.0})
	ok(m._enter_state(hs) == "full" and m._cursor(hs, false) == m.ENTER_CURSOR.full, "bino to'la belgisi")
	hs.garrison.clear()
	S.mark_bld(hs, 0)
	hs.dead = true
	var eng := S.create_unit(0, "engineer", sc.x - 40, sc.y)
	m.world.selected = {eng.id: true}
	var own_b: Ent = S.entities.filter(func(e: Ent) -> bool: return e.kind == "power" and e.owner == 0 and not e.dead)[0]
	own_b.hp = own_b.max_hp * 0.5
	ok(m._enter_state(own_b) == "repair", "muhandis: ta'mir belgisi")
	own_b.hp = own_b.max_hp
	ok(m._enter_state(own_b) == "" and m._enter_state(car) == ("enter" if Combat.can_board(eng, car) else ""), "butun binoda belgi yo'q")
	eng.dead = true
	m.world.selected = {bot.id: true}
	await _click(MOUSE_BUTTON_RIGHT, (U.to_screen(car.x, car.y, 7) - m.cam))
	ok(bot.order == "enter", "robotga chiqish buyrug'i")
	m.paused = true
	await _wait(0.2)
	_shot("kirish")
	m.paused = false
	_fast(4)
	ok(car.kind == "scout_rocket", "mashina aylandi: " + car.kind)
	m.world.selected = {car.id: true}
	await _wait(0.3)
	ok(m.side._act_btn.has("board"), "tushirish tugmasi")
	await _hit(KEY_B)
	ok(car.kind == "scout" and m.selected().size() == 2, "B: robot tushdi")
	await _wait(0.2)
	await _hit(KEY_B)
	_fast(4)
	ok(car.kind == "scout_rocket", "B: robot chiqdi")
	var i7 := 0
	for k: String in DB.units:
		if not DB.units[k].has("pilot"): continue
		for o in 2:
			var v := S.create_unit(o, k, sc.x - 80 + i7 % 4 * 50, sc.y - 80 + i7 / 4 * 50 + o * 95)
			v.dir = 0.4 + i7 * 0.8; v.tdir = v.dir
			v.stance = Ent.CEASE
			v.hp = v.max_hp
		i7 += 1
	S.compute_visibility()
	m.world.selected = {car.id: true}
	m.paused = true
	await _wait(0.3)
	_shot("ekipaj")
	m.paused = false
	for e in S.entities: if e.owner == 1 and e.def.has("pilot"): e.dead = true

	await _fell()
	# superqurol
	for e in S.entities: if e.kind == "orbital": e.charge = 300
	await _wait(0.3)
	await _click(MOUSE_BUTTON_LEFT, m.side._super.get_global_rect().get_center())
	ok(m.super_mode, "superqurol rejimi")
	await _click(MOUSE_BUTTON_LEFT, Vector2(640, 330))
	ok(S.strikes.size() == 1, "superqurol uchdi")
	await _wait(2.0)
	_shot("superqurol")
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	await _wait(0.3)
	var f0 := Engine.get_frames_drawn()
	await _wait(2.0)
	print("FPS (%d obyekt): %.0f" % [S.entities.size(), (Engine.get_frames_drawn() - f0) / 2.0])
	# g'alaba ekrani
	for e in S.entities: if e.owner == 1: Combat.kill(S, e, 0, null)
	_fast(2)
	await _wait(0.4)
	ok(S.over == "win" and m.menu.visible, "g'alaba ekrani")
	_shot("galaba")

func _hit(code: Key, ctrl := false, shift := false) -> void:
	var e := InputEventKey.new()
	e.keycode = code; e.pressed = true; e.ctrl_pressed = ctrl; e.shift_pressed = shift
	Input.parse_input_event(e)
	await _wait(0.08)

## Qulayliklar: guruhlar, voqea, bekor yig'uvchi, radar buyrug'i, sotishni tasdiqlash, pauza
func _convenience(S: Sim, units: Array[Ent]) -> void:
	var c0: Vector2 = m.cam
	await _hit(KEY_1, true)
	m.world.selected = {units[0].id: true}
	await _hit(KEY_2, true)
	m.world.selected = {units[1].id: true}
	await _hit(KEY_2, false, true)
	await _hit(KEY_2)
	ok(m.selected().size() == 2, "guruhga qo'shish")
	Store.save_game("3", S, m.cam, m.groups)
	ok(Store.load_game("3").groups.get(KEY_1, []).size() == units.size(), "guruhlar saqlanadi")
	Store.remove_game("3")
	S.alert("sinov", S.starts[1].x * 32.0, S.starts[1].y * 32.0)
	await _wait(0.2)
	await _hit(KEY_V)
	ok(m.cam.distance_to(c0) > 200, "voqea joyiga o'tish")
	var hv := S.create_unit(0, "harvester", units[0].x + 40, units[0].y)
	hv.hs = "idle"
	await _hit(KEY_N)
	ok(m.world.selected.has(hv.id), "bekor yig'uvchi")
	# qurolsiz birlik dushmanga yurmaydi
	var foe := S.create_unit(1, "rifle", hv.x + 60, hv.y)
	foe.stance = Ent.CEASE
	S.compute_visibility()
	m.paused = true
	await _wait(0.1)   # yangi birlik ekrandagi ro'yxatga tushsin
	m.paused = false
	hv.order = "idle"
	m.command(U.to_screen(foe.x, foe.y, 9) - m.cam)
	ok(hv.order == "idle", "yig'uvchi hujumga bormaydi: %s, nishon %s" % [hv.order, m.pick(U.to_screen(foe.x, foe.y, 9) - m.cam)])
	foe.dead = true
	hv.dead = true
	# radar: o'ng tugma buyruq beradi, kamera joyida qoladi
	m.world.selected = {}
	for u in units: m.world.selected[u.id] = true
	m.cam = c0
	var pw := S.players[0].low_power
	var rd := S.create_building(0, "radar", S.starts[0].x - 5, S.starts[0].y + 6)
	var pl := S.create_building(0, "power", S.starts[0].x - 8, S.starts[0].y + 6)
	await _wait(0.4)
	ok(m.side.mini.enabled, "radar yoqildi (%s)" % pw)
	await _click(MOUSE_BUTTON_RIGHT, m.side.mini.get_global_rect().get_center())
	ok(units.all(func(u: Ent) -> bool: return u.order == "move") and m.cam == c0, "radardan buyruq")
	m.attack_mode = true
	await _wait(0.1)
	await _click(MOUSE_BUTTON_LEFT, m.side.mini.get_global_rect().get_center())
	ok(units.all(func(u: Ent) -> bool: return u.order == "amove") and m.cam == c0 and not m.attack_mode, "radardan hujumkor yurish")
	for u in units: S.order_stop(u)
	# ta'mirlash va sotish rejimlari: kursor va binoni bosish
	m.center_on(rd.x, rd.y)
	rd.hp = rd.max_hp * 0.3
	var at: Vector2 = U.to_screen(rd.x, rd.y) - m.cam
	await _move(at)
	await _hit(KEY_G)
	await _wait(0.2)
	ok(m.tool == "repair" and m.side._tool_btn.repair.button_pressed, "G: ta'mir rejimi")
	ok(Input.get_current_cursor_shape() in m.TOOL_CURSOR.repair, "kursor kalitga aylandi")
	await _click(MOUSE_BUTTON_LEFT, at)
	ok(rd.repairing and m.tool == "repair", "bosilgan bino ta'mirlanmoqda, rejim yoniq")
	_shot("tamir")
	await _click(MOUSE_BUTTON_RIGHT, at)
	ok(m.tool == "", "o'ng tugma rejimni tugatdi")
	await _click(MOUSE_BUTTON_LEFT, m.side._tool_btn.sell.get_global_rect().get_center())
	await _wait(0.2)
	ok(Input.get_current_cursor_shape() == Input.CURSOR_ARROW, "panel ustida oddiy kursor")
	await _move(at)
	ok(m.tool == "sell" and Input.get_current_cursor_shape() in m.TOOL_CURSOR.sell, "sotish tugmasi va kursori")
	var ps := S.create_building(1, "power", S.starts[0].x - 5, S.starts[0].y + 10)
	ps.seen = true
	m._tool_click(U.to_screen(ps.x, ps.y) - m.cam)
	ok(not ps.dead, "raqib binosi sotilmaydi")
	ps.dead = true
	await _click(MOUSE_BUTTON_LEFT, U.to_screen(pl.x, pl.y) - m.cam)
	ok(pl.dead and not rd.dead, "bosilgan bino sotildi")
	await _hit(KEY_ESCAPE)
	ok(m.tool == "" and not m.menu.visible, "Esc rejimni tugatdi")
	# tugma bosilgan holda menyu ochilsa, tanlash ramkasi osilib qolmaydi
	m._drag = Vector2(200, 200)
	m.show_menu()
	ok(m._drag == Vector2.INF, "menyu ochilganda ramka bekor bo'ladi")
	m.menu.close()
	# tanlangan binoni sotish ikki bosishda, pauza yozuvi
	m.world.selected = {rd.id: true}
	await _hit(KEY_DELETE)
	ok(not rd.dead, "bir bosishda sotilmaydi")
	await _hit(KEY_DELETE)
	ok(rd.dead, "ikkinchi bosishda sotildi")
	pl.dead = true
	await _hit(KEY_P)
	ok(m.paused and m._pause.visible, "pauza yozuvi")
	_fog_ok()
	_shot("pauza")
	await _hit(KEY_P)
	await _hit(KEY_EQUAL)
	ok(m.settings.speed == 1.5, "tezlik oshdi")
	# uzoq qotgan kadrdagi ortiqcha vaqtni _run tashlab yuboradi, shuning uchun uchtagacha urinish
	var gone := 0.0
	for i in 3:
		var t0 := S.time
		await _wait(1.0)
		gone = S.time - t0
		if gone > 1.25: break
	ok(gone > 1.25 and gone < 1.8, "1.5 baravar tez: %.2f" % gone)
	_shot("tezlik")
	await _hit(KEY_MINUS)
	ok(m.settings.speed == 1.0, "tezlik qaytdi")
	m.world.selected = {}
	for u in units: m.world.selected[u.id] = true
	m.cam = c0
	await _wait(0.2)

## Devor chizish, minora yo'nalishi va ponton: haqiqiy sichqoncha bilan
func _defence(st: Vector2i) -> void:
	var S: Sim = m.S
	var scr := func(x: float, y: float) -> Vector2: return U.to_screen((x + 0.5) * 32, (y + 0.5) * 32) - m.cam
	var walls := func() -> int: return S.entities.filter(func(e: Ent) -> bool: return e.kind == "wall" and e.owner == 0 and not e.dead).size()
	m._cancel_modes()
	m._acc = -1e6   # simulyatsiya to'xtab turadi: yurgan birliklar natijani o'zgartirmasin
	for e in S.entities: if e.is_unit and e.owner == 1: e.dead = true
	S.explored.fill(1)
	var at := Vector2i(-1, -1)
	for r in range(3, 14): for y in range(st.y - r, st.y + r): for x in range(st.x - r, st.x + r): if at.x < 0 and range(5).all(func(i: int) -> bool: return range(4).all(func(j: int) -> bool: return S.can_place("wall", x + i, y + j, 0, true))): at = Vector2i(x, y)
	ok(at.x >= 0, "devor uchun joy")
	m.center_on((at.x + 2) * 32, (at.y + 2) * 32)
	await _wait(0.2)
	var n0: int = walls.call()
	m._on_build("wall", 1, false)
	ok(m.placing == "wall", "devor darhol chiziladi")
	await _drag_mouse(scr.call(at.x, at.y), scr.call(at.x + 4, at.y), "devor")
	ok(walls.call() - n0 == 5 and m.placing == "wall", "sudrab 5 bo'lak devor (%d)" % (walls.call() - n0))
	await _click(MOUSE_BUTTON_RIGHT, scr.call(at.x, at.y))
	ok(m.placing == "", "o'ng tugma devorni tugatadi")
	# minora: bir bosishda quriladi
	for k: String in ["cannon", "turret"]:
		var spot := Vector2i(-1, -1)
		var wet := k == "turret"
		for r in range(3, 18): for y in range(maxi(0, st.y - r), mini(S.H, st.y + r)): for x in range(maxi(0, st.x - r), mini(S.W, st.x + r)): if spot.x < 0 and (S.terrain[y * S.W + x] == U.Ter.WATER) == wet and S.can_place(k, x, y, 0, true): spot = Vector2i(x, y)
		ok(spot.x >= 0, k + " uchun joy")
		m.center_on(spot.x * 32, spot.y * 32)
		var q: Player.Queue = S.players[0].queues.defense
		q.list.assign([k])
		q.ready = true
		m._on_build(k, 1, false)
		await _wait(0.2)
		await _click(MOUSE_BUTTON_LEFT, scr.call(spot.x, spot.y))
		var tw: Ent = null
		for e in S.entities: if e.kind == k and e.tx == spot.x and e.ty == spot.y: tw = e
		ok(tw != null and tw.afloat == wet and m.placing == "", "%s: qurildi" % k)
		if tw == null: continue
		tw.built = 1.0
		m.world.selected = {tw.id: true}
		await _wait(0.2)
		m.side.set_tab("defense")
		await _wait(0.4)
		_shot("minora_" + k)
	m.world.selected = {}
	m._acc = 0.0

func _drag_mouse(a: Vector2, b: Vector2, shot: String) -> void:
	_btn(MOUSE_BUTTON_LEFT, a, true)
	await _wait(0.1)
	for i in 4:
		var mv := InputEventMouseMotion.new()
		mv.position = a.lerp(b, (i + 1) / 4.0)
		mv.global_position = mv.position
		Input.warp_mouse(mv.position)
		Input.parse_input_event(mv)
		await _wait(0.05)
	await _wait(0.15)
	_shot(shot)
	_btn(MOUSE_BUTTON_LEFT, b, false)
	await _wait(0.1)

func _fast(sec: float) -> void:
	for i in int(sec * 30): m.S.step(U.TICK)

func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout

func _btn(b: MouseButton, p: Vector2, down: bool, shift := false) -> void:
	var e := InputEventMouseButton.new()
	e.shift_pressed = shift
	e.button_index = b; e.pressed = down; e.position = p; e.global_position = p
	Input.parse_input_event(e)

func _click(b: MouseButton, p: Vector2) -> void:
	_btn(b, p, true)
	await _wait(0.06)
	_btn(b, p, false)
	await _wait(0.06)

func _move(p: Vector2) -> void:
	var e := InputEventMouseMotion.new()
	e.position = p; e.global_position = p
	Input.parse_input_event(e)
	await _wait(0.1)

func _drag(a: Vector2, b: Vector2) -> void:
	_btn(MOUSE_BUTTON_LEFT, a, true)
	await _wait(0.06)
	_btn(MOUSE_BUTTON_LEFT, b, false)
	await _wait(0.06)

func _shot(n: String) -> void:
	get_viewport().get_texture().get_image().save_png("res://tests/output/%s.png" % n)

## A + daraxtni bosish: nishon belgisi, qulash, to'nka
func _fell() -> void:
	var S: Sim = m.S
	var cam0: Vector2 = m.cam
	var hq := Vector2(S.starts[0]) * 32
	var i := -1
	for j in S.W * S.H:
		if S.terrain[j] != U.Ter.TREE or not S.explored[j]: continue
		if i < 0 or Vector2(j % S.W, j / S.W).distance_to(hq / 32) < Vector2(i % S.W, i / S.W).distance_to(hq / 32): i = j
	if i < 0:
		ok(false, "ko'rinadigan daraxt yo'q")
		return
	var at := Vector2(i % S.W, i / S.W) * 32
	var p := S.path.nearest_free(i % S.W, i / S.W, S.starts[0].x, S.starts[0].y, 8)
	var us: Array[Ent] = []
	for k in 3: us.append(S.create_unit(0, "ltank", p.x * 32 + 16 + k * 20, p.y * 32 + 16))
	S.compute_visibility()
	var old: Dictionary = m.world.selected.duplicate()
	m._select(us)
	m.cam = U.to_screen(at.x, at.y) - m._view_size() / 2
	m._clamp_cam()
	await _wait(0.3)
	var t := S.get_ent(S.tree_id(i, 0))
	var q: Vector2 = U.to_screen(t.x, t.y, 8) - m.cam
	t = m.pick_tree(q)
	ok(t != null, "daraxtni tanlash")
	m.do_action("amove")
	await _click(MOUSE_BUTTON_LEFT, q)
	ok(us.all(func(u: Ent) -> bool: return u.order == "attack" and u.otarget == t.id), "daraxtga hujum")
	m.world.aim_tree = t.id
	var w0: int = S.wood_ver
	for k in 80:
		await _wait(0.1)
		if S.wood_ver > w0: break
	ok(S.wood_ver > w0, "daraxt yiqildi")
	await _wait(0.45)
	_shot("daraxt")
	for j in S.W * S.H: if S.terrain[j] == U.Ter.TREE and Vector2(j % S.W * 32, j / S.W * 32).distance_to(at) < 90: for k in S.trees_at(j): S.hurt_tree(S.tree_id(j, k), 999, at)
	await _wait(2.0)
	_shot("tonka")
	for u in us: u.dead = true
	m.world.selected = old
	m.cam = cam0

## Tuman cheti miltillamasin (sprite teksturasi alohida) va xarita cheti ochilmasdan ko'rinmasin
func _fog_ok() -> void:
	var w: WorldView = m.world
	ok(w._fog.texture != w.fog_tex and w._fog.texture.get_size() == w.fog_tex.get_size(), "tuman teksturasi alohida")
	var S: Sim = m.S
	var bad := 0
	var n := 0
	for y in range(1, S.H - 1):
		for x in range(1, S.W - 1):
			if S.terrain[y * S.W + x] != 5: continue
			var near := []
			for d in MapGen.NB4:
				if S.terrain[(y + d.y) * S.W + x + d.x] != 5: near.append(w._fog_d[((y + d.y + 2) * (S.W + 4) + x + d.x + 2) * 2 + 1])
			if near.is_empty(): continue
			n += 1
			if w._fog_d[((y + 2) * (S.W + 4) + x + 2) * 2 + 1] not in near: bad += 1
	ok(n > 0 and bad == 0, "xarita cheti tumani (%d katak, %d xato)" % [n, bad])
