extends Node
## Asosiy tsikl, kamera, sichqoncha/klaviatura/sensor boshqaruvi (js/ui.js). Menyular: menu.gd

const SIDE := 236.0
const ZOOMS: Array[float] = [1.0]   # faqat 1x (foydalanuvchi qarori); masshtab kodi ro'yxatga qarab ishlaydi
const T := U.TILE

var S: Sim
var zoom := 1.0
var cam := Vector2.ZERO           # ko'rinishning chap-yuqori burchagi (proyeksiya koordinatalarida)
var paused := false
var groups := {}
var placing := ""
var super_mode := false
var attack_mode := false
var patrol_mode := false
var queue_mode := false            # sensorda Shift o'rnida: buyruqlar navbatga qo'shiladi
var edge_scroll := true         # sinovda o'chiriladi (haqiqiy sichqoncha xalaqit bermasin)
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
var _notes := VBoxContainer.new()
var menu := GameMenu.new(self)
var settings := Store.settings()
var touch := false                # sensorli ekran ishlatilyapti
var _touchbar := HBoxContainer.new()
var _touch_btn := {}
var _objectives := VBoxContainer.new()
var _obj_box := PanelContainer.new()
var _radar := Minimap.new()       # katta radar (M)
var _drag_to := Vector2.ZERO
var _auto_t := 60.0
# sensor imo-ishorasi
var box_mode := false
var _fingers := {}
var _gest := ""                   # tap, pan, box, wall, pinch, done
var _g0 := Vector2.ZERO
var _g_cam := Vector2.ZERO
var _g_t := 0
var _pinch_d := 1.0
var _pinch_raw := 1.0
var _last_tap := [0, 0]

func _ready() -> void:
	add_child(world)
	var ui := CanvasLayer.new()
	add_child(ui)
	_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.draw.connect(_draw_box)
	ui.add_child(_box)
	var top := VBoxContainer.new()
	top.position = Vector2(12, 12)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(top)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("0e130dc8")
	bg.set_content_margin_all(8)
	_obj_box.add_theme_stylebox_override("panel", bg)
	_obj_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_obj_box.add_child(_objectives)
	_obj_box.visible = false
	top.add_child(_obj_box)
	top.add_child(_notes)
	_notes.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build_touchbar(ui)
	ui.add_child(side)
	side.anchor_left = 1; side.anchor_right = 1; side.anchor_bottom = 1
	side.offset_left = -SIDE
	side.visible = false
	side.mini.jump.connect(func(p: Vector2) -> void: cam = p - _view_size() / 2; _clamp_cam())
	side.build_clicked.connect(_on_build)
	side.action.connect(do_action)
	side.super_clicked.connect(func() -> void: _cancel_modes(); super_mode = true)
	side.menu_clicked.connect(show_menu)
	side.mini.gui_input.connect(func(ev: InputEvent) -> void: if touch and ev is InputEventMouseButton and ev.pressed: toggle_radar())
	_radar.visible = false
	_radar.jump.connect(func(p: Vector2) -> void: cam = p - _view_size() / 2; _clamp_cam())
	ui.add_child(_radar)
	ui.add_child(menu)
	Snd.set_volume(settings.volume)
	Snd.set_music(settings.music)
	if OS.has_feature("mobile"): get_window().content_scale_factor = maxi(1, DisplayServer.screen_get_dpi() / 160)
	_set_touch(OS.has_feature("mobile"))
	menu.open("main")

func _build_touchbar(ui: CanvasLayer) -> void:
	_touchbar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE, 10)
	_touchbar.grow_vertical = Control.GROW_DIRECTION_BEGIN
	ui.add_child(_touchbar)
	for q: Array in [["all", "Hammasi"], ["box", "Ramka"], ["amove", "Hujum"], ["queue", "Navbat"], ["clear", "Bekor"]]:
		var b := Button.new()
		b.text = q[1]
		b.toggle_mode = true
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size = Vector2(86, 44)
		b.pressed.connect(_touch_action.bind(q[0]))
		_touchbar.add_child(b)
		_touch_btn[q[0]] = b

func _set_touch(on: bool) -> void:
	touch = on
	side.touch = on
	_ui_t = 0

func _notification(what: int) -> void:
	match what:
		NOTIFICATION_WM_CLOSE_REQUEST, NOTIFICATION_APPLICATION_PAUSED: autosave()
		NOTIFICATION_WM_GO_BACK_REQUEST: _escape()

