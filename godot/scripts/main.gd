extends Node
## Asosiy tsikl, kamera, sichqoncha va klaviatura boshqaruvi. Menyular: menu.gd

const SIDE := 236.0
const T := U.TILE

var S: Sim
var demo: Sim                     # menyu orqasidagi jang: ikki kompyuter o'zaro (S emas: saqlanmaydi, ovozi yo'q)
var _demo_a := 0.0
var cam := Vector2.ZERO           # ko'rinishning chap-yuqori burchagi (proyeksiya koordinatalarida)
var paused := false
var groups := {}                  # raqam -> birliklar id lari (saqlanadi)
var last_event := Vector2.INF      # oxirgi ogohlantirish joyi (V)
var _sell := [[], 0]               # sotishni tasdiqlash: [bino id lari, vaqt]
var _obj_key := ""
var placing := ""
var super_mode := false
var attack_mode := false
var patrol_mode := false
var tool := ""                   # "repair" yoki "sell": bosilgan o'z binosiga shu amal qo'llanadi (G, Y)
## Rejimdagi kursorlar: [nishon to'g'ri, xira]. Tizimning ishlatilmaydigan shakllari o'rniga ikonkalar qo'yiladi
const TOOL_CURSOR := {repair = [Input.CURSOR_DRAG, Input.CURSOR_FDIAGSIZE], sell = [Input.CURSOR_CAN_DROP, Input.CURSOR_BDIAGSIZE]}
var edge_scroll := true         # sinovda o'chiriladi (haqiqiy sichqoncha xalaqit bermasin)
## Tanlangan birlik nishonning ichiga kira oladi (yoki joy yo'q: xira); muhandis o'z binosini ta'mirlaydi
const ENTER_CURSOR := {enter = Input.CURSOR_VSPLIT, full = Input.CURSOR_HSPLIT, repair = Input.CURSOR_DRAG}
const ENTER_COLOR := Color("9cff9c")
var _acc := 0.0
var _edge_t := 0.0
var _ui_t := 0.0
var _last_group := [0, 0]
var _drag := Vector2.INF          # ramka boshi (ekran)
var _pan := Vector2.INF           # o'ng/o'rta tugma bosilgan joy
var _panned := false
var world := WorldView.new()
var side := Sidebar.new()
var _box := Control.new()
var fps := FpsMeter.new()
var _notes := VBoxContainer.new()
var hud := Hud.new()
var menu := GameMenu.new(self)
var settings := Store.settings()
var _objectives := VBoxContainer.new()
var _pause := Label.new()
var _obj_box := PanelContainer.new()
var _radar := Minimap.new()       # katta radar (M)
var _drag_to := Vector2.ZERO
var talk := Talk.new()            # missiya dialoglari
var _loading := false             # yangi jang: yer chizilyapti, vaqt to'xtab turadi
var _wait_text := Label.new()
var _veil := ColorRect.new()      # bosqich almashganda (kun vaqti) qora parda
var _look := ""                   # ekrandagi kun vaqti
var _cut: Cutscene
var _roster := Control.new()      # uch va undan ko'p tomonli jangda ishtirokchilar ro'yxati
var _auto_t := 60.0

func _ready() -> void:
	add_child(world)
	for k: String in TOOL_CURSOR:
		for i in 2: Input.set_custom_mouse_cursor(Icons.cursor(k, Sidebar.TOOLS[k][2], i == 1), TOOL_CURSOR[k][i], Vector2(14, 14))
	for i in 2: Input.set_custom_mouse_cursor(Icons.cursor("enter", ENTER_COLOR, i == 1), ENTER_CURSOR["full" if i else "enter"], Vector2(14, 14))
	var ui := CanvasLayer.new()
	add_child(ui)
	_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.draw.connect(_draw_box)
	ui.add_child(_box)
	var top := VBoxContainer.new()
	top.position = Vector2(12, 12)
	top.theme = UiTheme.get_theme()   # xabarlar va vazifalar
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(top)
	_obj_box.add_theme_stylebox_override("panel", UiTheme.box(Color("16131ae0"), Color("51485d"), 12, 8))
	top.add_theme_constant_override("separation", 8)
	_notes.add_theme_constant_override("separation", 3)
	_obj_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_obj_box.add_child(_objectives)
	_obj_box.visible = false
	top.add_child(_obj_box)
	top.add_child(_notes)
	_roster.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_roster.draw.connect(_draw_roster)
	ui.add_child(_roster)
	ui.add_child(hud)
	ui.move_child(top, -1)   # xabarlar bosilsin: guruhlar qatori ustida
	_veil.color = Color("08070b")
	_veil.set_anchors_preset(Control.PRESET_FULL_RECT)
	_veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_veil.visible = false
	_wait_text.theme = UiTheme.get_theme()
	UiTheme.type(_wait_text, 19)
	_wait_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_wait_text.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_wait_text.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_veil.add_child(_wait_text)
	ui.add_child(_veil)
	ui.move_child(_veil, 1)   # xarita ustida, panel va dialoglar ostida
	ui.add_child(talk)
	talk.chosen.connect(func(i: int) -> void: if S: Campaign.choose(S, i))
	hud.group_clicked.connect(func(k: int) -> void: _group(k, false, false))
	_notes.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pause.text = "PAUZA  ·  P: davom etiş"
	UiTheme.type(_pause, 22)
	_pause.add_theme_color_override("font_color", Color("ffc04a"))
	_pause.add_theme_color_override("font_outline_color", Color.BLACK)
	_pause.add_theme_constant_override("outline_size", 8)
	_pause.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_pause.anchor_right = 1
	_pause.offset_right = -SIDE
	_pause.anchor_top = 1; _pause.anchor_bottom = 1
	_pause.offset_top = -94; _pause.offset_bottom = -58   # guruhlar qatoridan yuqorida
	_pause.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pause.visible = false
	ui.add_child(_pause)
	ui.add_child(side)
	side.anchor_left = 1; side.anchor_right = 1; side.anchor_bottom = 1
	side.offset_left = -SIDE
	side.theme = UiTheme.get_theme()
	_radar.theme = side.theme
	side.visible = false
	for mm: Minimap in [side.mini, _radar]:
		mm.jump.connect(func(p: Vector2) -> void: cam = p - _view_size() / 2; _clamp_cam())
		mm.order.connect(_radar_order)
	side.build_clicked.connect(_on_build)
	side.action.connect(do_action)
	side.super_clicked.connect(func() -> void: _cancel_modes(); super_mode = true)
	side.tool_clicked.connect(set_tool)
	side.kind_clicked.connect(func(kind: String, remove: bool) -> void:
		for e in selected(): if (e.kind == kind) == remove: world.selected.erase(e.id)
		_ui_t = 0)
	side.menu_clicked.connect(show_menu)
	_radar.visible = false
	ui.add_child(_radar)
	ui.add_child(menu)
	fps.visible = settings.fps
	world.all_hp = settings.hp
	ui.add_child(fps)
	side.visibility_changed.connect(_place_fps)
	_place_fps()
	apply_sound()
	world.quality = settings.gfx
	if settings.full: set_full(true)
	menu.open("main")
	_warm_shaders()
	_start_demo.call_deferred()

## Shaderlar birinchi kadrda (dastur ochilayotganda) tayyorlanadi: aks holda menyu ochilgach yarim soniya qotib qoladi
func _warm_shaders() -> void:
	var vp := SubViewport.new()
	vp.size = Vector2i(16, 16)
	vp.disable_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	for n: String in ["terrain", "terrain_show", "fog", "fog_show", "team", "shadow"]:
		var c := TextureRect.new()
		c.texture = Sprites.sheet
		c.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		c.size = Vector2(16, 16)
		c.material = ShaderMaterial.new()
		(c.material as ShaderMaterial).shader = load("res://shaders/%s.gdshader" % n)
		vp.add_child(c)
	add_child(vp)
	await get_tree().create_timer(0.5).timeout
	vp.queue_free()

