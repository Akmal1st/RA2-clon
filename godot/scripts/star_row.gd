class_name StarRow
extends Control
## Uchta yulduz (missiya natijasi)

var n := 0
var px := 12.0

func _init(count: int, p_px := 12.0) -> void:
	n = count
	px = p_px
	custom_minimum_size = Vector2(px * 4.5, px * 1.5)
	mouse_filter = MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func _draw() -> void:
	for i in 3: Icons.put(self, "star", Vector2(px * (0.25 + i * 1.5), (size.y - px) / 2), px, Color("ffc04a") if i < n else Color("50485a"))
