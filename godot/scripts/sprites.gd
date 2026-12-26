extends Node
## Voksel modellardan oldindan chizilgan sprite'lar (data/atlas*.png, dusk*.png, shade_*.png, sprites.json; tools/godot-sprites.js yasaydi).
## Alfa qiymatida jamoa rangi ulushi yashiringan: team_mat'siz chizmang.

const QN := 32
var pages: Texture2DArray      # hamma atlas bitta teksturada: turli sahifadagi sprite'lar ham bitta chaqiruvda chiziladi
var sheet: Texture2D           # chizishda beriladigan bo'sh oq tekstura (o'lchami sahifaniki); haqiqiy rasmni shader `pages` dan o'qiydi
var models: Dictionary
var fx_tex: Texture2D
var icons: Texture2D
var ui: Dictionary
var suns: Dictionary           # mavzu -> soyaning 1 birlik balandlikka siljishi (ekranda)
var shades: Texture2DArray     # shu mavzuning soyalari (faqat alfa, bitta kanalda)
var _sun := ""
var _set := ""                 # hozirgi atlas: atlas (yorug'lik chapdan) yoki dusk (o'ngdan)
var _s := {}   # kalit -> [Spr, soya Spr yoki null]

class Spr:
	var page: int            # sahifa + 1; chizishda modulate.g ga 4 * page qo'shiladi
	var src: Rect2
	var off: Vector2

func _ready() -> void:
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/sprites.json"))
	pages = _array("atlas", int(d.pages))
	_set = "atlas"
	suns = d.suns
	var white := Image.create_empty(pages.get_width(), pages.get_height(), false, Image.FORMAT_L8)
	white.fill(Color.WHITE)
	sheet = ImageTexture.create_from_image(white)
	DB.team_mat.set_shader_parameter("pages", pages)
	models = d.models
	ui = JSON.parse_string(FileAccess.get_file_as_string("res://data/ui.json"))
	fx_tex = load("res://data/fx.png")
	icons = load("res://data/icons.png")
	var rects: Array = d.rects
	for k: String in d.sprites:
		var v: Array = d.sprites[k]
		_s[k] = [_mk(v, rects), null]
	set_theme("kun")

func _page(i: int, name_ := "atlas") -> Image:
	return (load("res://data/%s%d.png" % [name_, i]) as Texture2D).get_image()

func _array(name_: String, n: int) -> Texture2DArray:
	var ims: Array[Image] = []
	for i in n: ims.append(_page(i, name_))
	var t := Texture2DArray.new()
	t.create_from_images(ims)
	return t

## Kun vaqtiga mos soyalar (yo'nalishi va uzunligi har xil) va yorug'lik tomoni. Xotirada faqat bitta mavzuniki turadi.
func set_theme(id: String) -> void:
	if not suns.has(id): id = "kun"
	if id == _sun: return
	_sun = id
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/shade_%s.json" % id))
	shades = _array("shade_" + id, int(d.pages))
	var i := 0
	for q: Array in _s.values():
		q[1] = _mk(d.at[i], d.rects)
		i += 1
	var side := "dusk" if suns[id][0] < 0 else "atlas"
	if side == _set: return
	_set = side
	for k in pages.get_layers(): pages.update_layer(_page(k, side), k)

## z balandlikdagi narsa soyasining ekrandagi siljishi
func fall(z: float) -> Vector2:
	return Vector2(suns[_sun][0], suns[_sun][1]) * z

func _mk(v: Variant, rects: Array) -> Spr:
	if v == null: return null
	var r: Array = rects[int(v[0])]
	var s := Spr.new()
	s.page = int(r[0]) + 1
	s.src = Rect2(r[1], r[2], r[3], r[4])
	s.off = Vector2(-v[1], -v[2])
	return s

func has(k: String) -> bool:
	return _s.has(k)

func pair(k: String) -> Array:
	return _s[k]