func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_CLOSE_REQUEST: autosave()
		NOTIFICATION_EXIT_TREE:
			_stop_demo()
			# dastur yopilishidan oldin umumiy rasmlar bo'shatiladi, aks holda jurnalga "leaked" xatosi yoziladi
			for shape: int in TOOL_CURSOR.repair + TOOL_CURSOR.sell + ENTER_CURSOR.values(): Input.set_custom_mouse_cursor(null, shape)
			Icons._cache.clear()
			Icons._hi.clear()
			WorldView._craters.clear()
			WorldView._glow_tex = null

func _place_fps() -> void:
	fps.place(SIDE + 10.0 if side.visible else 10.0)

## HP chizig'i hamma obyektda doim (F4 yoki Sozlamalar)
func show_hp(on: bool) -> void:
	settings.hp = on
	world.all_hp = on
	Store.write("settings", settings)

func show_fps(on: bool) -> void:
	settings.fps = on
	fps.visible = on
	Store.write("settings", settings)

func set_gfx(q: int) -> void:
	settings.gfx = q
	world.set_quality(q)
	Store.write("settings", settings)

func apply_sound() -> void:
	Snd.set_volume(settings.volume)
	Snd.set_parts(settings.music_vol, settings.fx_vol)
	Snd.set_music(settings.music)

func set_full(on: bool) -> void:
	settings.full = on
	get_window().mode = Window.MODE_FULLSCREEN if on else Window.MODE_WINDOWED
	Store.write("settings", settings)

func show_menu() -> void:
	# tugma menyu ustida qo'yib yuborilsa hodisasi kelmaydi: boshlangan ramka, devor va surish osilib qolmasin
	_drag = Vector2.INF
	_pan = Vector2.INF
	_panned = false
	_cam_v = Vector2.ZERO
	world.wall_from = Vector2i(-1, -1)
	menu.open("pause" if S else "main")

func hide_menu() -> void:
	menu.close()

func toggle_radar() -> void:
	if S == null or menu.visible: return
	_radar.visible = not _radar.visible
	var w := minf(_view_size().x - 40, (get_viewport().get_visible_rect().size.y - 60) * 2)
	_radar.size = Vector2(w, w / 2)
	_radar.position = Vector2((_view_size().x - w) / 2, (get_viewport().get_visible_rect().size.y - w / 2) / 2)

func new_game(seed_: int, size: int, faction := 0, difficulty := "normal", colony := "") -> void:
	_drop_job()
	start_sim(Sim.new(seed_, size, faction, difficulty, colony))
	notify("Maslahat: avval Elektr stansiyasi, keyin Ruda zavodi quring")

## Ishtirokchilar: rangi, nomi, jamoasi; mag'lub bo'lgani o'chirib chiziladi
func _draw_roster() -> void:
	if S == null or S.sides.size() < 3: return
	var font := UiTheme.font(12)
	var y := _box.size.y - 12 - S.sides.size() * 17
	_roster.draw_rect(Rect2(8, y - 5, 168, S.sides.size() * 17 + 9), Color("121016c8"))
	for o in S.sides:
		var out: bool = S.players[o].lost
		_roster.draw_rect(Rect2(14, y + 2, 11, 11), Color(DB.teams[o].color).darkened(0.6 if out else 0.0))
		var col := Color("6e6578") if out else Color("9cff9c") if o == 0 else Color("7fd6ff") if S.friends(o, 0) else Color("f1e7da")
		_roster.draw_string(font, Vector2(31, y + 12), S.player_name(o), HORIZONTAL_ALIGNMENT_LEFT, 90, UiTheme.px(12), col)
		_roster.draw_string(font, Vector2(112, y + 12), "%d-jamoa" % (S.team[o] + 1), HORIZONTAL_ALIGNMENT_RIGHT, 58, UiTheme.px(12), Color("9b91a5") if not out else col)
		if out: _roster.draw_line(Vector2(30, y + 8), Vector2(172, y + 8), Color("ff6a5a"), 1)
		y += 17

## Tezkor jang: ishtirokchilar ro'yxati bilan (lobby.gd, Sim.lobby)
## Og'ir tayyorgarlik (xarita yaratish, yer jadvallari) boshqa oqimda: oyna qotmaydi. Bir vaqtda bittasi, chunki `Sim.new` umumiy `DB.teams` ni o'zgartiradi
var _job := -1
var _made: Sim
var _made_land := {}   # yer jadvallari
var _made_map := {}    # radar rasmi
var _made_view := {}   # daraxt, qoya va suv ro'yxati
var _then := Callable()
var _battle_job := false   # jang tayyorlanyapti (menyu foni emas)

func _make(make: Callable, then: Callable) -> void:
	_drop_job()
	_then = then
	_job = WorkerThreadPool.add_task(func() -> void:
		var d: Sim = make.call()
		d.path.warm()
		_made_land = TerrainView.prepare(d)
		_made_view = WorldView.prepare(d)
		_made_map = Minimap.paint(d)
		_made = d, true)

var _dressed := -1

## true — bu kadrda og'ir ish qilindi, chizish keyingisiga qoladi
func _check_job() -> bool:
	if _job < 0 or not WorkerThreadPool.is_task_completed(_job): return false
	if _battle_job and _dressed != _job:   # mavzu rasmlari alohida kadrda ochiladi
		_dressed = _job
		Sprites.set_theme(_made.theme)
		return true
	WorkerThreadPool.wait_for_task_completion(_job)
	_job = -1
	_battle_job = false
	var d := _made
	_made = null
	world.terrain.ready_ = _made_land
	world.ready_ = _made_view
	side.mini.ready_ = _made_map
	_radar.ready_ = _made_map
	_made_land = {}
	_made_view = {}
	_made_map = {}
	_then.call(d)
	return true

func _drop_job() -> void:
	if _job < 0: return
	WorkerThreadPool.wait_for_task_completion(_job)
	_job = -1
	_battle_job = false
	_made.close()
	_made = null
	_made_land = {}
	_made_view = {}
	_made_map = {}

## Jangni fonda tayyorlab, keyin boshlaydi; shu payt "Xarita tayyorlanmoqda" pardasi turadi
func launch(make: Callable, then := Callable()) -> void:
	_leave()
	_make(make, func(d: Sim) -> void:
		start_sim(d)
		if then.is_valid(): then.call())
	_battle_job = true
	_veil.visible = true
	_veil.color.a = 1
	_wait_text.visible = true
	_wait_text.text = "Xarita tayyorlanmoqda"

func make_battle(seed_: int, size: int, list: Array, theme: String, gen: int, supers := true) -> Sim:
	var sim := Sim.new(seed_, size, int(list[0].faction), "normal", list[0].colony, "", true, true, gen, list)
	sim.theme = theme
	sim.supers = supers
	return sim

func new_battle(seed_: int, size: int, list: Array, theme := "kun", gen := 3) -> void:
	_drop_job()
	start_sim(make_battle(seed_, size, list, theme, gen))
	first_tip()

func first_tip() -> void:
	notify("Maslahat: avval Elektr stansiyasi, keyin Ruda zavodi quring")

func start_mission(id: String, difficulty: String) -> void:
	# sahna birinchi safar o'zi ko'rsatiladi, keyin faqat brifingdagi tugma bilan
	var seen: Array = settings.get("intros", [])
	if Campaign.get_mission(id).get("intro", false) and not seen.has(id):
		settings.intros = seen + [id]
		Store.write("settings", settings)
		play_intro(_begin_mission.bind(id, difficulty))
	else: _begin_mission(id, difficulty)

## Missiya oldi sahnasi; tugagach (yoki o'tkazib yuborilgach) then chaqiriladi
func play_intro(then: Callable) -> void:
	_leave()
	_cut = Cutscene.new()
	_cut.quality = settings.gfx
	_cut.done.connect(func() -> void:
		_cut.queue_free()
		_cut = null
		then.call())
	add_child(_cut)

## Hozirgi jang va menyu fonini yopadi: ekran keyingi sahna uchun bo'sh
func _leave() -> void:
	_stop_demo()
	Store.flush()
	if S: S.close()
	S = null
	_under = null
	hud.start(null)
	talk.clear()
	side.visible = false
	_radar.visible = false
	_obj_box.visible = false
	_pause.visible = false
	world.stop()
	hide_menu()