func show_menu() -> void:
	menu.open("pause" if S else "main")

func hide_menu() -> void:
	menu.close()

func toggle_radar() -> void:
	if S == null or menu.visible: return
	_radar.visible = not _radar.visible
	var w := minf(_view_size().x * zoom - 40, (get_viewport().get_visible_rect().size.y - 60) * 2)
	_radar.size = Vector2(w, w / 2)
	_radar.position = Vector2((_view_size().x * zoom - w) / 2, (get_viewport().get_visible_rect().size.y - w / 2) / 2)

func new_game(seed_: int, size: int, faction := 0, difficulty := "normal", colony := "") -> void:
	start_sim(Sim.new(seed_, size, faction, difficulty, colony))
	notify("Maslahat: avval Elektr stansiyasi, keyin Ruda zavodi quring")

func start_mission(id: String, difficulty: String) -> void:
	start_sim(Sim.for_mission(Campaign.get_mission(id), difficulty))

func load_slot(slot: String) -> bool:
	var d := Store.load_game(slot)
	if d.is_empty(): return false
	start_sim(Sim.restore(d.sim))
	cam = d.cam
	_clamp_cam()
	notify("Öyin yuklandi")
	return true

func start_sim(sim: Sim) -> void:
	if S: S.close()
	S = sim
	groups.clear()
	_cancel_modes()
	_fingers.clear()
	_gest = ""
	_drag = Vector2.INF
	world.start(S)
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

func autosave() -> void:
	if S and S.over == "" and not Store.save_game("auto", S, cam): push_warning("Avtosaqlash ishlamadi")

## Asosiy menyuga: o'yin avtosaqlanadi va yopiladi
func quit_to_menu() -> void:
	autosave()
	if S: S.close()
	S = null
	side.visible = false
	_radar.visible = false
	_obj_box.visible = false
	world.stop()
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
	_obj_box.visible = not S.mission.is_empty()
	if not _obj_box.visible: return
	for c in _objectives.get_children(): c.free()
	_obj_label(Campaign.get_mission(S.mission.id).title, Color("f0cd45"), 15)
	for o in Campaign.hud(S):
		_obj_label("• " + o.text + (" (bajarildi)" if o.state == "done" else ""), Color("9cff9c") if o.state == "done" else Color("ff8a6a") if o.state == "fail" else Color("e6e2c8"), 13)
		if o.hint != "": _obj_label(o.hint, Color("a8b49c"), 12)
	_obj_box.reset_size()

func _obj_label(t: String, c: Color, size: int) -> void:
	var l := Label.new()
	l.text = t
	l.add_theme_color_override("font_color", c)
	l.add_theme_font_size_override("font_size", size)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 330
	_objectives.add_child(l)

func notify(text: String, col := Color("e6e2c8")) -> void:
	var l := Label.new()
	l.text = text
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 5)
	_notes.add_child(l)
	if _notes.get_child_count() > 6: _notes.get_child(0).free()
	var tw := l.create_tween()
	tw.tween_interval(3.5)
	tw.tween_property(l, "modulate:a", 0.0, 0.6)
	tw.tween_callback(l.queue_free)

func _warn(text: String) -> void:
	Snd.play("error")
	notify(text, Color("ffb070"))

# ---------- Kamera ----------
func _view_size() -> Vector2:
	return (get_viewport().get_visible_rect().size - Vector2(SIDE, 0)) / zoom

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
	return U.to_world(cam + m / zoom)

func set_zoom(dir: int, at: Vector2) -> void:
	var p := cam + at / zoom
	zoom = ZOOMS[clampi(ZOOMS.find(zoom) + dir, 0, ZOOMS.size() - 1)]
	cam = p - at / zoom
	_clamp_cam()
	world.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if zoom < 1 else CanvasItem.TEXTURE_FILTER_NEAREST