var _thumbs := {}
## Binoning kichraytirilgan rasmi (aylanadigan qismi bilan); bunday bino bo'lmasa null
func thumb(kind: String, owner_id: int, box: Vector2i) -> Texture2D:
	var team := DB.team_id(owner_id)
	var hue := DB.tint(owner_id) - 1 if team == 0 else 0
	var key := "%s|%d|%d|%s" % [kind, team, hue, box]
	if _thumbs.has(key): return _thumbs[key]
	_thumbs[key] = null
	var base := "b|%s|%d|5|0|0|0" % [kind, team]
	if not has(base): return null
	var m: Dictionary = models[kind]
	var list := [[pair(base)[0], Vector2.ZERO]]
	for q: Array in [[m.turret, "bt|%s|%d|%d" % [kind, team, qdir(-PI / 4)]], [m.part, "bp|%s|%d|0" % [kind, team]]]:
		if q[0] != null and has(q[1]): list.append([pair(q[1])[0], U.to_screen(q[0][0], q[0][1]).round()])
	var r := Rect2(list[0][0].off, list[0][0].src.size)
	for q: Array in list: r = r.merge(Rect2(q[1] + q[0].off, q[0].src.size))
	var im := Image.create_empty(int(r.size.x), int(r.size.y), false, Image.FORMAT_RGBA8)
	for q: Array in list:
		var src: Image = _page(q[0].page - 1).get_region(Rect2i(q[0].src))
		src.convert(Image.FORMAT_RGBA8)
		_decode(src, hue)
		im.blend_rect(src, Rect2i(Vector2i.ZERO, src.get_size()), Vector2i(q[1] + q[0].off - r.position))
	var k := minf(1, minf(box.x / r.size.x, box.y / r.size.y))
	if k < 1: im.resize(maxi(1, int(r.size.x * k)), maxi(1, int(r.size.y * k)), Image.INTERPOLATE_LANCZOS)
	_thumbs[key] = ImageTexture.create_from_image(im)
	return _thumbs[key]

## Alfa ma'nosini oddiy shaffoflikka o'tkazadi va jamoa rangini beradi (team.gdshader ning CPU nusxasi)
func _decode(im: Image, hue: int) -> void:
	for y in im.get_height():
		for x in im.get_width():
			var c := im.get_pixel(x, y)
			if c.a8 == 0: continue
			var w := (255 - c.a8) / 40.0 if c.a8 >= 215 else 0.0
			c.a = 1.0 if c.a8 > 200 else c.a8 / 200.0
			im.set_pixel(x, y, c.lerp(DB.recolor(c, hue), w))

static func qdir(a: float, n: int = QN) -> int:
	return posmod(U.jround(a / TAU * n), n)

## walk: yurish siklining qismi (0..1) yoki -1 — turibdi; dir — robotning ko'rsatiladigan yo'nalishi (WorldView._walk)
## Kema va havo birligida: tilt — og'ish kadri, low — yerda turgan ko'rinishi
func unit_key(e: Ent, time: float, walk := -1.0, dir := e.dir, tilt := 0, low := e.landed) -> String:
	var team := DB.team_id(e.owner)
	if e.infantry:
		var pose := 6 + posmod(int(walk * 8), 8) if walk >= 0 else 0
		if e.is_air(): pose = 6 + posmod(int(time * 22) + e.id, 8)   # uchar robotning parragi turganda ham aylanadi
		elif walk < 0 and not e.weapon.is_empty() and e.target and e.cool > e.weapon.rate * 0.78: pose = 4
		return "i|%s|%d|%d|%d" % [e.kind, team, qdir(dir, 16), pose]
	if models[e.kind].has("tilts"):
		var spin := int(models[e.kind].spin)
		return "u|%s|%d|%d|%d|0|%d" % [e.kind, team, qdir(e.dir), 0 if low else tilt * spin + (int(time * 24) + e.id) % spin, 0 if low else 1]
	var n := int(models[e.kind].frames)
	var f := posmod(int(walk * n), n) + int(models[e.kind].legs) if walk >= 0 else 0
	var cap: float = e.def.get("capacity", 0)
	var c := U.jround(e.cargo / cap * 4) if cap > 0 else 0
	return "u|%s|%d|%d|%d|%d|%d" % [e.def.get("hull", e.kind), team, qdir(e.dir), f, c, 0 if e.landed else 1]

func icon_rect(kind: String, faction: int) -> Rect2:
	return Rect2(ui.icons.find(kind) * 64, faction * 48, 64, 48)

## Effekt sprite'i (fire, smoke, puff, flash)
func fx_rect(group: String, v: int) -> Rect2:
	var g: Array = ui.fx.groups[group]
	var i := int(g[0]) + posmod(v, int(g[1]))
	var c: float = ui.fx.cell
	return Rect2(i % int(ui.fx.cols) * c, i / int(ui.fx.cols) * c, c, c)