func _begin_mission(id: String, difficulty: String) -> void:
	launch(func() -> Sim: return Sim.for_mission(Campaign.get_mission(id), difficulty))

func load_slot(slot: String) -> bool:
	var d := Store.load_game(slot)
	if d.is_empty(): return false
	launch(func() -> Sim: return Sim.restore(d.sim), func() -> void:
		cam = d.cam
		groups = d.get("groups", {})
		_clamp_cam()
		notify("Öyin yuklandi"))
	return true

func start_sim(sim: Sim) -> void:
	_stop_demo()
	Store.flush()
	if S: S.close()
	S = sim
	S.path.warm()
	_begun = false
	_under = null
	for c in _notes.get_children(): c.queue_free()
	groups = {}
	last_event = Vector2.INF
	hud.start(S)
	_obj_key = ""
	_cancel_modes()
	_drag = Vector2.INF
	world.start(S)
	_look = S.theme
	# yer chizilib bo'lguncha (katta xaritada 2-3 s) jang kutadi: aks holda birinchi soniyalar uzilib-uzilib ko'rinadi
	_loading = true
	_veil.visible = true
	_veil.color.a = 1
	talk.clear()
	talk.faction = S.faction
	_share_map()
	side.start(S)
	_radar.start(S)
	_radar.visible = false
	side.visible = true
	paused = false
	_acc = 0
	_auto_t = 60
	hide_menu()
	home()
	S.step(U.TICK)
	_ui_t = 0

## Radar rasmi panel va katta radar uchun bir marta hisoblanadi
func _share_map() -> void:
	if side.mini.ready_.get("of") != S or side.mini.ready_.theme != S.theme: side.mini.ready_ = Minimap.paint(S)
	_radar.ready_ = side.mini.ready_

## wait: fayl yozilib bo'lguncha kutadi (menyuga chiqish, yopish); o'yin ichida fonda yoziladi
func autosave(wait := true) -> void:
	if S and S.over == "" and not Store.save_game("auto", S, cam, groups, wait): push_warning("Avtosaqlash ishlamadi")

## Asosiy menyuga: o'yin avtosaqlanadi va yopiladi
func quit_to_menu() -> void:
	autosave()
	Store.flush()
	if S: S.close()
	S = null
	_under = null
	hud.start(null)
	talk.clear()
	_veil.visible = false
	side.visible = false
	_radar.visible = false
	_obj_box.visible = false
	_pause.visible = false
	for c in _notes.get_children(): c.queue_free()
	world.stop()
	_start_demo()
	menu.open("main")

func _end_game() -> void:
	paused = true
	Store.record_result(S)
	if not S.mission.is_empty(): Campaign.record(S)
	Store.remove_game("auto")
	Snd.play("win" if S.over == "win" else "lose")
	_refresh_objectives()
	menu.open("end")

func _refresh_objectives() -> void:
	world.marks = Campaign.marks(S) if not S.mission.is_empty() else ([] as Array[Vector2])
	hud.marks = world.marks
	_obj_box.visible = not S.mission.is_empty()
	if not _obj_box.visible: return
	var list := Campaign.hud(S)
	var key := str(list)
	if key == _obj_key: return
	_obj_key = key
	for c in _objectives.get_children(): c.free()
	_obj_label(Campaign.get_mission(S.mission.id).title, Color("ffc04a"), 15)
	for o in list:
		_obj_label("• " + o.text + (" (bajarildi)" if o.state == "done" else ""), Color("9cff9c") if o.state == "done" else Color("ff8a6a") if o.state == "fail" else Color("f1e7da"), 13)
		if o.hint != "": _obj_label(o.hint, Color("b3a9bd"), 12)
	_obj_box.reset_size()

func _obj_label(t: String, c: Color, size: int) -> void:
	var l := Label.new()
	l.text = t
	l.add_theme_color_override("font_color", c)
	UiTheme.type(l, size)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 330
	_objectives.add_child(l)

## at — voqea joyi: bosilsa kamera o'sha yerga boradi
func notify(text: String, col := Color("f1e7da"), at := Vector2.INF) -> void:
	for c: Hud.Note in _notes.get_children(): if c.text == text: c.free()   # takror xabar yangisi bilan almashadi
	var icon: String = {"ff8a6a": "skull", "9cff9c": "check", "ffb070": "cease"}.get(col.to_html(false), "flag")
	var l := Hud.Note.new(text, col, icon, at.is_finite())
	if at.is_finite(): l.clicked.connect(func() -> void: center_on(at.x, at.y))
	_notes.add_child(l)
	if _notes.get_child_count() > 6: _notes.get_child(0).free()
	var tw := l.create_tween()
	l.modulate.a = 0
	tw.tween_property(l, "modulate:a", 1.0, 0.12)
	tw.tween_interval(6.0 if at.is_finite() else 3.5)
	tw.tween_property(l, "modulate:a", 0.0, 0.6)
	tw.tween_callback(l.queue_free)

func _warn(text: String) -> void:
	Snd.play("error")
	notify(text, Color("ffb070"))

# ---------- Kamera ----------
func _view_size() -> Vector2:
	return get_viewport().get_visible_rect().size - Vector2(SIDE, 0)

func _clamp_cam() -> void:
	var r := S.rect
	var v := _view_size()
	cam.x = r.get_center().x - v.x / 2 if v.x > r.size.x else clampf(cam.x, r.position.x, r.end.x - v.x)
	cam.y = r.get_center().y - v.y / 2 if v.y > r.size.y else clampf(cam.y, r.position.y, r.end.y - v.y)

func center_on(x: float, y: float) -> void:
	cam = U.to_screen(x, y) - _view_size() / 2
	_clamp_cam()

func home() -> void:
	var best: Ent = null
	for e in S.entities:
		if e.owner == 0 and (best == null or (e.kind == "hq" and best.kind != "hq") or (e.kind == "mcv" and best.kind != "hq")): best = e
	if best: center_on(best.x, best.y)

func to_world(m: Vector2) -> Vector2:
	return U.to_world(cam + m)

var _cam_v := Vector2.ZERO   # kamera tezligi: silliq oladi va silliq to'xtaydi
func _move_cam(dt: float) -> void:
	var sp: float = 900.0 * settings.scroll
	var to := Vector2.ZERO
	var d := Vector2(int(Input.is_key_pressed(KEY_RIGHT)) - int(Input.is_key_pressed(KEY_LEFT)), int(Input.is_key_pressed(KEY_DOWN)) - int(Input.is_key_pressed(KEY_UP)))
	to += d * sp
	var m := get_viewport().get_mouse_position()
	var full := get_viewport().get_visible_rect()
	if _panned and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		to += (m - _pan) * 5
	elif edge_scroll and _drag == Vector2.INF and get_window().has_focus() and full.has_point(m):
		var e := Vector2(int(m.x > full.size.x - 6) - int(m.x < 10), int(m.y > full.size.y - 10) - int(m.y < 6))
		_edge_t = _edge_t + dt if e != Vector2.ZERO else 0.0
		to += e * sp * (1 + minf(1.5, _edge_t * 1.2))
	_cam_v = _cam_v.lerp(to, 1 - exp(-dt * 14))
	if to == Vector2.ZERO and _cam_v.length_squared() < 100: _cam_v = Vector2.ZERO
	if _cam_v != Vector2.ZERO: cam += _cam_v * dt
	_clamp_cam()

var _over_t := 0.0
var _heat_t := 0.0

## Musiqa: menyu kuyi, o'yin kuyi, o'yin tugagach g'alaba/mag'lubiyat ohangi uchun qisqa jimlik
func _music_scene(dt: float) -> void:
	_over_t = _over_t + dt if S and S.over != "" else 0.0
	Snd.scene = "menu" if S == null or _over_t > 5 else "" if S.over != "" else "game"

