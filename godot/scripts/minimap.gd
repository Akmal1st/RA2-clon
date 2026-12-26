class_name Minimap
extends Control
## Mini-xarita: izometrik, 2:1. Chap tugma: kamera shu joyga boradi, o'ng tugma: tanlanganlarga buyruq.

signal jump(screen_pos: Vector2)
signal order(screen_pos: Vector2, ev: InputEventMouseButton)   # o'ng tugma yoki rejimdagi chap tugma
var S: Sim
var cam := Rect2()
var fog: Texture2D
var no_radar := false     # nima yetishmaydi: o'chiq radarda shu ko'rsatiladi
var no_power := false
var enabled := true      # Radar va energiya bormi
var _base: ImageTexture
var _im: Image
var _done := 0       # Sim.cleared dan hisobga olinganlari
var _t := 0.0
var _ore: Array = []            # ruda kataklari: rasmga bo'lak-bo'lak bo'yaladi (har kadrda minglab nuqta chizilmasin)
var _ore_at := 0
var _spans := {}               # ko'prik kataklari -> hozir butunmi (buzilsa yoki tiklansa radarda ham o'zgaradi)
var _under := {}                # ruda katagi -> yerining asl rangi
var aiming := false             # hujum/patrul/superqurol rejimi: chap tugma kamerani surmaydi
var _ping := Vector2.INF
var _ping_t := 0
var _held := false

func _init() -> void:
	clip_contents = true
	custom_minimum_size = Vector2(216, 110)

## Voqea joyi 4 soniya miltillaydi
func ping(p: Vector2) -> void:
	_ping = U.to_screen(p.x, p.y)
	_ping_t = Time.get_ticks_msec()

var ready_ := {}   # oldindan hisoblangan `paint` natijasi

## Yer rasmi (rudasiz) va ko'prik kataklari. Sahnaga tegmaydi: boshqa oqimda ham ishlaydi (main._make)
static func paint(S: Sim) -> Dictionary:
	var mc := Look.map_colors(S.theme)
	var frost := Color(Look.of(S.theme).water[1])
	var spans := {}
	var im := Image.create_empty(S.W, S.H, false, Image.FORMAT_RGB8)
	for y in S.H:
		for x in S.W:
			var i := y * S.W + x
			var t := S.terrain[i]
			var c := mc[t] if not S.ice[i] else frost
			if t != 5 and t != 2 and t != 6:
				var h := S.height[i]
				if S.ramp[i]: c = c.lerp(Color8(200, 170, 110), 0.55)
				else:
					if h > 0: c = c.lerp(Color8(255, 250, 210), 0.13 * h)
					elif h < 0: c = c.darkened(0.22)
					if (x + 1 < S.W and S.height[i + 1] < h and not S.ramp[i + 1]) or (y + 1 < S.H and S.height[i + S.W] < h and not S.ramp[i + S.W]): c = c.lerp(Color8(20, 16, 10), 0.5)
			if S.brg[i]:
				c = Color("8a6a44")
				spans[i] = true
			im.set_pixel(x, y, c)
	return {of = S, theme = S.theme, im = im, spans = spans}

func start(sim: Sim) -> void:
	S = sim
	var got := ready_ if ready_.get("of") == S and ready_.theme == S.theme else paint(S)
	ready_ = {}
	_ore.clear()   # oldingi xaritaning kataklari qolmasin
	_under.clear()
	_spans.clear()
	for r in S.ruins: for i: int in r.tiles: _spans[i] = false
	_spans.merge(got.spans, true)
	_ore_at = 0
	_ping = Vector2.INF
	var im: Image = got.im.duplicate()   # rasm ikki radarga umumiy, ustiga har biri o'zi chizadi
	_im = im
	_paint_ore(1 << 30)
	_base = ImageTexture.create_from_image(im)
	_done = S.cleared.size()

## Navbatdagi n ta ruda katagini hozirgi holatiga bo'yaydi; rasm o'zgargan bo'lsa true
func _paint_ore(n: int) -> bool:
	if _ore.size() != S.ore_seen.size(): _ore = S.ore_seen.keys()
	var changed := false
	for k in mini(n, _ore.size()):
		_ore_at = (_ore_at + 1) % _ore.size()
		var i: int = _ore[_ore_at]
		var x := i % S.W
		var y := i / S.W
		if not _under.has(i): _under[i] = _im.get_pixel(x, y)
		var c: Color = _under[i] if S.ore[i] <= 0 else Color("e0b83c") if S.is_rich(i) else Color("9aa6b2")
		if _im.get_pixel(x, y).is_equal_approx(c) or _im.get_pixel(x, y).to_rgba32() == c.to_rgba32(): continue
		_im.set_pixel(x, y, c)
		changed = true
	return changed

