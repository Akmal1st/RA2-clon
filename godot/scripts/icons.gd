class_name Icons
## Interfeys ikonkalari: 12x12 piksel-art, shu yerda chizilgan. '#' chizishda beriladigan rang, '+' uning soyasi, '.' shaffof, harflar — PAL dagi o'zgarmas ranglar.

const ART := {
enter = "....####.... ....####.... ....####.... ..########.. ...######... ss..####..ss ss...##...ss ss........ss ss........ss ssssssssssss dddddddddddd ............",
board = ".....##..... .....##..... ...######... ....####.... .....##..... ............ ...bbbbbb... .bbcbbbbbbb. bbbbbbbbbbbb bbbbbbbbbybb ddsddddddsdd .sds....sds.",
unboard = ".....##..... ....####.... ...######... .....##..... .....##..... ............ ...bbbbbb... .bbcbbbbbbb. bbbbbbbbbbbb bbbbbbbbbybb ddsddddddsdd .sds....sds.",
down = "............ ............ ............ ............ ##........## ####....#### .##########. ..########.. ....####.... .....##..... ............ ............",
armor = ".ss......ss. ssss.ss.ssss ssssssssssss .ssssddssss. .ssssddssss. ..sssddsss.. ..sssddsss.. ..ssssssss.. ..dddddddd.. ..ssssssss.. ...ssssss... ............",
engine = "............ .....#####.. ##..#######. ...###ss###. .#.##ssss##. ...##ssss##. ##.###ss###. ....#######. .##..#####.. ............ ............ ............",
bolt = "......###... .....###.... ....###..... ...###...... ..#######... .....###.... ....###..... ...###...... ..###....... .##......... .#.......... ............",
coin = "...######... ..########.. .####++####. ###++++++### ###++####### ###+++++#### ####+++++### #######++### ###++++++### .####++####. ..########.. ...######...",
clock = "...######... ..#......#.. .#...##...#. #....##....# #....##....# #....#####.# #....#####.# #..........# .#........#. ..#......#.. ...######... ............",
building = "..w....w.... .www..www... ..ss...ss... ..rr...rr... ..ss...ss... ..ss...ss... bbbbbbbbbbbb bbbbbbbbbbbb bccbccbccbbb bbbbbbbbddbb bbbbbbbbddbb bbbbbbbbddbb",
defense = "ssssssssssss sbbbbbwwwwws sbbbbbwwwwws sbbbbbwwwwws sbbbbbwwwwws swwwwwbbbbbs swwwwwbbbbbs .swwwwbbbbs. .swwwwbbbbs. ..swwwbbbs.. ...swwbbs... ....ssss....",
infantry = "....ssss.... ....srrs.... ....ssss.... .....dd..... ..sbbbbbbs.. .ssbbbbbbss. .s.bbyybb.s. .d.bbbbbb.d. ....dddd.... ....s..s.... ...ss..ss... ...dd..dd...",
vs_ground = "............ ............ ............ ...####..... ...######### ...####..... .##########. ############ #..#..#..#.# .##########. ............ ............",
vs_air = "............ .....##..... .....##..... .....##..... ....####.... .##########. ############ ##..####..## .....##..... .....##..... ....####.... ...##..##...",
vehicle = "............ ............ ...bbbbb.... ..bbcbbbb... ..bbbbbbssss ..bbbbbb.... .bbbbbbbbbb. bbbbbbbbbybb dddddddddddd dsddsddsddsd dddddddddddd ............",
airsea = ".....bb..... .....cc..... .....bb..... ...bbbbbb... .bbbbbbbbbb. bbb..bb..bbb .....bb..... ....bbbb.... ............ .cc..cc..cc. cbbccbbccbbc bbbbbbbbbbbb",
strike = ".....o...... .o...oo...o. ..oo.oo.oo.. ..ooyyyyoo.. ...yywwyyo.. oooywwwwyyoo .ooywwwwyooo ..oyywwyyo.. ..ooyyyyoo.. .oo.ooo.oo.. .o...oo...o. ......o.....",
gear = "....ssss.... .ss.ssss.ss. .ssssssssss. ..ssssssss.. ssss....ssss sss......sss sss......sss ssss....ssss ..ssssssss.. .ssssssssss. .ss.ssss.ss. ....ssss....",
stop = "...rrrrrr... ..rrrrrrrr.. .rrrrrrrrrr. rrrrrrrrrrrr rrrwwwwwwrrr rrrwwwwwwrrr rrrwwwwwwrrr rrrwwwwwwrrr rrrrrrrrrrrr .rrrrrrrrrr. ..rrrrrrrr.. ...rrrrrr...",
amove = ".....##..... ...######... ..#..##..#.. .#...##...#. .#........#. ####.yy.#### ####.yy.#### .#........#. .#...##...#. ..#..##..#.. ...######... .....##.....",
patrol = ".......##... .......####. ..########## ..########## .......####. .......##... ...##....... .####....... ##########.. ##########.. .####....... ...##.......",
hold = "....####.... ....#..#.... ....####.... .....##..... ..########.. .....##..... .....##..... #....##....# ##...##...## .##..##..##. ..########.. ....####....",
cease = "...######... ..##....##.. .####.....#. ##.###....## #...###....# #....###...# #.....###..# ##.....###.# .#......###. ..##....##.. ...######... ............",
march = "............ .#...#...#.. ###.###.###. ###.###.###. .#...#...#.. .#...#...#.. .#...#...#.. ............ ###########. +++++++++++. ............ ............",
deploy = ".....##..... .....##..... .....##..... ..########.. ...######... ....####.... .....##..... ............ ss........ss ss........ss ssssssssssss dddddddddddd",
evac = ".....##..... ....####.... ...######... ..########.. .....##..... .....##..... .....##..... ............ ss........ss ss........ss ssssssssssss dddddddddddd",
repair = ".......sss.. ......ss.... ......ss...s ......sss.ss ......sssss. .....sssss.. ....rrs..... ...rrr...... ..rrr....... .rrr........ rrr......... .r..........",
sell = ".....####### ....######## ...#####..## ..######..## .########### ###########. ##########.. .########... ..######.... ...####..... ....##...... ............",
primary = "............ .....##..... #....##....# ##..####..## ###.####.### ############ ############ ##++#++#++## ############ ++++++++++++ ############ ............",
heart = "............ ..rr....rr.. .rwrr..rrrr. rwrrrrrrrrrr rrrrrrrrrrrr rrrrrrrrrrrr .rrrrrrrrrr. ..rrrrrrrr.. ...rrrrrr... ....rrrr.... .....rr..... ............",
skull = "..########.. .##########. ##...##...## ##...##...## ############ #####..##### .##########. ..########.. ..#.#..#.#.. ..########.. ............ ............",
ore = "............ .....##..... ....###+.... ...####++... ...####++... .#.####++... ###.###++.#. ##++.##+.##+ ##++###+.##+ ##++###+###+ .#++##++##+. ............",
ammo = ".....oo..... ....oooo.... ....oooo.... ...oooooo... ...oooooo... ...dddddd... ...yyyyyy... ...yyyyyy... ...yyyyyy... ...yyyyyy... ..yyyyyyyy.. ............",
high = "............ .....ww..... ....wwww.... ....wwww.... ...ww##ww... ...######... ..####+###.. ..###++###.. .####++####. .##########. ############ ............",
tree = ".....gg..... ....gggg.... ...gggggg... ..gggggggg.. ...gggggg... ..gggggggg.. .gggggggggg. gggggggggggg .....nn..... .....nn..... .....nn..... ............",
queue = "............ ##..######## ##..######## ............ ............ ##..######## ##..######## ............ ............ ##..######## ##..######## ............",
lock = "....####.... ...##..##... ...##..##... ...##..##... .##########. .##########. .####..####. .####..####. .##########. .##########. ............ ............",
check = "............ ..........## .........### ........###. ##.....###.. ###...###... .###.###.... ..#####..... ...###...... ....#....... ............ ............",
star = ".....##..... .....##..... ....####.... ############ .##########. ..########.. ...######... ..########.. ..###..###.. .##......##. .#........#. ............",
radar = "........##.. ..........#. ##.....##..# ###......#.# ####...#.#.. #####.##.... .#####...... .#######.... ..#######... ....###..... ...#####.... ..#######...",
mouse = "...######... ..#ggg#..#.. .#gggg#...#. .#gggg#...#. .#gggg#...#. .##########. .#........#. .#........#. .#........#. .#........#. ..#......#.. ...######...",
move = "............ ......##.... ......###... ......####.. ###########. ############ ############ ###########. ......####.. ......###... ......##.... ............",
select = "####....#### #..........# #..........# #..........# .....##..... ....####.... ....####.... .....##..... #..........# #..........# #..........# ####....####",
flag = "...srrrr.... ...srrrrrrr. ...srrrrrr.. ...srrrrrrr. ...srrrr.... ...s........ ...s........ ...s..gg.... ..gsggggg... .ggggggggggg gggggggggggg nnnnnnnnnnnn",
battle = "ww........ww www......www .www....www. ..www..www.. ...wwwwww... ....wwww.... ....wwww.... .y.ww..ww.y. ..yy....yy.. ..nyy..yyn.. .nn.y..y.nn. nn........nn",
load = "............ .yyyy....... yyyyyy...... yyyyyyyyyyy. ywwwwwwwwwy. ywwwwwwwwwy. yyoooooooooo yyoooooooooo yoooooooooo. yoooooooooo. oooooooooo.. ............",
save = "bbbbbbbbbbb. bbsssssdsbbb bbsssssdsbbb bbsssssssbbb bbbbbbbbbbbb bbbbbbbbbbbb bbwwwwwwwwbb bbwddddddwbb bbwwwwwwwwbb bbwddddwwwbb bbwwwwwwwwbb bbbbbbbbbbbb",
stats = ".........gg. .........gg. .....yy..gg. .....yy..gg. .....yy..gg. .rr..yy..gg. .rr..yy..gg. .rr..yy..gg. .rr..yy..gg. .rr..yy..gg. ssssssssssss ............",
help = "...bbbbbb... ..bbbbbbbb.. .bbbwwwwbbb. bbbwwbbwwbbb bbbbbbbwwbbb bbbbbbwwbbbb bbbbbwwbbbbb bbbbbwwbbbbb bbbbbbbbbbbb .bbbbwwbbbb. ..bbbwwbbb.. ...bbbbbb...",
exit = "nnnnnnnn.... noooooon.... noooooon.r.. noooooon.rr. noooooorrrrr noooooorrrrr noooooon.rr. nooooyon.r.. noooooon.... noooooon.... nnnnnnnn.... ............",
play = "............ ..gg........ ..gggg...... ..gggggg.... ..gggggggg.. ..gggggggggg ..gggggggggg ..gggggggg.. ..gggggg.... ..gggg...... ..gg........ ............",
home = ".....rr..... ....rrrr.... ...rrrrrr... ..rrrrrrrr.. .rrrrrrrrrr. rrrrrrrrrrrr .wwwwwwwwww. .wccwwwnnww. .wccwwwnnww. .wwwwwwnnww. .wwwwwwnnww. ............",
surrender = "..nwwww..... ..nwwwwwwww. ..nwwwwwww.. ..nwwwwwwww. ..nwwwwwwww. ..nwwww..... ..n......... ..n......... ..n......... ..n......... ..n......... ............",
back = "............ ....ss...... ...sss...... ..ssss...... .sssssssssss ssssssssssss ssssssssssss .sssssssssss ..ssss...... ...sss...... ....ss...... ............",
trash = "....ssss.... .ssssssssss. ............ ..ssssssss.. ..sdsddsds.. ..sdsddsds.. ..sdsddsds.. ..sdsddsds.. ..sdsddsds.. ..sdsddsds.. ..ssssssss.. ............",
retry = "...ggggg..g. ..gg...gggg. .gg.....ggg. .g.....gggg. gg.......... gg.......... gg........gg .g........g. .gg......gg. ..gg....gg.. ...gggggg... ............",
next = "............ yy...yy..... .yy...yy.... ..yy...yy... ...yy...yy.. ....yy...yy. ....yy...yy. ...yy...yy.. ..yy...yy... .yy...yy.... yy...yy..... ............",
plus = "....gggg.... ....gggg.... ....gggg.... ....gggg.... gggggggggggg gggggggggggg gggggggggggg gggggggggggg ....gggg.... ....gggg.... ....gggg.... ....gggg...."}

