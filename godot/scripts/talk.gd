class_name Talk
extends Control
## Missiya dialogi: gapiruvchining rasmi, ismi va asta yoziladigan matni; kerak bo'lsa ikki tugmali tanlov.
## O'yin to'xtamaydi. Bosilsa, matn birdan ochiladi yoki keyingi gapga o'tadi.

signal chosen(i: int)
var faction := 0          # o'yinchi tomoni: rasm ranglari shunga qarab
const SIZE := Vector2(560, 84)
const CPS := 38.0         # soniyada nechta harf

var held := false         # menyu yoki pauza: ko'rinmaydi, matn kutib turadi
var _queue: Array[Dictionary] = []
var _now := {}
var _t := 0.0
var _choice := {}
var _buttons := HBoxContainer.new()
var _name := Label.new()
var _text := Label.new()
var _a := 0.0             # ko'rinishi (silliq chiqadi va yo'qoladi)

func _init() -> void:
	theme = UiTheme.get_theme()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	size = SIZE
	visible = false
	mouse_default_cursor_shape = CURSOR_POINTING_HAND
	UiTheme.type(_name, 14)
	_name.position = Vector2(94, 7)
	_name.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_name)
	UiTheme.type(_text, 14)
	_text.position = Vector2(94, 27)
	_text.size = Vector2(SIZE.x - 108, 50)
	_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_text.add_theme_color_override("font_color", Color("f1e7da"))
	_text.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_text)
	_buttons.position = Vector2(94, 48)
	_buttons.add_theme_constant_override("separation", 8)
	add_child(_buttons)

func clear() -> void:
	_queue.clear()
	_now = {}
	_choice = {}
	_a = 0
	visible = false

func say(who: String, text: String) -> void:
	_queue.append({who = who, text = text})

## Tanlov: S.mission.choice ({} — yo'q). Gaplar tugagach chiqadi
func offer(c: Dictionary) -> void:
	if c == _choice: return
	_choice = c
	if c.is_empty() and _now.has("choice"): _now = {}

func busy() -> bool:
	return not _now.is_empty() or not _queue.is_empty()

func _show(q: Dictionary) -> void:
	_now = q
	_t = 0
	for b in _buttons.get_children(): b.queue_free()
	var c: Dictionary = Campaign.data.SPEAKERS.get(q.get("who", ""), {})
	_name.text = "Tanlov" if q.has("choice") else "%s · %s" % [c.name, c.role]
	_name.add_theme_color_override("font_color", Color("ffc04a") if q.has("choice") else Color(DB.c.FACTIONS[int(c.faction)].light))
	_text.text = q.text
	_text.visible_characters = 0
	Snd.play("talk")
	if q.has("choice"):
		for i in q.choice.options.size():
			var o: Dictionary = q.choice.options[i]
			var b := Button.new()
			b.text = o.text
			b.tooltip_text = o.hint
			b.focus_mode = Control.FOCUS_NONE
			b.pressed.connect(func() -> void:
				_choice = {}
				_now = {}
				chosen.emit(i))
			_buttons.add_child(b)

func _process(dt: float) -> void:
	if held:
		visible = false
		return
	if _now.is_empty():
		if not _queue.is_empty(): _show(_queue.pop_front())
		elif not _choice.is_empty(): _show({text = _choice.text, choice = _choice})
	_a = move_toward(_a, 0.0 if _now.is_empty() else 1.0, dt * 5)
	visible = _a > 0
	modulate.a = _a
	if _now.is_empty(): return
	_t += dt
	_text.visible_characters = mini(int(_t * CPS), _text.text.length())
	if not _now.has("choice") and _t > _text.text.length() / CPS + 1.8 + _text.text.length() * 0.025: _now = {}
	queue_redraw()

func _gui_input(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton): return
	accept_event()
	if not ev.pressed or ev.button_index != MOUSE_BUTTON_LEFT or _now.is_empty(): return
	if _t * CPS < _text.text.length(): _t = _text.text.length() / CPS
	elif not _now.has("choice"): _now = {}

func _draw() -> void:
	if _now.is_empty() and _name.text == "": return
	draw_style_box(UiTheme.box(Color("16131aee"), Color("51485d")), Rect2(Vector2.ZERO, SIZE))
	var c: Dictionary = Campaign.data.SPEAKERS.get(_now.get("who", ""), {})
	if c.is_empty():
		Icons.put(self, "flag", Vector2(35, 30), 24, Color("ffc04a"))
		return
	var o := 0 if int(c.faction) == faction else 1
	Sidebar.picture(self, c.pic, o, Rect2(10, 18, 72, 47))
	draw_rect(Rect2(2, 2, 4, SIZE.y - 4), Color(DB.c.FACTIONS[int(c.faction)].color))
	# gapirayotganda yonadigan signal
	if _t * CPS < _text.text.length():
		for i in 4: draw_rect(Rect2(SIZE.x - 30 + i * 5, 16 - 2 - absf(sin(_t * 9 + i)) * 7, 3, 2 + absf(sin(_t * 9 + i)) * 7), Color("6fd8ff"))
