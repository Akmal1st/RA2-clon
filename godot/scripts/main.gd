extends Node
## Asosiy tsikl, kamera, boshqaruv va panel (js/ui.js)

const SIDE := 236.0
const ZOOMS: Array[float] = [0.5, 1.0, 2.0]

var S: Sim
var zoom := 1.0
var cam := Vector2.ZERO           # ko'rinishning chap-yuqori burchagi (proyeksiya koordinatalarida)
var paused := false
var groups := {}
var _acc := 0.0
var _edge_t := 0.0
var _drag := Vector2.INF          # ramka boshi (ekran)
var _pan := Vector2.INF           # o'ng/o'rta tugma bosilgan joy
var _panned := false
var world := WorldView.new()
var mini := Minimap.new()
var _box := Control.new()
var _side := PanelContainer.new()
var _menu := PanelContainer.new()
var _info := Label.new()
var _clock := Label.new()
var _faction := OptionButton.new()
var _size := OptionButton.new()
var _seed := LineEdit.new()
var _all := CheckBox.new()
var _resume := Button.new()

func _ready() -> void:
	RenderingServer.set_default_clear_color(Color("05070a"))
	add_child(world)
	var ui := CanvasLayer.new()
	add_child(ui)
	_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.draw.connect(_draw_box)
	ui.add_child(_box)
	_build_side(ui)
	_build_menu(ui)
	mini.jump.connect(func(p: Vector2) -> void: cam = p - _view_size() / 2; _clamp_cam())

func _build_side(ui: CanvasLayer) -> void:
	ui.add_child(_side)
	_side.anchor_left = 1; _side.anchor_right = 1; _side.anchor_bottom = 1
	_side.offset_left = -SIDE
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("141a14")
	bg.border_color = Color("3a4a34")
	bg.border_width_left = 2
	_side.add_theme_stylebox_override("panel", bg)
	_side.visible = false
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	_side.add_child(_pad(v, 8))
	var t := Label.new()
	t.text = "TEMIR VODIY"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	v.add_child(mini)
	_clock.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	v.add_child(_clock)
	_info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_info.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_info.add_theme_font_size_override("font_size", 13)
	v.add_child(_info)
	var b := Button.new()
	b.text = "Menyu (Esc)"
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(show_menu)
	v.add_child(b)

func _pad(c: Control, m: int) -> MarginContainer:
	var p := MarginContainer.new()
	for s: String in ["left", "right", "top", "bottom"]: p.add_theme_constant_override("margin_" + s, m)
	p.add_child(c)
	return p

func _build_menu(ui: CanvasLayer) -> void:
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(center)
	center.add_child(_menu)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.custom_minimum_size.x = 360
	_menu.add_child(_pad(v, 20))
	var t := Label.new()
	t.text = "TEMIR VODIY"
	t.add_theme_font_size_override("font_size", 32)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	for f: Dictionary in DB.c.FACTIONS: _faction.add_item(f.name)
	for s: Array in [["Kiçik xarita", 48], ["Örta xarita", 64], ["Katta xarita", 80]]: _size.add_item(s[0], s[1])
	_size.select(1)
	_seed.placeholder_text = "Xarita raqami (böş: tasodifiy)"
	_all.text = "Sinov: har birlikdan bittadan"
	_all.button_pressed = true
	for c: Control in [_faction, _size, _seed, _all]: v.add_child(c)
	var b := Button.new()
	b.text = "Yangi öyin"
	b.pressed.connect(func() -> void:
		var n := int(_seed.text) if _seed.text.is_valid_int() else randi_range(1, 999999)
		new_game(n, _size.get_selected_id(), _faction.selected, _all.button_pressed))
	v.add_child(b)
	_resume.text = "Davom etiş"
	_resume.visible = false
	_resume.pressed.connect(hide_menu)
	v.add_child(_resume)
	var q := Button.new()
	q.text = "Çiqiş"
	q.pressed.connect(func() -> void: get_tree().quit())
	v.add_child(q)

func show_menu() -> void:
	_resume.visible = S != null
	_menu.visible = true

func hide_menu() -> void:
	_menu.visible = false

func new_game(seed_: int, size: int, faction: int, all_units := false) -> void:
	if S: S.close()
	S = Sim.new(seed_, size, faction)
	if all_units: _spawn_all()
	groups.clear()
	world.start(S)
	mini.start(S)
	_side.visible = true
	paused = false
	hide_menu()
	home()

