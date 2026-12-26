class_name TerrainView
extends Node2D
## Yer rasmi: shader bir marta SubViewport ga chizadi, keyin tayyor tekstura ko'rsatiladi (terrain_show.gdshader faqat suvni jonlantiradi).
## Har kadrda bitta bo'lak chiziladi (o'yinchi bazasidan boshlab): ulkan xaritani birdan chizish videokartani osiltirib qo'yadi.

## Bo'laklar alohida teksturalar: ekrandan tashqaridagisi chizilmaydi, yuklashda har kadrga kichik ish tushadi.

const ICE := 7   # shader uchun yer turi (Sim da GRASS + ice)
const CHUNK := Vector2i(1024, 768)
var _todo: Array[SubViewport] = []
var _parts: Array[Array] = []   # [SubViewport, sohasi]
var _mats: Array[ShaderMaterial] = []
var _size := Vector2i.ZERO
var _wait := 0
var _origin := Vector2.ZERO

func _process(_dt: float) -> void:
	if not _todo.is_empty():
		(_todo.pop_front() as SubViewport).render_target_update_mode = SubViewport.UPDATE_ONCE
		_wait = 2
	elif _wait > 0: _wait -= 1

func progress() -> float:
	return 1.0 - float(_todo.size()) / maxi(1, _parts.size())

func done() -> bool:
	return _todo.is_empty() and _wait == 0   # oxirgi bo'lak kadr oxirida chiziladi

## Suv harakatlanmasin (past grafika sifati)
func set_calm(on: bool) -> void:
	for m in _mats: m.set_shader_parameter("calm", on)

var ready_ := {}   # oldindan (boshqa oqimda) hisoblangan `prepare` natijasi

## Shaderga beriladigan jadvallar. Sahnaga tegmaydi, shuning uchun boshqa oqimda ham ishlaydi (main._make)
static func prepare(S: Sim) -> Dictionary:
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
	return {of = S, data = data.to_byte_array(), noise = na.to_byte_array()}

func build(S: Sim) -> void:
	for c in get_children(): c.queue_free()
	var got: Dictionary = ready_ if ready_.get("of") == S else prepare(S)
	ready_ = {}
	var W := S.W
	var H := S.H
	var size := Vector2i(S.rect.size)
	_origin = S.rect.position
	var m := ShaderMaterial.new()
	m.shader = preload("res://shaders/terrain.gdshader")
	m.set_shader_parameter("tiles", _tex(W, H, Image.FORMAT_RGBAF, got.data))
	var nt := _tex(256, 256, Image.FORMAT_RGBAF, got.noise)
	m.set_shader_parameter("noise_a", nt)
	m.set_shader_parameter("noise_l", nt)
	var q := Look.of(S.theme)
	var sun: Array = Sprites.suns.get(S.theme, Sprites.suns.kun)
	m.set_shader_parameter("fall", Vector2(sun[1] + sun[0] / 2, sun[1] - sun[0] / 2))
	for k: String in ["grass", "sand", "forest", "rock", "water"]: m.set_shader_parameter(k, PackedVector3Array(q[k].map(_rgb)))
	for k: Array in [["chasm", q.chasm], ["wall_l", q.left if sun[0] > 0 else q.right], ["wall_r", q.right if sun[0] > 0 else q.left], ["ramp", q.ramp], ["ink", q.ink], ["lip", q.lip], ["rim", q.rim], ["foam", q.foam]]: m.set_shader_parameter(k[0], _rgb(k[1]))
	for k: String in ["cliff_shade", "slab", "drip", "grid", "flowers", "tufts"]: m.set_shader_parameter(k, q[k])
	m.set_shader_parameter("origin", S.rect.position)
	m.set_shader_parameter("map_size", Vector2i(W, H))
	_todo.clear()
	_parts.clear()
	_mats.clear()
	_size = size
	for y in range(0, size.y, CHUNK.y):
		for x in range(0, size.x, CHUNK.x):
			var r := Rect2i(Vector2i(x, y), CHUNK).intersection(Rect2i(Vector2i.ZERO, size))
			_parts.append([_chunk(r, m, nt, q), r])
	var home := U.to_screen(S.starts[0].x * U.TILE, S.starts[0].y * U.TILE) - S.rect.position
	var order := _parts.duplicate()
	order.sort_custom(func(a: Array, b: Array) -> bool: return home.distance_squared_to(a[1].get_center()) < home.distance_squared_to(b[1].get_center()))
	for c: Array in order: _todo.append(c[0])

func _chunk(r: Rect2i, m: ShaderMaterial, nt: Texture2D, q: Dictionary) -> SubViewport:
	var vp := SubViewport.new()
	vp.size = r.size
	vp.transparent_bg = true
	vp.disable_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	vp.render_target_clear_mode = SubViewport.CLEAR_MODE_ONCE
	var c := ColorRect.new()
	c.size = r.size
	var mine: ShaderMaterial = m.duplicate()
	mine.set_shader_parameter("chunk", Vector4(r.position.x, r.position.y, r.size.x, r.size.y))
	c.material = mine
	vp.add_child(c)
	add_child(vp)
	var s := Sprite2D.new()
	s.centered = false
	s.position = _origin + Vector2(r.position)
	s.texture = vp.get_texture()
	var sm := ShaderMaterial.new()   # suv harakati
	sm.shader = preload("res://shaders/terrain_show.gdshader")
	sm.set_shader_parameter("noise", nt)
	sm.set_shader_parameter("at", Vector2(r.position))
	sm.set_shader_parameter("shine", _rgb(q.water[2]))
	sm.set_shader_parameter("foam", _rgb(q.foam))
	s.material = sm
	_mats.append(sm)
	add_child(s)
	return vp

## Chiziladigan yer turi: maysa yoki o'rmon ichidagi yakka qum katagi atrofiga qo'shiladi (faqat ko'rinish)
static func _look(S: Sim, x: int, y: int) -> int:
	var i := y * S.W + x
	if S.ice[i]: return ICE
	var t := U.Ter.TREE as int if S.felled.has(i) else S.terrain[i]   # yiqitilgan o'rmon yeri saqlashdan keyin ham o'sha rangda
	if t != 1 or x == 0 or y == 0 or x == S.W - 1 or y == S.H - 1: return t
	var a := S.terrain[i - 1]
	if a != U.Ter.TREE and a != 0: return t
	return a if a == S.terrain[i + 1] and a == S.terrain[i - S.W] and a == S.terrain[i + S.W] else t

## Qiyalik katagi: yuqoriga yo'nalish (1: +x, 2: -x, 3: +y, 4: -y), yuqori yarmi uchun +4; qiyalik bo'lmasa 0
static func _slope(S: Sim, x: int, y: int) -> int:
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
	var im := Image.create_empty(_size.x, _size.y, false, Image.FORMAT_RGB8)
	for c in _parts:
		var q: Image = c[0].get_texture().get_image()
		q.convert(Image.FORMAT_RGB8)   # suvdagi alfa — masofa, shaffoflik emas
		im.blit_rect(q, Rect2i(Vector2i.ZERO, q.get_size()), c[1].position)
	return im

func _tex(w: int, h: int, f: Image.Format, d: PackedByteArray) -> ImageTexture:
	return ImageTexture.create_from_image(Image.create_from_data(w, h, false, f, d))

## Takrorlanuvchi qiymat shovqini 256x256
static func _noise(R: U.Rng, cell: int) -> PackedFloat32Array:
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
