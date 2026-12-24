class_name TerrainView
extends Node2D
## Yer rasmi: shader bir marta SubViewport ga chizadi, keyin oddiy tekstura sifatida ishlatiladi

var _vp: SubViewport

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
	var data := PackedFloat32Array()
	for y in H:
		for x in W:
			var i := y * W + x
			var flat := 1.0
			for yy in range(maxi(0, y - 2), mini(H, y + 3)):
				for xx in range(maxi(0, x - 2), mini(W, x + 3)):
					if he[yy * W + xx] != he[i]: flat = 0.0
			data.append_array([S.terrain[i], he[i], flat])
	var R := U.Rng.new(S.seed_ + 7)
	var big := _noise(R, 64)
	var mid := _noise(R, 16)
	var small := _noise(R, 4)
	var warp := _noise(R, 8)
	var warp2 := _noise(R, 32)
	var na := PackedFloat32Array()
	na.resize(65536 * 4)
	for i in 65536:
		na[i * 4] = big[i]
		na[i * 4 + 1] = mid[i]
		na[i * 4 + 2] = small[i]
		na[i * 4 + 3] = warp[i]
	var size := Vector2i(S.rect.size)
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/terrain.gdshader")
	m.set_shader_parameter("tiles", _tex(W, H, Image.FORMAT_RGBF, data))
	m.set_shader_parameter("noise_a", _tex(256, 256, Image.FORMAT_RGBAF, na))
	m.set_shader_parameter("noise_b", _tex(256, 256, Image.FORMAT_RF, warp2))
	m.set_shader_parameter("origin", S.rect.position)
	m.set_shader_parameter("img_size", size)
	m.set_shader_parameter("map_size", Vector2i(W, H))
	_vp = SubViewport.new()
	_vp.size = size
	_vp.transparent_bg = true
	_vp.disable_3d = true
	_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	var r := ColorRect.new()
	r.size = size
	r.material = m
	_vp.add_child(r)
	add_child(_vp)
	var s := Sprite2D.new()
	s.centered = false
	s.position = S.rect.position
	s.texture = _vp.get_texture()
	add_child(s)

func image() -> Image:
	return _vp.get_texture().get_image()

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