## Barcha birliklarni ko'rib chiqish uchun (iqtisod qo'shilguncha)
func _spawn_all() -> void:
	var s := S.starts[0]
	var n := 0
	for kind: String in DB.units:
		var d: Dictionary = DB.units[kind]
		var f: Variant = d.get("faction")
		if f != null and int(f) != S.faction: continue
		var mode := Pathfinder.WATER if d.get("naval", false) else Pathfinder.LAND
		var p := S.path.nearest_free(s.x + 4 + n % 4 * 2, s.y + 1 + n / 4 * 2, s.x, s.y, 30, mode)
		if p.x < 0: continue
		S.create_unit(0, kind, p.x * 32 + 16, p.y * 32 + 16)
		if mode == Pathfinder.LAND: n += 1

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
	center_on(S.starts[0].x * 32 + 16, S.starts[0].y * 32 + 16)

func set_zoom(dir: int, at: Vector2) -> void:
	var p := cam + at / zoom
	zoom = ZOOMS[clampi(ZOOMS.find(zoom) + dir, 0, ZOOMS.size() - 1)]
	cam = p - at / zoom
	_clamp_cam()
	world.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if zoom < 1 else CanvasItem.TEXTURE_FILTER_NEAREST

func _move_cam(dt: float) -> void:
	var sp := 900.0 * dt / zoom
	var d := Vector2(int(Input.is_key_pressed(KEY_RIGHT)) - int(Input.is_key_pressed(KEY_LEFT)), int(Input.is_key_pressed(KEY_DOWN)) - int(Input.is_key_pressed(KEY_UP)))
	cam += d * sp
	var m := get_viewport().get_mouse_position()
	var full := get_viewport().get_visible_rect()
	if _panned and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		cam += (m - _pan) * 5 * dt / zoom
	elif _drag == Vector2.INF and get_window().has_focus() and full.has_point(m) and not DisplayServer.is_touchscreen_available():
		var e := Vector2(int(m.x > full.size.x - 6) - int(m.x < 10), int(m.y > full.size.y - 10) - int(m.y < 6))
		_edge_t = _edge_t + dt if e != Vector2.ZERO else 0.0
		cam += e * sp * (1 + minf(1.5, _edge_t * 1.2))
	_clamp_cam()

func _process(dt: float) -> void:
	if S == null: return
	dt = minf(dt, 0.1)
	if not _menu.visible:
		_move_cam(dt)
		if not paused:
			_acc += dt
			var n := 0
			while _acc >= U.TICK and n < 5:
				S.step(U.TICK)
				_acc -= U.TICK
				n += 1
			_acc = minf(_acc, U.TICK)
	world.marker_t += dt
	world.scale = Vector2(zoom, zoom)
	world.position = -(cam * zoom).round()
	var v := Rect2(cam, _view_size())
	world.refresh(v, clampf(_acc / U.TICK, 0, 1))
	mini.cam = v
	_box.queue_redraw()
	_clock.text = U.fmt_time(S.time) + ("  (pauza)" if paused else "")
	_info.text = _info_text()

func _info_text() -> String:
	var sel := selected()
	if sel.is_empty():
		return "Çap tugma: tanlaş, sudrab ramka\nÖng tugma: yuriş, sudrab kamera\nĞildirak: masştab\nIkki marta bosiş: şu turdagi hammasi\nCtrl+A: hamma birliklar\nCtrl+1..9: guruh, 1..9: çaqiriş\nS: töxtaş, H: baza, P: pauza\n\nXarita: %d" % S.seed_
	if sel.size() == 1:
		var e: Ent = sel[0]
		return "%s\nMustahkamlik: %d / %d\n\n%s" % [e.def.name, e.hp, e.def.hp, e.def.desc]
	var cnt := {}
	for e: Ent in sel: cnt[e.def.name] = cnt.get(e.def.name, 0) + 1
	var out := "Tanlangan: %d\n" % sel.size()
	for k: String in cnt: out += "\n%s × %d" % [k, cnt[k]]
	return out

# ---------- Tanlash va buyruqlar ----------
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