## Jang shiddati: so'nggi 4 soniyada otgan yoki urilgan o'z obyektlarimiz soniga qarab. Urilgan bino va superqurol og'irroq
func _heat() -> float:
	var n := 0
	for e in S.entities:
		if e.owner == 0 and S.time - maxf(e.fired_t, e.hit_t) < 4: n += 1 if e.is_unit else 2
	if not S.strikes.is_empty(): n += 6
	return 0.0 if n == 0 else clampf(0.3 + n / 14.0, 0, 1)

func _process(dt: float) -> void:
	var t0 := Time.get_ticks_usec()
	_pace(dt)
	dt = minf(dt, 0.1)
	_music_scene(dt)
	hud.cam = Rect2(cam, _view_size())
	hud.groups = groups
	hud.chosen = world.selected
	if _check_job(): return   # ochilish kadri og'ir: birinchi chizish keyingisiga qoladi
	if S == null:
		_run_demo(dt)
		return
	_scenery(dt)
	if not menu.visible:
		_move_cam(dt)
		if not paused and not _loading: _run(dt)
		elif S.busy():
			S.finish()
			_acc = 0
	_pause.visible = paused and not menu.visible
	var m := get_viewport().get_mouse_position()
	var over_ui := m.x > get_viewport().get_visible_rect().size.x - SIDE or menu.visible or hud._has_point(m)
	# sichqoncha ostidagi obyekt ikki kadrda bir marta qidiriladi
	_pick_turn = not _pick_turn
	if _pick_turn or over_ui or tool != "": _under = null if over_ui else _tool_target(m) if tool != "" else pick(m)
	elif _under and _under.dead: _under = null
	var h := _under
	world.hover = h.id if h else 0
	var tree: Ent = pick_tree(m) if h == null and not over_ui and (attack_mode or Input.is_key_pressed(KEY_CTRL)) and not _own_units().is_empty() else null
	world.aim_tree = tree.id if tree else 0
	Input.set_default_cursor_shape(_cursor(h, over_ui))
	_update_ghost(m, over_ui)
	world.marker_t += dt
	var c := cam
	if S.shake > 0.3:
		var t := Time.get_ticks_msec() / 1000.0
		c += Vector2(sin(t * 67) + sin(t * 41), sin(t * 59 + 1) + sin(t * 37 + 2)) * 0.25 * S.shake
		S.shake *= pow(0.05, dt)
	world.position = -c.round()
	var v := Rect2(cam, _view_size())
	# kadr byudjeti: qadam ko'p vaqt olgan kadrda kutib tura oladigan ishlar (yaqin atrof ro'yxati, panel) keyingisiga qoladi
	var used := Time.get_ticks_usec() - t0
	world.room = clampi(5000 - used, 150, 1500)
	world.refresh(v, clampf(_acc / U.TICK, 0, 1))
	for mm: Minimap in [side.mini, _radar]:
		mm.cam = v
		mm.fog = world.fog_tex
		mm.aiming = attack_mode or patrol_mode or super_mode
	_drag_to = m
	_box.queue_redraw()
	_ui_t -= dt
	if _ui_t <= 0 and (used < 4000 or _ui_t < -0.06):
		_ui_t = 0.1 if world.ease_ < 2 else 0.2
		_ui_rest = true
		side.march = settings.march
		side.speed = settings.speed
		side.tool = tool
		side.refresh(selected())
	elif _ui_rest:   # ikkinchi yarmi keyingi kadrda
		_ui_rest = false
		_radar.enabled = side.mini.enabled
		_radar.no_radar = side.mini.no_radar
		_radar.no_power = side.mini.no_power
		_refresh_objectives()
		talk.offer(S.mission.get("choice", {}))
		_roster.visible = not menu.visible and S.sides.size() > 2
		_roster.queue_redraw()

## FPS ni bir me'yorda ushlash: 2 soniyada kadrlarning 8% idan ko'pi kechiksa ko'rinish bir pog'ona yengillashadi,
## tinchlansa qaytadi. Har qaytib og'irlashganda kutish cho'ziladi: ko'rinish u yoqdan-bu yoqqa sakramasin
var _late := 0
var _seen_n := 0
var _seen_t := 0.0
var _calm_t := 0.0
var _calm_need := 6.0
func _pace(dt: float) -> void:
	if S == null or paused or _loading or menu.visible or dt > 0.4:
		_late = 0
		_seen_n = 0
		_seen_t = 0
		return
	var hz := minf(DisplayServer.screen_get_refresh_rate() if _seen_n == 0 else _hz, 75)
	_hz = hz if hz > 20 else 60.0
	_seen_t += dt
	_seen_n += 1
	if dt > 1.4 / _hz: _late += 1
	if _seen_t < 2: return
	var part := float(_late) / _seen_n
	if part > 0.08:
		if world.ease_ < 2:
			if _calm_t > 0: _calm_need = minf(_calm_need * 2, 60)
			world.ease_ += 1
		_calm_t = 0
	elif part < 0.02:
		_calm_t += _seen_t
		if _calm_t >= _calm_need and world.ease_ > 0:
			world.ease_ -= 1
			_calm_t = 0.01
	_late = 0
	_seen_n = 0
	_seen_t = 0

var _hz := 60.0
var _fast_veil := false
var _ui_rest := false
var _under: Ent
var _pick_turn := false

## Missiya bosqichi kun vaqtini almashtirsa: ekran qorayadi, yer yangidan chiziladi va asta ochiladi
func _scenery(dt: float) -> void:
	talk.held = menu.visible or _loading
	_wait_text.visible = _loading
	if _loading: _wait_text.text = "Xarita tayyorlanmoqda %d%%" % roundi(world.terrain.progress() * 100)
	talk.position = Vector2(floorf((_view_size().x - talk.size.x) / 2), get_viewport().get_visible_rect().size.y - talk.size.y - 58)
	if _look != S.theme:
		_veil.visible = true
		_veil.color.a = minf(1, _veil.color.a + dt * 2.5)
		if _veil.color.a < 1: return
		_look = S.theme
		var chosen := world.selected.duplicate()
		world.start(S)
		world.selected.assign(chosen)
		_share_map()
		side.mini.start(S)
		_radar.start(S)
	elif _veil.visible and world.terrain.done():
		_veil.color.a = maxf(0, _veil.color.a - dt * (3.0 if _loading or _fast_veil else 1.2))
		_fast_veil = _loading or _fast_veil and _veil.color.a > 0
		_loading = false
		_veil.visible = _veil.color.a > 0

## Menyu foni: tayyor bazali kichik xarita, kamera ustida asta aylanadi
func _start_demo() -> void:
	if S or demo or _job >= 0: return
	_make(_new_demo, _show_demo)

func _new_demo() -> Sim:
	var land := randi() % Look.LANDS.size()
	var d := Sim.new(randi() % 100000, 64, 0, "normal", "", "", true, true, 3 + land)
	d.show_all = true
	d.theme = Look.LANDS[land][2] if Look.LANDS[land][2] != "" else Look.times().pick_random()
	d.rival = AI.new(d, 0)
	for o in 2:
		var st := d.starts[o]
		d.players[o].credits = 6000
		for k: String in ["power", "power", "refinery", "barracks", "factory", "cannon", "turret"]:
			var at := Vector2i(-1, -1)
			for r in range(3, 11):
				for i in 4 * r:
					var c := st + (Vector2i(i - r, -r) if i < 2 * r else Vector2i(i - 3 * r, r))
					if at.x < 0 and d.can_place(k, c.x, c.y, o): at = c
			if at.x >= 0: d.create_building(o, k, at.x, at.y)
		for i in 10:
			var q := d.path.nearest_free(d.W / 2 + (i % 5 - 2) * 2, d.H / 2 + (4 if o else -4) + i / 5 * 2, d.W / 2, d.H / 2, 12)
			if q.x >= 0: d.create_unit(o, ["htank", "rifle", "ltank", "rocket", "arty"][i % 5], q.x * T + T / 2.0, q.y * T + T / 2.0)
	d.compute_visibility()
	return d

func _show_demo(d: Sim) -> void:
	demo = d
	_acc = 0
	_begun = false
	world.start(d)
	menu.shade()

func _stop_demo() -> void:
	_drop_job()
	if demo == null: return
	world.stop()
	demo.close()
	demo = null

