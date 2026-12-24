class_name BuildButton
extends Control
## Qurilish panelidagi bitta ikonka (nomi tooltip'da va pastdagi ma'lumot oynasida): chap tugma — buyurtma (Shift: 5 ta), o'ng tugma — bekor qilish

signal pressed(kind: String, button: int, shift: bool)
var kind: String
var faction := 0
var cost := 0
var title: String
var locked := false
var progress := -1.0     # 0..1 yoki -1 (navbat boshida emas)
var ready_ := false
var count := 0
var poor := false        # narxiga pul yetmaydi
var stalled := false     # pul tugagani uchun qurilish to'xtagan
var _over := false
var _down := Vector2.INF  # sensor: barmoq bosilgan joy va vaqt
var _down_t := 0

func _init(k: String, f: int) -> void:
	kind = k
	faction = f
	cost = Economy.cost_of(k)
	title = DB.def_of(k).name
	custom_minimum_size = Vector2(68, 56)
	mouse_filter = MOUSE_FILTER_PASS   # ro'yxatni barmoq bilan surish uchun
	mouse_entered.connect(func() -> void: _over = true; queue_redraw())
	mouse_exited.connect(func() -> void: _over = false; queue_redraw())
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
	var all := Rect2(Vector2.ZERO, size)
	var pic := Rect2((size.x - 64) / 2, 2, 64, 48)
	draw_rect(all, Color("1a2218") if _over and not locked else Color("0e130d"))
	draw_texture_rect_region(Sprites.icons, pic, Sprites.icon_rect(kind, faction), Color(0.32, 0.35, 0.32) if locked else Color.WHITE)
	if progress >= 0 and not ready_:
		draw_rect(Rect2(pic.position, Vector2(64, 48 * (1 - progress))), Color(0, 0, 0, 0.6))
		draw_rect(Rect2(2, size.y - 4, (size.x - 4) * progress, 3), Color("9cff9c"))
	# narx: pastki chap burchakda
	var c := Color("8a7a40") if locked else Color("ff7a5a") if poor else Color("f0cd45")
	draw_string_outline(font, Vector2(4, 51), str(cost), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, 4, Color.BLACK)
	draw_string(font, Vector2(4, 51), str(cost), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, c)
	if locked: Icons.put(self, "lock", Vector2(size.x - 15, 3), 12, Color("9a9a80"))
	elif ready_: Icons.put(self, "check", (size - Vector2(24, 24)) / 2, 24, Color("9cff9c"))
	elif stalled and Time.get_ticks_msec() % 800 < 500: Icons.put(self, "coin", (size - Vector2(24, 24)) / 2, 24, Color("ff7a5a"))
	if count > 1:
		draw_string_outline(font, Vector2(2, 14), "×%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, size.x - 5, 13, 4, Color.BLACK)
		draw_string(font, Vector2(2, 14), "×%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, size.x - 5, 13)
	draw_rect(all, Color("9cff9c") if ready_ else Color("9cc07a") if _over and not locked else Color("2b3727"), false, 2 if ready_ else 1)
