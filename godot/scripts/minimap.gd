class_name Minimap
extends Control
## Mini-xarita: izometrik, 2:1. Bosilsa yoki sudralsa kamera shu joyga boradi.

signal jump(screen_pos: Vector2)
const MC: Array[Color] = [Color("557a36"), Color("b09a66"), Color("1f4e70"), Color("6a645a"), Color("2f5220"), Color("050805"), Color("120d08")]
var S: Sim
var cam := Rect2()
var fog: Texture2D
var enabled := true      # Radar va energiya bormi
var _base: ImageTexture
var _t := 0.0

func _init() -> void:
	clip_contents = true
	custom_minimum_size = Vector2(216, 110)

func start(sim: Sim) -> void:
	S = sim
	var im := Image.create_empty(S.W, S.H, false, Image.FORMAT_RGB8)
	for y in S.H:
		for x in S.W:
			var i := y * S.W + x
			var t := S.terrain[i]
			var c := MC[t]
			if t != 5 and t != 2 and t != 6:
				var h := S.height[i]
				if S.ramp[i]: c = c.lerp(Color8(200, 170, 110), 0.55)
				else:
					if h > 0: c = c.lerp(Color8(255, 250, 210), 0.13 * h)
					elif h < 0: c = c.darkened(0.22)
					if (x + 1 < S.W and S.height[i + 1] < h and not S.ramp[i + 1]) or (y + 1 < S.H and S.height[i + S.W] < h and not S.ramp[i + S.W]): c = c.lerp(Color8(20, 16, 10), 0.5)
			if S.brg[i]: c = Color("8a6a44")
			im.set_pixel(x, y, c)
	_base = ImageTexture.create_from_image(im)

func _process(dt: float) -> void:
	_t -= dt
	if _t <= 0 and is_visible_in_tree():
		_t = 0.08
		tooltip_text = "" if enabled else "Radar va energiya kerak"
		queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), MC[5])
	if S == null: return
	if not enabled:
		# radar va energiya kerak
		texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		var o := size / 2 - Vector2(18, 18)
		Icons.put(self, "radar", o - Vector2(26, 0), 36, Color("4a6e4a"))
		Icons.put(self, "bolt", o + Vector2(26, 0), 36, Color("4a6e4a"))
		return
	var k := size / S.rect.size
	var T := U.TILE
	draw_set_transform_matrix(Transform2D(Vector2(k.x, k.y / 2) * T, Vector2(-k.x, k.y / 2) * T, -S.rect.position * k))
	draw_texture(_base, Vector2.ZERO)
	for i in S.ore.size():
		if S.ore[i] > 0 and S.explored[i]: draw_rect(Rect2(i % S.W, i / S.W, 1, 1), Color("e0b83c") if S.is_rich(i) else Color("9aa6b2"))
	for e in S.entities:
		if not e.is_unit and e.kind != "bridge" and e.seen:
			if e.def.has("point"): draw_rect(Rect2(e.tx - 1.0, e.ty - 1.0, e.w + 2.0, e.h + 2.0), Color.BLACK)
			draw_rect(Rect2(e.tx, e.ty, e.w, e.h), Color(DB.teams[e.owner].mini))
	if fog: draw_texture(fog, Vector2(-2, -2))
	draw_set_transform_matrix(Transform2D())
	for e in S.entities:
		if e.is_unit and S.visible_to_player(e): draw_rect(Rect2(((U.to_screen(e.x, e.y) - S.rect.position) * k).round() - Vector2.ONE, Vector2(2, 2)), Color(DB.teams[e.owner].mini))
	draw_rect(Rect2((cam.position - S.rect.position) * k, cam.size * k), Color.WHITE, false, 1.0)

func _gui_input(ev: InputEvent) -> void:
	if S == null or not enabled: return
	if (ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT and ev.pressed) or (ev is InputEventMouseMotion and ev.button_mask & MOUSE_BUTTON_MASK_LEFT):
		jump.emit(S.rect.position + ev.position / size * S.rect.size)
		accept_event()