func _move_cam(dt: float) -> void:
	var sp: float = 900.0 * settings.scroll * dt / zoom
	var d := Vector2(int(Input.is_key_pressed(KEY_RIGHT)) - int(Input.is_key_pressed(KEY_LEFT)), int(Input.is_key_pressed(KEY_DOWN)) - int(Input.is_key_pressed(KEY_UP)))
	cam += d * sp
	var m := get_viewport().get_mouse_position()
	var full := get_viewport().get_visible_rect()
	if _panned and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		cam += (m - _pan) * 5 * dt / zoom
	elif edge_scroll and not touch and _drag == Vector2.INF and get_window().has_focus() and full.has_point(m):
		var e := Vector2(int(m.x > full.size.x - 6) - int(m.x < 10), int(m.y > full.size.y - 10) - int(m.y < 6))
		_edge_t = _edge_t + dt if e != Vector2.ZERO else 0.0
		cam += e * sp * (1 + minf(1.5, _edge_t * 1.2))
	_clamp_cam()

func _process(dt: float) -> void:
	if S == null: return
	dt = minf(dt, 0.1)
	if not menu.visible:
		_move_cam(dt)
		if not paused: _run(dt)
	var m := get_viewport().get_mouse_position()
	var over_ui := m.x > get_viewport().get_visible_rect().size.x - SIDE or menu.visible
	var h := null if over_ui or touch else pick(m)
	world.hover = h.id if h else 0
	Input.set_default_cursor_shape(Input.CURSOR_CROSS if attack_mode or patrol_mode or super_mode or (h and Sim.is_enemy(h.owner, 0) and not _own_units().is_empty()) else Input.CURSOR_POINTING_HAND if h else Input.CURSOR_ARROW)
	_update_ghost(m, over_ui)
	world.marker_t += dt
	world.scale = Vector2(zoom, zoom)
	var c := cam
	if S.shake > 0.3:
		c += Vector2(randf() - 0.5, randf() - 0.5) * S.shake
		S.shake *= pow(0.05, dt)
	world.position = -(c * zoom).round()
	var v := Rect2(cam, _view_size())
	world.refresh(v, clampf(_acc / U.TICK, 0, 1))
	for mm: Minimap in [side.mini, _radar]:
		mm.cam = v
		mm.fog = world.fog_tex
	if _gest == "": _drag_to = m
	_touchbar.visible = touch and not menu.visible
	_box.queue_redraw()
	_ui_t -= dt
	if _ui_t <= 0:
		_ui_t = 0.1
		side.march = settings.march
		side.refresh(selected())
		_radar.enabled = side.mini.enabled
		_refresh_objectives()
		for k: String in _touch_btn: _touch_btn[k].set_pressed_no_signal((k == "box" and box_mode) or (k == "amove" and attack_mode) or (k == "queue" and queue_mode))

func _run(dt: float) -> void:
	_acc += dt
	var n := 0
	while _acc >= U.TICK and n < 5:
		S.step(U.TICK)
		_acc -= U.TICK
		n += 1
	_acc = minf(_acc, U.TICK)
	for ev in S.events:
		notify(ev.text, Color("ff8a6a") if ev.type == "alert" else Color("9cff9c") if ev.type == "ready" else Color("e6e2c8"))
		if ev.type != "unit": Snd.play(ev.type)
	S.events.clear()
	# Ekrandan tashqaridagi ovozlar eshitilmaydi
	var hear := Rect2(cam, _view_size()).grow(200)
	for q in S.sounds:
		if q[1] == INF or hear.has_point(U.to_screen(q[1], q[2])): Snd.play(q[0])
	S.sounds.clear()
	_auto_t -= dt
	if _auto_t <= 0:
		_auto_t = 60
		autosave()
	if S.over != "": _end_game()

func _update_ghost(m: Vector2, over_ui: bool) -> void:
	world.ghost = "" if over_ui else placing
	if placing == "": return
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
	if not list.is_empty() and list[0].owner == 0: Snd.play("select")
	# birliklar va binolar birga tanlanmaydi
	if not _own_units().is_empty():
		for e in selected():
			if not e.is_unit: world.selected.erase(e.id)
	_ui_t = 0

func pick(m: Vector2) -> Ent:
	var p := cam + m / zoom
	var best: Ent = null
	var bd := INF
	for e in S.entities:
		if not e.is_unit: continue
		var z := e.alt() + 4 if e.is_air() else 9.0 if e.infantry else 7.0
		var d := ((p - U.to_screen(e.x, e.y, z)) * Vector2(0.8, 1)).length()
		if d < bd and d < (11.0 if e.infantry else e.radius * 1.4 + 4) and S.visible_to_player(e):
			bd = d
			best = e
	if best: return best
	for e in S.entities:
		if e.is_unit or not e.seen or (best and e.x + e.y <= best.x + best.y): continue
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
	Snd.play("move" if col == WorldView.SEL or col == Color("7dd0ff") else "attack")