## O'zgarmas ranglar (tint ta'sir qilmaydi)
const PAL := {w = "f4f1dc", y = "ffc04a", o = "f08a35", r = "dc4b38", g = "62c050", b = "4d8fe0", c = "a6e4ff", s = "a9b3ae", d = "4b544e", n = "8a5a34"}

static var _cache := {}
## 24x24 variantlari (tools/godot-icons.py chizadi): 24 va undan katta o'lchamda ishlatiladi, yo'q bo'lsa ART kattalashtiriladi
static var _hi := {}

static func hi(id: String) -> Image:
	if _hi.is_empty():
		var sheet: Image = load("res://data/ui24.png").get_image()
		var names: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/ui24.json"))
		for i in names.size(): _hi[names[i]] = sheet.get_region(Rect2i(i % 8 * 24, i / 8 * 24, 24, 24))
	return _hi.get(id)

## Alfasi 253 bo'lgan piksellar tint rangini oladi (128 — o'zi, undan katta — yorug'roq, kichik — to'qroq). 26x26, qora konturli
static func image24(id: String, tint: Color) -> Image:
	var src := hi(id)
	var im := Image.create_empty(26, 26, false, Image.FORMAT_RGBA8)
	var solid := func(x: int, y: int) -> bool: return x >= 0 and y >= 0 and x < 24 and y < 24 and src.get_pixel(x, y).a8 > 0
	for y in range(-1, 25):
		for x in range(-1, 25):
			if not solid.call(x, y):
				if solid.call(x - 1, y) or solid.call(x + 1, y) or solid.call(x, y - 1) or solid.call(x, y + 1): im.set_pixel(x + 1, y + 1, Color("0d0b0f"))
				continue
			var c := src.get_pixel(x, y)
			if c.a8 == 253:
				var v := (c.r8 - 128) / 127.0
				c = tint.lightened(v) if v > 0 else tint.darkened(-v)
			c.a = 1
			im.set_pixel(x + 1, y + 1, c)
	return im

