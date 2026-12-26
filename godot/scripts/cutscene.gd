class_name Cutscene
extends CanvasLayer
## "Oxirgi zavod" missiyasidan oldingi sahna (docs/oxirgi-zavod.md): o'z simulyatsiyasida jonli ko'rsatiladi, o'yin holatiga tegmaydi.
## Shu sahna `npm run godot:video` bilan rolik qilib yoziladi (tests/video.gd). Har tugma yoki bosish o'tkazib yuboradi (`stop`).

signal done
const T := U.TILE
# mavzu, davomiyligi, kamera [boshi, oxiri] (qishloq markaziga nisbatan, katak), yozuvlar [boshlanishi, matn, rang]
const SCENES: Array[Dictionary] = [
	{id = "sukut", theme = "tun", len = 8.0, cam = [Vector2(-1, 3), Vector2(-3, 1)], text = [[0.8, "Qurşovning oltinçi kuni."], [4.0, "Zavodda bitta soğ robot qoldi."]]},
	{id = "qurshov", theme = "tun", len = 7.0, cam = [Vector2(8, 0), Vector2(13, 0)], text = [[0.5, "Taşqarida Legionning butun bir qöşini turibdi."], [4.0, "Ular taslim böliş xabarini kutardi."]]},
	{id = "dastgoh", theme = "tong", len = 13.0, cam = [Vector2(-3, 0), Vector2(0, 1)], text = [[0.5, "«Buzilganini yana yasaymiz», dedi Zuhra opa."], [4.6, "Bitta robot."], [6.6, "Keyin ikkita."], [8.8, "Keyin butun bir saf."]]},
	{id = "bomba", theme = "shom", len = 11.0, cam = [Vector2(4, 0), Vector2(1, 0)], text = [[1.2, "Har kuni tomlarga bomba tuşardi."], [6.0, "Dastgohlar esa bir daqiqa ham töxtamadi."]]},
	{id = "yorish", theme = "kun", len = 13.0, cam = [Vector2(2, 0), Vector2(10, 0)], text = [[0.8, "Ön ikkinçi kuni darvoza içkaridan oçildi."], [6.5, "Ular yordam kutmadi. Yordamni özlari yasadi."]]},
	{id = "yol", theme = "tong", len = 8.0, cam = [Vector2(9, 0), Vector2(5, 0)], text = [[0.6, "Frontga yetgan har bir robotda"], [3.8, "bitta tamğa bor edi:"]]},
	{id = "nom", theme = "", len = 7.0, cam = [], text = [[0.6, "«Temir Vodiyda yasalgan»"]]},
]

var S: Sim
var quality := 2
var first := 0
var last := SCENES.size() - 1
var world := WorldView.new()
var black := ColorRect.new()
var line := Label.new()
var band := TextureRect.new()
var hint := Label.new()
var logo: Control
var view := Vector2(960, 540)   # sahna o'lchami (piksel)
var zoom := 1                   # katta oynada piksellar butun songa kattalashadi
var _vp := SubViewport.new()
var _pic := TextureRect.new()
var _i := -1
var _t := 0.0
var _acc := 0.0
var _begun := false
var _c := Vector2i.ZERO
var _pin: Ent       # joyidan qimirlamaydigan birlik
var _pin_at := Vector2.ZERO