func _run_demo(dt: float) -> void:
	if demo == null: return
	_advance(demo, dt, 2)
	demo.events.clear()
	demo.sounds.clear()
	if demo.over != "" or demo.time > 900:
		_stop_demo()
		_start_demo()
		return
	_demo_a += dt * 0.03
	var v := get_viewport().get_visible_rect().size
	var room := ((demo.rect.size - v) / 2).max(Vector2.ZERO)
	var at := demo.rect.get_center() + Vector2(cos(_demo_a) * room.x * 0.6, sin(_demo_a * 1.7) * room.y * 0.6) - v / 2
	world.position = -at.round()
	world.refresh(Rect2(at, v), clampf(_acc / U.TICK, 0, 1))

## O'yin tezligi: + va - tugmalari yoki Sozlamalar
const SPEEDS: Array[float] = [0.5, 1.0, 1.5, 2.0, 3.0]
func set_speed(v: float) -> void:
	settings.speed = v
	Store.write("settings", settings)
	notify("Öyin tezligi: " + U.fmt_speed(v))
	_ui_t = 0

func _speed_step(d: int) -> void:
	set_speed(SPEEDS[clampi(maxi(0, SPEEDS.find(settings.speed)) + d, 0, SPEEDS.size() - 1)])

func _run(dt: float) -> void:
	if Store.saving():
		Store.save_step(Time.get_ticks_usec() + 5000)   # shu payt qadam hisoblanmaydi: uning vaqti saqlashga ketadi
		_acc = minf(_acc + dt * settings.speed, U.TICK)
	else: _advance(S, dt * settings.speed, 10)
	for ev in S.events:
		if ev.type == "say":
			talk.say(ev.who, ev.text)
			continue
		notify(ev.text, Color("ff8a6a") if ev.type == "alert" else Color("9cff9c") if ev.type == "ready" else Color("f1e7da"), Vector2(ev.get("x", INF), ev.get("y", INF)))
		if ev.get("x", INF) != INF:
			last_event = Vector2(ev.x, ev.y)
			side.mini.ping(last_event)
			_radar.ping(last_event)
			if ev.type == "alert": hud.alert(last_event)
		var what: String = "alert" if ev.type == "alert" else ev.get("snd", "")
		if what != "": Snd.play(what)
	S.events.clear()
	# Joyi bor ovozlar ekrandagi o'rniga qarab chapdan yoki o'ngdan, uzoqdagisi pastroq eshitiladi
	var hear := Rect2(cam, _view_size())
	for q in S.sounds:
		if q[1] == INF:
			Snd.play(q[0])
			continue
		if q[0] in Snd.CALM and S.vis[0][clampi(S.tile_of(q[1], q[2]), 0, S.vis[0].size() - 1)] == 0: continue   # tumandagi raqib nima qilayotgani eshitilmaydi
		var at := Snd.place_of(U.to_screen(q[1], q[2]), hear)
		if at[1] > 0: Snd.play(q[0], at[0], at[1])
	S.sounds.clear()
	_heat_t -= dt
	if _heat_t <= 0:
		_heat_t = 0.5
		Snd.heat = _heat()
	_auto_t -= dt
	if _auto_t <= 0:
		_auto_t = 60
		autosave(false)
	if S.over != "": _end_game()

## Vaqtni oldinga suradi. Keyingi qadam oldindan boshlanib, unga qadar qolgan kadrlarga teng bo'linadi: og'ir qadam bitta kadrga tushmaydi
var _cost := 4000.0   # qadam narxi: so'nggi og'ir qadamlarga qarab (mks)
var _spent := 0
var _slip := 0       # tayyor bo'lmagan qadam necha kadr kechikdi
var _begun := false   # keyingi qadam oldindan boshlangan
func _advance(q: Sim, dt: float, most: int) -> void:
	_acc += dt
	var n := 0
	var first := Time.get_ticks_usec()
	while _acc >= U.TICK and n < most:
		var t := Time.get_ticks_usec()
		# sekin protsessorda bir kadrda bir necha og'ir qadamni quvish kadrni yana cho'zadi: o'yin biroz sekinlashsin, lekin qotmasin
		if n > 0 and t - first + _cost > 14000: break
		# og'ir qadam ulgurmadi: qolgani bitta kadrga tiqilmaydi, natijasi bir necha kadr kechikadi (keyingi qadamlar yetib oladi)
		if n == 0 and _begun and q.pending() and _slip < 6 and _acc < U.TICK * 4:
			q.advance(t + 4000 + _slip * 1000)
			if q.pending():
				_slip += 1
				_spent += Time.get_ticks_usec() - t
				return
		_slip = 0
		if _begun: q.finish()
		else:
			_spent = 0
			q.step(U.TICK)
		_cost = maxf(_cost * 0.97, _spent + Time.get_ticks_usec() - t)
		_spent = 0
		_begun = false
		_acc -= U.TICK
		n += 1
	_acc = minf(_acc, U.TICK)
	var frames := ceilf((U.TICK - _acc) / maxf(dt, 0.0001))   # keyingi qadamgacha qolgan kadrlar
	if frames < 1 or q.over != "": return
	var from := Time.get_ticks_usec()
	if not _begun: q.begin(U.TICK)
	_begun = true
	if q.busy(): q.advance(from + int(maxf(_cost - _spent, 300) / (frames + 1)))
	_spent += Time.get_ticks_usec() - from

func _update_ghost(m: Vector2, over_ui: bool) -> void:
	world.ghost = "" if over_ui else placing
	if placing == "": return
	world.wall_box = Input.is_key_pressed(KEY_SHIFT)
	var d: Dictionary = DB.buildings[placing]
	var w := to_world(m) / T
	world.ghost_tile = Vector2i(floori(w.x - d.w / 2 + 0.5), floori(w.y - d.h / 2 + 0.5))

# ---------- Tanlash ----------
func selected() -> Array[Ent]:
	var out: Array[Ent] = []
	for id: int in world.selected:
		if S.by_id.has(id): out.append(S.by_id[id])
	return out

func _own_units() -> Array[Ent]:
	return selected().filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0)

func _select(list: Array, add := false) -> void:
	if not add: world.selected.clear()
	for e: Ent in list: world.selected[e.id] = true
	if not list.is_empty() and list[0].owner == 0: Snd.play("sel_" + list[0].kind)
	# birliklar va binolar birga tanlanmaydi
	if not _own_units().is_empty():
		for e in selected():
			if not e.is_unit: world.selected.erase(e.id)
	_ui_t = 0

func pick(m: Vector2) -> Ent:
	var p := cam + m
	var best: Ent = null
	var bd := INF
	# ekrandagi obyektlar ro'yxati tayyor: butun xaritani aylanib chiqish shart emas
	for i in world._ground.size() + world._air.size():
		var it := world._ground[i] if i < world._ground.size() else world._air[i - world._ground.size()]
		if absf(it.pos.x - p.x) > 60 or absf(it.pos.y - p.y) > 90: continue
		var e := it.e
		if not e.is_unit or e.dead: continue
		var z := e.alt() + 4 if e.is_air() else 9.0 if e.infantry else 7.0
		var d := ((p - U.to_screen(e.x, e.y, z)) * Vector2(0.8, 1)).length()
		if d < bd and d < (11.0 if e.infantry else e.radius * 1.4 + 4) and S.visible_to_player(e):
			bd = d
			best = e
	return best if best else pick_building(m)

## Sichqoncha ostidagi daraxt: tanasi va shoxlari
func pick_tree(m: Vector2) -> Ent:
	var p := cam + m
	var c := U.to_world(p) / T
	var best: Ent = null
	for y in range(maxi(0, int(c.y) - 1), mini(S.H, int(c.y) + 3)):
		for x in range(maxi(0, int(c.x) - 1), mini(S.W, int(c.x) + 3)):
			var i := y * S.W + x
			if S.terrain[i] != U.Ter.TREE or not S.explored[i]: continue
			for k in S.trees_at(i):
				if not S.tree_up(i, k): continue
				var q := S.tree_pos(i, k)
				# ustma-ust tushsa, oldindagisi
				if Rect2(U.to_screen(q.x, q.y) - Vector2(10, 26), Vector2(20, 30)).has_point(p) and (best == null or q.x + q.y > best.x + best.y): best = S.get_ent(S.tree_id(i, k))
	return best