func _append() -> bool:
	return queue_mode or Input.is_key_pressed(KEY_SHIFT)

func _give(u: Ent, type: String, target: int, more: bool) -> void:
	S.give(u, {type = type, target = target}, more)

func command(m: Vector2, attack := false, more := false) -> void:
	var units := _own_units()
	var w := to_world(m)
	var t := pick(m)
	if units.is_empty():
		for b in selected():
			if not b.is_unit and b.owner == 0 and b.def.has("produces"):
				b.rally = w
				_mark(w, WorldView.SEL)
		return
	if t and t.kind == "bridge":
		if attack:
			for u in units: if not u.weapon.is_empty(): _give(u, "attack", t.id, more)
			_mark(Vector2(t.x, t.y), Color("ff5050"))
			return
		t = null
	if t and t.def.has("hold"): t = null   # Kuzatuv minorasi: yoniga boriladi
	if t and not t.is_unit:
		var enemy := Sim.is_enemy(t.owner, 0)
		if t.kind == "house" and t.owner != 1:
			var inf := units.filter(func(u: Ent) -> bool: return u.infantry and not u.weapon.is_empty() and not u.flag("big"))
			if not inf.is_empty():
				for u in inf: _give(u, "enter", t.id, more)
				S.order_group(units.filter(func(u: Ent) -> bool: return not inf.has(u)), t.x, t.y + T * 2, false, more, false, settings.march)
				_mark(Vector2(t.x, t.y), Color("7dd0ff"))
				return
		var engs := units.filter(func(u: Ent) -> bool: return u.flag("engineer"))
		if not engs.is_empty() and t.kind != "house" and (enemy or ((t.kind == "workshop" or t.def.has("point")) and t.owner != 0) or (t.owner == 0 and t.hp < t.max_hp)):
			for u in units:
				if engs.has(u): _give(u, "enter", t.id, more)
				elif enemy: _give(u, "attack", t.id, more)
			_mark(Vector2(t.x, t.y), Color("ffe050"))
			return
	if t and Sim.is_enemy(t.owner, 0):
		for u in units: _give(u, "attack", t.id, more)
		_mark(Vector2(t.x, t.y), Color("ff5050"))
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
	match a:
		"stop": for u in _own_units(): S.order_stop(u)
		"amove", "patrol":
			if _own_units().is_empty(): return
			attack_mode = a == "amove"
			patrol_mode = a == "patrol"
		"hold", "cease":
			var st := Ent.HOLD if a == "hold" else Ent.CEASE
			var units := _own_units()
			if units.is_empty(): return
			# hammasi shu holatda bo'lsa, odatdagiga qaytadi
			var on := units.any(func(u: Ent) -> bool: return u.stance != st)
			for u in units:
				u.stance = st if on else Ent.HUNT
				u.gx = u.x; u.gy = u.y
			notify(("Joyida turadi" if a == "hold" else "Buyruqsiz öt oçmaydi") if on else "Odatdagi holat")
		"march":
			settings.march = not settings.march
			Store.write("settings", settings)
			notify("Saf: teng tezlikda yuriş" if settings.march else "Saf öçirildi: har kim öz tezligida")
		"deploy":
			for u in _own_units():
				if u.kind == "mcv" and not Economy.deploy(S, u): _warn("Joy yetarli emas")
		_:
			for b in selected():
				if b.is_unit or b.owner != 0: continue
				match a:
					"repair": b.repairing = not b.repairing
					"evac": Combat.evacuate(S, b)
					"primary":
						S.players[0].primary[b.def.produces] = b.id
						notify("Asosiy bino tanlandi")
					"sell":
						var r := Economy.sell(S, b)
						if r < 0: _warn("Bu binoni sotib bölmaydi")
						else: notify("%s sotildi: +$%d" % [b.def.name, r])
	_ui_t = 0