func _ready() -> void:
	layer = 5
	seed(1907)
	var full := get_viewport().get_visible_rect().size
	zoom = maxi(1, int(full.y / 540))
	view = (full / zoom).ceil()
	# Dunyo alohida qatlamga chiziladi va kasr piksel bilan suriladi: kamera sekin yurganda ham sakramaydi
	_vp.size = Vector2i(view) + Vector2i(2, 2)
	_vp.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(_vp)
	_vp.add_child(world)
	world.quality = quality
	_pic.texture = _vp.get_texture()
	_pic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if zoom == 1 else CanvasItem.TEXTURE_FILTER_NEAREST
	_pic.scale = Vector2(zoom, zoom)
	add_child(_pic)
	var ui := Control.new()
	ui.scale = Vector2(zoom, zoom)
	ui.size = view
	ui.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_child(ui)
	var g := GradientTexture2D.new()
	g.gradient = Gradient.new()
	g.gradient.set_color(0, Color(0.03, 0.02, 0.05, 0))
	g.gradient.set_color(1, Color(0.03, 0.02, 0.05, 0.9))
	g.fill_from = Vector2(0, 0)
	g.fill_to = Vector2(0, 1)
	band.texture = g
	band.size = Vector2(view.x, 150)
	band.position = Vector2(0, view.y - 150)
	ui.add_child(band)
	black.color = Color("08070b")
	black.size = view
	ui.add_child(black)
	UiTheme.type(line, 28)
	line.add_theme_color_override("font_color", Color("f6eee0"))
	line.add_theme_color_override("font_outline_color", Color("0d0b0f"))
	line.add_theme_constant_override("outline_size", 6)
	line.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	line.size = Vector2(view.x, 40)
	ui.add_child(line)
	logo = GameMenu.Logo.new()
	logo.size = Vector2(view.x, 66)
	logo.position = Vector2(0, view.y / 2 - 20)
	logo.modulate.a = 0
	ui.add_child(logo)
	UiTheme.type(hint, 12)
	hint.text = "Ötkazib yuboriş: istalgan tugma"
	hint.add_theme_color_override("font_color", Color("a89fb0"))
	hint.position = Vector2(12, 10)
	ui.add_child(hint)
	_i = first - 1
	_next()

func stop() -> void:
	if _i > last: return
	_i = last + 1
	if S: S.close()
	S = null
	randomize()
	done.emit()

func _next() -> void:
	_i += 1
	_t = 0
	_acc = 0
	_begun = false
	if _i > last:
		_i = last
		stop()
		return
	var q := SCENES[_i]
	world.visible = q.theme != ""
	if q.theme == "": return
	if S: S.close()
	S = Sim.new(4127, 64, 0, "normal", "", "", false)
	S.theme = q.theme
	S.show_all = true
	S.ai.mode = "off"
	S.path.warm()
	if _c == Vector2i.ZERO: _c = _flat()
	S._rich.fill(0)   # ruda temirrang bo'lsin
	S.ore.fill(0)     # faqat sahnaga kerakli joyda
	S.wells.clear()
	_plan.clear()
	_pin = null
	call("_set_" + q.id)
	_plan.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	# ikkala tomonda chetda bino: g'alaba e'lon qilinib qolmasin
	for o in 2: S.create_building(o, "power", S.starts[o].x, S.starts[o].y)
	S.compute_visibility()
	if _pin: _pin_at = Vector2(_pin.x, _pin.y)
	world.start(S)
	world._over.visible = false   # HP chiziqlari va belgilar kerak emas
	S.step(U.TICK)

## Qishloq uchun tekis, ochiq joy: xarita markaziga eng yaqini
func _flat() -> Vector2i:
	var best := Vector2i(S.W / 2, S.H / 2)
	var score := -1e9
	for y in range(14, S.H - 14):
		for x in range(12, S.W - 20):
			if not S.rect.grow(-330).has_point(U.to_screen(x * T, y * T)): continue
			var n := 0
			for dy in range(-7, 9):
				for dx in range(-7, 16):
					var i := (y + dy) * S.W + x + dx
					if S.terrain[i] < 2 and S.height[i] == S.height[y * S.W + x]: n += 1
			var v := n * 4.0 - absf(x - S.W / 2.0) - absf(y - S.H / 2.0)
			if v > score:
				score = v
				best = Vector2i(x, y)
	return best

func _b(o: int, kind: String, x: int, y: int, floors := 1, hp := 1.0) -> Ent:
	var d: Dictionary = DB.buildings[kind]
	for yy in range(y, y + int(d.h)):
		for xx in range(x, x + int(d.w)):
			var i := (_c.y + yy) * S.W + _c.x + xx
			if S.terrain[i] >= 2 or S.bld[i]: return null
	var e := S.create_building(o, kind, _c.x + x, _c.y + y)
	e.floors = floors
	e.hp = e.max_hp * hp
	return e

func _u(o: int, kind: String, x: float, y: float, dir := 0.0) -> Ent:
	var p := S.path.nearest_free(int(_c.x + x), int(_c.y + y), _c.x, _c.y, 5)
	var e := S.create_unit(o, kind, p.x * T + T / 2.0, p.y * T + T / 2.0)
	e.dir = dir
	return e