static func _tex24(id: String, tint: Color) -> Texture2D:
	var key := "24|%s|%s" % [id, tint.to_html(false)]
	if not _cache.has(key): _cache[key] = ImageTexture.create_from_image(image24(id, tint))
	return _cache[key]

## Hajm: ustki chet yorug', pastki chet soyada. line: atrofida 1 piksel qora kontur (14x14)
static func tex(id: String, tint := Color.WHITE, line := false) -> Texture2D:
	var key := "%s|%s|%s" % [id, tint.to_html(false), line]
	if _cache.has(key): return _cache[key]
	_cache[key] = ImageTexture.create_from_image(image(id, tint, line))
	return _cache[key]

static func image(id: String, tint: Color, line: bool) -> Image:
	tint.a = 1
	var rows: PackedStringArray = ART[id].split(" ")
	var o := 1 if line else 0
	var im := Image.create_empty(12 + 2 * o, 12 + 2 * o, false, Image.FORMAT_RGBA8)
	var solid := func(x: int, y: int) -> bool: return x >= 0 and y >= 0 and x < 12 and y < 12 and rows[y][x] != "."
	for y in range(-o, 12 + o):
		for x in range(-o, 12 + o):
			if not solid.call(x, y):
				if line and (solid.call(x - 1, y) or solid.call(x + 1, y) or solid.call(x, y - 1) or solid.call(x, y + 1)): im.set_pixel(x + o, y + o, Color("0d0b0f"))
				continue
			var ch := rows[y][x]
			var c := tint if ch == "#" else tint.darkened(0.5) if ch == "+" else Color(PAL[ch])
			if not solid.call(x, y - 1): c = c.lightened(0.28)
			elif not solid.call(x, y + 1): c = c.darkened(0.3)
			im.set_pixel(x + o, y + o, c)
	return im

