class_name UiTheme
## Menyu va panelning yagona piksel uslubi: 2 pikselli kontur, yorug' ustki va to'q pastki qirra, kesik burchak.
## Rasm fayllari yo'q: qutilar shu yerda chiziladi, ikonkalar Icons dan olinadi.

const TEXT := Color("f1e7da")
const GOLD := Color("ffc04a")
const PANEL := Color("1c1921")
static var _theme: Theme
static var _boxes := {}

# ---------- Shrift ----------
## Piksel shriftlar faqat o'z piksel to'riga mos bitta o'lchamda aniq chiqadi, shuning uchun o'lcham tanlanmaydi:
## so'ralgan taxminiy o'lcham (n) bo'yicha to'rttadan biri olinadi. [fayl, o'lcham]
const FACES: Array[Array] = [[9, "tiny5", 8], [17, "jersey10", 19], [28, "jersey15", 27], [999, "jersey20", 34]]
static var _fonts := {}

static func _face(n: int) -> Array:
	for q in FACES: if n <= q[0]: return q
	return FACES[-1]

static func font(n: int) -> FontFile:
	var id: String = _face(n)[1]
	if not _fonts.has(id):
		var f: FontFile = load("res://data/fonts/%s.ttf" % id)
		f.antialiasing = TextServer.FONT_ANTIALIASING_NONE
		f.hinting = TextServer.HINTING_NONE
		f.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
		_fonts[id] = f
	return _fonts[id]

static func px(n: int) -> int:
	return _face(n)[2]

## Yozuvli elementga shrift berish (add_theme_font_size_override o'rniga)
static func type(c: Control, n: int) -> void:
	c.add_theme_font_override("font", font(n))
	c.add_theme_font_size_override("font_size", px(n))

## Kattalashadigan quti. mx, my: ichki bo'shliq
static func box(bg: Color, edge: Color, mx := 0.0, my := 0.0, sunk := false) -> StyleBoxTexture:
	var key := "%s|%s|%s" % [bg.to_html(), edge.to_html(), sunk]
	if not _boxes.has(key):
		var im := Image.create_empty(8, 8, false, Image.FORMAT_RGBA8)
		for y in 8:
			for x in 8:
				var ex := x == 0 or x == 7
				var ey := y == 0 or y == 7
				if ex and ey: continue
				var c := bg
				if ex or ey: c = edge
				elif y == 1: c = bg.darkened(0.35) if sunk else bg.lightened(0.14)
				elif y == 6: c = bg.lightened(0.06) if sunk else bg.darkened(0.35)
				im.set_pixel(x, y, c)
		im.resize(16, 16, Image.INTERPOLATE_NEAREST)
		_boxes[key] = ImageTexture.create_from_image(im)
	var s := StyleBoxTexture.new()
	s.texture = _boxes[key]
	s.set_texture_margin_all(4)
	s.content_margin_left = mx; s.content_margin_right = mx
	s.content_margin_top = my; s.content_margin_bottom = my
	return s

## Tugma holatlari: normal, hover, pressed, hover_pressed, disabled
static func button_box(state: String, mx := 0.0, my := 0.0) -> StyleBoxTexture:
	match state:
		"hover": return box(Color("3e3747"), Color("a9bc3c"), mx, my)
		"pressed", "hover_pressed": return box(Color("4d4432"), Color("b9cf4c"), mx, my, true)
		"disabled": return box(Color("1c1921"), Color("2e2835"), mx, my)
	return box(Color("2b2631"), Color("51485d"), mx, my)

## Zirh plita: jamoa texnikasi uslubidagi ramka — qalin faska, burchak kesmalari, boltlar va havorang chiziqlar. Oyna qutisi ustidan chiziladi
const VISOR := Color("6fd8ff")
static func plate(on: CanvasItem, r: Rect2, accent := VISOR, head := 0.0) -> void:
	var lt := Color("857a90")
	var dk := Color("0d0b0f")
	if head > 0:   # sarlavha foni
		on.draw_rect(Rect2(r.position + Vector2(4, 4), Vector2(r.size.x - 8, head)), Color("26212d"))
		on.draw_rect(Rect2(r.position + Vector2(4, 4 + head), Vector2(r.size.x - 8, 2)), dk)
		on.draw_rect(Rect2(r.position + Vector2(4, 6 + head), Vector2(r.size.x - 8, 1)), Color("51485d"))
	on.draw_rect(r.grow(-3), Color("3b3445"), false, 2)
	for x: int in [0, 1]:
		for y: int in [0, 1]:
			var at := r.position + Vector2(x * r.size.x, y * r.size.y)
			var d := Vector2(1 - 2 * x, 1 - 2 * y)
			var part := func(a: Vector2, s: Vector2, c: Color) -> void: on.draw_rect(Rect2(at + a * d, s * d).abs(), c)
			part.call(Vector2(-3, -3), Vector2(40, 9), dk)
			part.call(Vector2(-3, -3), Vector2(9, 32), dk)
			part.call(Vector2(-1, -1), Vector2(36, 5), Color("5a5166"))
			part.call(Vector2(-1, -1), Vector2(5, 28), Color("5a5166"))
			part.call(Vector2(-1, -1), Vector2(36, 1), lt if y == 0 else Color("37313f"))
			part.call(Vector2(12, 1), Vector2(16, 2), accent)
			part.call(Vector2(1, 1), Vector2(3, 3), lt)
			part.call(Vector2(2, 2), Vector2(2, 2), Color("2b2631"))