func _go(list: Array[Ent], x: float, y: float, attack := false) -> void:
	S.order_group(list, (_c.x + x) * T, (_c.y + y) * T, attack)

var _plan: Array[Array] = []   # [vaqt, amal]: sahna davomidagi voqealar

func _wall(hurt := false) -> void:
	for y in range(-7, 8):
		if y in [0, 1]: continue   # darvoza
		if hurt and y in [-5, 4]: continue
		_b(0, "wall", 5, y, 1, 0.4 if hurt and y in [-6, -4, 5] else 1.0)
	_b(0, "turret", 4, -3, 1, 0.5 if hurt else 1.0)
	_b(0, "cannon", 4, 4, 1, 0.6 if hurt else 1.0)

func _works(hp := 1.0) -> void:
	_b(0, "factory", -4, -4, 1, hp)
	_b(0, "factory", -4, 2, 1, hp)
	_b(0, "barracks", -7, -1, 1, hp)
	_b(0, "power", -8, -5, 1, hp)
	_b(0, "power", -8, 3, 1, hp)
	_b(0, "tech", 0, -7, 1, hp)
	_b(2, "workshop", -1, 6)

func _red(n: int, x: float) -> Array[Ent]:
	var a: Array[Ent] = []
	for k in n: a.append(_u(1, ["ltank", "grenad", "rifle", "htank", "rifle", "rocket"][k % 6], x + k / 6 * 1.6, -5 + k % 6 * 2, PI))
	return a

func _set_sukut() -> void:
	_works(0.35)
	_wall(true)
	var a: Array[Ent] = [_u(0, "rifle", -5, 6)]
	_go(a, 0, 1)

func _set_qurshov() -> void:
	_works(0.35)
	_wall(true)
	_red(24, 11)

func _set_dastgoh() -> void:
	_works()
	_wall(true)
	for e in S.entities: if e.owner == 0 and e.kind in ["factory", "barracks"]: e.hp = e.max_hp
	# har biri zavod eshigidan chiqib, safdagi joyiga boradi
	var n := 0
	for q: Array in [[4.4, 1], [6.4, 2], [8.2, 3], [9.0, 3], [9.8, 3], [10.6, 3]]:
		for k in int(q[1]):
			var i := n
			_plan.append([q[0] + k * 0.12, func() -> void:
				var tank := i in [2, 4, 7, 10, 13]
				var e := _u(0, "ltank" if tank else ["rifle", "rocket"][i % 2], -1, -2 if tank else 0)
				_go([e] as Array[Ent], 0.5 + i / 5 * 1.4, -3 + i % 5 * 1.6)])
			n += 1

func _set_bomba() -> void:
	_works()
	_wall()
	for k in 5: _u(0, "rifle" if k % 2 else "rocket", 3, -5 + k * 2).stance = Ent.HOLD
	var a := _red(12, 11)
	for k in 3: a.append(_u(1, "arty", 14, -4 + k * 4, PI))
	for e in a: e.hp = e.max_hp * 0.6
	_go(a, 4, 0, true)
	for k in 7: _plan.append([1.6 + k * 1.15, func() -> void:
		var x: float = (_c.x + [-3, -7, -2, 1, -6, -3, 0][k] + 0.5) * T
		var y: float = (_c.y + [-2, 0, 4, -3, 4, -4, 2][k] + 0.5) * T
		S.fx("exp", x, y, 0.9, 46, 34)
		S.fx("exp", x + 14, y - 10, 0.7, 26, 40, -0.12)
		S.sound("bigboom" if k % 3 == 0 else "boom", x, y)
		for b in S.entities: if b.owner == 0 and not b.is_unit and absf(b.x - x) < 90 and absf(b.y - y) < 70: b.hp = maxf(b.hp - b.max_hp * 0.3, b.max_hp * 0.4)
		S.shake = 5.0])
	for k in 3: _plan.append([5.5 + k * 1.6, func() -> void: _go([_u(0, "ltank", -1, -2)] as Array[Ent], 3, -1 + k * 1.5)])

