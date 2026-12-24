class_name IconButton
extends Button
## So'zsiz tugma: ikonka, burchakda tezkor tugma harfi, pastda ixtiyoriy jarayon chizig'i. Nomi tooltip'da

var icon_id: String
var tint := Color("d8dcc4")
var hot := ""            # tezkor tugma
var progress := -1.0
var badge := false       # yashil belgi: tayyor

func _init(id: String, tip: String, size_ := Vector2(34, 30), color := Color("d8dcc4"), key := "") -> void:
	icon_id = id
	tint = color
	hot = key
	tooltip_text = tip
	custom_minimum_size = size_
	focus_mode = Control.FOCUS_NONE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	for st: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		var sb := StyleBoxFlat.new()
		var on := st.ends_with("pressed")
		sb.bg_color = Color("3d5234") if on else Color("2b3727") if st == "hover" else Color("1c241a")
		sb.border_color = Color("9cc07a") if on else Color("34422f")
		sb.set_border_width_all(1)
		sb.set_corner_radius_all(3)
		add_theme_stylebox_override(st, sb)

func _draw() -> void:
	var px := 24.0 if size.y >= 28 and size.x >= 28 else 12.0
	Icons.put(self, icon_id, (size - Vector2(px, px)) / 2, px, Color(tint, 0.35) if disabled else tint)
	if hot != "": draw_string(get_theme_default_font(), Vector2(3, 9), hot, HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color("8f9a80"))
	if progress >= 0:
		draw_rect(Rect2(2, size.y - 4, size.x - 4, 2), Color("0a0d0a"))
		draw_rect(Rect2(2, size.y - 4, (size.x - 4) * progress, 2), Color("9cff9c"))
	if badge: Icons.put(self, "check", Vector2(size.x - 14, 1), 12, Color("9cff9c"))
