extends Node
## Asosiy tsikl, kamera, boshqaruv va menyu (js/ui.js)

const SIDE := 236.0
const ZOOMS: Array[float] = [0.5, 1.0, 2.0]
const T := U.TILE

var S: Sim
var zoom := 1.0
var cam := Vector2.ZERO           # ko'rinishning chap-yuqori burchagi (proyeksiya koordinatalarida)
var paused := false
var groups := {}
var placing := ""
var super_mode := false
var attack_mode := false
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
var _menu := PanelContainer.new()
var _result := Label.new()
var _faction := OptionButton.new()
var _colony := OptionButton.new()
var _diff := OptionButton.new()
var _size := OptionButton.new()
var _seed := LineEdit.new()
var _resume := Button.new()

func _ready() -> void:
	add_child(world)
	var ui := CanvasLayer.new()
	add_child(ui)
	_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.draw.connect(_draw_box)
	ui.add_child(_box)
	_notes.position = Vector2(12, 12)
	_notes.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(_notes)
	ui.add_child(side)
	side.anchor_left = 1; side.anchor_right = 1; side.anchor_bottom = 1
	side.offset_left = -SIDE
	side.visible = false
	side.mini.jump.connect(func(p: Vector2) -> void: cam = p - _view_size() / 2; _clamp_cam())
	side.build_clicked.connect(_on_build)
	side.action.connect(do_action)
	side.super_clicked.connect(func() -> void: _cancel_modes(); super_mode = true)
	side.menu_clicked.connect(show_menu)
	_build_menu(ui)

func _build_menu(ui: CanvasLayer) -> void:
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(center)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("141a14f2")
	bg.border_color = Color("3a4a34")
	bg.set_border_width_all(2)
	bg.set_content_margin_all(20)
	_menu.add_theme_stylebox_override("panel", bg)
	center.add_child(_menu)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.custom_minimum_size.x = 380
	_menu.add_child(v)
	var t := Label.new()
	t.text = "TEMIR VODIY"
	t.add_theme_font_size_override("font_size", 32)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	_result.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_result.visible = false
	v.add_child(_result)
	for f: Dictionary in DB.c.FACTIONS: _faction.add_item(f.name)
	_faction.item_selected.connect(_fill_colonies)
	_fill_colonies(0)
	for k: String in DB.c.DIFFICULTY: _diff.add_item(DB.c.DIFFICULTY[k].name)
	_diff.select(1)
	for s: Array in [["Kiçik xarita", 48], ["Örta xarita", 64], ["Katta xarita", 80]]: _size.add_item(s[0], s[1])
	_size.select(1)
	_seed.placeholder_text = "Xarita raqami (böş: tasodifiy)"
	for c: Control in [_faction, _colony, _diff, _size, _seed]: v.add_child(c)
	_resume.text = "Davom etiş"
	for b: Array in [["Yangi öyin", _start_clicked], ["", hide_menu], ["Çiqiş", func() -> void: get_tree().quit()]]:
		var btn: Button = _resume if b[0] == "" else Button.new()
		if b[0] != "": btn.text = b[0]
		btn.pressed.connect(b[1])
		v.add_child(btn)
	_resume.visible = false

func _fill_colonies(f: int) -> void:
	_colony.clear()
	for k: Dictionary in DB.c.COLONIES:
		if int(k.faction) == f:
			_colony.add_item("%s: %s" % [k.name, DB.def_of(k.element).name])
			_colony.set_item_metadata(_colony.item_count - 1, k.id)

func _start_clicked() -> void:
	var n := int(_seed.text) if _seed.text.is_valid_int() else randi_range(1, 999999)
	new_game(n, _size.get_selected_id(), _faction.selected, DB.c.DIFFICULTY.keys()[_diff.selected], _colony.get_selected_metadata())

func show_menu() -> void:
	_resume.visible = S != null and S.over == ""
	_menu.visible = true

func hide_menu() -> void:
	_menu.visible = false

func new_game(seed_: int, size: int, faction := 0, difficulty := "normal", colony := "") -> void:
	if S: S.close()
	S = Sim.new(seed_, size, faction, difficulty, colony)
	groups.clear()
	_cancel_modes()
	world.start(S)
	side.start(S)
	side.visible = true
	_result.visible = false
	paused = false
	_acc = 0
	hide_menu()
	home()
	S.step(U.TICK)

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
	for e in S.entities:
		if e.kind == "hq" and e.owner == 0:
			center_on(e.x, e.y)
			return

