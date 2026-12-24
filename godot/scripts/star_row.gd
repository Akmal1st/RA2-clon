class_name StarRow
extends Control
## Uchta yulduz (missiya natijasi)

var n := 0

func _init(count: int) -> void:
	n = count
	custom_minimum_size = Vector2(54, 18)
	mouse_filter = MOUSE_FILTER_IGNORE

func _draw() -> void:
	for i in 3:
		var pts := PackedVector2Array()
		for k in 10: pts.append(Vector2(9 + i * 18, size.y / 2) + Vector2(0, -8 if k % 2 == 0 else -3.4).rotated(k * PI / 5))
		draw_colored_polygon(pts, Color("f0cd45") if i < n else Color("39402f"))
