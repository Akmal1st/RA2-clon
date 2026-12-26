class_name Hud
extends Control
## Xarita ustidagi yordamchi belgilar: saqlangan guruhlar qatori (1–9) va ekrandan tashqaridagi hujum yo'nalishi.
## Holatga tegmaydi: bosilgan guruh `group_clicked` orqali main.gd ga beriladi

signal group_clicked(k: int)
const CHIP := Vector2(50, 38)
const GAP := 4.0
const WARN := 6000        # hujum belgisi qancha ko'rinadi (ms)

## Xabar qatori: chap chetida rangli chiziq va ikonka. Joyi bor xabar bosilsa, kamera o'sha yerga boradi
class Note extends PanelContainer:
	signal clicked
	var text := ""
	var _c: Color
	func _init(t: String, c: Color, icon: String, link: bool) -> void:
		text = t
		_c = c
		size_flags_horizontal = SIZE_SHRINK_BEGIN
		var bg := UiTheme.box(Color("16131ae0"), Color("0d0b0fe0"), 0, 0)
		bg.content_margin_left = 30; bg.content_margin_right = 10; bg.content_margin_top = 4; bg.content_margin_bottom = 4
		add_theme_stylebox_override("panel", bg)
		texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		var l := Label.new()
		l.text = t
		l.add_theme_color_override("font_color", c)
		add_child(l)
		mouse_filter = MOUSE_FILTER_STOP if link else MOUSE_FILTER_IGNORE
		if link:
			mouse_default_cursor_shape = CURSOR_POINTING_HAND
			tooltip_text = "Bosing: voqea joyiga ötiş (V)"
			mouse_entered.connect(func() -> void: l.add_theme_color_override("font_color", Color.WHITE))
			mouse_exited.connect(func() -> void: l.add_theme_color_override("font_color", c))
		draw.connect(func() -> void:
			draw_rect(Rect2(2, 2, 4, size.y - 4), _c)
			draw_rect(Rect2(2, 2, 1, size.y - 4), _c.lightened(0.4))
			Icons.put(self, icon, Vector2(12, floorf((size.y - 12) / 2)), 12, _c))
	func _gui_input(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			clicked.emit()
			accept_event()

var S: Sim
var cam := Rect2()
var groups := {}
var chosen := {}          # world.selected
var marks: Array[Vector2] = []    # vazifa joylari
var _bar: Array[Array] = []    # [guruh tugmasi, birliklari]
var _alert := Vector2.INF
var _alert_t := -WARN
var _t := 0.0

func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	set_anchors_preset(PRESET_FULL_RECT)

func start(sim: Sim) -> void:
	S = sim
	_alert = Vector2.INF
	marks = []
	_bar.clear()

func alert(p: Vector2) -> void:
	_alert = U.to_screen(p.x, p.y)
	_alert_t = Time.get_ticks_msec()

func _process(dt: float) -> void:
	_t -= dt
	if _t <= 0:
		_t = 0.15
		_bar.clear()
		if S:
			for k in range(KEY_1, KEY_9 + 1):
				var l: Array = groups.get(k, []).filter(func(id: int) -> bool: return S.by_id.has(id)).map(func(id: int) -> Ent: return S.by_id[id])
				if not l.is_empty(): _bar.append([k, l])
	queue_redraw()

func _rect(i: int) -> Rect2:
	var w := _bar.size() * (CHIP.x + GAP) - GAP
	return Rect2(Vector2(floorf((cam.size.x - w) / 2) + i * (CHIP.x + GAP), size.y - CHIP.y - 10), CHIP)

## Faqat guruh qatori sichqonchani ushlaydi, qolgan joy xaritaniki
func _has_point(p: Vector2) -> bool:
	for i in _bar.size(): if _rect(i).has_point(p): return true
	return false

func _gui_input(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT): return
	accept_event()
	if not ev.pressed: return
	for i in _bar.size(): if _rect(i).has_point(ev.position): group_clicked.emit(_bar[i][0])

func _get_tooltip(at: Vector2) -> String:
	for i in _bar.size():
		if not _rect(i).has_point(at): continue
		var n := {}
		for e: Ent in _bar[i][1]: n[e.def.name] = n.get(e.def.name, 0) + 1
		return "%d-guruh: %s\nBosiş: tanlaş, ikki marta: kamera ham boradi" % [_bar[i][0] - KEY_0, ", ".join(n.keys().map(func(q: String) -> String: return "%s ×%d" % [q, n[q]]))]
	return ""

func _draw() -> void:
	if S == null: return
	for i in _bar.size(): _chip(_rect(i), _bar[i][0], _bar[i][1])
	_warning()

func _chip(r: Rect2, k: int, l: Array) -> void:
	var cnt := {}
	var hp := 0.0
	var all := 0.0
	var hit := false
	var on := true
	for e: Ent in l:
		cnt[e.kind] = cnt.get(e.kind, 0) + 1
		hp += e.hp
		all += e.max_hp
		if S.time - e.hit_t < 1.5: hit = true
		if not chosen.has(e.id): on = false
	var main: String = cnt.keys().reduce(func(a: String, b: String) -> String: return b if cnt[b] > cnt[a] else a)
	var over := r.has_point(get_local_mouse_position())
	draw_style_box(UiTheme.button_box("pressed" if on else "hover" if over else "normal"), r)
	Sidebar.picture(self, main, 0, Rect2(r.position + Vector2(5, 4), Vector2(40, 26)))
	if hit and Time.get_ticks_msec() % 500 < 280: draw_rect(r.grow(-1), Color("ff5a4a"), false, 2)
	# raqami klaviatura tugmasidek
	draw_rect(Rect2(r.position + Vector2(2, 2), Vector2(12, 13)), Color("0d0b0f"))
	draw_rect(Rect2(r.position + Vector2(3, 3), Vector2(10, 10)), Color("5b7f1e") if on else Color("453d4f"))
	draw_string(UiTheme.font(9), r.position + Vector2(6, 11), str(k - KEY_0), HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(9), Color.WHITE)
	draw_string_outline(UiTheme.font(11), r.position + Vector2(0, 28), str(l.size()), HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 6, UiTheme.px(11), 4, Color("0d0b0f"))
	draw_string(UiTheme.font(11), r.position + Vector2(0, 28), str(l.size()), HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 6, UiTheme.px(11), Color("ffc04a"))
	var f := clampf(hp / maxf(1, all), 0, 1)
	draw_rect(Rect2(r.position + Vector2(5, 31), Vector2(40, 3)), Color("0d0b0f"))
	draw_rect(Rect2(r.position + Vector2(5, 31), Vector2(roundf(40 * f), 3)), Sidebar._hp_color(f))

## Hujum yoki vazifa joyi ekrandan tashqarida: chetda o'sha tomonni ko'rsatuvchi strelka
func _warning() -> void:
	for q in marks: _arrow(U.to_screen(q.x, q.y), Color("7fdc7f"), "flag", 0.9, 0)
	var age := Time.get_ticks_msec() - _alert_t
	if _alert != Vector2.INF and age <= WARN: _arrow(_alert, Color(1, 0.35, 0.28), "battle", minf(1, (WARN - age) / 1000.0), 3.0 * absf(sin(age / 160.0)))

func _arrow(at: Vector2, c: Color, icon: String, fade: float, out: float) -> void:
	if cam.grow(-20).has_point(at): return
	var d := at - cam.get_center()
	var h := cam.size / 2 - Vector2(34, 34)
	var p := (cam.size / 2 + d * minf(h.x / maxf(1, absf(d.x)), h.y / maxf(1, absf(d.y)))).round()
	var a := d.angle()
	var tip := func(x: float, y: float) -> Vector2: return p + Vector2(x + out, y).rotated(a)
	draw_colored_polygon(PackedVector2Array([tip.call(30, 0), tip.call(13, -14), tip.call(13, 14)]), Color(0.05, 0.04, 0.06, fade))
	draw_colored_polygon(PackedVector2Array([tip.call(26, 0), tip.call(15, -9), tip.call(15, 9)]), Color(c, fade))
	draw_rect(Rect2(p - Vector2(15, 15), Vector2(30, 30)), Color(0.05, 0.04, 0.06, 0.85 * fade))
	draw_rect(Rect2(p - Vector2(14, 14), Vector2(28, 28)), Color(c, fade), false, 2)
	Icons.put(self, icon, p - Vector2(12, 12), 24, Color(1, 1, 1, fade))