func to_world(m: Vector2) -> Vector2:
	return U.to_world(cam + m / zoom)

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
	elif edge_scroll and _drag == Vector2.INF and get_window().has_focus() and full.has_point(m) and not DisplayServer.is_touchscreen_available():
		var e := Vector2(int(m.x > full.size.x - 6) - int(m.x < 10), int(m.y > full.size.y - 10) - int(m.y < 6))
		_edge_t = _edge_t + dt if e != Vector2.ZERO else 0.0
		cam += e * sp * (1 + minf(1.5, _edge_t * 1.2))
	_clamp_cam()

func _process(dt: float) -> void:
	if S == null: return
	dt = minf(dt, 0.1)
	if not _menu.visible:
		_move_cam(dt)
		if not paused: _run(dt)
	var m := get_viewport().get_mouse_position()
	var over_ui := m.x > get_viewport().get_visible_rect().size.x - SIDE or _menu.visible
	var h := null if over_ui else pick(m)
	world.hover = h.id if h else 0
	Input.set_default_cursor_shape(Input.CURSOR_CROSS if attack_mode or super_mode or (h and Sim.is_enemy(h.owner, 0) and not _own_units().is_empty()) else Input.CURSOR_POINTING_HAND if h else Input.CURSOR_ARROW)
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
	side.mini.cam = v
	side.mini.fog = world.fog_tex
	_box.queue_redraw()
	_ui_t -= dt
	if _ui_t <= 0:
		_ui_t = 0.1
		side.refresh(selected())

func _run(dt: float) -> void:
	_acc += dt
	var n := 0
	while _acc >= U.TICK and n < 5:
		S.step(U.TICK)
		_acc -= U.TICK
		n += 1
	_acc = minf(_acc, U.TICK)
	for ev in S.events: notify(ev.text, Color("ff8a6a") if ev.type == "alert" else Color("9cff9c") if ev.type == "ready" else Color("e6e2c8"))
	S.events.clear()
	S.sounds.clear()   # ovozlar keyingi bosqichda
	if S.over != "":
		var st := S.players[0].stats
		_result.text = "%s\nVaqt: %s   Ball: %d\nYöq qilingan: %d birlik, %d bino\nYöqotilgan: %d birlik, %d bino" % ["ĞALABA!" if S.over == "win" else "MAĞLUBIYAT", U.fmt_time(S.time), S.score(), st.units_killed, st.buildings_destroyed, st.units_lost, st.buildings_lost]
		_result.visible = true
		paused = true
		show_menu()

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

func command(m: Vector2, attack := false) -> void:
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
			for u in units: if not u.weapon.is_empty(): S.order_attack(u, t)
			_mark(Vector2(t.x, t.y), Color("ff5050"))
			return
		t = null
	if t and not t.is_unit:
		var enemy := Sim.is_enemy(t.owner, 0)
		if t.kind == "house" and t.owner != 1:
			var inf := units.filter(func(u: Ent) -> bool: return u.infantry and not u.weapon.is_empty() and not u.flag("big"))
			if not inf.is_empty():
				for u in inf: S.order_enter(u, t)
				S.order_group(units.filter(func(u: Ent) -> bool: return not inf.has(u)), t.x, t.y + T * 2)
				_mark(Vector2(t.x, t.y), Color("7dd0ff"))
				return
		var engs := units.filter(func(u: Ent) -> bool: return u.flag("engineer"))
		if not engs.is_empty() and t.kind != "house" and (enemy or (t.kind == "workshop" and t.owner != 0) or (t.owner == 0 and t.hp < t.max_hp)):
			for u in units:
				if engs.has(u): S.order_enter(u, t)
				elif enemy: S.order_attack(u, t)
			_mark(Vector2(t.x, t.y), Color("ffe050"))
			return
	if t and Sim.is_enemy(t.owner, 0):
		for u in units: S.order_attack(u, t)
		_mark(Vector2(t.x, t.y), Color("ff5050"))
		return
	var tile := S.tile_of(w.x, w.y) if Rect2(0, 0, S.W * T, S.H * T).has_point(w) else -1
	var rest: Array[Ent] = []
	for u in units:
		if u.kind == "harvester" and t and t.owner == 0 and not t.is_unit and (t.kind == "refinery" or t.def.has("dock")): S.order_return(u, t)
		elif u.kind == "harvester" and tile >= 0 and S.ore[tile] > 0 and S.explored[tile]: S.order_harvest(u, tile)
		else: rest.append(u)
	S.order_group(rest, w.x, w.y, attack)
	_mark(w, Color("ffb050") if attack else WorldView.SEL)

