class_name FpsMeter
extends Label
## Kadr tezligi: oxirgi yarim soniyadagi o'rtacha FPS va eng uzun kadr (ms, qotishlar shunda bilinadi)

const EVERY := 500000   # mks
var _from := 0
var _last := 0
var _frames := 0
var _worst := 0

func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	anchor_left = 1; anchor_right = 1
	offset_top = 8
	UiTheme.type(self, 14)
	add_theme_color_override("font_outline_color", Color.BLACK)
	add_theme_constant_override("outline_size", 5)

## right — o'ng chetdan masofa (yon panel ochiq bo'lsa, uning chap tomonida turadi)
func place(right: float) -> void:
	offset_right = -right
	offset_left = -right - 200

func _process(_dt: float) -> void:
	# haqiqiy vaqt: _process ga beriladigan dt silliqlangan va cheklangan bo'ladi
	var now := Time.get_ticks_usec()
	if not visible or _last == 0:
		_from = now; _last = now; _frames = 0; _worst = 0
		return
	_worst = maxi(_worst, now - _last)
	_last = now
	_frames += 1
	if now - _from < EVERY: return
	var fps := _frames * 1e6 / (now - _from)
	text = "%d FPS · %d ms" % [roundi(fps), ceili(_worst / 1000.0)]
	add_theme_color_override("font_color", Color("9cff9c") if fps >= 50 else Color("ffc04a") if fps >= 30 else Color("ff8a6a"))
	_from = now; _frames = 0; _worst = 0
