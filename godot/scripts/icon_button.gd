class_name IconButton
extends Button
## So'zsiz tugma: ikonka, burchakda tezkor tugma harfi, pastda ixtiyoriy jarayon chizig'i. Nomi tooltip'da

var icon_id: String
var tint := Color("ddd3d8")
var hot := ""            # tezkor tugma
var progress := -1.0
var label := ""          # keng tugmada: qolgan vaqt; jarayon butun fonni to'ldiradi
var count := 0           # burchakdagi son (navbat)
var badge := false       # yashil belgi: tayyor

func _init(id: String, tip: String, size_ := Vector2(34, 30), color := Color("ddd3d8"), key := "") -> void:
	icon_id = id
	tint = color
	hot = key
	tooltip_text = tip
	custom_minimum_size = size_
	focus_mode = Control.FOCUS_NONE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	for st: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		add_theme_stylebox_override(st, UiTheme.button_box(st))

var _look := []
## Faqat ko'rinishi o'zgargan bo'lsa qayta chizadi
func sync() -> void:
	var now := [int(progress * 100), label, count, badge, disabled]
	if now == _look: return
	_look = now
	queue_redraw()

func _draw() -> void:
	var px := 24.0 if size.y >= 28 and size.x >= 28 else 12.0
	# harf burchakda qoladi: ikonka undan sal pastga va o'ngga suriladi
	var shift := Vector2(clampf((size.x - 30) / 2, 0, 3), 2) if hot != "" else Vector2.ZERO
	if label != "":
		draw_rect(Rect2(4, 4, (size.x - 8) * maxf(0, progress), size.y - 8), Color(tint.darkened(0.45), 0.55))
		var w := 32 + UiTheme.font(13).get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(13)).x
		var x := floorf((size.x - w) / 2)
		Icons.put(self, icon_id, Vector2(x, floorf((size.y - 24) / 2)), 24, Color(tint, 0.8))
		draw_string_outline(UiTheme.font(13), Vector2(x + 32, size.y / 2 + 7), label, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(13), 4, Color("0d0b0f"))
		draw_string(UiTheme.font(13), Vector2(x + 32, size.y / 2 + 7), label, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(13), Color("f1e7da"))
		return
	Icons.put(self, icon_id, (size - Vector2(px, px)) / 2 + shift, px, Color(tint, 0.35) if disabled else tint)
	if hot != "":
		# klaviatura tugmasiga o'xshash plita: harf ikonka ustida ham aniq o'qiladi
		draw_rect(Rect2(2, 2, 10, 11), Color("0d0b0f"))
		draw_rect(Rect2(3, 3, 8, 9), Color("453d4f"))
		draw_rect(Rect2(3, 11, 8, 1), Color("25212b"))
		draw_string(UiTheme.font(9), Vector2(5, 10), hot, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(9), Color("f4f1dc"))
	if progress >= 0:
		UiTheme.meter(self, Rect2(4, size.y - 6, size.x - 8, 3), progress, Color("a9d84c"))
	if count > 1 and not badge:
		var w := UiTheme.font(9).get_string_size(str(count), HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(9)).x + 5
		draw_rect(Rect2(size.x - w - 2, 2, w, 11), Color("0d0b0f"))
		draw_string(UiTheme.font(9), Vector2(size.x - w + 1, 10), str(count), HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(9), Color("ffc04a"))
	if badge: Icons.put(self, "check", Vector2(size.x - 14, 1), 12, Color("9cff9c"))