func do_action(a: String) -> void:
	match a:
		"stop": for u in _own_units(): S.order_stop(u)
		"amove": if not _own_units().is_empty(): attack_mode = true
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
	if _menu.visible or paused: return
	var cat := Economy.cat_of(kind)
	var q: Player.Queue = S.players[0].queues[cat]
	_ui_t = 0
	if button == 2:
		if placing == kind: placing = ""
		Economy.cancel(S, 0, kind)
		return
	if Economy.is_struct(cat) and q.ready and q.list[0] == kind:
		_cancel_modes()
		placing = kind
		return
	var why := Economy.blocked(S, 0, kind)
	if why != "": _warn(why)
	elif Economy.is_struct(cat) and not q.list.is_empty(): _warn("Boşqa mudofaa inşooti qurilmoqda" if cat == "defense" else "Boşqa bino qurilmoqda")
	else: Economy.enqueue(S, 0, kind, 5 if shift else 1)

func _cancel_modes() -> bool:
	var had := placing != "" or super_mode or attack_mode
	placing = ""
	super_mode = false
	attack_mode = false
	world.wall_from = Vector2i(-1, -1)
	return had

# ---------- Kiritish ----------
func _unhandled_input(ev: InputEvent) -> void:
	if S == null: return
	if ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode == KEY_ESCAPE:
		if _menu.visible:
			if S.over == "": hide_menu()
		elif not _cancel_modes(): show_menu()
		return
	if _menu.visible: return
	if ev is InputEventMouseButton: _mouse_button(ev)
	elif ev is InputEventMouseMotion and _pan != Vector2.INF:
		if ev.position.distance_to(_pan) > 10: _panned = true
		if ev.button_mask & MOUSE_BUTTON_MASK_MIDDLE:
			cam -= ev.relative / zoom
			_clamp_cam()
	elif ev is InputEventKey and ev.pressed and not ev.echo: _key(ev)

func _left_down(ev: InputEventMouseButton) -> void:
	var w := to_world(ev.position)
	if placing != "":
		_update_ghost(ev.position, false)
		if placing == "wall": world.wall_from = world.ghost_tile
		elif Economy.place(S, 0, world.ghost_tile.x, world.ghost_tile.y, Economy.cat_of(placing)): placing = ""
		else: _warn("Bu yerga qurib bölmaydi")
	elif super_mode:
		super_mode = false
		var b := side.own_super()
		if b and Combat.fire_super(S, b, w.x, w.y): notify(b.def.superweapon.name + " uçirildi!", Color("ff8a6a"))
		else: _warn("Bu yerga ura olmaysiz (tuman yoki xarita taşqarisi)")
	elif attack_mode:
		attack_mode = false
		command(ev.position, true)
	elif ev.double_click:
		var e := pick(ev.position)
		if e and e.is_unit and e.owner == 0: _select(_own_in(Rect2(cam, _view_size()), e.kind), ev.shift_pressed)
	else: _drag = ev.position

func _left_up(ev: InputEventMouseButton) -> void:
	if world.wall_from.x >= 0:
		_update_ghost(ev.position, false)
		if Economy.place_walls(S, 0, world.wall_from, world.ghost_tile): placing = ""
		else: _warn("Bu yerga qurib bölmaydi")
		world.wall_from = Vector2i(-1, -1)
		return
	if _drag == Vector2.INF: return
	var r := Rect2(_drag, ev.position - _drag).abs()
	_drag = Vector2.INF
	if r.size.length() < 6:
		var e := pick(ev.position)
		if e and ev.shift_pressed and world.selected.has(e.id): world.selected.erase(e.id)
		else: _select([e] if e else [], ev.shift_pressed)
		return
	var list := _own_in(Rect2(cam + r.position / zoom, r.size / zoom))
	var combat := list.filter(func(e: Ent) -> bool: return e.kind != "harvester")
	_select(list if combat.is_empty() else combat, ev.shift_pressed)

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
				if not _panned and ev.button_index == MOUSE_BUTTON_RIGHT and _pan != Vector2.INF: command(ev.position, ev.ctrl_pressed)
				_pan = Vector2.INF
				_panned = false

func _key(ev: InputEventKey) -> void:
	match ev.keycode:
		KEY_S: do_action("stop")
		KEY_A:
			if ev.ctrl_pressed: _select(S.entities.filter(func(e: Ent) -> bool: return e.is_unit and e.owner == 0 and e.kind != "harvester"))
			else: do_action("amove")
		KEY_D: do_action("deploy")
		KEY_DELETE: do_action("sell")
		KEY_H: home()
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
	var r := Rect2(_drag, get_viewport().get_mouse_position() - _drag).abs()
	_box.draw_rect(r, Color(0.5, 1, 0.5, 0.12))
	_box.draw_rect(r, Color(0.61, 1, 0.61, 0.9), false, 1.0)