func _on_build(kind: String, button: int, shift: bool) -> void:
	if menu.visible or paused: return
	var cat := Economy.cat_of(kind)
	var q: Player.Queue = S.players[0].queues[cat]
	_ui_t = 0
	if button == 2:
		if placing == kind: placing = ""
		if Economy.cancel(S, 0, kind):
			Snd.play("click")
			if touch: notify(DB.def_of(kind).name + " bekor qilindi")
		return
	if Economy.is_struct(cat) and q.ready and q.list[0] == kind:
		_cancel_modes()
		placing = kind
		Snd.play("click")
		return
	var why := Economy.blocked(S, 0, kind)
	if why != "": _warn(why)
	elif Economy.is_struct(cat) and not q.list.is_empty(): _warn("Boşqa mudofaa inşooti qurilmoqda" if cat == "defense" else "Boşqa bino qurilmoqda")
	elif Economy.enqueue(S, 0, kind, 5 if shift else 1): Snd.play("click")
	else: _warn("Navbat tölgan")

func _cancel_modes() -> bool:
	var had := placing != "" or super_mode or attack_mode or patrol_mode or queue_mode or box_mode
	placing = ""
	super_mode = false
	attack_mode = false
	patrol_mode = false
	queue_mode = false
	box_mode = false
	world.wall_from = Vector2i(-1, -1)
	return had

# ---------- Kiritish ----------
func _escape() -> void:
	if menu.visible: menu.back()
	elif _radar.visible: _radar.visible = false
	elif S and not _cancel_modes(): show_menu()

func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_ESCAPE:
		_escape()
		return
	if S == null or menu.visible: return
	if ev is InputEventScreenTouch or ev is InputEventScreenDrag: _touch_input(ev)
	elif ev.device == InputEvent.DEVICE_ID_EMULATION: return   # sensordan yasalgan sichqoncha hodisasi
	elif ev is InputEventMouseButton:
		if touch: _set_touch(false)
		_mouse_button(ev)
	elif ev is InputEventMouseMotion and _pan != Vector2.INF:
		if ev.position.distance_to(_pan) > 10: _panned = true
		if ev.button_mask & MOUSE_BUTTON_MASK_MIDDLE:
			cam -= ev.relative / zoom
			_clamp_cam()
	elif ev is InputEventKey and ev.pressed and not ev.echo: _key(ev)

## Joylash, superqurol yoki hujumkor yurish rejimi: true — bosish shu rejimga ketdi
func _mode_click(p: Vector2) -> bool:
	var w := to_world(p)
	if placing != "":
		_update_ghost(p, false)
		if placing == "wall": world.wall_from = world.ghost_tile
		elif Economy.place(S, 0, world.ghost_tile.x, world.ghost_tile.y, Economy.cat_of(placing)): placing = ""
		else: _warn("Bu yerga qurib bölmaydi")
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
	if Economy.place_walls(S, 0, world.wall_from, world.ghost_tile): placing = ""
	else: _warn("Bu yerga qurib bölmaydi")
	world.wall_from = Vector2i(-1, -1)

func _left_down(ev: InputEventMouseButton) -> void:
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
	var list := _own_in(Rect2(cam + r.position / zoom, r.size / zoom))
	var combat := list.filter(func(e: Ent) -> bool: return e.kind != "harvester")
	_select(list if combat.is_empty() else combat, add)