## px: o'lcham (12 ga karrali bo'lsa piksellar teng chiqadi). 24 va undan kattasi qora konturli, kichigining pastida soya
static func put(on: CanvasItem, id: String, at: Vector2, px := 12.0, color := Color.WHITE, flip := false) -> void:
	var line := px >= 24
	if line and int(px) % 24 == 0 and hi(id) != null:
		var b := px / 24
		var h := Rect2(at.round() - Vector2(b, b), Vector2(px + 2 * b, px + 2 * b))
		if flip: h.size.x *= -1
		on.draw_texture_rect(_tex24(id, Color(color, 1)), h, false, Color(1, 1, 1, color.a))
		return
	var e := px / 12 if line else 0.0
	var r := Rect2(at.round() - Vector2(e, e), Vector2(px + 2 * e, px + 2 * e))
	if flip: r.size.x *= -1
	if not line: on.draw_texture_rect(tex(id, color), Rect2(r.position + Vector2.ONE, r.size), false, Color(0, 0, 0, 0.7 * color.a))
	on.draw_texture_rect(tex(id, color, line), r, false, Color(1, 1, 1, color.a))

## Matnli tugmaga qo'yiladigan tayyor rasm (2 baravar, qirrali)
static func big(id: String, tint := Color("f1e7da")) -> Texture2D:
	if hi(id) != null: return _tex24(id, tint)
	var key := "big|" + id
	if not _cache.has(key):
		var im := image(id, tint, true)
		im.resize(28, 28, Image.INTERPOLATE_NEAREST)
		_cache[key] = ImageTexture.create_from_image(im)
	return _cache[key]

## Sichqoncha kursori: 28x28, xirasi — bu yerda amal bajarilmaydi
static func cursor(id: String, tint: Color, dim: bool) -> Texture2D:
	var im := Image.create_empty(28, 28, false, Image.FORMAT_RGBA8)
	im.blit_rect(image24(id, tint), Rect2i(0, 0, 26, 26), Vector2i(1, 1))
	if dim: im.adjust_bcs(0.6, 1, 0.35)
	return ImageTexture.create_from_image(im)