func pick_building(m: Vector2) -> Ent:
	var p := cam + m
	var best: Ent = null
	# faqat ekrandagilari: binolar chizish ro'yxatida, ko'priklar yer qatlamida
	var near: Array[Ent] = []
	for it in world._ground: if it.e and not it.e.is_unit and absf(it.pos.x - p.x) < 110 and absf(it.pos.y - p.y) < 90: near.append(it.e)
	for e in world._yard_e: if e.kind == "bridge": near.append(e)
	for e in near:
		if e.dead or not e.seen or (best and e.x + e.y <= best.x + best.y): continue
		for z: float in ([0.0] if e.kind == "bridge" or e.kind == "wall" else [0.0, 14.0, 28.0]):
			if Rect2(e.tx, e.ty, e.w, e.h).has_point(U.to_world(p + Vector2(0, z)) / T):
				best = e
				break
	return best

func _own_in(r: Rect2, kind := "") -> Array[Ent]:
	return S.entities.filter(func(e: Ent) -> bool:
		return e.is_unit and e.owner == 0 and (kind == "" or e.kind == kind) and r.has_point(U.to_screen(e.x, e.y, e.alt())))

# ---------- Buyruqlar ----------
func _mark(p: Vector2, col: Color) -> void:
	world.marker = p
	world.marker_t = 0
	world.marker_col = col
	var own := _own_units()
	if own.is_empty(): Snd.play("plan")
	else: Snd.play(("att_" if col in [Color("ff5050"), Color("ffb050")] else "go_") + own[0].kind)

func _append() -> bool:
	return Input.is_key_pressed(KEY_SHIFT)

## Radardagi bosish: o'ng tugma — buyruq, chap tugma — faqat hujum, patrul yoki superqurol rejimida
func _radar_order(p: Vector2, ev: InputEventMouseButton) -> void:
	if menu.visible: return
	if ev.button_index == MOUSE_BUTTON_LEFT: _mode_click(p - cam)
	elif not _cancel_modes(): command(p - cam, ev.ctrl_pressed, ev.shift_pressed)

## Hujum buyrug'i faqat shu nishonga ota oladiganlarga beriladi: yig'uvchi yoki muhandis dushman ustiga yurmaydi
func _attack(units: Array[Ent], t: Ent, more: bool) -> void:
	var able := units.filter(func(u: Ent) -> bool: return not u.weapon.is_empty() and Combat.can_hit(u.weapon, t))
	if able.is_empty():
		_warn("Tanlangan birliklar bu nişonga ota olmaydi")
		return
	for u: Ent in able: _give(u, "attack", t.id, more)
	_mark(Vector2(t.x, t.y), Color("ff5050"))

func _give(u: Ent, type: String, target: int, more: bool) -> void:
	S.give(u, {type = type, target = target}, more)

## Sichqoncha ostidagi obyekt va yoniq rejimga mos kursor
func _cursor(h: Ent, over_ui: bool) -> Input.CursorShape:
	if menu.visible: return Input.CURSOR_ARROW
	if tool != "": return TOOL_CURSOR[tool][0 if h or over_ui else 1]
	if attack_mode or patrol_mode or super_mode: return Input.CURSOR_CROSS
	if h == null: return Input.CURSOR_ARROW
	var inside := _enter_state(h) if placing == "" and not Input.is_key_pressed(KEY_CTRL) else ""
	if inside != "": return ENTER_CURSOR[inside]
	return Input.CURSOR_CROSS if S.is_enemy(h.owner, 0) and not _own_units().is_empty() else Input.CURSOR_POINTING_HAND

## O'ng tugma bosilsa tanlanganlar shu nishonning ichiga kiradimi: "enter", "full" (joy yo'q), "repair" yoki "". Shartlari command() bilan bir xil
func _enter_state(t: Ent) -> String:
	if t == null or t.def.has("hold") or t.kind in ["bridge", "wall"]: return ""
	var units := _own_units()
	if units.is_empty(): return ""
	if t.is_unit: return "enter" if units.any(func(u: Ent) -> bool: return Combat.can_board(u, t)) else ""
	if t.kind == "house":
		if t.owner != 0 and t.owner != 2: return ""
		if not units.any(func(u: Ent) -> bool: return u.infantry and not u.weapon.is_empty() and not u.flag("big")): return ""
		return "enter" if t.garrison.size() < t.gar_cap() else "full"
	if units.any(func(u: Ent) -> bool: return u.flag("engineer")):
		if S.is_enemy(t.owner, 0) or (t.owner == 2 and (t.kind == "workshop" or t.def.has("point"))): return "enter"
		if t.owner == 0 and t.hp < t.max_hp: return "repair"
	if t.owner == 0 and (t.kind == "refinery" or t.def.has("dock")) and units.any(func(u: Ent) -> bool: return u.kind == "harvester"): return "enter"
	return ""

func command(m: Vector2, attack := false, more := false) -> void:
	var units := _own_units()
	var w := to_world(m)
	var t := pick(m)
	if units.is_empty():
		for b in selected():
			if not b.is_unit and b.owner == 0 and b.def.has("produces"):
				b.rally = Vector2.INF if t == b else w   # binoning o'zi bosilsa, yig'ilish nuqtasi bekor bo'ladi
				_mark(w, WorldView.SEL)
		return
	# hujum rejimi (A yoki Ctrl): neytral bino, ko'prik, nuqta va daraxt ham nishon bo'ladi
	if attack:
		if t == null: t = pick_tree(m)
		if t and not t.is_unit and (t.owner == 2 or (t.def.has("hold") and S.is_enemy(t.owner, 0))):
			_attack(units, t, more)
			return
	if t and t.kind == "bridge": t = null
	if t and t.def.has("hold"): t = null   # Kuzatuv minorasi: yoniga boriladi
	if t and not t.is_unit:
		var enemy := S.is_enemy(t.owner, 0)
		if t.kind == "house" and (t.owner == 0 or t.owner == 2):
			var inf := units.filter(func(u: Ent) -> bool: return u.infantry and not u.weapon.is_empty() and not u.flag("big"))
			if not inf.is_empty():
				for u in inf: _give(u, "enter", t.id, more)
				S.order_group(units.filter(func(u: Ent) -> bool: return not inf.has(u)), t.x, t.y + T * 2, false, more, false, settings.march)
				_mark(Vector2(t.x, t.y), Color("7dd0ff"))
				return
		var engs := units.filter(func(u: Ent) -> bool: return u.flag("engineer"))
		if not engs.is_empty() and t.kind != "house" and (enemy or ((t.kind == "workshop" or t.def.has("point")) and t.owner == 2) or (t.owner == 0 and t.hp < t.max_hp)):
			for u in units:
				if engs.has(u): _give(u, "enter", t.id, more)
				elif enemy and not u.weapon.is_empty() and Combat.can_hit(u.weapon, t): _give(u, "attack", t.id, more)
			_mark(Vector2(t.x, t.y), Color("ffe050"))
			return
	if t and t.is_unit and t.owner == 0 and t.def.has("crew"):
		var bots := units.filter(func(u: Ent) -> bool: return Combat.can_board(u, t))
		if not bots.is_empty():
			# bosilgan mashina birinchi, ortgan robotlar yonidagi bo'sh mashinalarga
			var cars: Array[Ent] = S.entities.filter(func(v: Ent) -> bool: return v.is_unit and v.owner == 0 and v.def.has("crew") and v.garrison.is_empty() and U.hyp(v.x - t.x, v.y - t.y) < T * 7)
			cars.sort_custom(func(a: Ent, b: Ent) -> bool: return U.hyp(a.x - t.x, a.y - t.y) < U.hyp(b.x - t.x, b.y - t.y))
			S.board(bots, cars, more)
			_mark(Vector2(t.x, t.y), Color("7dd0ff"))
			return
	if t and S.is_enemy(t.owner, 0):
		_attack(units, t, more)
		return
	var tile := S.tile_of(w.x, w.y) if Rect2(0, 0, S.W * T, S.H * T).has_point(w) else -1
	var rest: Array[Ent] = []
	for u in units:
		if u.kind == "harvester" and t and t.owner == 0 and not t.is_unit and (t.kind == "refinery" or t.def.has("dock")): _give(u, "return", t.id, more)
		elif u.kind == "harvester" and tile >= 0 and S.ore[tile] > 0 and S.explored[tile]: _give(u, "harvest", tile, more)
		else: rest.append(u)
	S.order_group(rest, w.x, w.y, attack, more, false, settings.march)
	_mark(w, Color("ffb050") if attack else WorldView.SEL)