# ---------- Sensorli ekran ----------
## Bosish — tanlash/buyruq, surish — kamera, uzoq bosib surish — ramka
func _touch_input(ev: InputEvent) -> void:
	if not touch: _set_touch(true)
	_drag_to = ev.position
	if ev is InputEventScreenTouch:
		if ev.pressed:
			_fingers[ev.index] = ev.position
			if _fingers.size() == 1:
				_g0 = ev.position
				_g_cam = cam
				_g_t = Time.get_ticks_msec()
				_gest = "box" if box_mode else "tap"
				if placing == "wall":
					_mode_click(ev.position)
					_gest = "wall"
				if _gest == "box": _drag = ev.position
			elif _fingers.size() == 2:
				if _gest == "wall": world.wall_from = Vector2i(-1, -1)
				_drag = Vector2.INF
				_gest = "pinch"
				var f := _fingers.values()
				_pinch_d = maxf(1, f[0].distance_to(f[1]))
				_pinch_raw = zoom
				_g0 = (f[0] + f[1]) / 2
		elif _fingers.erase(ev.index):
			var g := _gest
			if not _fingers.is_empty():
				_gest = "done"   # ikkinchi barmoq ko'tarilguncha hech narsa qilinmaydi
				return
			_gest = ""
			match g:
				"tap": _tap(ev.position)
				"wall": _finish_wall(ev.position)
				"box":
					if _drag != Vector2.INF: _box_select(_drag, ev.position, false)
					_drag = Vector2.INF
					box_mode = false
		return
	if not _fingers.has(ev.index): return
	_fingers[ev.index] = ev.position
	if _gest == "tap" and ev.position.distance_to(_g0) > 12:
		_gest = "box" if Time.get_ticks_msec() - _g_t >= 450 else "pan"
		if _gest == "box": _drag = _g0
	if _gest == "pan":
		cam = _g_cam - (ev.position - _g0) / zoom
		_clamp_cam()
	elif _gest == "wall": _update_ghost(ev.position, false)
	elif _gest == "pinch" and _fingers.size() >= 2:
		var f := _fingers.values()
		var mid: Vector2 = (f[0] + f[1]) / 2
		var d := maxf(1, f[0].distance_to(f[1]))
		_pinch_raw = clampf(_pinch_raw * d / _pinch_d, 0.4, 2.4)
		_pinch_d = d
		var anchor := cam + _g0 / zoom
		var z := 2.0 if _pinch_raw > 1.5 else 1.0 if _pinch_raw > 0.72 else 0.5
		if z != zoom: set_zoom(1 if z > zoom else -1, mid)
		cam = anchor - mid / zoom
		_g0 = mid
		_clamp_cam()

func _tap(p: Vector2) -> void:
	if _mode_click(p): return
	var e := pick(p)
	var units := _own_units()
	if e and e.owner == 0 and (e.is_unit or units.is_empty()):
		var now := Time.get_ticks_msec()
		var twice: bool = _last_tap[0] == e.id and now - _last_tap[1] < 350
		_last_tap = [e.id, now]
		_select(_own_in(Rect2(cam, _view_size()), e.kind) if twice and e.is_unit else [e])
	elif units.is_empty() and e: _select([e])
	elif not units.is_empty() or selected().any(func(b: Ent) -> bool: return not b.is_unit and b.owner == 0): command(p, false, queue_mode)
	else: _select([])

func _touch_action(a: String) -> void:
	Snd.play("click")
	match a:
		"all":
			var armed := func(e: Ent) -> bool: return not e.weapon.is_empty()
			var list := _own_in(Rect2(cam, _view_size())).filter(armed)
			if list.is_empty(): list = S.entities.filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0 and not e.weapon.is_empty())
			_select(list)
		"box": box_mode = not box_mode
		"amove":
			if _own_units().is_empty(): _warn("Avval birliklarni tanlang")
			else: attack_mode = not attack_mode
		"queue": queue_mode = not queue_mode
		"clear":
			_cancel_modes()
			_select([])
	_ui_t = 0

func _mouse_button(ev: InputEventMouseButton) -> void:
	match ev.button_index:
		MOUSE_BUTTON_WHEEL_UP: if ev.pressed: set_zoom(1, ev.position)
		MOUSE_BUTTON_WHEEL_DOWN: if ev.pressed: set_zoom(-1, ev.position)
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
			if ev.ctrl_pressed: _select(S.entities.filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0 and e.kind != "harvester"))
			else: do_action("amove")
		KEY_D: do_action("deploy")
		KEY_Z: do_action("patrol")
		KEY_X: do_action("hold")
		KEY_C: do_action("cease")
		KEY_F: do_action("march")
		KEY_DELETE: do_action("sell")
		KEY_H: home()
		KEY_M: toggle_radar()
		KEY_P:
			paused = not paused
			notify("Pauza" if paused else "Davom etadi")
		KEY_SPACE:
			var sel := selected()
			if not sel.is_empty(): center_on(sel[0].x, sel[0].y)
		KEY_Q: side.set_tab("building")
		KEY_T: side.set_tab("defense")
		KEY_W: side.set_tab("infantry")
		KEY_E: side.set_tab("vehicle")
		KEY_R: side.set_tab("airsea")
		_: if ev.keycode >= KEY_1 and ev.keycode <= KEY_9: _group(ev.keycode, ev.ctrl_pressed)

func _group(k: int, save: bool) -> void:
	if save:
		groups[k] = _own_units()
		notify("%d-guruh saqlandi" % (k - KEY_0))
		return
	var list: Array = groups.get(k, []).filter(func(e: Ent) -> bool: return not e.dead)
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
