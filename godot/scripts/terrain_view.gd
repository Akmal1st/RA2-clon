class_name TerrainView
extends Node2D
## Yer rasmi: shader bir marta SubViewport ga chizadi, keyin tayyor tekstura ko'rsatiladi (terrain_show.gdshader faqat suvni jonlantiradi).
## Har kadrda bitta bo'lak chiziladi (o'yinchi bazasidan boshlab): ulkan xaritani birdan chizish videokartani osiltirib qo'yadi.

const CHUNK := Vector2i(1536, 1024)
var _vp: SubViewport
var _rect: ColorRect
var _todo: Array[Rect2i] = []

func _process(_dt: float) -> void:
	if _todo.is_empty(): return
	var q: Rect2i = _todo.pop_front()
	_rect.position = q.position
	_rect.size = q.size
	_rect.material.set_shader_parameter("chunk", Vector4(q.position.x, q.position.y, q.size.x, q.size.y))
	_vp.render_target_update_mode = SubViewport.UPDATE_ONCE

func done() -> bool:
	return _todo.is_empty()

func build(S: Sim) -> void:
	for c in get_children(): c.queue_free()
	var W := S.W
	var H := S.H
	var he := PackedFloat32Array()
	he.resize(W * H)
	for y in H:
		for x in W:
			var i := y * W + x
			var e := float(S.height[i])
			if S.ramp[i]:
				var up := false
				var dn := false
				for d in MapGen.NB4:
					var q := Vector2i(x, y) + d
					if q.x < 0 or q.y < 0 or q.x >= W or q.y >= H: continue
					var hh := S.height[q.y * W + q.x]
					up = up or hh == S.height[i] + 1
					dn = dn or hh == S.height[i] - 1
				e += 0.5 if up else -0.5 if dn else 0.0
			he[i] = e - 3 if S.terrain[i] == U.Ter.CHASM else e
	var look := PackedInt32Array()
	for y in H: for x in W: look.append(_look(S, x, y))
	var data := PackedFloat32Array()
	for y in H:
		for x in W:
			var i := y * W + x
			var flat := 1.0
			var same := 2.0
			for yy in range(maxi(0, y - 2), mini(H, y + 3)):
				for xx in range(maxi(0, x - 2), mini(W, x + 3)):
					if he[yy * W + xx] != he[i]: flat = 0.0
					if look[yy * W + xx] != look[i]: same = 0.0
			data.append_array([look[i], he[i], flat + same, _slope(S, x, y)])
	var R := U.Rng.new(S.seed_ + 7)
	var big := _noise(R, 64)
	var mid := _noise(R, 16)
	var small := _noise(R, 4)
	var na := PackedFloat32Array()
	na.resize(65536 * 4)
	for i in 65536:
		na[i * 4] = big[i]
		na[i * 4 + 1] = mid[i]
		na[i * 4 + 2] = small[i]
	var size := Vector2i(S.rect.size)
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/terrain.gdshader")
	m.set_shader_parameter("tiles", _tex(W, H, Image.FORMAT_RGBAF, data))
	var nt := _tex(256, 256, Image.FORMAT_RGBAF, na)
	m.set_shader_parameter("noise_a", nt)
	m.set_shader_parameter("noise_l", nt)
	var q := Look.of(S.theme)
	for k: String in ["grass", "sand", "forest", "rock", "water"]: m.set_shader_parameter(k, PackedVector3Array(q[k].map(_rgb)))
	for k: Array in [["chasm", q.chasm], ["wall_l", q.left], ["wall_r", q.right], ["ramp", q.ramp], ["ink", q.ink], ["lip", q.lip], ["rim", q.rim], ["foam", q.foam]]: m.set_shader_parameter(k[0], _rgb(k[1]))
	for k: String in ["cliff_shade", "slab", "drip", "grid", "flowers", "tufts"]: m.set_shader_parameter(k, q[k])
	m.set_shader_parameter("origin", S.rect.position)
	m.set_shader_parameter("map_size", Vector2i(W, H))
	_vp = SubViewport.new()
	_vp.size = size
	_vp.transparent_bg = true
	_vp.disable_3d = true
	_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_vp.render_target_clear_mode = SubViewport.CLEAR_MODE_ONCE
	_rect = ColorRect.new()
	_rect.material = m
	_vp.add_child(_rect)
	_todo.clear()
	for y in range(0, size.y, CHUNK.y):
		for x in range(0, size.x, CHUNK.x): _todo.append(Rect2i(Vector2i(x, y), CHUNK).intersection(Rect2i(Vector2i.ZERO, size)))
	var home := U.to_screen(S.starts[0].x * U.TILE, S.starts[0].y * U.TILE) - S.rect.position
	_todo.sort_custom(func(a: Rect2i, b: Rect2i) -> bool: return home.distance_squared_to(a.get_center()) < home.distance_squared_to(b.get_center()))
	add_child(_vp)
	var s := Sprite2D.new()
	s.centered = false
	s.position = S.rect.position
	s.texture = _vp.get_texture()
	var sm := ShaderMaterial.new()   # suv harakati
	sm.shader = preload("res://shaders/terrain_show.gdshader")
	sm.set_shader_parameter("noise", nt)
	sm.set_shader_parameter("shine", _rgb(q.water[2]))
	sm.set_shader_parameter("foam", _rgb(q.foam))
	s.material = sm
	add_child(s)