func _set_yorish() -> void:
	_works()
	_wall()
	var a: Array[Ent] = []
	for k in 5: a.append(_u(0, "htank" if k % 2 else "ltank", 3, -4 + k * 2))
	for k in 14: a.append(_u(0, ["rifle", "rocket", "sniper"][k % 3], 0 + k / 7, -5 + k % 7 * 1.6))
	for k in 2: a.append(_u(0, "arty", -1, -1 + k * 2))
	var r := _red(14, 14)
	for e in r: e.hp = e.max_hp * 0.3
	_go(a, 17, 0, true)

func _set_yol() -> void:
	_works()
	_wall(true)
	var a: Array[Ent] = []
	for k in 6: a.append(_u(0, "htank" if k % 3 == 0 else "ltank", 3 + k / 2 * 2.2, -1 + k % 2 * 2))
	for k in 12: a.append(_u(0, "rocket" if k % 4 == 0 else "rifle", 0 + k / 3 * 1.2, -2 + k % 3 * 1.6))
	_go(a, 18, 0)

## Keyingi qadam oldindan boshlanib kadrlarga bo'linadi: og'ir qadam bitta kadrga tushmaydi (main._advance kabi)
func _step(dt: float) -> void:
	_acc += dt
	while _acc >= U.TICK:
		if _begun: S.finish()
		else: S.step(U.TICK)
		_begun = false
		if _pin and not _pin.dead:
			_pin.x = _pin_at.x
			_pin.y = _pin_at.y
		# himoyachilar oxirigacha turadi: binolar shikastlanadi, lekin qulamaydi
		for e in S.entities: if e.owner == 0 and not e.is_unit: e.hp = maxf(e.hp, e.max_hp * 0.4)
		_acc -= U.TICK
	if not _begun: S.begin(U.TICK)
	_begun = true
	if S.busy(): S.advance(Time.get_ticks_usec() + 2500)

func _process(dt: float) -> void:
	if _i > last or S == null and SCENES[_i].theme != "": return
	dt = minf(dt, 0.1)
	var q := SCENES[_i]
	if q.theme != "" and not world.terrain.done(): dt = 0   # yer to'liq chizilguncha qora ekran
	_t += dt
	if q.theme != "":
		while not _plan.is_empty() and _t >= _plan[0][0]: _plan.pop_front()[1].call()
		if dt > 0: _step(dt)
		var k := smoothstep(0, 1, _t / q.len)
		var at := U.to_screen((_c.x + lerpf(q.cam[0].x, q.cam[1].x, k)) * T, (_c.y + lerpf(q.cam[0].y, q.cam[1].y, k)) * T) - view / 2
		var c := at
		if S.shake > 0.3:
			c += Vector2(randf() - 0.5, randf() - 0.5) * S.shake * 0.6
			S.shake *= pow(0.05, dt)
		var whole := c.floor()
		world.position = -whole
		_pic.position = -((c - whole) * zoom if zoom == 1 else ((c - whole) * zoom).round())
		var v := Rect2(at, view)
		world.refresh(v, clampf(_acc / U.TICK, 0, 1))
		for s in S.sounds:
			if s[1] == INF: continue
			var p := Snd.place_of(U.to_screen(s[1], s[2]), v)
			if p[1] > 0: Snd.play(s[0], p[0], p[1])
		S.sounds.clear()
		S.events.clear()
	# qorong'ilashish va yozuvlar
	_pic.visible = q.theme != ""
	black.color.a = 1.0 if q.theme == "" else maxf(1 - _t / 0.7, 1 - (q.len - _t) / 0.6)
	band.visible = q.theme != ""
	line.position.y = view.y - 82 if q.theme != "" else view.y / 2 - 80
	line.modulate.a = 0
	hint.modulate.a = clampf(1.5 - absf(_t - 2.5) * 0.7, 0, 1) if _i == first else 0.0
	for j in q.text.size():
		var a: float = q.text[j][0]
		var b: float = q.text[j + 1][0] - 0.15 if j + 1 < q.text.size() else q.len - 0.3 if q.theme != "" else INF
		if _t >= a and _t < b:
			line.text = q.text[j][1]
			line.modulate.a = clampf(minf((_t - a) / 0.35, (b - _t) / 0.3), 0, 1)
	if q.theme == "":
		var out := clampf((q.len - _t) / 0.8, 0, 1)
		logo.modulate.a = clampf((_t - 3.0) / 0.6, 0, 1) * out
		line.modulate.a *= out
	if _t >= q.len: _next()