func do_action(a: String) -> void:
	if a.begins_with("up:"):
		var id := a.substr(3)
		var p := S.players[0]
		if p.research == id:
			Economy.cancel_research(S, 0)
			Snd.play("cancel")
			notify(DB.upgrades[id].name + " bekor qilindi, pul qaytdi")
		elif Economy.start_research(S, 0, id):
			Snd.play("research")
			notify("%s: yaxşilaş boşlandi" % DB.upgrades[id].name)
		else: _warn(Economy.research_blocked(S, 0, id))
		_ui_t = 0
		return
	match a:
		"miner": _idle_miner()
		"stop":
			if not _own_units().is_empty(): Snd.play("stop")
			for u in _own_units(): S.order_stop(u)
		"amove", "patrol":
			if _own_units().is_empty(): return
			tool = ""
			attack_mode = a == "amove"
			patrol_mode = a == "patrol"
			Snd.play("aim")
		"hold", "cease":
			var st := Ent.HOLD if a == "hold" else Ent.CEASE
			var units := _own_units()
			if units.is_empty(): return
			# hammasi shu holatda bo'lsa, odatdagiga qaytadi
			var on := units.any(func(u: Ent) -> bool: return u.stance != st)
			Snd.play("safety" if a == "cease" else "hold")
			for u in units:
				u.stance = st if on else Ent.HUNT
				u.gx = u.x; u.gy = u.y
			notify(("Joyida turadi" if a == "hold" else "Buyruqsiz öt oçmaydi") if on else "Odatdagi holat")
		"march":
			settings.march = not settings.march
			Snd.play("march" if settings.march else "click")
			Store.write("settings", settings)
			notify("Saf: teng tezlikda yuriş" if settings.march else "Saf öçirildi: har kim öz tezligida")
		"board":
			# robot va bo'sh mashina birga tanlangan bo'lsa chiqadi, aks holda tushadi
			var units := _own_units()
			var cars := units.filter(func(v: Ent) -> bool: return v.def.has("crew"))
			if S.board(units, cars) == 0:
				for v in units:
					if v.garrison.is_empty(): continue
					var u := Combat.unload(S, v)
					if u: world.selected[u.id] = true
					else: _warn("Robot tuşadigan joy yöq")
		"deploy":
			for u in _own_units():
				if u.kind == "mcv" and not Economy.deploy(S, u): _warn("Joy yetarli emas")
		_:
			if a == "sell" and not _sell_sure(): return
			for b in selected():
				if b.is_unit or b.owner != 0: continue
				match a:
					"evac": if not b.garrison.is_empty(): Combat.evacuate(S, b)
					"primary":
						if not b.def.has("produces"): continue
						S.players[0].primary[b.def.produces] = b.id
						Snd.play("plan")
						notify("Asosiy bino tanlandi")
					"sell": _sell_building(b)
	_ui_t = 0

func _sell_building(b: Ent) -> void:
	var r := Economy.sell(S, b)
	if r < 0: _warn("Bu binoni sotib bölmaydi")
	else: notify("%s sotildi: +$%d" % [b.def.name, r])

## Ta'mirlash yoki sotish rejimi: qayta bosilsa o'chadi
func set_tool(k: String) -> void:
	if S == null or menu.visible: return
	var on := tool != k
	_cancel_modes()
	tool = k if on else ""
	Snd.play("aim" if on else "click")
	_ui_t = 0

## Shu nuqtadagi bino, agar tanlangan amal unga qo'llansa
func _tool_target(m: Vector2) -> Ent:
	var b := pick_building(m)
	return b if b and _tool_why(b) == "" else null

func _tool_why(b: Ent) -> String:
	if b == null or b.owner != 0: return "Öz binongiz ustiga bosing"
	if tool == "sell": return "Bu binoni sotib bölmaydi" if b.kind in ["house", "bridge"] or b.def.has("point") else ""
	if b.kind in ["house", "bridge"] or b.def.has("hold"): return "Bu binoni ta'mirlab bölmaydi"
	return "Bino butun, ta'mir kerak emas" if b.hp >= b.max_hp and not b.repairing else ""

## Rejim yoniq qoladi: ketma-ket bir necha bino bosiladi, o'ng tugma, Esc yoki shu tugmaning o'zi tugatadi
func _tool_click(m: Vector2) -> void:
	var b := pick_building(m)
	var why := _tool_why(b)
	if why != "": _warn(why)
	elif tool == "sell": _sell_building(b)
	else:
		b.repairing = not b.repairing
		Snd.play("repair" if b.repairing else "cancel")
	_ui_t = 0

## Bino tasodifan sotilmasin: ikkinchi bosish 3 soniya ichida tasdiqlaydi
func _sell_sure() -> bool:
	var ids := selected().filter(func(b: Ent) -> bool: return not b.is_unit and b.owner == 0).map(func(b: Ent) -> int: return b.id)
	if ids.is_empty(): return false
	var now := Time.get_ticks_msec()
	var sure: bool = _sell[0] == ids and now - _sell[1] < 3000
	_sell = [[], 0] if sure else [ids, now]
	if not sure: notify("Sotiş uçun yana bir marta bosing", Color("ffb070"))
	return sure

func _on_build(kind: String, button: int, shift: bool) -> void:
	if menu.visible or paused: return
	var cat := Economy.cat_of(kind)
	var q: Player.Queue = S.players[0].queues[cat]
	_ui_t = 0
	if button == 2:
		if placing == kind: placing = ""
		if Economy.cancel(S, 0, kind):
			Snd.play("cancel")
		return
	if kind == "wall":
		# devor navbatsiz: darhol chiziladi
		var no := Economy.blocked(S, 0, kind)
		if no == "" and S.players[0].credits < Economy.cost_of(kind): no = "Pul yetarli emas"
		if no != "": _warn(no)
		else:
			_cancel_modes()
			placing = kind
			Snd.play("plan")
		return
	if Economy.is_struct(cat) and q.ready and q.list[0] == kind:
		_cancel_modes()
		placing = kind
		Snd.play("plan")
		return
	var why := Economy.blocked(S, 0, kind)
	if why != "": _warn(why)
	elif Economy.is_struct(cat) and not q.list.is_empty(): _warn("Boşqa mudofaa inşooti qurilmoqda" if cat == "defense" else "Boşqa bino qurilmoqda")
	elif Economy.enqueue(S, 0, kind, 5 if shift else 1): Snd.play("queue")
	else: _warn("Navbat tölgan")

func _cancel_modes() -> bool:
	var had := placing != "" or super_mode or attack_mode or patrol_mode or tool != ""
	placing = ""
	tool = ""
	super_mode = false
	attack_mode = false
	patrol_mode = false
	world.wall_from = Vector2i(-1, -1)
	return had

# ---------- Kiritish ----------
func _escape() -> void:
	if menu.visible: menu.back()
	elif _radar.visible: _radar.visible = false
	elif S and not _cancel_modes(): show_menu()