func pick(m: Vector2) -> Ent:
	var p := cam + m / zoom
	var best: Ent = null
	var bd := INF
	for e in S.entities:
		if not e.is_unit: continue
		var z := Sprites.alt(e) + 4 if e.is_air() else 9.0 if e.infantry else 7.0
		var d := (p - U.to_screen(e.x, e.y, z)) * Vector2(0.8, 1)
		var r := 11.0 if e.infantry else e.radius * 1.4 + 4
		if d.length() < r and d.length() < bd:
			bd = d.length()
			best = e
	if best: return best
	for e in S.entities:
		if e.is_unit or (best and e.x + e.y <= best.x + best.y): continue
		for z: float in ([0.0] if e.kind == "bridge" else [0.0, 14.0, 28.0]):
			var w := U.to_world(p + Vector2(0, z)) / U.TILE
			if Rect2(e.tx, e.ty, e.w, e.h).has_point(w):
				best = e
				break
	return best

func _on_screen_own(kind := "", r := Rect2()) -> Array[Ent]:
	if r.size == Vector2.ZERO: r = Rect2(cam, _view_size())
	return S.entities.filter(func(e: Ent) -> bool:
		return e.is_unit and e.owner == 0 and (kind == "" or e.kind == kind) and r.has_point(U.to_screen(e.x, e.y, Sprites.alt(e))))

func command(m: Vector2) -> void:
	var units := _own_units()
	if units.is_empty(): return
	var w := U.to_world(cam + m / zoom)
	S.order_group(units, w.x, w.y)
	world.marker = w
	world.marker_t = 0

func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_ESCAPE and S:
		if _menu.visible: hide_menu()
		else: show_menu()
		return
	if S == null or _menu.visible: return
	if ev is InputEventMouseButton: _mouse_button(ev)
	elif ev is InputEventMouseMotion and _pan != Vector2.INF:
		if ev.position.distance_to(_pan) > 6: _panned = true
		if ev.button_mask & MOUSE_BUTTON_MASK_MIDDLE:
			cam -= ev.relative / zoom
			_clamp_cam()
	elif ev is InputEventKey and ev.pressed and not ev.echo: _key(ev)

func _mouse_button(ev: InputEventMouseButton) -> void:
	match ev.button_index:
		MOUSE_BUTTON_WHEEL_UP: if ev.pressed: set_zoom(1, ev.position)
		MOUSE_BUTTON_WHEEL_DOWN: if ev.pressed: set_zoom(-1, ev.position)
		MOUSE_BUTTON_LEFT:
			if ev.pressed:
				_drag = ev.position
				if ev.double_click:
					var e := pick(ev.position)
					if e and e.is_unit and e.owner == 0: _select(_on_screen_own(e.kind), ev.shift_pressed)
					_drag = Vector2.INF
			elif _drag != Vector2.INF:
				var r := Rect2(_drag, ev.position - _drag).abs()
				_drag = Vector2.INF
				if r.size.length() < 6:
					var e := pick(ev.position)
					_select([e] if e else [], ev.shift_pressed)
				else: _select(_on_screen_own("", Rect2(cam + r.position / zoom, (r.size / zoom).max(Vector2.ONE))), ev.shift_pressed)
		MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE:
			if ev.pressed:
				_pan = ev.position
				_panned = false
			else:
				if not _panned and ev.button_index == MOUSE_BUTTON_RIGHT and _pan != Vector2.INF: command(ev.position)
				_pan = Vector2.INF
				_panned = false

func _key(ev: InputEventKey) -> void:
	match ev.keycode:
		KEY_S: for u in _own_units(): S.order_stop(u)
		KEY_H: home()
		KEY_P: paused = not paused
		KEY_A: if ev.ctrl_pressed: _select(S.entities.filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0))
		_:
			if ev.keycode >= KEY_1 and ev.keycode <= KEY_9:
				if ev.ctrl_pressed: groups[ev.keycode] = world.selected.keys()
				elif groups.has(ev.keycode):
					world.selected.clear()
					for id: int in groups[ev.keycode]:
						if S.by_id.has(id): world.selected[id] = true

func _draw_box() -> void:
	if _drag == Vector2.INF: return
	var r := Rect2(_drag, get_viewport().get_mouse_position() - _drag).abs()
	_box.draw_rect(r, Color(0.5, 1, 0.5, 0.12))
	_box.draw_rect(r, Color(0.61, 1, 0.61, 0.9), false, 1.0)