## Chiziladigan yer turi: maysa yoki o'rmon ichidagi yakka qum katagi atrofiga qo'shiladi (faqat ko'rinish)
func _look(S: Sim, x: int, y: int) -> int:
	var i := y * S.W + x
	var t := U.Ter.TREE as int if S.felled.has(i) else S.terrain[i]   # yiqitilgan o'rmon yeri saqlashdan keyin ham o'sha rangda
	if t != 1 or x == 0 or y == 0 or x == S.W - 1 or y == S.H - 1: return t
	var a := S.terrain[i - 1]
	if a != U.Ter.TREE and a != 0: return t
	return a if a == S.terrain[i + 1] and a == S.terrain[i - S.W] and a == S.terrain[i + S.W] else t

## Qiyalik katagi: yuqoriga yo'nalish (1: +x, 2: -x, 3: +y, 4: -y), yuqori yarmi uchun +4; qiyalik bo'lmasa 0
func _slope(S: Sim, x: int, y: int) -> int:
	var i := y * S.W + x
	if not S.ramp[i]: return 0
	for k in 4:
		for up: int in [1, -1]:
			var q := Vector2i(x, y) + MapGen.NB4[k] * up
			if q.x < 0 or q.y < 0 or q.x >= S.W or q.y >= S.H: continue
			if S.height[q.y * S.W + q.x] == S.height[i] + up and (S.gen == 1 or S.ramp[q.y * S.W + q.x]): return k + 1 + (0 if up == 1 else 4)
	return 0

static func _rgb(s: String) -> Vector3:
	var c := Color(s)
	return Vector3(c.r, c.g, c.b)

func image() -> Image:
	var im := _vp.get_texture().get_image()
	im.convert(Image.FORMAT_RGB8)   # suvdagi alfa — masofa, shaffoflik emas
	return im

func _tex(w: int, h: int, f: Image.Format, d: PackedFloat32Array) -> ImageTexture:
	return ImageTexture.create_from_image(Image.create_from_data(w, h, false, f, d.to_byte_array()))

## Takrorlanuvchi qiymat shovqini 256x256
func _noise(R: U.Rng, cell: int) -> PackedFloat32Array:
	var gn := 256 / cell
	var gv := PackedFloat32Array()
	gv.resize(gn * gn)
	for i in gv.size(): gv[i] = R.next()
	var out := PackedFloat32Array()
	out.resize(65536)
	for y in 256:
		var iy := y / cell
		var ty := float(y) / cell - iy
		ty = ty * ty * (3 - 2 * ty)
		var r0 := iy % gn * gn
		var r1 := (iy + 1) % gn * gn
		for x in 256:
			var ix := x / cell
			var tx := float(x) / cell - ix
			tx = tx * tx * (3 - 2 * tx)
			var x1 := (ix + 1) % gn
			var a := gv[r0 + ix]
			var b := gv[r0 + x1]
			var c := gv[r1 + ix]
			var d := gv[r1 + x1]
			out[y * 256 + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty
	return out