## Bo'lmali shkala: botiq uya, hajmli to'ldirish, har 6 pikselda bo'lma. f: 0..1
static func meter(on: CanvasItem, r: Rect2, f: float, c: Color) -> void:
	on.draw_rect(r.grow(1), Color("40394a"))
	on.draw_rect(r, Color("0a090c"))
	var w := roundf(r.size.x * clampf(f, 0, 1))
	if w < 1: return
	on.draw_rect(Rect2(r.position, Vector2(w, r.size.y)), c)
	on.draw_rect(Rect2(r.position, Vector2(w, 1)), c.lightened(0.4))
	on.draw_rect(Rect2(r.position + Vector2(0, r.size.y - 1), Vector2(w, 1)), c.darkened(0.4))
	if r.size.y < 5: return
	for x in range(6, int(w), 7): on.draw_rect(Rect2(r.position + Vector2(x, 0), Vector2(1, r.size.y)), c.darkened(0.55))

static func _check(on: bool) -> Texture2D:
	var im := Image.create_empty(9, 9, false, Image.FORMAT_RGBA8)
	im.fill(Color("6e6578"))
	im.fill_rect(Rect2i(1, 1, 7, 7), Color("121016"))
	if on: im.fill_rect(Rect2i(2, 2, 5, 5), Color("9cff9c"))
	im.resize(18, 18, Image.INTERPOLATE_NEAREST)
	return ImageTexture.create_from_image(im)

static func _knob(c: Color) -> Texture2D:
	var im := Image.create_empty(6, 10, false, Image.FORMAT_RGBA8)
	im.fill(Color("0d0b0f"))
	im.fill_rect(Rect2i(1, 1, 4, 8), c)
	im.fill_rect(Rect2i(1, 1, 4, 1), c.lightened(0.4))
	im.fill_rect(Rect2i(1, 8, 4, 1), c.darkened(0.4))
	im.resize(12, 20, Image.INTERPOLATE_NEAREST)
	return ImageTexture.create_from_image(im)

static func get_theme() -> Theme:
	if _theme: return _theme
	var t := Theme.new()
	_theme = t
	t.default_font = font(14)
	t.default_font_size = px(14)
	var none := StyleBoxEmpty.new()
	for st: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		t.set_stylebox(st, "Button", button_box(st, 8, 4))
		t.set_stylebox(st, "CheckBox", none)
	# klaviatura bilan yurganda ko'rinadigan belgi (sichqoncha bosganda Godot uni ko'rsatmaydi)
	var ring := box(Color(0.44, 0.85, 1, 0.10), VISOR)
	for ty: String in ["Button", "CheckBox", "OptionButton", "HSlider"]: t.set_stylebox("focus", ty, ring)
	t.set_stylebox("focus", "LineEdit", none)
	t.set_color("font_color", "Button", TEXT)
	for c: String in ["font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]: t.set_color(c, "Button", Color.WHITE)
	t.set_color("font_focus_color", "Button", TEXT)
	t.set_color("font_disabled_color", "Button", Color("7b7185"))
	t.set_color("icon_disabled_color", "Button", Color(1, 1, 1, 0.35))
	t.set_icon("arrow", "OptionButton", Icons.tex("down", Color("b9cf4c")))
	t.set_constant("arrow_margin", "OptionButton", 8)
	t.set_icon("checked", "CheckBox", _check(true))
	t.set_icon("unchecked", "CheckBox", _check(false))
	t.set_constant("h_separation", "CheckBox", 8)
	t.set_stylebox("normal", "LineEdit", box(Color("121016"), Color("51485d"), 8, 4, true))
	t.set_color("font_placeholder_color", "LineEdit", Color("978da1"))
	# ro'yxat oynasi
	t.set_stylebox("panel", "PopupMenu", box(PANEL, Color("6e6578"), 6, 6))
	t.set_stylebox("hover", "PopupMenu", box(Color("3e3747"), Color("3e3747")))
	t.set_color("font_color", "PopupMenu", TEXT)
	t.set_color("font_disabled_color", "PopupMenu", Color("7b7185"))
	var gap := ImageTexture.create_from_image(Image.create_empty(12, 12, false, Image.FORMAT_RGBA8))
	t.set_icon("radio_checked", "PopupMenu", Icons.tex("check", Color("9cff9c")))
	t.set_icon("radio_unchecked", "PopupMenu", gap)
	t.set_icon("radio_checked_disabled", "PopupMenu", gap)
	t.set_icon("radio_unchecked_disabled", "PopupMenu", gap)
	t.set_stylebox("panel", "TooltipPanel", box(Color("151319"), Color("6e6578"), 8, 5))
	t.set_color("font_color", "TooltipLabel", TEXT)
	# surish chizig'i va aylantirgich
	t.set_stylebox("slider", "HSlider", box(Color("121016"), Color("51485d"), 0, 5, true))
	for st: String in ["grabber_area", "grabber_area_highlight"]: t.set_stylebox(st, "HSlider", box(Color("7f9230"), Color("51485d"), 0, 5))
	t.set_icon("grabber", "HSlider", _knob(Color("c6bdcd")))
	t.set_icon("grabber_highlight", "HSlider", _knob(GOLD))
	t.set_stylebox("scroll", "VScrollBar", box(Color("121016"), Color("121016"), 4, 0))
	t.set_stylebox("grabber", "VScrollBar", box(Color("51485d"), Color("51485d")))
	for st: String in ["grabber_highlight", "grabber_pressed"]: t.set_stylebox(st, "VScrollBar", box(Color("a9bc3c"), Color("a9bc3c")))
	return t
