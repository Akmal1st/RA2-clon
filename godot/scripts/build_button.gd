class_name BuildButton
extends Control
## Qurilish panelidagi bitta ikonka: chap tugma — buyurtma (Shift: 5 ta), o'ng tugma — bekor qilish

signal pressed(kind: String, button: int, shift: bool)
var kind: String
var faction := 0
var cost := 0
var title: String
var locked := false
var progress := -1.0     # 0..1 yoki -1 (navbat boshida emas)
var ready_ := false
var count := 0
var note := ""
var _down := Vector2.INF  # sensor: barmoq bosilgan joy va vaqt
var _down_t := 0

func _init(k: String, f: int) -> void:
	kind = k
	faction = f
	cost = Economy.cost_of(k)
	title = DB.def_of(k).name
	custom_minimum_size = Vector2(68, 72)
	mouse_filter = MOUSE_FILTER_PASS   # ro'yxatni barmoq bilan surish uchun
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func _gui_input(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton) or ev.button_index > 2: return
	if ev.device == InputEvent.DEVICE_ID_EMULATION:
		# Sensor: qo'yib yuborilganda ishlaydi, uzoq bosish — bekor qilish, surish — ro'yxatni aylantirish
		if ev.pressed:
			_down = ev.global_position
			_down_t = Time.get_ticks_msec()
		elif _down != Vector2.INF:
			if ev.global_position.distance_to(_down) < 12: pressed.emit(kind, 2 if Time.get_ticks_msec() - _down_t > 450 else 1, false)
			_down = Vector2.INF
	elif ev.pressed: pressed.emit(kind, ev.button_index, ev.shift_pressed)

func _draw() -> void:
	var font := get_theme_default_font()
	var r := Rect2(2, 0, 64, 48)
	draw_rect(Rect2(0, 0, 68, 72), Color("0e130d"))
	draw_texture_rect_region(Sprites.icons, r, Sprites.icon_rect(kind, faction), Color(0.4, 0.42, 0.4) if locked else Color.WHITE)
	if progress >= 0 and not ready_:
		draw_rect(Rect2(2, 0, 64, 48 * (1 - progress)), Color(0, 0, 0, 0.6))
		draw_rect(Rect2(2, 46, 64 * progress, 2), Color("9cff9c"))
	draw_string_outline(font, Vector2(4, 11), "$%d" % cost, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, 3, Color.BLACK)
	draw_string(font, Vector2(4, 11), "$%d" % cost, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color("f0cd45"))
	if count > 1:
		draw_string_outline(font, Vector2(2, 13), "x%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, 62, 13, 4, Color.BLACK)
		draw_string(font, Vector2(2, 13), "x%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, 62, 13)
	var s := "TAYYOR" if ready_ else note
	if s != "":
		draw_rect(Rect2(2, 34, 64, 13), Color(0, 0, 0, 0.7))
		draw_string(font, Vector2(3, 44), s, HORIZONTAL_ALIGNMENT_CENTER, 62, 10, Color("9cff9c") if ready_ else Color("ffb070"))
	draw_multiline_string(font, Vector2(1, 58), title, HORIZONTAL_ALIGNMENT_CENTER, 66, 9, 2, Color("8a927f") if locked else Color("e6e2c8"))
	if ready_: draw_rect(Rect2(1, 0, 66, 48), Color("9cff9c"), false, 2)
