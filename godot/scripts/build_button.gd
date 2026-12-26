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

func _init(k: String, f: int) -> void:
	kind = k
	faction = f
	cost = Economy.cost_of(k)
	title = DB.def_of(k).name
	custom_minimum_size = Vector2(64, 56)
	size_flags_horizontal = SIZE_EXPAND_FILL
	mouse_filter = MOUSE_FILTER_PASS   # g'ildirak ro'yxatni aylantirsin
	mouse_entered.connect(func() -> void: _over = true; queue_redraw())
	mouse_exited.connect(func() -> void: _over = false; queue_redraw())
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

var _look := []
## Panel har 0.1 s da chaqiradi: faqat ko'rinishi o'zgargan tugma qayta chiziladi
func sync() -> void:
	var now := [locked, count, int(progress * 100), ready_, poor, stalled and Time.get_ticks_msec() % 800 < 500, stalled]
	if now == _look: return
	_look = now
	queue_redraw()

func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.button_index <= 2 and ev.pressed: pressed.emit(kind, ev.button_index, ev.shift_pressed)

func _draw() -> void:
	var font := UiTheme.font(11)
	var fs := UiTheme.px(11)
	var all := Rect2(Vector2.ZERO, size)
	var pic := Rect2(floorf((size.x - 64) / 2), 2, 64, 48)
	draw_rect(all, Color("211d26") if _over and not locked else Color("121016"))
	# fon: pastga qarab yorishadigan yer, rasm havoda osilib turmaydi
	for i in 4: draw_rect(Rect2(2, 14 + i * 10, size.x - 4, size.y - 16 - i * 10), Color(0.42, 0.37, 0.5, 0.05 if locked else 0.1))
	draw_texture_rect_region(Sprites.icons, pic, Sprites.icon_rect(Sprites.skin(kind, 0, faction), DB.icon_row(0)), Color(0.55, 0.53, 0.6) if locked else Color.WHITE)
	if progress >= 0 and not ready_:
		var y := roundf(48 * (1 - progress))
		draw_rect(Rect2(pic.position, Vector2(64, y)), Color(0, 0, 0, 0.6))
		draw_rect(Rect2(pic.position + Vector2(0, y), Vector2(64, 1)), Color("9cff9c"))
	# narx: pastki chap burchakda
	var c := Color("8a7a40") if locked else Color("ff7a5a") if poor else Color("ffc04a")
	var pw := font.get_string_size(str(cost), HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x + 6
	draw_rect(Rect2(2, 40, pw, 14), Color(0.05, 0.04, 0.06, 0.82))
	draw_rect(Rect2(2 + pw, 42, 2, 12), Color(0.05, 0.04, 0.06, 0.82))
	draw_string(font, Vector2(5, 52), str(cost), HORIZONTAL_ALIGNMENT_LEFT, -1, fs, c)
	# minora vazifasi: yerga (tank) yoki havoga (samolyot) qarshi
	var role := Combat.role(DB.def_of(kind))
	if role != "":
		var q: Array = Sidebar.ROLE[role]
		draw_rect(Rect2(2, 2, 15, 15), Color(0, 0, 0, 0.6))
		Icons.put(self, q[1], Vector2(3, 3), 12, q[2].darkened(0.4) if locked else q[2])
	if locked: Icons.put(self, "lock", Vector2(size.x - 15, 3), 12, Color("9a9a80"))
	elif ready_: Icons.put(self, "check", (size - Vector2(24, 24)) / 2, 24, Color("9cff9c"))
	elif stalled and Time.get_ticks_msec() % 800 < 500: Icons.put(self, "coin", (size - Vector2(24, 24)) / 2, 24, Color("ff7a5a"))
	if count > 1:
		draw_string_outline(font, Vector2(2, 14), "×%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, size.x - 5, fs, 4, Color.BLACK)
		draw_string(font, Vector2(2, 14), "×%d" % count, HORIZONTAL_ALIGNMENT_RIGHT, size.x - 5, fs)
	if progress >= 0 and not ready_ and not stalled:
		var t := "%d%%" % int(progress * 100)
		draw_string_outline(font, Vector2(0, 30), t, HORIZONTAL_ALIGNMENT_CENTER, size.x, fs, 4, Color.BLACK)
		draw_string(font, Vector2(0, 30), t, HORIZONTAL_ALIGNMENT_CENTER, size.x, fs, Color("d8ffd0"))
	if progress >= 0 and not ready_: UiTheme.meter(self, Rect2(pw + 7, size.y - 7, size.x - pw - 11, 3), progress, Color("a9d84c"))
	# hajm: ustki va chap qirra yorug', pastkisi to'q
	if not locked:
		draw_rect(Rect2(1, 1, size.x - 2, 1), Color(1, 1, 0.85, 0.16))
		draw_rect(Rect2(1, 1, 1, size.y - 2), Color(1, 1, 0.85, 0.09))
		draw_rect(Rect2(1, size.y - 2, size.x - 2, 1), Color(0, 0, 0, 0.5))
	# yarim piksel ichkariga: aks holda chap va ustki chiziq ro'yxat chetida kesiladi
	draw_rect(all.grow(-1.0 if ready_ else -0.5), Color("9cff9c") if ready_ else Color("b9cf4c") if _over and not locked else Color("352f3e") if locked else Color("4a5c40"), false, 2 if ready_ else 1)