func _unhandled_input(ev: InputEvent) -> void:
	if _cut:
		if (ev is InputEventKey and not ev.echo or ev is InputEventMouseButton) and ev.pressed: _cut.stop()
		return
	if _battle_job: return
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_ESCAPE:
		_escape()
		return
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_F4:
		show_hp(not settings.hp)
		notify("HP çiziği: " + ("hamma obyektda" if settings.hp else "faqat tanlangan va şikastlanganlarda"))
		return
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_F3:
		show_fps(not settings.fps)
		return
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_F11:
		set_full(not settings.full)
		return
	if S == null or menu.visible: return
	if ev is InputEventMouseButton: _mouse_button(ev)
	elif ev is InputEventMouseMotion and _pan != Vector2.INF:
		if ev.position.distance_to(_pan) > 10: _panned = true
		if ev.button_mask & MOUSE_BUTTON_MASK_MIDDLE:
			cam -= ev.relative
			_clamp_cam()
	elif ev is InputEventKey and ev.pressed and not ev.echo: _key(ev)

## Joylash, superqurol yoki hujumkor yurish rejimi: true — bosish shu rejimga ketdi
func _mode_click(p: Vector2) -> bool:
	var w := to_world(p)
	if placing != "":
		_update_ghost(p, false)
		if placing == "wall": world.wall_from = world.ghost_tile
		else:
			var why := S.why_not(placing, world.ghost_tile.x, world.ghost_tile.y, 0, true)
			if why != "": _warn(why)
			elif Economy.place(S, 0, world.ghost_tile.x, world.ghost_tile.y, Economy.cat_of(placing)): placing = ""
		return true
	if super_mode:
		super_mode = false
		var b := side.own_super()
		if b and Combat.fire_super(S, b, w.x, w.y): notify(b.def.superweapon.name + " uçirildi!", Color("ff8a6a"))
		else: _warn("Bu yerga ura olmaysiz (tuman yoki xarita taşqarisi)")
		return true
	if attack_mode or patrol_mode:
		var more := _append()
		if patrol_mode:
			S.order_group(_own_units(), w.x, w.y, true, more, true, settings.march)
			_mark(w, WorldView.PATROL)
		else: command(p, true, more)
		# Shift bosib turilsa, rejim saqlanadi: ketma-ket nuqtalar qo'yish mumkin
		attack_mode = attack_mode and more
		patrol_mode = patrol_mode and more
		return true
	return false

func _finish_wall(p: Vector2) -> void:
	_update_ghost(p, false)
	# rejim yoniq qoladi: ketma-ket chizish mumkin, o'ng tugma yoki Esc tugatadi
	if Economy.place_walls(S, 0, world.wall_from, world.ghost_tile, world.wall_box) == 0:
		var why := S.why_not("wall", world.ghost_tile.x, world.ghost_tile.y, 0, true)
		_warn(why if why != "" else "Pul yetarli emas")
	world.wall_from = Vector2i(-1, -1)

func _left_down(ev: InputEventMouseButton) -> void:
	if tool != "":
		# ikki marta bosish orqadagi boshqa binoga tegib ketmasin
		if not ev.double_click: _tool_click(ev.position)
		return
	if _mode_click(ev.position): return
	if ev.double_click:
		var e := pick(ev.position)
		if e and e.is_unit and e.owner == 0: _select(_own_in(Rect2(cam, _view_size()), e.kind), ev.shift_pressed)
	else: _drag = ev.position

func _left_up(ev: InputEventMouseButton) -> void:
	if world.wall_from.x >= 0:
		_finish_wall(ev.position)
		return
	if _drag == Vector2.INF: return
	var from := _drag
	_drag = Vector2.INF
	if from.distance_to(ev.position) >= 6:
		_box_select(from, ev.position, ev.shift_pressed)
		return
	var e := pick(ev.position)
	if e and ev.shift_pressed and world.selected.has(e.id): world.selected.erase(e.id)
	else: _select([e] if e else [], ev.shift_pressed)

func _box_select(a: Vector2, b: Vector2, add: bool) -> void:
	var r := Rect2(a, b - a).abs()
	var list := _own_in(Rect2(cam + r.position, r.size))
	var combat := list.filter(func(e: Ent) -> bool: return e.kind != "harvester" and e.kind != "mcv")
	_select(list if combat.is_empty() else combat, add)

func _mouse_button(ev: InputEventMouseButton) -> void:
	match ev.button_index:
		MOUSE_BUTTON_LEFT:
			if ev.pressed: _left_down(ev)
			else: _left_up(ev)
		MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE:
			if ev.pressed:
				if ev.button_index == MOUSE_BUTTON_RIGHT and _cancel_modes(): return
				_pan = ev.position
				_panned = false
			else:
				if not _panned and ev.button_index == MOUSE_BUTTON_RIGHT and _pan != Vector2.INF: command(ev.position, ev.ctrl_pressed, ev.shift_pressed)
				_pan = Vector2.INF
				_panned = false

func _key(ev: InputEventKey) -> void:
	match ev.keycode:
		KEY_S: do_action("stop")
		KEY_A:
			if ev.ctrl_pressed: _select(S.entities.filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0 and (not e.weapon.is_empty() or e.def.has("healer"))))
			else: do_action("amove")
		KEY_D: do_action("deploy")
		KEY_Z: do_action("patrol")
		KEY_X: do_action("hold")
		KEY_C: do_action("cease")
		KEY_F: do_action("march")
		KEY_G: set_tool("repair")
		KEY_Y: set_tool("sell")
		KEY_DELETE: do_action("sell")
		KEY_H: home()
		KEY_M: toggle_radar()
		KEY_N: _idle_miner()
		KEY_B: do_action("board")
		KEY_V:
			if last_event != Vector2.INF: center_on(last_event.x, last_event.y)
			else: notify("Hali voqea yöq")
		KEY_EQUAL, KEY_PLUS, KEY_KP_ADD: _speed_step(1)
		KEY_MINUS, KEY_KP_SUBTRACT: _speed_step(-1)
		KEY_P:
			paused = not paused
		KEY_SPACE:
			var sel := selected()
			if not sel.is_empty(): center_on(sel[0].x, sel[0].y)
		KEY_Q: _tab("building")
		KEY_W: _tab("defense")
		KEY_E: _tab("infantry")
		KEY_R: _tab("vehicle")
		KEY_T: _tab("airsea")
		_: if ev.keycode >= KEY_1 and ev.keycode <= KEY_9: _group(ev.keycode, ev.ctrl_pressed, ev.shift_pressed)

## Ochiq bo'limning harfi yana bosilsa, tayyor inshoot joylashga olinadi
func _tab(t: String) -> void:
	var k := side.ready_in(t) if side.tab == t else ""
	if k != "": _on_build(k, 1, false)
	else:
		Snd.play("tab")
		side.set_tab(t)

## Navbatdagi bekor turgan yig'uvchi (har bosishda keyingisi)
func _idle_miner() -> void:
	var list := S.entities.filter(func(e: Ent) -> bool: return e.kind == "harvester" and e.owner == 0 and e.order == "idle" and e.hs in ["idle", "wait"])
	if list.is_empty():
		notify("Bekor turgan yiğuvçi yöq")
		return
	var k := 0
	for i in list.size(): if world.selected.has(list[i].id): k = (i + 1) % list.size()
	_select([list[k]])
	center_on(list[k].x, list[k].y)

func _group(k: int, save: bool, add: bool) -> void:
	var list: Array = groups.get(k, []).filter(func(id: int) -> bool: return S.by_id.has(id)).map(func(id: int) -> Ent: return S.by_id[id])
	if save or add:
		var mine := _own_units()
		if mine.is_empty(): return
		var ids := [] if save else list.map(func(e: Ent) -> int: return e.id)
		for u in mine: if not ids.has(u.id): ids.append(u.id)
		groups[k] = ids
		notify("%d-guruh: %d ta birlik" % [k - KEY_0, ids.size()])
		return
	if list.is_empty(): return
	_select(list)
	var now := Time.get_ticks_msec()
	if _last_group[0] == k and now - _last_group[1] < 350: center_on(list[0].x, list[0].y)
	_last_group = [k, now]

func _draw_box() -> void:
	if _drag == Vector2.INF: return
	var r := Rect2(_drag, _drag_to - _drag).abs()
	_box.draw_rect(r, Color(0.5, 1, 0.5, 0.12))
	_box.draw_rect(r, Color(0.61, 1, 0.61, 0.9), false, 1.0)