func _paint_spans() -> bool:
	var changed := false
	for i: int in _spans:
		var on := S.brg[i] > 0
		if on == _spans[i]: continue
		_spans[i] = on
		_im.set_pixel(i % S.W, i / S.W, Color("8a6a44") if on else Look.map_colors(S.theme)[S.terrain[i]])
		changed = true
	return changed

func _process(dt: float) -> void:
	_t -= dt
	if _t <= 0 and is_visible_in_tree():
		_t = 0.12
		if S and _done < S.cleared.size():
			# yiqitilgan o'rmon radarda ham ochiq yerga aylanadi
			var col := Look.map_colors(S.theme)[0]
			for i in S.cleared.slice(_done):
				_im.set_pixel(i % S.W, i / S.W, col)
				_under.erase(i)
			_done = S.cleared.size()
			_base.update(_im)
		if S and (_paint_spans() or _paint_ore(200)): _base.update(_im)
		tooltip_text = "" if enabled else ("Aerodrom (radar) qurilmagan" if no_radar else "") + ("\n" if no_radar and no_power else "") + ("Energiya yetmaydi" if no_power else "")
		queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("0b0a14"))
	if S == null: return
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if enabled else CanvasItem.TEXTURE_FILTER_NEAREST   # tuman cheti silliq
	if not enabled:
		# faqat yetishmayotgani: radar binosi yoki energiya (qizil, miltillaydi)
		var o := size / 2 - Vector2(18, 18)
		var both := Vector2(32, 0) if no_radar and no_power else Vector2.ZERO
		for x in range(12, int(size.x), 18): draw_rect(Rect2(x, 0, 1, size.y), Color("151319"))
		for y in range(12, int(size.y), 18): draw_rect(Rect2(0, y, size.x, 1), Color("151319"))
		o -= Vector2(6, 6)
		if no_radar: Icons.put(self, "radar", o - both, 48, Color("5f5670"))
		if no_power: Icons.put(self, "bolt", o + both, 48, Color("ff6a4a") if Time.get_ticks_msec() % 1000 < 650 else Color("7a3a2c"))
		_frame()
		return
	var k := size / S.rect.size
	var T := U.TILE
	draw_set_transform_matrix(Transform2D(Vector2(k.x, k.y / 2) * T, Vector2(-k.x, k.y / 2) * T, -S.rect.position * k))
	draw_texture(_base, Vector2.ZERO)
	for e in S.entities:
		if not e.is_unit and e.kind != "bridge" and e.seen:
			if e.def.has("point"): draw_rect(Rect2(e.tx - 1.0, e.ty - 1.0, e.w + 2.0, e.h + 2.0), Color.BLACK)
			draw_rect(Rect2(e.tx, e.ty, e.w, e.h), Color(DB.teams[e.owner].mini))
	if fog: draw_texture(fog, Vector2(-2, -2))
	draw_set_transform_matrix(Transform2D())
	for e in S.entities:
		if e.is_unit and S.visible_to_player(e): draw_rect(Rect2(((U.to_screen(e.x, e.y) - S.rect.position) * k).round() - Vector2.ONE, Vector2(2, 2)), Color(DB.teams[e.owner].mini))
	var age := Time.get_ticks_msec() - _ping_t
	if _ping != Vector2.INF and age < 4000 and age % 500 < 300: draw_arc((_ping - S.rect.position) * k, 6, 0, TAU, 16, Color("ff5050"), 2)
	draw_rect(Rect2((cam.position - S.rect.position) * k, cam.size * k), Color.WHITE, false, 1.0)
	_frame()

func _frame() -> void:
	draw_rect(Rect2(Vector2.ONE, size - Vector2(2, 2)), Color("484052"), false, 2.0)
	draw_rect(Rect2(0, 0, size.x, 1), Color("6e6578"))
	draw_rect(Rect2(2, 2, size.x - 4, 1), Color(0, 0, 0, 0.5))
	# burchak tutqichlari
	for x: int in [0, 1]:
		for y: int in [0, 1]:
			var at := Vector2(x * size.x, y * size.y)
			var d := Vector2(1 - 2 * x, 1 - 2 * y)
			draw_rect(Rect2(at, d * Vector2(14, 3)).abs(), Color("a9bc3c"))
			draw_rect(Rect2(at, d * Vector2(3, 10)).abs(), Color("a9bc3c"))

func _gui_input(ev: InputEvent) -> void:
	if S == null or not enabled: return
	var p: Vector2 = S.rect.position + ev.position / size * S.rect.size if ev is InputEventMouse else Vector2.ZERO
	if ev is InputEventMouseButton and ev.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT]:
		var left: bool = ev.button_index == MOUSE_BUTTON_LEFT
		if left: _held = ev.pressed and not aiming
		if ev.pressed:
			if _held and left: jump.emit(p)
			else: order.emit(p, ev)
		accept_event()
	elif ev is InputEventMouseMotion and _held and ev.button_mask & MOUSE_BUTTON_MASK_LEFT:
		jump.emit(p)
		accept_event()
