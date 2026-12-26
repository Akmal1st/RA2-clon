class_name WorldView
extends Node2D
## Dunyoni chizish. Qatlamlar (pastdan yuqoriga): yer, ko'priklar, soyalar (bitta niqob), ruda va
## tanlash belgilari, chuqurlik bo'yicha saralangan obyektlar, havo birliklari, snaryad va effektlar,
## tuman, HP va belgilar.
## O'yin holatini o'zgartirmaydi.

const T := U.TILE
const PATROL := Color("7db8ff")
const SEL := Color("9cff9c")
const SEL_ALLY := Color("7fd6ff")
const SEL_ENEMY := Color("ec6a50")

class Item:
	var d: float
	var pos: Vector2
	var tile := -1          # daraxt/qoya katagi
	var tree := -1          # katakdagi daraxt raqami (qoyada -1)
	var key := ""           # daraxt/qoya sprite'i
	var e: Ent
	var mark := -1          # tinch bino holati (_calm_mark)
	var parts: Array = []   # [[Spr, soya, pos, alpha], ...]

var S: Sim
var selected := {}          # id -> true
var marker := Vector2.INF
var marker_t := 1.0
var marker_col := SEL
var view := Rect2()         # ko'rinadigan ekran sohasi (proyeksiya koordinatalarida)
var hover := 0
var marks: Array[Vector2] = []    # vazifa joylari
var ghost := ""             # joylashtirilayotgan bino
var ghost_tile := Vector2i.ZERO
var wall_from := Vector2i(-1, -1)
var all_hp := false         # settings.hp: HP chizig'i hamma obyektda (butun devor va ko'prikdan tashqari)
var wall_box := false       # Shift: to'rtburchak devor
var fog_tex: ImageTexture
var _fog_ver := -1
var _near: Array[Item] = []           # ekran atrofidagi ochilgan statik obyektlar (_pick_near)
var _near_water := PackedInt32Array()
var _near_r := Rect2()
var _near_ver := -1
var _near_exp := PackedByteArray()     # tanlangan paytdagi ochilgan kataklar
var _near_wood := 0
# Ro'yxat ekran atrofidan zaxira bilan (NEAR) tanlanadi va chetiga NEAR_EDGE qolganda kadrlarga bo'lib yangilanadi
const NEAR := 170.0
const NEAR_EDGE := 90.0
var room := 1000          # shu kadrda fon ishlariga beriladigan vaqt, mks (main har kadrda belgilaydi)
var _job := 0             # 0 — ish yo'q, 1 — daraxtlar, 2 — suv, 3 — bo'laklarni almashtirish
var _job_r := Rect2()
var _job_i := 0
var _job_n := 0
var _job_still: Array[Item] = []
var _job_stumps := PackedVector2Array()
var _job_water := PackedInt32Array()
var _band_new: Array[Array] = []
var _stumps := PackedVector2Array()   # yiqilgan daraxtlar o'rni
var aim_tree := 0                     # hujum rejimida sichqoncha ostidagi daraxt (Sim.tree_id)
var _fog_vp: Array[SubViewport] = []   # silliqlangan tuman: hozirgisi va oldingisi
var _fog_i := 0
var _fog_t := 0
var _fog_mat := ShaderMaterial.new()
var _ore_keys := PackedInt64Array()   # S.ore_seen kataklari: (x + y) * kataklar soni + katak, saralangan
var _ore: Array[Array] = []   # ko'rinadigan ruda: [sprite juftligi, joy]
var _tracks: Array[Array] = []   # texnika izlari: [vaqt, nuqtalar]; faqat ko'rinish, saqlanmaydi
var _track_at := {}              # birlik id -> [joyi, chap nuqta, o'ng nuqta]
var _track_lines: Array[PackedVector2Array] = [PackedVector2Array(), PackedVector2Array(), PackedVector2Array()]
var _track_t := 0
var _gaits := {}                 # yuradigan birlik id -> [ko'rsatilgan joyi, bosgan masofasi, tezligi, yo'nalishi, vaqti]
var _still := false              # pauza: ko'rinish vaqti siljimadi
var _now := Vector2.ZERO
static var _craters := {}
var alpha := 1.0            # qadamlar orasidagi silliqlash
var _statics: Array[Item] = []       # daraxt va qoyalar, ekranda yuqoridan pastga saralangan
var _static_y := PackedFloat32Array() # ularning ekrandagi y i: ko'rinadigan bo'lagi ikkilik qidiruv bilan topiladi
var _water_y := PackedInt32Array()   # suv kataklarining x + y i (xuddi shu maqsadda)
var _fog_rim := PackedInt32Array()    # xarita tashqarisidagi kataklar: [_fog_d dagi joyi, eng yaqin haqiqiy katakniki, ...]
var _fog_d := PackedByteArray()       # tuman rasmi va u chizilgan holat: faqat o'zgargan bo'laklar yangilanadi
var _fog_vis := PackedByteArray()
var _fog_exp := PackedByteArray()
var _water := PackedInt32Array()
var _ground: Array[Item] = []
var _air: Array[Item] = []
var terrain := TerrainView.new()
var _bridges := Node2D.new()
var _sh_group := CanvasGroup.new()
var _shadows := Node2D.new()
var _decals := Node2D.new()
var _still_shadows := Node2D.new()   # daraxt va qoyalarniki: faqat ro'yxati o'zgarganda chiziladi
var _objects := Node2D.new()
var _upper := Node2D.new()           # havo birliklari, qulayotgan daraxt va binolar
var _glow := Node2D.new()
var look := Look.of("")        # kun vaqti ranglari (Look)
static var _glow_tex: GradientTexture2D
var _fx := Node2D.new()
var _fog := Sprite2D.new()
var _over := Node2D.new()

func _init() -> void:
	for n: Node2D in [terrain, _bridges, _sh_group, _decals, _objects, _upper, _glow, _fx, _fog, _over]: add_child(n)
	_sh_group.add_child(_still_shadows)
	_sh_group.add_child(_shadows)
	_decals.material = DB.team_mat
	_objects.material = DB.team_mat
	_upper.material = DB.team_mat
	var sh := ShaderMaterial.new()
	sh.shader = preload("res://shaders/shadow.gdshader")
	_shadows.material = sh
	_still_shadows.material = sh
	_still_shadows.draw.connect(_draw_still_shadows)
	var add := CanvasItemMaterial.new()
	add.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_glow.material = add
	_glow.draw.connect(_draw_glow)
	_over.material = DB.team_mat
	_shadows.draw.connect(_draw_shadows)
	_decals.draw.connect(_draw_decals)
	_upper.draw.connect(_draw_upper)
	_over.draw.connect(_draw_over)
	_fx.draw.connect(_draw_fx)
	_fog.centered = false
	_fog_mat.shader = preload("res://shaders/fog_show.gdshader")
	_fog.material = _fog_mat

func start(sim: Sim) -> void:
	_ore_got.clear()
	_built.clear()
	_calm_it.clear()
	S = sim
	selected.clear()
	visible = true
	look = Look.of(S.theme)
	_sh_group.self_modulate = look.shadow
	Sprites.set_theme(S.theme)
	(_shadows.material as ShaderMaterial).set_shader_parameter("pages", Sprites.shades)
	DB.team_mat.set_shader_parameter("night", look.night)
	DB.team_mat.set_shader_parameter("dim", look.dim)
	terrain.build(S)
	set_quality(quality)
	_fog_ver = -1
	_fog_d.clear()
	_near_ver = -1
	_near_r = Rect2()
	_job = 0
	_job_r = Rect2()
	for i in _band_still.size():
		_band_still[i] = []
		_bands[i].queue_redraw()
	_glints.clear()
	_yard_was = [-1]
	_clear_yard()
	_ore_keys.clear()
	for i in S.ore.size(): if S.ore[i] > 0: S.ore_seen[i] = true
	fog_tex = null
	_tracks.clear()
	_track_at.clear()
	_gaits.clear()
	_shown.clear()
	_wakes.clear()
	_anims.clear()
	for l in _track_lines: l.clear()
	var got: Dictionary = ready_ if ready_.get("of") == S else prepare(S)
	ready_ = {}
	_statics.assign(got.statics)
	for it in _statics:   # soyasi mavzuga bog'liq, shuning uchun shu yerda (set_theme dan keyin)
		var p := Sprites.pair(it.key)
		it.parts = [[p[0], p[1], it.pos, 1.0]]
	_static_y = got.static_y
	_water = got.water
	_water_y = got.water_y
	_fog_got = got.fog

var _fog_got := []   # ochilmagan tuman va chet kataklar
var ready_ := {}   # oldindan (boshqa oqimda) hisoblangan `prepare` natijasi

## Daraxt, qoya va suv kataklari ro'yxati, chuqurlik bo'yicha saralangan. Sahnaga tegmaydi: boshqa oqimda ham ishlaydi (main._make)
static func prepare(q: Sim) -> Dictionary:
	var lk := Look.of(q.theme)
	var list: Array[Item] = []
	var wet := PackedInt64Array()
	for y in q.H:
		for x in q.W:
			var i := y * q.W + x
			for k in q.trees_at(i):   # yiqilganlari ham: to'nkasi chiziladi
				var p := q.tree_pos(i, k)
				list.append(_static(p.x, p.y, _tree_key(q, lk.pre, i, k), i, k))
			match q.terrain[i]:
				U.Ter.ROCK:
					for k in 2:
						var sc := U.jround((0.9 + U.hash2(x, y, 60 + k) * 0.5) * 4)
						list.append(_static((x + 0.3 + U.hash2(x, y, 30 + k) * 0.5) * T, (y + 0.3 + U.hash2(x, y, 40 + k) * 0.5) * T, lk.rocks + "rock|%d|%d" % [int(U.hash2(x, y, 50 + k) * 6), sc], i))
				U.Ter.WATER: wet.append((x + y) * q.ore.size() + i)
	list.sort_custom(func(a: Item, b: Item) -> bool: return a.d < b.d)
	var sy := PackedFloat32Array()
	for it in list: sy.append(it.d / 2)
	wet.sort()
	var water := PackedInt32Array()
	var wy := PackedInt32Array()
	for k in wet:
		var i := k % q.ore.size()
		water.append(i)
		wy.append(i % q.W + i / q.W)
	return {of = q, fog = _dark(q), statics = list, static_y = sy, water = water, water_y = wy}

static func _tree_key(q: Sim, pre: String, i: int, k: int) -> String:
	var x := i % q.W
	var y := i / q.W
	var v := int(U.hash2(x, y, 80 + k) * 6)
	if pre == "d": v = (v % 2) * 3 if q.water_near(x, y, 4) else [1, 2, 4, 5][v % 4]   # cho'l: palma faqat suv yonida
	return pre + "tree|%d|%d" % [v, U.jround((0.75 + U.hash2(x, y, 85 + k) * 0.45) * 8)]

static func _static(x: float, y: float, key: String, tile: int, tree := -1) -> Item:
	var it := Item.new()
	it.d = x + y
	it.pos = U.to_screen(x, y).round()
	it.tile = tile
	it.tree = tree
	it.key = key
	return it

var clk := 0.0        # ko'rinish soati: S.time kabi, lekin qadamlar orasida ham silliq yuradi
var _shown := {}      # birlik id -> [oraliq nuqta, ekrandagi joyi (dunyo), oxirgi vaqti, turibdimi]
const EASE := 0.035   # soniya: birlik ko'rinishda tezligini shu vaqt atrofida oladi va yo'qotadi (qoidalarga ta'sir qilmaydi)

## Ekrandagi joy haqiqiysiga ikki bosqichda silliq ergashadi: yurish, to'xtash, burchak va turtilishlar keskin ko'rinmaydi
func _glide(e: Ent) -> void:
	var to := U.to_world(_raw_pos(e))
	var h: Array = _shown.get(e.id, [])
	var dt: float = clk - h[2] if h else 0.0
	if h.is_empty() or dt < 0 or dt > 0.3 or to.distance_squared_to(h[1]) > 4096:
		_shown[e.id] = [to, to, clk, true]
		return
	if dt == 0: return
	h[2] = clk
	var k := dt / EASE
	var q := exp(-k)
	var a: Vector2 = h[0] - to
	var b: Vector2 = h[1] - to
	h[0] = to + a * q
	h[1] = to + (b + a * k) * q
	h[3] = to.distance_squared_to(h[1]) < 0.06 and to.distance_squared_to(h[0]) < 0.06
	if h[3]:
		h[0] = to
		h[1] = to

func ent_pos(e: Ent) -> Vector2:
	var h: Array = _shown.get(e.id, [])
	return U.to_screen(h[1].x, h[1].y) if h else _raw_pos(e)

## Birlikning qadamlar orasidagi aniq joyi
var _calm_it := {}   # bino id -> Item
var _calm_ok := {}   # ko'rinish -> minorasi, aylanuvchi qismi va quvvat bosqichi yo'qmi
func _calm_kind(e: Ent) -> bool:
	if e.kind == "wall": return true
	var k := Sprites.look(e)
	if not _calm_ok.has(k): _calm_ok[k] = Sprites.models.has(k) and Sprites.models[k].turret == null and Sprites.models[k].part == null and not e.def.has("superweapon")
	return _calm_ok[k]

## Tinch binoning ko'rinishini belgilaydigan hamma narsa: shikasti, egasi, chirog'i, devor ulanishi
func _calm_mark(e: Ent) -> int:
	var f := e.hp / e.max_hp
	return (((0 if f >= 0.5 else 1 if f >= 0.25 else 2) * 2 + int(clk * 1.6 + e.id * 0.37) % 2) * 16 + e.owner) * 65536 + (S.bld_ver & 65535 if e.kind == "wall" else 0)

func _raw_pos(e: Ent) -> Vector2:
	if not e.is_unit: return U.to_screen(e.x, e.y)
	if S.busy(): return U.to_screen(lerpf(e.lx, e.nx, alpha), lerpf(e.ly, e.ny, alpha))
	return U.to_screen(lerpf(e.lx, e.x, alpha), lerpf(e.ly, e.y, alpha))

## Har kadrda: ko'rinadigan obyektlar ro'yxati va qatlamlarni qayta chizish
func stop() -> void:
	S = null
	visible = false

func refresh(p_view: Rect2, p_alpha: float) -> void:
	if S == null: return
	view = p_view
	alpha = p_alpha
	clk = S.time + _time_lag()
	var big := view.grow_individual(150, 180, 150, 140)   # yonlari keng: ekrandan tashqaridagi obyektning uzun soyasi ham kiradi
	_air.clear()
	_yard.clear()
	_yard_e.clear()
	var dyn: Array[Item] = []
	_still = _now == Vector2(S.time, alpha)
	_now = Vector2(S.time, alpha)
	if _gaits.size() > 500: _gaits.clear()
	if _anims.size() > 500: _anims.clear()
	if _built.size() > 700: _built.clear()
	if _calm_it.size() > 900: _calm_it.clear()
	if _shown.size() > 900: _shown.clear()
	var wide := big.grow(120)
	for e in S.entities:
		# avval joyi (qadamlar orasidagi siljishsiz, `wide` dan zaxira bor): ko'pchilik obyekt ekrandan tashqarida
		var p := U.to_screen(e.x, e.y)
		if not wide.has_point(p):
			if e.is_unit: _shown.erase(e.id)   # ekrandan chiqdi: eski joyi qolib ketmasin
			continue
		if e.kind == "bridge":
			if e.seen: _yard_add(e, 1 if e.hp / e.def.hp < 0.5 else 0)
			continue
		if e.is_unit:
			if not big.has_point(p):
				_shown.erase(e.id)
				continue
			if not S.visible_to_player(e): continue
			_glide(e)
			p = ent_pos(e)
			if not big.has_point(p): continue
		elif not big.has_point(p) or not S.visible_to_player(e): continue
		var it: Item = null
		if not e.is_unit:   # tinch bino (minorasi va aylanuvchi qismi yo'q): holati o'zgarmaguncha tayyori olinadi
			it = _calm_it.get(e.id)
			if it and it.e == e and it.mark == _calm_mark(e):
				if e.kind != "wall" or e.afloat: _yard_add(e, 0)
				dyn.append(it)
				continue
		it = Item.new()
		it.e = e
		it.d = e.x + e.y
		it.pos = p.round() if not e.is_unit or _shown[e.id][3] else p
		if e.is_unit:
			_unit_parts(it)
			if not e.infantry and not e.naval and not e.is_air() and e.kind != "arty": _track(e)   # arty oyoqda yuradi
		else:
			_building_parts(it)
			if e.built >= 1 and _calm_kind(e):
				it.mark = _calm_mark(e)
				_calm_it[e.id] = it
			if e.kind != "wall" or e.afloat: _yard_add(e, 0)
		if e.is_air() and (not e.landed or _gaits.has(e.id) and _gaits[e.id][7] > LOW): _air.append(it)
		else:
			# qo'ngan samolyot aerodrom ustida turadi: orqa maydonchadagisi ham binodan keyin chiziladi
			var base := S.get_ent(e.home) if e.is_air() and e.home else null
			if base and absf(base.x - e.x) < 60 and absf(base.y - e.y) < 45: it.d = base.x + base.y + 1 + (it.d - base.x - base.y) * 0.01
			dyn.append(it)
	_join_tracks()
	var by_d := func(a: Item, b: Item) -> bool: return a.d < b.d
	dyn.sort_custom(by_d)
	_air.sort_custom(by_d)
	_ground = dyn
	_pick_near(big)
	_spread()
	_ore.clear()
	var ov := view.grow(40)
	_add_ore()
	var n2 := S.ore.size()
	for j in range(_ore_keys.bsearch((int(ov.position.y * 2 / T) - 2) * n2), _ore_keys.bsearch((int(ov.end.y * 2 / T) + 2) * n2)):
		var i := _ore_keys[j] % n2
		if S.ore[i] <= 0 or not S.explored[i]: continue
		var p := U.to_screen((i % S.W) * T + T / 2.0, (i / S.W) * T + T / 2.0)
		if not ov.has_point(p): continue
		var lv := mini(5, 1 + S.ore[i] / 90)
		var o: Array = _ore_got.get(i, [])
		if o.is_empty() or o[2] != lv:
			o = [Sprites.pair(_ore_key(i)), p.round(), lv]
			_ore_got[i] = o
		_ore.append(o)
	_update_fog()
	if _yard != _yard_was:
		_yard_was = _yard.duplicate()
		_lay_yard()
	for n: Node2D in [_shadows, _upper, _fx, _over]: n.queue_redraw()
	# og'ir jangda yerdagi va nurli qatlam navbat bilan, kadr oralab yangilanadi (tanlov doirasi birlikdan qolmasin)
	_turn = not _turn
	if ease_ == 0 or _turn or not selected.is_empty(): _decals.queue_redraw()
	if ease_ == 0 or not _turn: _glow.queue_redraw()

## Obyektlar qatlami ekran bo'ylab yupqa bo'laklarga (BAND) bo'lingan: har biri alohida tugun, chuqurlik tartibida.
## Faqat jonli obyekt turgan (yoki hozirgina ketgan) bo'laklar qayta chiziladi, qolgan daraxt va qoyalar videokartada tayyor turadi.
const BAND := 24.0   # x + y bo'yicha qalinligi
var _bands: Array[Node2D] = []
var _band_still: Array[Array] = []   # bo'lakdagi daraxt va qoyalar
var _band_live: Array[Array] = []    # shu kadrdagi jonli obyektlar
var _band_used := PackedInt32Array()
var _band0 := 0
var _yard := PackedInt64Array()      # ko'prik va bino yonidagi yer: shu ro'yxat o'zgarsagina qayta chiziladi
var _yard_was := PackedInt64Array()
var _yard_e: Array[Ent] = []

func _band_of(d: float) -> int:
	return clampi(floori(d / BAND) - _band0, 0, _bands.size() - 1)

func _spread() -> void:
	var was := _band_used
	_band_used = PackedInt32Array()
	for k in was: _band_live[k].clear()
	for it in _ground:
		var k := _band_of(it.d)
		if _band_live[k].is_empty(): _band_used.append(k)
		_band_live[k].append(it)
	for k in was: _bands[k].queue_redraw()
	for k in _band_used: _bands[k].queue_redraw()

func _fill_bands() -> void:
	var from := floori(_near_r.position.y * 2 / BAND) - 1
	var need := ceili(_near_r.size.y * 2 / BAND) + 3
	while _bands.size() < need:
		var n := Node2D.new()
		n.use_parent_material = true
		n.draw.connect(func() -> void: _draw_band(_bands.find(n)))
		_objects.add_child(n)
		_bands.append(n)
		_band_still.append([])
		_band_live.append([])
	# kamera yuqori-pastga siljidi: ekrandan chiqqan bo'laklar narigi chetga o'tadi, qolganlari chizilganicha joyida qoladi
	var by := from - _band0
	if absi(by) < _bands.size():
		for i in absi(by):
			if by > 0:
				_objects.move_child(_bands[0], _objects.get_child_count() - 1)
				_bands.push_back(_bands.pop_front())
				_band_still.push_back(_band_still.pop_front())
				_band_live.push_back(_band_live.pop_front())
			else:
				_objects.move_child(_bands[-1], 0)
				_bands.push_front(_bands.pop_back())
				_band_still.push_front(_band_still.pop_back())
				_band_live.push_front(_band_live.pop_back())
		var used := PackedInt32Array()
		for k in _band_used: used.append(posmod(k - by, _bands.size()))
		_band_used = used
	_band0 = from
	_band_new.clear()
	for i in _bands.size(): _band_new.append([])
	for s in _near: _band_new[_band_of(s.d)].append(s)

func _draw_band(k: int) -> void:
	if S == null: return
	var live := _band_live[k]
	var i := 0
	for s: Item in _band_still[k]:
		while i < live.size() and live[i].d <= s.d:
			_draw_item(_bands[k], live[i])
			i += 1
		_blit(_bands[k], s.parts[0][0], s.pos)
	while i < live.size():
		_draw_item(_bands[k], live[i])
		i += 1

func _draw_still_shadows() -> void:
	if S == null: return
	for s in _near: if s.parts[0][1]: _blit(_still_shadows, s.parts[0][1], s.pos)

## Yangi paydo bo'lgan ruda kataklari ro'yxatga o'z joyiga qo'shiladi (ro'yxat ekranda yuqoridan pastga saralangan)
func _add_ore() -> void:
	var n := S.ore_seen.size()
	if n == _ore_keys.size(): return
	var fresh: Array = S.ore_seen.keys().slice(_ore_keys.size())
	for i: int in fresh:
		var k := (i % S.W + i / S.W) * S.ore.size() + i
		if fresh.size() > 50: _ore_keys.append(k)
		else: _ore_keys.insert(_ore_keys.bsearch(k), k)
	if fresh.size() > 50: _ore_keys.sort()

## Ekran atrofidagi daraxt, qoya va suv kataklari: faqat kamera siljiganda yoki ko'rinish yangilanganda qayta tanlanadi
var _picked := false   # shu kadrda daraxtlar qayta tanlandi: tuman keyingi kadrga qoladi
func _pick_near(big: Rect2) -> void:
	_picked = false
	var out := not _near_r.encloses(big)   # tayyor sohadan chiqib ketdi (sakrash, birinchi kadr): kutib bo'lmaydi
	if _job == 0 or out and not _job_r.encloses(big):
		var fresh := _near_wood != S.wood_ver or _near_ver != S.vis_ver and _near_exp != S.explored
		_near_ver = S.vis_ver
		if not fresh and _near_r.encloses(big.grow(NEAR_EDGE)): return
		_job_r = _near_r if _near_r.encloses(big.grow(NEAR_EDGE)) else big.grow(NEAR)
		_near_exp = S.explored.duplicate()   # yangi joy ochilmagan bo'lsa ro'yxat ham o'zgarmaydi
		_near_wood = S.wood_ver
		_job = 1
		_job_i = _static_y.bsearch(_job_r.position.y - 2)
		_job_n = _static_y.bsearch(_job_r.end.y + 2)
		_job_still = []
		_job_stumps.clear()
		_job_water.clear()
	_picked = out   # og'ir (birdaniga) tanlov bo'lsa tuman keyingi kadrga qoladi
	var until := Time.get_ticks_usec() + room
	while _job and (out or Time.get_ticks_usec() < until):
		_near_step(out)
		if _job == 3 and not out: break   # bo'laklarni chizishning o'zi ham vaqt oladi: kadrda bittadan ulush

## Yaqin atrof ro'yxatini yangilashning bitta bo'lagi: daraxt va qoyalar, suv, so'ng chizish bo'laklari
func _near_step(all: bool) -> void:
	if _job == 1:
		var stop := mini(_job_i + 60, _job_n)
		while _job_i < stop:
			var s := _statics[_job_i]
			_job_i += 1
			if not _job_r.has_point(s.pos) or not _near_exp[s.tile]: continue
			if s.tree < 0 or S.tree_up(s.tile, s.tree): _job_still.append(s)
			elif not S.bld[s.tile]: _job_stumps.append(s.pos)
		if _job_i >= _job_n:
			_job = 2
			_job_i = _water_y.bsearch(int(_job_r.position.y * 2 / T) - 1)
			_job_n = _water_y.bsearch(int(_job_r.end.y * 2 / T) + 2)
	elif _job == 2:
		var stop := mini(_job_i + 120, _job_n)
		while _job_i < stop:
			var i := _water[_job_i]
			_job_i += 1
			if _near_exp[i] and _job_r.has_point(U.to_screen(i % S.W * T, i / S.W * T)): _job_water.append(i)
		if _job_i >= _job_n:
			_job = 3
			_job_i = 0
			_near = _job_still
			_near_r = _job_r
			_stumps = _job_stumps.duplicate()
			_near_water = _job_water.duplicate()
			_fill_bands()
	else:
		# ekrandagi qismi eskisida ham, yangisida ham bir xil: bo'laklar navbat bilan yangilansa ham ko'zga ko'rinmaydi
		var left := 5
		while _job_i < _bands.size() and (all or left > 0):
			if _band_still[_job_i] != _band_new[_job_i]:
				_band_still[_job_i] = _band_new[_job_i]
				_bands[_job_i].queue_redraw()
				left -= 1
			_job_i += 1
		if _job_i >= _bands.size() and (all or left == 5):   # soyalar o'z kadrida
			_still_shadows.queue_redraw()
			_job = 0

const TRACK_LIFE := 14.0
const TRACK_MAX := 900

## Texnika har 7 pikselda ikki g'ildirak izini qoldiradi
func _track(e: Ent) -> void:
	if quality == 0: return
	var p := Vector2(e.x, e.y)
	var side := Vector2.from_angle(e.dir + PI / 2) * e.radius * 0.55
	var l := U.to_screen(p.x + side.x, p.y + side.y)
	var r := U.to_screen(p.x - side.x, p.y - side.y)
	var old: Array = _track_at.get(e.id, [])
	if not old.is_empty() and old[0].distance_squared_to(p) < 49: return
	_track_at[e.id] = [p, l, r]
	# ko'rinmay qolgan bo'lsa yoki ko'prikda iz uzilib qoladi
	if old.is_empty() or old[0].distance_squared_to(p) > 1200: return
	var i := S.tile_of(p.x, p.y)
	if i < 0 or i >= S.terrain.size() or S.terrain[i] == U.Ter.WATER: return
	_tracks.append([S.time, old[1], l, old[2], r])
	if _tracks.size() > TRACK_MAX: _tracks = _tracks.slice(TRACK_MAX / 5)

## Izlar yoshi bo'yicha uch guruhga (yangi, o'rta, xira) yig'iladi: har guruh bitta chizish buyrug'i
func _join_tracks() -> void:
	if Time.get_ticks_msec() - _track_t < 200: return
	_track_t = Time.get_ticks_msec()
	while not _tracks.is_empty() and S.time - _tracks[0][0] > TRACK_LIFE: _tracks.pop_front()
	for l in _track_lines: l.clear()
	for q in _tracks: _track_lines[clampi(int((S.time - q[0]) / TRACK_LIFE * 3), 0, 2)].append_array(PackedVector2Array([q[1], q[2], q[3], q[4]]))
	if _track_at.size() > 600: _track_at.clear()

func _update_fog() -> void:
	var k := clampf((Time.get_ticks_msec() - _fog_t) / 200.0, 0, 1)
	_fog_mat.set_shader_parameter("k", k)
	# oldingi o'tish tugamaguncha yangisi boshlanmaydi: chet sakrab ketmasin (tez o'yinda ham)
	if _fog_ver == S.vis_ver or (_fog_ver >= 0 and (k < 1 or _picked)): return
	_fog_ver = S.vis_ver
	var fw := S.W + 4
	var vis := S.vis[0]
	var expl := S.explored
	var first := _fog_d.is_empty()
	if first:
		if _fog_got.is_empty(): _fog_got = _dark(S)
		_fog_d = _fog_got[0].duplicate()
		_fog_rim = _fog_got[1]
	# avval butun qator, keyin 16 katakli bo'laklar oldingi holat bilan solishtiriladi (slice va == tez)
	for y in S.H:
		var a := y * S.W
		if not first and vis.slice(a, a + S.W) == _fog_vis.slice(a, a + S.W) and expl.slice(a, a + S.W) == _fog_exp.slice(a, a + S.W): continue
		for x0 in range(0, S.W, 16):
			var p := a + x0
			var q := a + mini(x0 + 16, S.W)
			if not first and vis.slice(p, q) == _fog_vis.slice(p, q) and expl.slice(p, q) == _fog_exp.slice(p, q): continue
			var o := ((y + 2) * fw + 2 + x0) * 2 + 1
			for i in range(p, q):
				_fog_d[o] = 0 if vis[i] or S.terrain[i] == 5 else 120 if expl[i] else 255
				o += 2
	if not first and vis == _fog_vis and expl == _fog_exp: return
	_fog_vis = vis.duplicate()
	_fog_exp = expl.duplicate()
	for i in range(0, _fog_rim.size(), 2): _fog_d[_fog_rim[i]] = _fog_d[_fog_rim[i + 1]]
	var im := Image.create_from_data(fw, S.H + 4, false, Image.FORMAT_LA8, _fog_d)
	if fog_tex: fog_tex.update(im)
	else:
		fog_tex = ImageTexture.create_from_image(im)
		_fog_buffers(im.get_size())
	# navbat bilan ikki tekstura: yangi holat bo'sh turganiga chiziladi, ekrandagisi eskisi bo'lib qoladi
	_fog_i = 1 - _fog_i
	_fog_vp[_fog_i].render_target_update_mode = SubViewport.UPDATE_ONCE
	_fog_mat.set_shader_parameter("cur", _fog_vp[_fog_i].get_texture())
	_fog_mat.set_shader_parameter("prev", _fog_vp[_fog_i if first else 1 - _fog_i].get_texture())
	if not first:
		_fog_t = Time.get_ticks_msec()
		_fog_mat.set_shader_parameter("k", 0.0)

const FOG_K := 4   # silliq tumanda katakka to'g'ri keladigan nuqtalar

func _fog_buffers(sz: Vector2i) -> void:
	for v in _fog_vp: v.queue_free()
	_fog_vp.clear()
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/fog.gdshader")
	mat.set_shader_parameter("cur", fog_tex)
	for n in 2:
		var v := SubViewport.new()
		v.size = sz * FOG_K
		v.disable_3d = true
		v.render_target_update_mode = SubViewport.UPDATE_DISABLED
		var r := ColorRect.new()
		r.size = v.size
		r.material = mat
		v.add_child(r)
		add_child(v)
		_fog_vp.append(v)
	# fog_tex ning o'zi qo'yilmasin: sprite teksturasi sifatida silliqlanmay o'qiladi va chet miltillaydi
	_fog.texture = ImageTexture.create_from_image(Image.create_empty(sz.x, sz.y, false, Image.FORMAT_L8))   # faqat o'lchami kerak
	_fog.transform = Transform2D(Vector2(T, T / 2.0), Vector2(-T, T / 2.0), Vector2(0, -2 * T))

## Xarita chetidan tashqaridagi 3 qator katak eng yaqin haqiqiy katak tumanini oladi.
## Aks holda silliqlash tashqaridagi qiymatni ichkariga yoyadi: ochilmagan chet ko'rinib qoladi yoki ochilgani qorayadi.
## Hech narsa ochilmagan tuman rasmi va xarita chetidagi kataklar
static func _dark(q: Sim) -> Array:
	var d := PackedByteArray()
	d.resize((q.W + 4) * (q.H + 4) * 2)
	for i in range(1, d.size(), 2): d[i] = 255
	return [d, _rim(q, q.W + 4, q.H + 4)]

static func _rim(S: Sim, fw: int, fh: int) -> PackedInt32Array:
	var src := PackedInt32Array()
	src.resize(fw * fh)
	src.fill(-1)
	var edge: Array[int] = []
	for y in S.H:
		for x in S.W:
			if S.terrain[y * S.W + x] == 5: continue
			var c := (y + 2) * fw + x + 2
			src[c] = c
			edge.append(c)
	var out := PackedInt32Array()
	for step in 3:
		var next: Array[int] = []
		for c in edge:
			for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var x := c % fw + d.x
				var y := c / fw + d.y
				if x < 0 or y < 0 or x >= fw or y >= fh or src[y * fw + x] >= 0: continue
				src[y * fw + x] = src[c]
				next.append(y * fw + x)
				out.append_array([(y * fw + x) * 2 + 1, src[c] * 2 + 1])
		edge = next
	return out

func _part(it: Item, key: String, pos: Vector2, a := 1.0) -> void:
	_put(it, Sprites.pair(key), pos, a)

func _put(it: Item, p: Array, pos: Vector2, a := 1.0) -> void:
	it.parts.append([p[0], p[1], pos, a])

## Birlikning ekranda ko'rsatilgan harakati (kadrlar vaqtdan emas, shundan olinadi):
## [joyi, bosgan masofasi, tezligi, yo'nalishi, vaqti, burilish tezligi, og'ish kadri, balandligi, minora yo'nalishi, og'ishi, og'ish nishoni]
func _gait(e: Ent) -> Array:
	var at := U.to_world(ent_pos(e))
	var t := Time.get_ticks_usec() / 1e6
	var g: Array = _gaits.get(e.id, [])
	if g.is_empty() or t - g[4] > 0.5 or at.distance_squared_to(g[0]) > 900:
		g = [at, float(e.id * 7 % 40), 0.0, e.dir, t, 0.0, 0, e.alt(), e.tdir, Vector2.ZERO, 0]
		_gaits[e.id] = g
	var dt: float = t - g[4]
	if not _still and dt > 0:
		var d: Vector2 = at - g[0]
		var was: float = g[3]
		g[3] = U.turn(was, e.dir, 14 * dt) if e.infantry else lerp_angle(was, e.dir, 1 - exp(-dt * 20))
		g[8] = lerp_angle(g[8], e.tdir, 1 - exp(-dt * 24))
		var turn := U.ang_diff(was, g[3])
		var go := d.dot(Vector2.from_angle(g[3]))   # orqaga surilsa, oyoq ham orqaga yuradi
		if not e.infantry and go >= 0: go = maxf(go, absf(turn) * e.radius * 0.6)   # joyida burilganda ham zanjir aylanadi
		g[1] += go
		g[2] = lerpf(g[2], d.length() / dt, 1 - exp(-dt * 14))
		g[0] = at
		g[5] = lerpf(g[5], turn / dt, 1 - exp(-dt * 10))
		g[7] = move_toward(g[7], e.alt(), 90 * dt)
		if not e.infantry and Sprites.models[Sprites.look(e)].has("tilts"):
			# og'ish silliq o'zgaradi, eng yaqin kadri chiziladi
			var tilts: Array = Sprites.models[Sprites.look(e)].tilts
			g[10] = _tilt(e, g)
			g[9] = (g[9] as Vector2).lerp(Vector2(tilts[g[10]][0], tilts[g[10]][1]), 1 - exp(-dt * 11))
			var near := INF
			for i in tilts.size():
				var far: float = g[9].distance_squared_to(Vector2(tilts[i][0], tilts[i][1])) * (0.8 if i == g[6] else 1.0)
				if far < near:
					near = far
					g[6] = i
	g[4] = t
	return g

## Og'ish kadri: 1 — o'ngga, 2 — chapga burilish; havoda 3 — oldinga uchish; kemada 3 va 4 — to'lqinda tumshug'i past va baland
func _tilt(e: Ent, g: Array) -> int:
	if g[2] > (10.0 if e.naval else 20.0) and absf(g[5]) > (0.35 if g[10] == 1 or g[10] == 2 else 0.8): return 1 if g[5] > 0 else 2
	if e.naval:
		var w := sin(g[1] / 9.0) if g[2] > 10 else 0.0
		return 3 if w < -0.5 else 4 if w > 0.5 else 0
	return 3 if g[2] > 40 and Sprites.models[Sprites.look(e)].tilts[3][1] == 0 else 0

## [yurish siklining qismi yoki -1 (oyoqli birlik turibdi), yo'nalish]; to'silib qolgan birlik joyida yugurmaydi
func _walk(e: Ent) -> Array:
	var g := _gait(e)
	var m: Dictionary = Sprites.models[Sprites.look(e)]
	# zanjir va g'ildirak to'xtagan holatida qoladi, oyoqli birlik esa tik turadi
	var stand: bool = g[2] <= 6 and (e.infantry or m.legs > 0)
	return [fposmod(g[1] / m.stride, 1.0) if m.stride > 0 and not stand else -1.0, g[3]]

const LOW := 6.0   # shundan pastda samolyot yerda turgan sprite bilan chiziladi

func _unit_parts(it: Item) -> void:
	var e := it.e
	if e.naval: it.pos.y += sin(clk * 2 + e.id) * 0.8
	var al := 0.4 if e.cloaked else 1.0
	if e.infantry:
		if e.is_air(): it.pos.y += sin(clk * 3 + e.id) * 1.2
		var w := _walk(e)
		_put(it, Sprites.unit_pair(e, clk, w[0], w[1]), it.pos, al)
		return
	var m: Dictionary = Sprites.models[Sprites.look(e)]
	var pos := it.pos
	var lean := Vector2.ZERO
	if m.has("tilts"):
		var g := _gait(e)
		var low: bool = e.is_air() and g[7] <= LOW
		if e.is_air(): pos.y += (3.0 if low else e.def.get("hover", 40.0)) - g[7]   # uchish va qo'nishda silliq ko'tariladi, tushadi
		_put(it, Sprites.unit_pair(e, clk, -1.0, g[3], g[6], low), pos, al)
		if pos != it.pos: it.parts[0].append(it.pos + Sprites.fall(it.pos.y - pos.y))   # soyasi ham birlikka yaqinlashadi (yorug'lik yo'nalishi bo'yicha)
		if not low: lean = Vector2(m.tilts[g[6]][0], m.tilts[g[6]][1])
		if m.has("wake"): _wake(e, g, m.wake)
	else:
		var w := _walk(e)
		_put(it, Sprites.unit_pair(e, clk, w[0], w[1]), pos, al)
	var pv: Variant = m.turret
	var seen: Array = _gaits[e.id]
	var turn := Sprites.qdir(seen[3]) / 32.0 * TAU
	if pv != null:
		var o := Vector2(pv[0], pv[1]).rotated(turn) + _recoil(e, seen[8])
		_put(it, Sprites.turret_pair(Sprites.look(e), DB.team_id(e.owner), Sprites.qdir(seen[8])), pos + U.to_screen(o.x, o.y, lean.dot(Vector2(pv[0], pv[1]))).round(), al)
	var k := 0
	for r: Array in m.get("rotors", []):
		var o := Vector2(r[0], r[1]).rotated(turn)
		_put(it, Sprites.rotor_pair(posmod(int(clk * 30) + e.id + k, 4)), pos + U.to_screen(o.x, o.y, lean.dot(Vector2(r[0], r[1]))).round(), 0.7)
		k += 1

const WAKE_LIFE := 2.6
var _wakes := {}   # kema id -> [[vaqt, joyi, yon yo'nalishi, eni, kuchi], ...]

## Kema ortidagi iz: faqat ko'rinish, har 6 pikselda bitta nuqta
func _wake(e: Ent, g: Array, size: Array) -> void:
	var l: Array = _wakes.get_or_add(e.id, [])
	if g[2] < 8: return
	var f := Vector2.from_angle(e.dir)
	var at: Vector2 = g[0] - f * size[0] * 0.8
	if l.is_empty() or l[-1][1].distance_squared_to(at) >= 36: l.append([S.time, at, f.orthogonal(), size[1], clampf(g[2] / e.def.speed, 0, 1) * (0.35 if e.cloaked else 1.0)])

func _on_water(p: Vector2) -> bool:
	var x := floori(p.x / T)
	var y := floori(p.y / T)
	return x >= 0 and y >= 0 and x < S.W and y < S.H and S.terrain[y * S.W + x] == U.Ter.WATER

func _draw_wakes(n: Node2D) -> void:
	var pts := PackedVector2Array()
	var cols := PackedColorArray()
	var mid := PackedVector2Array()
	var mid_cols := PackedColorArray()
	var foam := Color(look.foam)
	for id: int in _wakes.keys():
		var l: Array = _wakes[id]
		while not l.is_empty() and (S.time - l[0][0] > WAKE_LIFE or l[0][0] > S.time): l.pop_front()
		if l.is_empty():
			_wakes.erase(id)
			continue
		for i in range(1, l.size()):
			var a: Array = l[i - 1]
			var b: Array = l[i]
			if a[1].distance_squared_to(b[1]) > 900: continue
			var age := maxf(0, clk - a[0])
			var young := maxf(0, clk - b[0])
			var c := Color(foam, 0.6 * (1 - age / WAKE_LIFE) * b[4])
			for s: float in [-1, 1]:   # ikki yonga yoyiladigan to'lqin
				var p: Vector2 = a[1] + a[2] * s * (a[3] * 0.6 + age * 6)
				var q: Vector2 = b[1] + b[2] * s * (b[3] * 0.6 + young * 6)
				if not _on_water(p) or not _on_water(q): continue
				pts.append_array([U.to_screen(p.x, p.y), U.to_screen(q.x, q.y)])
				cols.append(c)
			if age < 1.1:   # vint ortidagi ko'pik
				mid.append_array([U.to_screen(a[1].x, a[1].y), U.to_screen(b[1].x, b[1].y)])
				mid_cols.append(Color(foam, 0.5 * (1 - age / 1.1) * b[4]))
	# tumshuqdagi to'lqin
	for it in _ground:
		if it.e == null or not it.e.naval or not it.e.is_unit: continue
		var g: Array = _gaits.get(it.e.id, [])
		if g.is_empty() or g[2] < 8: continue
		var size: Array = Sprites.models[Sprites.look(it.e)].wake
		var f := Vector2.from_angle(it.e.dir)
		var tip: Vector2 = g[0] + f * (size[0] + 1.5)
		var k: float = clampf(g[2] / it.e.def.speed, 0, 1) * (0.35 if it.e.cloaked else 1.0)
		for s: float in [-1, 1]:
			var q: Vector2 = g[0] + f * size[0] * (0.25 + 0.12 * sin(g[1] / 5.0)) + f.orthogonal() * s * (size[1] + 2.5)
			if not _on_water(tip) or not _on_water(q): continue
			pts.append_array([U.to_screen(tip.x, tip.y), U.to_screen(q.x, q.y)])
			cols.append(Color(foam, 0.75 * k))
	if not mid.is_empty(): n.draw_multiline_colors(mid, mid_cols, 4)
	if not pts.is_empty(): n.draw_multiline_colors(pts, cols, 1.5)

## Dvigatel alangasi: uzunligi tezlikka qarab, sal titraydi
func _draw_flames() -> void:
	for it in _air:
		var m: Dictionary = Sprites.models[Sprites.look(it.e)]
		if not m.has("jets"): continue
		var g: Array = _gaits.get(it.e.id, [])
		if g.is_empty() or g[7] <= LOW: continue
		var turn := Sprites.qdir(g[3]) / 32.0 * TAU
		var back := Vector2.from_angle(turn + PI)
		var k: float = clampf(g[2] / it.e.def.speed, 0, 1)
		for j: Array in m.jets:
			var o := Vector2(j[0], j[1]).rotated(turn)
			var p := it.pos + U.to_screen(o.x, o.y, g[7] + j[2] + m.tilts[g[6]][0] * j[0] + m.tilts[g[6]][1] * j[1])
			var l := (2 + 9 * k) * (0.8 + 0.2 * sin(clk * 50 + j[1]))
			var tail := back * l
			_glow.draw_line(p, p + U.to_screen(tail.x, tail.y), Color(1, 0.5, 0.18, 0.55), 3)
			_glow.draw_line(p, p + U.to_screen(tail.x, tail.y) * 0.5, Color(1, 0.85, 0.6, 0.8), 1.5)

static var _tops := {}
## HP chizig'i balandligi tur bo'yicha o'zgarmas: qadam kadrlari bilan sakramasin
func _unit_top(e: Ent) -> float:
	var key := Sprites.look(e) + ("|" if e.landed else "")
	if not _tops.has(key): _tops[key] = Sprites.pair(Sprites.unit_key(e, 0.0, -1.0, 0.0))[0].off.y
	return _tops[key]

## Otganda minora keskin orqaga tepiladi, so'ng silliq joyiga qaytadi; og'ir qurolniki kuchliroq
func _recoil(e: Ent, dir := e.tdir) -> Vector2:
	if e.weapon.is_empty(): return Vector2.ZERO
	var k := maxf(clk - e.fired_t, 0) / clampf(e.weapon.rate * 0.6, 0.12, 0.45) if e.fired_t <= S.time else 1.0
	if k >= 1: return Vector2.ZERO
	return Vector2(-clampf(0.8 + e.weapon.rate * 0.9, 1.0, 3.5) * (1 - k) * (1 - k), 0).rotated(dir)

var _anims := {}   # bino id -> [minoraning ko'rsatilgan yo'nalishi, aylanuvchi qism kadri, vaqti]
const SPIN := {radar = 11.0, airfield = 11.0, superradar = 8.0, barracks = 20.0, derrick = 14.0, watchtower = 7.0}   # soniyasiga kadr (32 tasi bir aylanish)

## O'zimizniki energiyasiz qolsa to'xtaydi; raqibniki bu bilan oshkor qilinmaydi (chiroqlar kabi)
func _idle(e: Ent) -> bool:
	return e.owner == 0 and e.def.power < 0 and S.players[0].low_power

func _anim(e: Ent) -> Array:
	var t := Time.get_ticks_usec() / 1e6
	var a: Array = _anims.get(e.id, [])
	if a.is_empty():
		a = [e.tdir, float(e.id * 5 % 32), t]
		_anims[e.id] = a
	var dt := minf(t - a[2], 0.1)
	a[2] = t
	if _still or dt <= 0: return a
	var want := e.tdir
	# nishon yo'q: minora atrofni kuzatib, sekin u yoq-bu yoqqa buriladi
	if not e.weapon.is_empty() and e.target == 0 and S.time - e.fired_t > 3 and not _idle(e): want += sin(clk * 0.45 + e.id * 1.7) * 0.75
	a[0] = U.turn(a[0], want, (7.0 if e.target else 1.2 if not e.weapon.is_empty() else 3.0) * dt)
	if (e.kind == "barracks" or not _idle(e)) and not (e.kind == "derrick" and e.owner == 2): a[1] = fposmod(a[1] + SPIN.get(e.kind, 10.0) * dt, 32)   # egasiz neft minorasi ishlamaydi
	return a

## Stvol uchi: [dunyodagi joyi, balandligi, yo'nalishi]; bo'sh — modelda minora yo'q
func _muzzle(id: int) -> Array:
	var e: Ent = S.by_id.get(id)
	if e == null or not Sprites.models.has(e.kind): return []
	var m: Dictionary = Sprites.models[Sprites.look(e)]
	if not m.has("muzzle"): return []
	var dir: float = _gaits[id][8] if e.is_unit and _gaits.has(id) else e.tdir if e.is_unit else _anims[id][0] if _anims.has(id) else e.tdir
	var o := Vector2(m.turret[0], m.turret[1])
	if e.is_unit: o = o.rotated(_gaits[id][3] if _gaits.has(id) else e.dir)
	return [U.to_world(ent_pos(e)) + o + Vector2.from_angle(dir) * m.muzzle[0], m.turret[2] + m.muzzle[1], dir]

# Mo'rilar (tutun yoki bug'): [x, y, balandligi, kengligi]; nurlanadigan qismlar: [x, y, balandligi, radiusi, rangi]
const VENTS := {refinery = [-30, -30, 47, 1.0], geotherm = [-13, -12, 36, 1.8], factory = [0, -18, 46, 1.2],
	refinery_l = [33, -34, 60, 1.1], factory_l = [33, -36, 54, 1.3], power_l = [-17, -19, 51, 0.9]}
const ORBS := {tech_l = [0, 0, 40, 20, Color(1, 0.65, 0.25)], tech = [-2, -2, 26, 24, Color(0.35, 0.85, 1)], forcegen = [0, 0, 21, 16, Color(0.4, 0.9, 1)], vortex = [0, 0, 23, 13, Color(1, 0.5, 0.2)], orbital = [0, 0, 50, 12, Color(0.6, 0.6, 1)]}

## Qurilayotgan binoda chang va payvand uchqunlari, ishlayotganida mo'ri tutuni. Holatsiz: hammasi vaqtdan hisoblanadi
func _draw_works() -> void:
	for it in _ground:
		var e := it.e
		if e == null or e.is_unit or e.kind == "wall": continue
		if e.built < 1:
			for i in 5:
				var h := U.hash2(e.id, i, 31)
				var k := fmod(clk * 1.3 + h, 1)
				var at := Vector2(h * 2 - 1, 1 if i % 2 else -1) if i < 3 else Vector2(1 if i % 2 else -1, h * 2 - 1)
				_spr("puff", e.id + i, it.pos + U.to_screen(at.x * e.w * 15, at.y * e.h * 15, 3 + k * 9), 18 + k * 24, 0.75 * (1 - k), h * 6)
			var n := int(clk * 14) + e.id
			if n % 3 != 0:
				var p := it.pos + U.to_screen((U.hash2(n / 4, e.id, 32) - 0.5) * e.w * 24, (U.hash2(n / 4, e.id, 33) - 0.5) * e.h * 24, 6 + e.built * 24)
				_spr("flash", n, p, 13, 1, n)
				_fx.draw_rect(Rect2((p + Vector2(n % 5 - 2, n % 4)).round(), Vector2.ONE), Color(1, 0.9, 0.6))
			continue
		var look_ := Sprites.look(e)
		if not VENTS.has(look_) or _idle(e) or e.hp < e.max_hp * 0.25: continue
		# zavod faqat texnika yasalayotganda tutaydi (raqibniki ko'rsatilmaydi)
		if e.kind == "factory" and (not S.friends(e.owner, 0) or S.players[e.owner].queues.vehicle.list.is_empty()): continue
		var v: Array = VENTS[look_]
		for i in 4:
			var k := fmod(clk * 0.32 + i / 4.0 + e.id * 0.37, 1)
			_spr("puff", e.id + i, it.pos + U.to_screen(v[0], v[1], v[2] + k * 24) + Vector2(k * k * 12, 0), (11 + k * 26) * v[3], 0.8 * (1 - k) * minf(1, k * 6), e.id + i + k)

func _draw_fans(n: Node2D, it: Item) -> void:
	var e := it.e
	if e.built < 1 or not Sprites.models.has(e.kind): return
	var turn := e.id * 0.7 if _idle(e) else clk * 9 + e.id
	for f: Array in Sprites.models[Sprites.look(e)].get("fans", []):
		var c := it.pos + U.to_screen(f[0], f[1], f[2])
		for i in 2:
			var d: Vector2 = Vector2.from_angle(turn + i * PI / 2) * f[3]
			var s := U.to_screen(d.x, d.y)
			n.draw_set_transform(c, s.angle())   # chiziq emas, sprite: chaqiruvlar bo'linmasin
			n.draw_texture_rect(Sprites.sheet, Rect2(-s.length(), -0.5, s.length() * 2, 1), false, Color(0.72, 0.73, 0.74))
	n.draw_set_transform(Vector2.ZERO)

func _draw_orbs() -> void:
	for it in _ground:
		if it.e == null or it.e.is_unit or it.e.built < 1 or not ORBS.has(Sprites.look(it.e)) or _idle(it.e): continue
		var o: Array = ORBS[Sprites.look(it.e)]
		var k := 0.26 + 0.14 * sin(clk * 2.4 + it.e.id)
		if it.e.def.has("superweapon"): k *= 0.3 + 1.2 * it.e.charge / it.e.def.superweapon.charge
		var r: float = o[3]
		_glow.draw_texture_rect(_glow_tex, Rect2(it.pos + U.to_screen(o[0], o[1], o[2]) - Vector2(r, r), Vector2(r, r) * 2), false, Color(o[4], k))

## Devor bo'lagining ko'rinishi: qo'shni devor va o'z minoralariga ulanadi. plan — hali qurilmagan (chizilayotgan) kataklar.
## To'g'ri bo'lak yaxlit, har to'rtinchisida ustun; burchagi, uchi va tutashgan joyi minoracha (tools/godot-buildings.js `wall`)
func _wall_kind(tx: int, ty: int, side: int, plan := {}) -> String:
	var m := 0
	var k := 0
	for d: Vector2i in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
		var x := tx + d.x
		var y := ty + d.y
		if x >= 0 and y >= 0 and x < S.W and y < S.H:
			var o := S.get_ent(S.bld[y * S.W + x])
			if plan.has(Vector2i(x, y)) or o and (o.kind == "wall" or o.owner == side and o.def.get("defense", false) and int(o.def.w) == 1): m |= 1 << k
		k += 1
	return "wall%d%s" % [m, "p" if (m == 5 or m == 10) and posmod(ty if m == 5 else tx, 4) == 0 else ""]

var _built := {}   # bino id -> [holat izi, joyi, qismlari]: o'zgarmagan binoning qismlari qayta tuzilmaydi
func _building_parts(it: Item) -> void:
	var e := it.e
	var kind := e.kind
	var stage := 5 if e.built >= 1 else mini(4, int(e.built * 5))
	var f := e.hp / e.max_hp
	var dmg := 0 if stage < 5 or f >= 0.5 else 1 if f >= 0.25 else 2
	var ck := 0
	if stage == 5 and e.def.has("superweapon"):
		var c: float = e.charge / e.def.superweapon.charge
		ck = 2 if c > 0.99 else 1 if c > 0.5 else 0
	var a := _anim(e)
	var kick := _recoil(e, a[0])
	var fresh := stage == 5 and kick == Vector2.ZERO
	var mark := 0
	if fresh:
		var spun: bool = Sprites.models.has(kind) and Sprites.models[kind].part != null   # devorning modeli shaklidan tanlanadi
		mark = ((((((int(a[1]) if spun else 0) * 64 + Sprites.qdir(a[0])) * 4 + dmg) * 4 + ck) * 2 + int(clk * 1.6 + e.id * 0.37) % 2) * 16 + e.owner) * 65536 + (S.bld_ver & 65535 if kind == "wall" else 0)
		var was: Array = _built.get(e.id, [])
		if was and was[0] == mark and was[1] == it.pos:
			it.parts = was[2]
			return
	if kind == "house" and e.floors > 1: kind += str(e.floors)
	elif kind == "wall": kind = _wall_kind(e.tx, e.ty, e.owner)
	kind = Sprites.skin(kind, e.owner, e.side)
	_model_parts(it, kind, DB.team_id(e.owner), stage, dmg, int(clk * 1.6 + e.id * 0.37) % 2, ck, a[0], kick, int(a[1]))
	if fresh: _built[e.id] = [mark, it.pos, it.parts]
	# qurilish bosqichlari bir-biriga silliq o'tadi
	if stage < 5: _part(it, "b|%s|%d|%d|0|0|0" % [kind, DB.team_id(e.owner), stage + 1], it.pos, fmod(e.built * 5, 1))

func _model_parts(it: Item, kind: String, team: int, stage: int, dmg: int, on: int, ck: int, tdir: float, recoil: Vector2, frame: int, a := 1.0) -> void:
	_part(it, "b|%s|%d|%d|%d|%d|%d" % [kind, team, stage, dmg, on, ck], it.pos, a)
	if stage < 5: return
	var m: Dictionary = Sprites.models[kind]
	if m.turret != null:
		_part(it, "bt|%s|%d|%d" % [kind, team, Sprites.qdir(tdir)], (it.pos + U.to_screen(m.turret[0] + recoil.x, m.turret[1] + recoil.y)).round(), a)
	if m.part != null:
		_part(it, "bp|%s|%d|%d" % [kind, team, frame % 32], (it.pos + U.to_screen(m.part[0], m.part[1])).round(), a)

static func _blit(n: Node2D, s: Sprites.Spr, p: Vector2, a := 1.0, tint := 1) -> void:
	var q := p.round()
	if q.distance_squared_to(p) < 0.003: n.draw_texture_rect_region(Sprites.sheet, Rect2(q + s.off, s.src.size), s.src, Color(1 + 4 * tint, 1 + 4 * s.page, 1, a))
	# pikselning ulushiga siljigan sprite: chetidan 1 piksel keng va shaderda silliqlanadi (modulate.b + 4)
	else: n.draw_texture_rect_region(Sprites.sheet, Rect2(p + s.off - Vector2.ONE, s.src.size + Vector2(2, 2)), s.src.grow(1), Color(1 + 4 * tint, 1 + 4 * s.page, 5, a))

## Kuygan (qoraygan) sprite
static func _burnt(n: Node2D, s: Sprites.Spr, p: Vector2, a: float, owner: int) -> void:
	n.draw_texture_rect_region(Sprites.sheet, Rect2(p.round() + s.off, s.src.size), s.src, Color(0.3 + 4 * DB.tint(owner), 0.27 + 4 * s.page, 0.26, a))

func _visible_tile_pos(i: int) -> Vector2:
	return U.to_screen((i % S.W) * T + T / 2.0, (i / S.W) * T + T / 2.0).round()

func _ore_key(i: int) -> String:
	return ("rich" if S.is_rich(i) else "ore") + "|%d|%d" % [mini(5, 1 + S.ore[i] / 90), (i % S.W * 7 + i / S.W * 13) % 6]

func _draw_shadows() -> void:
	if S == null: return
	for o in _ore:
		if o[0][1]: _blit(_shadows, o[0][1], o[1])
	for w in S.wells:
		if S.explored[w] and view.grow(80).has_point(_visible_tile_pos(w)): _blit(_shadows, Sprites.pair(_well_key(w))[1], _visible_tile_pos(w))
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			for q: Array in it.parts:
				if q[1]: _blit(_shadows, q[1], q[4] if q.size() > 4 else q[2])
	for f in S.effects:   # qulayotgan samolyot soyasi: yerga yaqinlashgan sari unga qo'shiladi
		if f.type != "crash": continue
		var k := clampf((f.t + _time_lag()) / f.dur, 0, 1)
		var s: Sprites.Spr = Sprites.pair(_crash_key(f, k))[1]
		var hover: float = DB.units[f.kind].get("hover", 40.0)
		if s: _blit(_shadows, s, (U.to_screen(lerpf(f.x, f.x2, k), lerpf(f.y, f.y2, k)) + Sprites.fall(f.z * (1 - k * k) - hover)))

func _crash_key(f: Dictionary, k: float) -> String:
	return "u|%s|%d|%d|%d|0|1" % [Sprites.skin(f.kind, f.team), DB.team_id(f.team), Sprites.qdir(f.dir + k * k * 5), (int(k * 9) % 3) * int(Sprites.models[Sprites.skin(f.kind, f.team)].spin)]

func _well_key(w: int) -> String:
	return "well|%d" % ((int(clk * 8) + w) % 16)

func _draw_decals() -> void:
	if S == null: return
	var n := _decals
	var v := view.grow(40)
	for i in 3: if not _track_lines[i].is_empty(): n.draw_multiline(_track_lines[i], Color(look.track, [0.24, 0.16, 0.08][i]), 2)
	_draw_wakes(n)
	for p in _stumps:
		n.draw_rect(Rect2(p + Vector2(-3, -1), Vector2(6, 3)), Color(0, 0, 0, 0.3))
		n.draw_rect(Rect2(p + Vector2(-2, -4), Vector2(4, 5)), Color("5d4330"))
		n.draw_rect(Rect2(p + Vector2(-2, -4), Vector2(4, 2)), Color("c79a66"))
	for f in S.effects:
		if f.t < 0: continue
		if f.type == "scorch": _crater(n, f)
		elif f.type == "hulk":
			var key := "u|%s|%d|%d|0|0|1" % [Sprites.skin(DB.units[f.kind].get("hull", f.kind), f.team), DB.team_id(f.team), Sprites.qdir(f.dir)]
			if Sprites.has(key): _burnt(n, Sprites.pair(key)[0], U.to_screen(f.x, f.y).round(), clampf((f.dur - f.t) / 3, 0, 1), f.team)
		elif f.type == "corpse":
			var q := Sprites.qdir(f.dir, 16)
			_blit(n, Sprites.pair("i|%s|%d|%d|5" % [Sprites.skin(f.kind, f.team), DB.team_id(f.team), q])[0], U.to_screen(f.x, f.y).round(), clampf((f.dur - f.t) / 1.5, 0, 1), DB.tint(f.team))
	for o in _ore: _blit(n, o[0][0], o[1])
	# suv yuzasidagi yaltirashlar
	for i: int in (_near_water if ease_ < 2 else PackedInt32Array()):
		var h: PackedFloat32Array = _glints.get(i, PackedFloat32Array())
		var x := i % S.W
		var y := i / S.W
		if h.is_empty():
			h = PackedFloat32Array([U.hash2(x, y, 200), U.hash2(x, y, 210), U.hash2(x, y, 201), U.hash2(x, y, 211)])
			_glints[i] = h
		for k: int in [0, 2]:
			var ph := h[k]
			var life := fmod(clk * (0.6 + ph * 0.8) + ph * 5, 3)
			if life > 1.2: continue
			var p := U.to_screen(x * T + fmod(ph * 97 + clk * 6, T), y * T + h[k + 1] * T).round()
			if not v.has_point(p): continue
			var c := Color(look.water[1]) if life < 0.4 or life > 0.8 else Color(look.foam)
			n.draw_rect(Rect2(p, Vector2(3, 1)), c)
			n.draw_rect(Rect2(p + Vector2(1, -1), Vector2.ONE), c)
	for w in S.wells:
		if S.explored[w] and view.grow(80).has_point(_visible_tile_pos(w)): _blit(n, Sprites.pair(_well_key(w))[0], _visible_tile_pos(w))
	for id: int in selected:
		var e: Ent = S.by_id.get(id)
		if e == null or not S.visible_to_player(e): continue
		var col := SEL if e.owner == 0 else SEL_ALLY if S.friends(e.owner, 0) else SEL_ENEMY
		if e.is_unit: _ellipse(n, ent_pos(e).round(), (e.radius + 4) * 1.45, col)
		else:
			var a := U.to_screen(e.tx * T, e.ty * T)
			var b := U.to_screen((e.tx + e.w) * T, e.ty * T)
			var c := U.to_screen((e.tx + e.w) * T, (e.ty + e.h) * T)
			var d := U.to_screen(e.tx * T, (e.ty + e.h) * T)
			for s: Array in [[a, b], [b, c], [c, d], [d, a]]: n.draw_dashed_line(s[0], s[1], col, 1.0, 4.0)

var _glints := {}   # suv katagi -> yaltirashning tasodifiy sonlari
var _round := PackedVector2Array()
func _ellipse(n: Node2D, c: Vector2, rx: float, col: Color) -> void:
	if _round.is_empty(): for k in 25: _round.append(Vector2(cos(k / 24.0 * TAU), sin(k / 24.0 * TAU) / 2))
	n.draw_polyline(Transform2D(0, Vector2(rx, rx), 0, c) * _round, col, 1.0)

func _draw_item(n: Node2D, it: Item) -> void:
	var e := it.e
	var m := Color.WHITE if not e.is_unit or e.hp > e.max_hp * 0.35 else Color(0.72, 0.68, 0.66)
	if e.frozen_t > S.time: m = Color(0.7, 0.9, 1.3)
	m.r += 4 * DB.tint(e.owner)
	for q: Array in it.parts:
		n.draw_texture_rect_region(Sprites.sheet, Rect2(q[2] + q[0].off, q[0].src.size), q[0].src, Color(m.r, m.g + 4 * q[0].page, m.b, q[3]))
	if not e.is_unit: _draw_fans(n, it)

func _draw_upper() -> void:
	if S == null: return
	for it in _air: _draw_item(_upper, it)
	_draw_falling()
	# qulayotgan daraxt: tezlashib yotadi, keyin yo'qoladi
	for f in S.effects:
		if f.type != "timber" or not S.explored[f.tile]: continue
		var spr: Sprites.Spr = Sprites.pair(_tree_key(S, look.pre, f.tile, f.tree))[0]
		var k := minf(1, f.t / 0.7)
		_upper.draw_set_transform(U.to_screen(f.x, f.y).round(), k * k * 1.35 * f.side)
		_blit(_upper, spr, Vector2.ZERO, clampf((f.dur - f.t) / 0.6, 0, 1))
	_upper.draw_set_transform(Vector2.ZERO)

## Bino oynalari va texnika faralarining yerga tushgan iliq yorug'ligi: kunduzi xira, tunda kuchli
## Chiroqdan yerga tushgan nur
func _spill(p: Vector2, r: float, a: float) -> void:
	_glow.draw_texture_rect(_glow_tex, Rect2(p.x - r, p.y - r / 2, r * 2, r), false, Color(1, 0.62, 0.24, a))

func _draw_glow() -> void:
	if S == null: return
	if _glow_tex == null:
		var g := Gradient.new()
		g.set_color(0, Color.WHITE)
		g.set_color(1, Color(1, 1, 1, 0))
		g.add_point(0.45, Color(1, 1, 1, 0.42))
		_glow_tex = GradientTexture2D.new()
		_glow_tex.gradient = g
		_glow_tex.width = 64; _glow_tex.height = 64
		_glow_tex.fill = GradientTexture2D.FILL_RADIAL
		_glow_tex.fill_from = Vector2(0.5, 0.5)
		_glow_tex.fill_to = Vector2(1, 0.5)
	_draw_flames()
	_draw_orbs()
	_draw_flares()
	for it in _ground:
		var e := it.e
		if e == null: continue
		if not e.is_unit:
			# o'zimizda energiya yetmasa chiroqlar o'chadi (raqibniki bu bilan oshkor qilinmaydi)
			if e.kind == "wall" or e.built < 1 or (e.owner == 0 and e.def.power < 0 and S.players[0].low_power): continue
			var k := (e.w + e.h) * 9.0
			for sx: float in [-1, 1]: _spill(it.pos + Vector2(sx * k * 0.75, k * 0.42), k * 1.25, look.glow * 0.8)
		elif look.night > 0.5 and not e.infantry and not e.naval and not e.cloaked:
			_spill(it.pos + U.to_screen(cos(e.dir) * 26, sin(e.dir) * 26), 24, 0.5)

func _crater(n: Node2D, f: Dictionary) -> void:
	var r := maxf(3, f.r * 1.4)
	var a := minf(1, 2 * (1 - f.t / f.dur))
	var big := ceilf(r / 40)   # katta portlash: rasm butun songa kattalashtiriladi
	var t := _crater_tex(maxi(3, U.jround(r / big)), int(f.x * 3 + f.y * 5) & 3)
	var size := t.get_size() * big
	n.draw_texture_rect(t, Rect2((U.to_screen(f.x, f.y) - size / 2).round(), size), false, Color(1, 1, 1, a))

## Piksel-art krater: notekis chet, to'q chuqur, pastki tomonida yorug' tuproq uyumi, atrofida sochilgan kesaklar
static func _crater_tex(r: int, v: int) -> Texture2D:
	var key := r * 4 + v
	if _craters.has(key): return _craters[key]
	var w := r * 3
	var im := Image.create_empty(w, maxi(2, w / 2), false, Image.FORMAT_RGBA8)
	for y in im.get_height():
		for x in w:
			var q := Vector2(x + 0.5 - w / 2.0, (y + 0.5) * 2 - w / 2.0)
			var an := q.angle()
			var d := q.length() / r / (1 + 0.13 * sin(an * 3 + v * 1.7) + 0.08 * sin(an * 7 + v * 2.9))
			var h := U.hash2(x + v * 91, y, 5)
			var c := Color.TRANSPARENT
			if d < 0.42: c = Color(0.07, 0.055, 0.04, 0.85)
			elif d < 0.66: c = Color(0.13, 0.1, 0.07, 0.72 if h < 0.8 else 0.85)
			elif d < 0.82: c = Color(0.46, 0.37, 0.25, 0.75) if q.y > 0 and h < 0.8 else Color(0.2, 0.16, 0.11, 0.6)
			elif d < 1.05: c = Color(0.16, 0.13, 0.09, 0.4 if h < 0.6 else 0.15)
			elif d < 1.45 and h < 0.09: c = Color(0.16, 0.13, 0.09, 0.6)
			im.set_pixel(x, y, c)
	_craters[key] = ImageTexture.create_from_image(im)
	return _craters[key]

# ---------- Snaryad va effektlar ----------
func _spr(group: String, v: int, p: Vector2, size: float, a: float, rot := 0.0) -> void:
	if a <= 0.01 or size <= 0 or ((quality < 2 or ease_ > 1) and v % 2 and group != "flash"): return   # yarim sifatda har ikkinchi bulut
	_fx.draw_set_transform(p, rot)
	_fx.draw_texture_rect_region(Sprites.fx_tex, Rect2(-size / 2, -size / 2, size, size), Sprites.fx_rect(group, v), Color(1, 1, 1, minf(1, a)))
	_fx.draw_set_transform(Vector2.ZERO)

func _ring(p: Vector2, r: float, c: Color, w: float, ky := 0.5) -> void:
	_fx.draw_set_transform(p, 0, Vector2(1, ky))
	_fx.draw_arc(Vector2.ZERO, r, 0, TAU, 40, c, w)
	_fx.draw_set_transform(Vector2.ZERO)

## Grafika sifati (settings.gfx): 0 — past (soya, nur, iz va suv harakati yo'q, tutun kam), 1 — o'rta (suv harakatsiz, tutun kam), 2 — yuqori
var quality := 2
var ease_ := 0        # kadrlar kechiksa main o'zi oshiradi (0..2): tutun va yaltirash kamayadi, sozlama o'zgarmaydi
var _turn := false
func set_quality(q: int) -> void:
	quality = q
	_sh_group.visible = q > 0
	_glow.visible = q > 0
	terrain.set_calm(q < 2)

var _lag := 0.0                        # effekt va o'qlar vaqtiga tuzatma: ular ham qadamlar orasida silliq yuradi
var _bits := PackedVector2Array()      # uchqun va parchalar: hammasi bitta chaqiruvda chiziladi
var _bit_cols := PackedColorArray()

## Hisoblangan, lekin hali ko'rsatilmagan qadam bo'lsa (Sim.advance), effektlar bir qadam oldinda bo'ladi
func _time_lag() -> float:
	return (alpha - 1 - (1 if S.busy() and S._stage > 4 else 0)) * U.TICK

func _bit(a: Vector2, b: Vector2, c: Color) -> void:
	_bits.append(a)
	_bits.append(b)
	_bit_cols.append(c)

func _draw_fx() -> void:
	if S == null: return
	_bits.clear()
	_bit_cols.clear()
	_lag = _time_lag()
	for p in S.projectiles:
		if p.t + _lag < 0 or not S.vis[0][clampi(S.tile_of(p.x, p.y), 0, S.vis[0].size() - 1)]: continue
		_draw_shot(p)
	_draw_works()
	var big := view.grow(120)
	for f in S.effects:
		var t: float = f.t + _lag
		if t < 0 or t >= f.dur or not big.has_point(U.to_screen(f.x, f.y)): continue
		_draw_effect(f, t / f.dur)
	if not _bits.is_empty(): _fx.draw_multiline_colors(_bits, _bit_cols, 1.5)

## O'qning yo'ldagi joyi: [ekrandagi nuqta, yerdagi soyasi]; back — shuncha oldingi ulushi
func _shot_at(p: Dictionary, k: float) -> Array:
	k = clampf(k, 0, 1)
	var x := lerpf(p.sx, p.tx, k)
	var y := lerpf(p.sy, p.ty, k)
	var z := lerpf(p.z0, p.z1, k)
	if p.kind == "arty": z += sin(k * PI) * 90
	elif p.kind == "grenade": z += sin(k * PI) * 35
	return [U.to_screen(x, y, z), U.to_screen(x, y) + Sprites.fall(z)]

func _draw_shot(p: Dictionary) -> void:
	var k: float = (p.t + _lag) / p.dur
	var at := _shot_at(p, k)
	var a: Vector2 = at[0]
	var back: Vector2 = a - _shot_at(p, k - 0.02)[0]
	var d := back.normalized() if back.length_squared() > 0.0001 else Vector2.DOWN
	match p.kind:
		"torpedo":
			a = U.to_screen(lerpf(p.sx, p.tx, k), lerpf(p.sy, p.ty, k), 1)
			d = (U.to_screen(p.tx, p.ty) - U.to_screen(p.sx, p.sy)).normalized()
			for i in 7: _spr("puff", i, a - d * (4 + i * 6) + d.orthogonal() * sin(i * 2.1 + S.time * 9) * i * 0.4, 5 + i * 1.3, 0.5 - i * 0.065, i)
			_fx.draw_line(a - d * 5, a + d * 2, Color("1a1916"), 3)
		"arty", "grenade":
			_fx.draw_rect(Rect2(at[1].round() - Vector2(2, 1), Vector2(4, 2)), Color(0, 0, 0, 0.35))
			var l := 9.0 if p.kind == "arty" else 4.0
			_fx.draw_line(a - d * l * 2, a - d * 3, Color(1, 0.72, 0.4, 0.28), 2)
			_fx.draw_line(a - d * l * 0.5, a + d * 2, Color("2a2622"), 3)
			_fx.draw_line(a - d * l * 0.5, a - d * l * 0.2, Color("ffb050"), 2)
		"rocket":
			var j := 0.75 + 0.25 * sin(clk * 70 + p.sx)
			_fx.draw_rect(Rect2(at[1].round() - Vector2(2, 0), Vector2(4, 1)), Color(0, 0, 0, 0.25))
			_fx.draw_line(a - d * (5 + 11 * j), a - d * 4, Color(1, 0.5, 0.14, 0.75), 3)
			_fx.draw_line(a - d * (5 + 5 * j), a - d * 4, Color(1, 0.93, 0.7), 2)
			_fx.draw_line(a - d * 5, a + d * 3, Color("dcdcd8"), 2.5)
			_fx.draw_line(a + d * 2, a + d * 5, Color("c8402c"), 2)
			_fx.draw_line(a - d * 5 - d.orthogonal() * 2.5, a - d * 5 + d.orthogonal() * 2.5, Color("77777a"), 1.5)
		"bomb":
			_fx.draw_rect(Rect2(at[1].round() - Vector2(3, 1), Vector2(6, 2)), Color(0, 0, 0, 0.15 + 0.25 * k))
			_fx.draw_line(a - Vector2(0, 4), a + Vector2(0, 3), Color("2a2a26"), 4)
			_fx.draw_line(a - Vector2(2.5, 5), a + Vector2(2.5, -5), Color("6d6d66"), 1.5)
		_:
			_fx.draw_line(a - d * 12, a, Color(1, 0.75, 0.35, 0.35), 3)
			_fx.draw_line(a - d * 6, a + d, Color("fff3c0"), 2)

## Otilib chiqqan parchalar: yoy bo'ylab uchib, yerga tushadi. Tartibi v dan, shuning uchun har kadrda bir xil yo'l
func _debris(x: float, y: float, z: float, r: float, k: float, v: int, n: int, wet := false) -> void:
	for i in n:
		var h := U.hash2(v, i, 41)
		var dir := Vector2.from_angle(U.hash2(v, i, 42) * TAU) * r * (0.8 + h * 2.4)
		var top := r * (0.9 + U.hash2(v, i, 43) * 1.9)
		var q := []
		for s: float in [maxf(0, k - 0.07), k]:
			var o := dir * (1 - (1 - s) * (1 - s))
			q.append(U.to_screen(x + o.x, y + o.y, z * (1 - s * s) + top * 4 * s * (1 - s)))
		var c := Color(0.85, 0.94, 1, 0.9 * (1 - k)) if wet else Color(1, 0.86 - k * 0.55, 0.45 - k * 0.4, 1 - k * k) if i % 2 else Color(0.13, 0.12, 0.12, 1 - k * k * k)
		_bit(q[0], q[1] + Vector2(1, 0), c)

func _sparks(p: Vector2, r: float, k: float, v: int, n: int, c: Color) -> void:
	for i in n:
		var d := Vector2.from_angle(U.hash2(v, i, 44) * TAU) * r * (0.5 + U.hash2(v, i, 45))
		d.y = d.y * 0.7 - r * 0.25
		_bit(p + d * maxf(0, k - 0.3) + Vector2(0, k * k * r * 0.6), p + d * k + Vector2(1, k * k * r * 0.6), Color(c, 1 - k))

func _explosion(f: Dictionary, k: float, v: int) -> void:
	var r: float = f.r
	var low: bool = f.z < 6
	var wet: bool = low and _on_water(Vector2(f.x, f.y))
	var p := U.to_screen(f.x, f.y, f.z)
	var big := r >= 14
	if wet:   # suvga tushdi: ko'pikli halqa va sachragan suv
		for i in 2: _ring(U.to_screen(f.x, f.y), r * (0.4 + k * (1.6 + i * 0.7)) * 1.2, Color(0.92, 0.98, 1, (1 - k) * (0.7 - i * 0.3)), 2)
		for i in 5:
			var h := sin(minf(1, k * 1.15) * PI) * r * (2.4 - absf(i - 2) * 0.55)
			_spr("puff", v + i, U.to_screen(f.x, f.y) + Vector2((i - 2) * r * 0.32, -h * 0.75), r * (0.9 + k * 0.5), (1 - k) * 0.85, v + i)
		_debris(f.x, f.y, 0, r, k, v, 10, true)
	elif low and big:   # yer bo'ylab yoyiladigan chang
		for i in 7:
			var a := (i + U.hash2(v, i, 46)) / 7.0 * TAU
			var d := r * (0.4 + 1.9 * sqrt(k))
			_spr("puff", v + i, U.to_screen(f.x + cos(a) * d, f.y + sin(a) * d, 2 + k * 5), r * (0.7 + k * 0.9), 0.34 * (1 - k), a)
	if k > 0.15:
		for i in 3 if big else 2:
			var a := v + i * 2.4
			_spr("smoke", v + i, U.to_screen(f.x + cos(a) * r * 0.35, f.y + sin(a) * r * 0.35, f.z + 6 + k * (26 + i * 9)), r * (1.1 + k * 1.9), minf(1, (k - 0.15) * 3) * (1 - k) * 0.85, a + k * 0.6)
	var fire := k * (1.9 if wet else 1.25)   # olov tutundan oldin so'nadi
	if fire < 1:
		for i in 5 if big else 3:
			var a := v + i * 2.1
			var d := r * 0.42 * (0.3 + sqrt(k)) * (0.0 if i == 0 else 1.0)
			_spr("fire", v + i, U.to_screen(f.x + cos(a) * d, f.y + sin(a) * d, f.z + 5 + k * (12 + i * 3)), r * (1.15 if i == 0 else 0.75) * (0.7 + minf(1, k * 5) * 0.6 + k), 1.0 if fire < 0.45 else (1 - fire) / 0.55, a + k)
	if k < 0.22: _spr("flash", v, p - Vector2(0, 6), r * 3 * (0.5 + k * 2.4), 1 - k / 0.22, v)
	if not wet: _debris(f.x, f.y, f.z + 3, r, k, v, 12 if big else 6)

func _draw_effect(f: Dictionary, k: float) -> void:
	var v := int(f.x * 7 + f.y * 13) & 1023
	var r: float = f.r
	var p := U.to_screen(f.x, f.y, f.z)
	var way := Vector2.ZERO   # stvol yo'nalishi, ekranda
	if f.get("src", 0):
		var tip := _muzzle(f.src)
		if not tip.is_empty():
			p = U.to_screen(tip[0].x, tip[0].y, tip[1])
			way = U.to_screen(cos(tip[2]), sin(tip[2]))
	match f.type:
		"exp": _explosion(f, k, v)
		"plume":   # portlash o'rnidan ko'tariladigan quyuq tutun ustuni
			for i in 9:
				var q := (k - i * 0.065) / 0.48
				if q <= 0 or q >= 1: continue
				var a := v + i * 1.9
				_spr("smoke", v + i, U.to_screen(f.x + cos(a) * r * 0.25, f.y + sin(a) * r * 0.25, 8 + q * (34 + r)) + Vector2(q * q * 14, 0), r * (0.8 + q * 1.5), 0.6 * (1 - q) * minf(1, q * 6), a + q)
				if i < 5 and q < 0.5: _spr("fire", v + i, U.to_screen(f.x + cos(a) * r * 0.4, f.y + sin(a) * r * 0.4, 3 + q * 14), r * (0.7 - q * 0.6), 0.8 * (1 - q * 2), a)
		"fire":
			_spr("fire", v, p - Vector2(0, k * 14), r * (1.6 + k), (k / 0.3 if k < 0.3 else (1 - k) / 0.7) * 0.95, v)
			_sparks(p - Vector2(0, k * 20), 7, k, v, 2, Color(1, 0.7, 0.3))
		"smoke": _spr("puff" if f.get("light", false) else "smoke", v, p - Vector2(0, k * 26), r * (1 + k * 2) * 2.6, (0.45 if f.get("light", false) else 0.7) * (1 - k) * minf(1, k * 6), v + k)
		"dust": _spr("puff", v, p - Vector2(0, 2 + k * 6), (3 + k * 7) * 2.6, 0.5 * (1 - k), v)
		"flash":
			if r < 6: _spr("flash", v, p + way * 2, r * 3.2, 1 - k, v)
			else:   # og'ir qurol: oldinga otilgan alanga, keyin tutun
				var q := k / 0.32
				if q < 1:
					for i in 3: _spr("fire" if i else "flash", v + i, p + way * (3 + i * 5) * (0.6 + q * 0.6), r * (2.6 - i * 0.6) * (1 - q * 0.4), 1 - q, v + i)
					_bit(p, p + way * 16 * (1 - q * 0.5), Color(1, 0.9, 0.6, 1 - q))
				for i in 3: _spr("puff", v + i, p + way * (4 + i * 4 + k * 12) - Vector2(0, k * 9), r * (0.9 + k * 1.7), 0.42 * (1 - k) * minf(1, k * 7), v + i + k)
		"tracer":
			var q := U.to_screen(f.x2, f.y2, f.z2)
			var a := p.lerp(q, clampf(k * 1.5 - 0.4, 0, 1))
			var b := p.lerp(q, clampf(k * 1.5, 0, 1))
			_bit(a, b, Color(1, 0.88, 0.5, 1.0 - k * 0.5))
		"beam":
			var q := U.to_screen(f.x2, f.y2, f.z2)
			var c: Color = f.col if f.has("col") else Color(DB.teams[f.team].light)
			var w := (1.8 if f.has("wide") else 1.0) * (0.85 + 0.15 * sin(clk * 90))
			_fx.draw_line(p, q, Color(c, (1 - k) * 0.22), 10 * w)
			_fx.draw_line(p, q, Color(c, (1 - k) * 0.55), 5 * w * (1 - k * 0.5))
			_fx.draw_line(p, q, Color(1, 1, 1, 1 - k), 2 * w * (1 - k * 0.4))
			_sparks(q, 12 * w, k, v, 6, c.lightened(0.4))
			if f.has("wide"):   # relsli to'p: nur atrofida spiral iz
				var side := (q - p).orthogonal().normalized()
				var n := mini(40, int(p.distance_to(q) / 7))
				for i in n:
					var at := p.lerp(q, float(i) / n)
					_bit(at + side * sin(i * 0.9) * (3 + k * 7), p.lerp(q, float(i + 1) / n) + side * sin((i + 1) * 0.9) * (3 + k * 7), Color(c, 0.8 * (1 - k)))
		"flame":
			var q := U.to_screen(f.x2, f.y2, 5)
			for i in 9:
				var s := fmod(i / 9.0 + k * 0.7, 1)
				_spr("fire", v + i, p.lerp(q, s) + Vector2(sin(i * 2.7 + k * 9) * s * 4, -s * s * 5), 5 + s * 15, (1 - k) * (1 - s * 0.35), i + k * 4)
			_spr("smoke", v, q - Vector2(0, 8 + k * 14), 12 + k * 12, 0.3 * (1 - k), k)
			_sparks(q, 14, k, v, 4, Color(1, 0.72, 0.3))
		"shock":
			_ring(p, maxf(1, r * k * 1.414), Color(1, 0.9, 0.7, (1 - k) * 0.8), 4 * (1 - k) + 1)
			for i in 12:
				var a := i / 12.0 * TAU + v
				_spr("puff", v + i, U.to_screen(f.x + cos(a) * r * k, f.y + sin(a) * r * k, 3), minf(r * 0.3, 26) * (0.6 + k), 0.4 * (1 - k), a)
		"pulse":
			_ring(p, r * (0.2 + k * 0.8) * 1.414, Color(0.89, 0.75, 0.43, (1 - k) * 0.85), 5 * (1 - k) + 1)
			_ring(p, r * (0.1 + k * 0.6) * 1.414, Color(0.89, 0.75, 0.43, (1 - k) * 0.4), 2)
		"bubble": _ring(p - Vector2(0, 8), r * 1.3, Color(0.55, 0.86, 1, (1 - k) * 0.9), 1.5, 0.7)
		"spark": _sparks(p, 9, k, v, 5, Color(1, 0.82, 0.45))
		"corpse":   # yiqilgan robot dastlab uchqun sochib, tutab turadi
			var t := k * f.dur as float
			if t < 0.35: _sparks(p - Vector2(0, 6), 13, t / 0.35, v, 7, Color(0.6, 0.9, 1))
			if t < 0.3: _spr("flash", v, p - Vector2(0, 6), 16 * (1 - t), 1 - t / 0.3, v)
			if t < 2.4:
				for i in 2:
					var s := fmod(t * 0.9 + i * 0.5, 1)
					_spr("smoke", v + i, p - Vector2(sin(i + t) * 2, 4 + s * 16), 5 + s * 8, 0.45 * (1 - s) * (1 - t / 2.4), v + s)
		"hulk":   # yonayotgan korpus: oldin alanga, keyin siyraklashgan tutun
			var t := k * f.dur as float
			var hot := clampf(1 - t / 6, 0, 1)
			for i in 3:
				var s := fmod(t * 0.8 + i / 3.0, 1)
				_spr("smoke", v + i, p - Vector2(sin(i + t) * 3 - s * 8, 6 + s * 30), r * (0.6 + s * 1.1), 0.6 * (1 - s) * minf(1, s * 6) * clampf((f.dur - t) / 4, 0, 1), v + s)
				if hot > 0: _spr("fire", v + i + int(t * 9), p + Vector2((i - 1) * r * 0.45, -4 - fmod(t * 1.7 + i * 0.4, 1) * 7), r * (0.35 + 0.3 * hot), 0.85 * hot, i + t)
		"crash":   # qulayotgan samolyot ortidagi alanga va tutun
			for i in 7:
				var s := maxf(0, k - i * 0.05)
				var at := U.to_screen(lerpf(f.x, f.x2, s), lerpf(f.y, f.y2, s), f.z * (1 - s * s))
				_spr("fire" if i < 2 else "smoke", v + i, at - Vector2(0, i * 2), r * (0.8 + i * 0.2), 0.9 - i * 0.12, v + i + k * 3)
		"ruin":   # cho'kayotgan bino atrofidagi chang
			var size: float = 32.0
			for i in 10:
				var a := i / 10.0 * TAU + v
				_spr("puff", v + i, U.to_screen(f.x + cos(a) * size * (0.8 + k * 0.8), f.y + sin(a) * size * (0.8 + k * 0.8), 3 + k * 10), 18 + k * 26, 0.55 * (1 - k), a + k)
		"heal":
			var c := Color(0.43, 1, 0.5, 1 - k)
			p = (p - Vector2(0, k * 14)).round()
			_fx.draw_rect(Rect2(p - Vector2(1, 3), Vector2(2, 6)), c)
			_fx.draw_rect(Rect2(p - Vector2(3, 1), Vector2(6, 2)), c)

## Portlash, alanga va nurlar atrofni yoritadi (ayniqsa tunda ko'rinadi)
func _draw_flares() -> void:
	var lag := _time_lag()
	var big := view.grow(160)
	var lit := func(p: Vector2, r: float, c: Color) -> void: _glow.draw_texture_rect(_glow_tex, Rect2(p - Vector2(r, r * 0.6), Vector2(r * 2, r * 1.2)), false, c)
	for f in S.effects:
		var t: float = f.t + lag
		if t < 0 or t >= f.dur: continue
		var p := U.to_screen(f.x, f.y, f.z)
		if not big.has_point(p): continue
		var k: float = t / f.dur
		match f.type:
			"exp": if k < 0.6: lit.call(p, f.r * (3.2 + k * 2), Color(1, 0.5, 0.2, 0.42 * (1 - k / 0.6)))
			"flash":
				if t > 0.12: continue
				var tip := _muzzle(f.get("src", 0)) if f.get("src", 0) else []
				if not tip.is_empty(): p = U.to_screen(tip[0].x, tip[0].y, tip[1])
				lit.call(p, f.r * 4.5, Color(1, 0.75, 0.35, 0.6 * (1 - t / 0.12)))
			"beam": lit.call(U.to_screen(f.x2, f.y2, f.z2), 26, Color(f.col if f.has("col") else Color(DB.teams[f.team].light), 0.6 * (1 - k)))
			"flame": lit.call(U.to_screen(f.x2, f.y2, 4), 38, Color(1, 0.55, 0.2, 0.5 * (1 - k)))
			"fire", "crash": lit.call(p if f.type == "fire" else U.to_screen(lerpf(f.x, f.x2, k), lerpf(f.y, f.y2, k), f.z * (1 - k * k)), 24, Color(1, 0.55, 0.2, 0.4 * (1 - k * 0.6)))
	for p in S.projectiles:
		if p.kind == "rocket" and p.t + lag >= 0 and S.vis[0][clampi(S.tile_of(p.x, p.y), 0, S.vis[0].size() - 1)]: lit.call(_shot_at(p, (p.t + lag) / p.dur)[0], 13, Color(1, 0.6, 0.25, 0.5))

## Yo'q bo'layotgan obyektlar: qulayotgan samolyot va cho'kayotgan bino (jamoa rangi uchun obyektlar qatlamida)
func _draw_falling() -> void:
	var lag := _time_lag()
	for f in S.effects:
		if f.type != "crash" and f.type != "ruin" and f.type != "toss": continue
		var k := clampf((f.t + lag) / f.dur, 0, 1)
		if f.type == "toss":   # portlashdan uchib ketgan minora
			if f.t < 0: continue
			var top := "ut|%s|%d|%d|1" % [Sprites.skin(f.kind, f.team), DB.team_id(f.team), Sprites.qdir(f.dir + k * 9)]
			if Sprites.has(top): _burnt(_upper, Sprites.pair(top)[0], U.to_screen(lerpf(f.x, f.x2, k), lerpf(f.y, f.y2, k), 4 * k * (1 - k) * 34), 1.0, f.team)
			continue
		if f.type == "crash":
			var at := U.to_screen(lerpf(f.x, f.x2, k), lerpf(f.y, f.y2, k), f.z * (1 - k * k)) + Vector2(0, DB.units[f.kind].get("hover", 40.0))
			_blit(_upper, Sprites.pair(_crash_key(f, k))[0], at, 1.0, DB.tint(f.team))
			continue
		var kind: String = f.kind + (str(f.floors) if f.kind == "house" and f.floors > 1 else "")
		var key := "b|%s|%d|5|2|0|0" % [Sprites.skin(kind, f.team, f.get("side", -1)), DB.team_id(f.team)]
		if not Sprites.has(key): continue
		var spr: Sprites.Spr = Sprites.pair(key)[0]
		# yerga cho'kadi: pastki qismi kesiladi, qolgani pastga tushadi
		var cut := roundf(spr.src.size.y * k * k)
		var shake := Vector2(roundf(sin(clk * 60) * 1.5 * (1 - k)), 0)
		_upper.draw_texture_rect_region(Sprites.sheet, Rect2(U.to_screen(f.x, f.y).round() + spr.off + shake + Vector2(0, cut), spr.src.size - Vector2(0, cut)), Rect2(spr.src.position, spr.src.size - Vector2(0, cut)), Color(1 + 4 * DB.tint(f.team), 1 + 4 * spr.page, 1, 1 - k * k * k))

# ---------- Tuman ustidagi belgilar ----------
func _bar(p: Vector2, w: float, f: float, c := Color.TRANSPARENT) -> void:
	p = p.round()
	if c.a == 0: c = Color("3ccf5a") if f > 0.6 else Color("ffc04a") if f > 0.3 else Color("cf3a2c")
	_over.draw_rect(Rect2(p - Vector2.ONE, Vector2(roundf(w) + 2, 4)), Color("0e0c0a"))
	_over.draw_rect(Rect2(p, Vector2(maxf(1, roundf(w * clampf(f, 0, 1))), 2)), c)

func _text(p: Vector2, s: String, c: Color, size := 12, w := 60) -> void:
	_over.draw_string_outline(UiTheme.font(size), p, s, HORIZONTAL_ALIGNMENT_CENTER, w, UiTheme.px(size), 3, Color("0e0c0a"))
	_over.draw_string(UiTheme.font(size), p, s, HORIZONTAL_ALIGNMENT_CENTER, w, UiTheme.px(size), c)

func _draw_over() -> void:
	if S == null: return
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			var e := it.e
			if e == null or it.parts.is_empty(): continue   # rasmi yo'q bitta obyekt qolganlarning HP chizig'ini to'xtatmasin
			var marked := selected.has(e.id) or hover == e.id
			var top: Vector2 = it.parts[0][2] + Vector2(0, (_unit_top(e) if e.is_unit else it.parts[0][0].off.y) - 6)
			if not e.is_unit:
				var icon := top - Vector2(30, 3)
				if e.repairing and fmod(clk * 3, 1) < 0.6: Icons.put(_over, "repair", top + Vector2(-12, -28), 24, Color("f4f2ea"))
				elif e.owner == 0 and e.def.power < 0 and S.players[0].low_power and e.built >= 1 and fmod(clk * 2.5, 1) < 0.6: Icons.put(_over, "bolt", top + Vector2(-12, -28), 24, Color("ffc04a"))
				if not e.garrison.is_empty(): _text(icon, "%d/%d" % [e.garrison.size(), e.gar_cap()], Color(DB.teams[e.owner].light))
				if e.cap_t > 0: _bar(top + Vector2(-9, 5), 18, e.cap_t / e.def.hold, Color(DB.teams[e.cap_by].light))
				if e.def.has("income") and e.owner < 2 and e.built >= 1: _bar(top + Vector2(-9, 5), 18, e.inc_t / e.def.income.every, Color("ffc04a"))
				if marked or e.hp < e.max_hp or all_hp and e.kind != "wall" and e.kind != "bridge": _bar(top - Vector2((e.w + e.h) * 7.2, 0), (e.w + e.h) * 14.4, e.hp / e.max_hp)
				continue
			if not marked and not all_hp and (e.owner != 0 or e.hp >= e.max_hp * 0.999): continue
			var w := 12.0 if e.infantry else e.radius * 2.4
			_bar(top - Vector2(w / 2, 0), w, e.hp / e.max_hp)
			if e.def.has("shield"): _over.draw_rect(Rect2((top - Vector2(w / 2, 3)).round(), Vector2(roundf(w * e.shield / e.def.shield.max), 1)), Color("7fd6ff"))
			if e.cargo > 0 and marked: _over.draw_rect(Rect2((top + Vector2(-w / 2, 3)).round(), Vector2(roundf(w * e.cargo / e.def.capacity), 1)), Color("ffc04a"))
			if e.def.has("ammo") and e.owner == 0 and marked:
				for i in e.ammo: _over.draw_rect(Rect2((top + Vector2(-w / 2 + i * 4, 3)).round(), Vector2(3, 1)), Color("ffe09a"))
			if e.stance and marked: _over.draw_rect(Rect2((top + Vector2(-w / 2 - 6, -1)).round(), Vector2(4, 4)), PATROL if e.stance == Ent.HOLD else Color("ff8a5a"))
			if marked and S.relief and not e.is_air() and not e.naval and S.level(e) > 0:
				var q := top + Vector2(w / 2 + 7, 1)
				_over.draw_colored_polygon(PackedVector2Array([q + Vector2(-4, 3), q + Vector2(4, 3), q + Vector2(0, -4)]), Color("ffe09a"))
			if marked and S.in_cover(e): _over.draw_circle(top + Vector2(w / 2 + 15, 1), 3, Color("5fbf4a"))
			for i in e.rank(): _over.draw_rect(Rect2((top + Vector2(-3 + i * 4, -6)).round(), Vector2(3, 3)), Color("ffc04a"))
	var tr := S.get_ent(aim_tree)
	if tr:
		var at := U.to_screen(tr.x, tr.y)
		_ellipse(_over, at.round(), 13, SEL_ENEMY)
		_bar(at + Vector2(-10, 6), 20, tr.hp / tr.max_hp)
	_draw_ranges()
	_draw_orders()
	for id: int in selected:
		var b := S.get_ent(id)
		if b and not b.is_unit and b.owner == 0 and b.rally != Vector2.INF:
			var q := U.to_screen(b.rally.x, b.rally.y)
			_over.draw_dashed_line(U.to_screen(b.x, b.y), q, SEL, 1, 4)
			_ellipse(_over, q, 4, SEL)
	for st in S.strikes: _draw_strike(st)
	for q in marks:
		var c := U.to_screen(q.x, q.y)
		var k := fmod(clk * 0.7, 1.0)
		_ellipse(_over, c, 40, Color("9cff9c"))
		_ellipse(_over, c, 40 + 26 * k, Color(0.61, 1, 0.61, 1 - k))
		Icons.put(_over, "flag", c - Vector2(12, 30 + 3 * sin(clk * 3)), 24, Color("9cff9c"))
	_draw_ghost()
	if marker_t < 0.6:
		_ellipse(_over, U.to_screen(marker.x, marker.y), (16 * (1 - marker_t / 0.6) + 4) * 1.4, marker_col)

## Obyektning ta'sir doiralari: [radius (katak), rang, uzuq chiziqmi]. Masofa markazdan nishon chetigacha (Combat.dist_to)
func ranges_of(e: Ent) -> Array[Array]:
	var out: Array[Array] = []
	if not e.is_unit and e.built < 1: return out
	var fire := Color("ff8a5a") if S.friends(e.owner, 0) else Color("ff4a3a")
	var w := e.weapon
	if not w.is_empty():
		if w.get("airOnly", false): fire = Color("7fd6ff")
		out.append([float(w.range), fire, false])
		if w.get("minRange", 0.0) > 0: out.append([float(w.minRange), fire, true])
	elif not e.garrison.is_empty():
		var r := 0.0
		for g in e.garrison:
			var gw: Dictionary = DB.units[g.kind].get("weapon", {})
			if not gw.is_empty(): r = maxf(r, gw.range + 1)
		if r > 0: out.append([r, fire, false])
	if e.def.has("pulse"): out.append([float(e.def.pulse.radius), fire, false])
	if e.def.has("field"): out.append([float(e.def.field.radius), Color("7fd6ff"), true])
	if e.def.has("dome"): out.append([float(e.def.dome.radius), Color("7fd6ff"), true])
	if e.def.has("healer"): out.append([float(e.def.healer.radius), Color("6eff80"), true])
	return out

## Guruhda bir xil rangli doiralarning faqat tashqi chegarasi chiziladi
func _draw_ranges() -> void:
	var groups := {}
	var n := 0
	if ghost != "":
		# joylashtirilayotgan bino: faqat o'zining doirasi
		var g := Ent.new()
		g.def = DB.buildings[ghost]
		g.weapon = g.def.get("weapon", {})
		g.built = 1.0
		var at := U.to_screen((ghost_tile.x + g.def.w / 2) * T, (ghost_tile.y + g.def.h / 2) * T)
		for r: Array in ranges_of(g): groups[[r[1], r[2]]] = [Vector3(at.x, at.y * 2, r[0] * T * sqrt(2))]
	for id: int in (selected if ghost == "" else {}):
		var e := S.get_ent(id)
		if e == null or e.dead or not S.visible_to_player(e): continue
		n += 1
		if n > 60: break
		var c := ent_pos(e)
		for r: Array in ranges_of(e):
			if selected.size() > 1 and r[2] and not e.weapon.is_empty(): continue   # guruhda ichki doira chalkashtiradi
			var key := [r[1], r[2]]
			if not groups.has(key): groups[key] = []
			groups[key].append(Vector3(c.x, c.y * 2, r[0] * T * sqrt(2)))
	for key: Array in groups:
		var lines := _outline(groups[key], key[1])
		if lines.is_empty(): continue
		_over.draw_multiline(lines, Color(0, 0, 0, 0.45), 4)
		_over.draw_multiline(lines, Color(key[0], 0.9), 2)

## Doiralar birlashmasining tashqi chegarasi: har doirada boshqalari yopgan yoylar topiladi, qolgani chiziladi.
## Har kadrda ishlaydi, shuning uchun bo'lak-bo'lak emas, yoylar bo'yicha hisoblanadi
func _outline(list: Array, dashed: bool) -> PackedVector2Array:
	var lines := PackedVector2Array()
	var seg := 96 if list.size() < 6 else 48
	var n := list.size()
	for i in n:
		var o: Vector3 = list[i]
		var hid := PackedVector2Array()   # yopilgan yoylar [boshi, oxiri]
		var gone := false
		for j in n:
			if j == i: continue
			var q: Vector3 = list[j]
			var dx := q.x - o.x
			var dy := q.y - o.y
			var d := sqrt(dx * dx + dy * dy)
			if d >= o.z + q.z: continue
			if d + o.z <= q.z and (d > 0.01 or q.z > o.z or j < i):
				gone = true   # butunlay boshqasining ichida
				break
			if d + q.z <= o.z or d < 0.01: continue
			var half := acos(clampf((d * d + o.z * o.z - q.z * q.z) / (2 * d * o.z), -1, 1))
			var a := fposmod(atan2(dy, dx) - half, TAU)
			if a + half * 2 > TAU:
				hid.append(Vector2(a, TAU))
				hid.append(Vector2(0, a + half * 2 - TAU))
			else: hid.append(Vector2(a, a + half * 2))
		if gone: continue
		hid.sort()
		var at := 0.0
		for h in hid:
			if h.x > at: _arc(lines, o, at, h.x, seg, dashed)
			at = maxf(at, h.y)
		if at < TAU: _arc(lines, o, at, TAU, seg, dashed)
	return lines

func _arc(lines: PackedVector2Array, o: Vector3, from: float, to: float, seg: int, dashed: bool) -> void:
	var st := TAU / seg
	var k := int(from / st)
	while k * st < to:
		if not (dashed and k % 4 > 1):
			var a := maxf(from, k * st)
			var b := minf(to, (k + 1) * st)
			lines.append(Vector2(o.x + cos(a) * o.z, (o.y + sin(a) * o.z) / 2))
			lines.append(Vector2(o.x + cos(b) * o.z, (o.y + sin(b) * o.z) / 2))
		k += 1

## Tanlangan birliklarning yo'li: joriy manzil, keyin navbat
func _draw_orders() -> void:
	var lines := {}   # rang -> nuqtalar: hammasi bitta chaqiruvda chiziladi
	_order_lines(lines)
	for c: Color in lines: if not lines[c].is_empty(): _over.draw_multiline(lines[c], c, 1)

## Uzuq chiziqning faqat ekrandagi qismi
func _dashes(out: PackedVector2Array, a: Vector2, b: Vector2, dash: float) -> void:
	var l := a.distance_to(b)
	if l < 1: return
	var d := (b - a) / l
	var v := view.grow(8)
	var t0 := 0.0
	var t1 := l
	for ax in 2:
		if absf(d[ax]) < 0.0001:
			if a[ax] < v.position[ax] or a[ax] > v.end[ax]: return
			continue
		var p := (v.position[ax] - a[ax]) / d[ax]
		var q := (v.end[ax] - a[ax]) / d[ax]
		t0 = maxf(t0, minf(p, q))
		t1 = minf(t1, maxf(p, q))
	var t := floorf(t0 / (dash * 2)) * dash * 2
	while t < t1:
		out.append(a + d * t)
		out.append(a + d * minf(t + dash, l))
		t += dash * 2

func _order_lines(lines: Dictionary) -> void:
	var dash := 5.0 if selected.size() <= 10 else 10.0
	var n := 0
	for id: int in selected:
		var u := S.get_ent(id)
		if u == null or not u.is_unit or u.owner != 0 or (u.queue.is_empty() and n > 12): continue
		n += 1
		if n > 40: return
		var p := U.to_screen(u.x, u.y, u.alt())
		var cur := {type = u.order, x = u.ox, y = u.oy, target = u.otarget}
		var list: Array = [] if u.order == "idle" else [cur]
		list.append_array(u.queue)
		for q: Dictionary in list:
			var at := Vector2(q.get("x", 0.0), q.get("y", 0.0))
			if q.type in ["attack", "enter", "capture", "return"]:
				var t := S.get_ent(q.target)
				if t == null or t.dead or not S.visible_to_player(t): continue
				at = Vector2(t.x, t.y)
			elif q.type == "harvest": at = Vector2(q.target % S.W + 0.5, q.target / S.W + 0.5) * T
			var to := U.to_screen(at.x, at.y)
			var c := PATROL if u.patrol else Color("ff8a5a") if q.type == "attack" or q.type == "amove" else SEL
			c.a = 0.55
			if not lines.has(c): lines[c] = PackedVector2Array()
			var pts: PackedVector2Array = lines[c]
			_dashes(pts, p, to, dash)
			lines[c] = pts
			if q.type == "enter" or q.type == "capture": Icons.put(_over, "enter", to - Vector2(6, 14 + absf(sin(clk * 4)) * 4), 12, SEL)
			else: _over.draw_rect(Rect2(to.round() - Vector2.ONE, Vector2(3, 3)), c)
			p = to

func _draw_strike(st: Dictionary) -> void:
	var p := U.to_screen(st.x, st.y)
	var r: float = st.radius * T * 1.414
	var k := minf(1, st.t / st.delay)
	var c := Color(1, 0.24, 0.16, 0.6 + 0.4 * sin(clk * 12))
	_ellipse(_over, p, r, c)
	_ellipse(_over, p, r * (1 - k), c)
	if st.kind == "orbital":
		var a := maxf(0, (k - 0.55) / 0.45)
		if a > 0:
			var w := 4 + a * 22
			# yerdagi yorug'lik, keyin tagi yumaloq nur (tepasi ekrandan chiqib ketadi)
			for i in 4: _disc(p, w * (3.4 - i * 0.7), Color(0.47, 0.86, 1, 0.13 * a))
			_beam(p, w * 1.5, Color(0.47, 0.86, 1, 0.14 * a))
			_beam(p, w, Color(0.47, 0.86, 1, 0.3 * a))
			_beam(p, w * 0.4, Color(0.94, 1, 1, 0.4 + a * 0.6))
	elif k > 0.5:
		var m := p - Vector2(0, 700 * (1 - (k - 0.5) / 0.5))
		_over.draw_rect(Rect2(m + Vector2(-3, -50), Vector2(6, 28)), Color(1, 0.7, 0.3, 0.7))
		_over.draw_rect(Rect2(m + Vector2(-3, -22), Vector2(6, 22)), Color("dddddd"))
		_over.draw_colored_polygon(PackedVector2Array([m + Vector2(-3, 0), m + Vector2(3, 0), m + Vector2(0, 7)]), Color("cc3333"))

func _disc(p: Vector2, r: float, c: Color) -> void:
	_over.draw_set_transform(p, 0, Vector2(1, 0.5))
	_over.draw_circle(Vector2.ZERO, r, c)
	_over.draw_set_transform(Vector2.ZERO)

## Osmondan tushgan nur: yerga ellips bo'lib tegadi
func _beam(p: Vector2, w: float, c: Color) -> void:
	var top := minf(view.position.y, p.y) - 20
	var pts := PackedVector2Array([Vector2(p.x - w, top), Vector2(p.x + w, top)])
	for i in 13: pts.append(p + Vector2(cos(i * PI / 12) * w, sin(i * PI / 12) * w / 2))
	_over.draw_colored_polygon(pts, c)

func _tile_poly(x: int, y: int, c: Color) -> void:
	_over.draw_colored_polygon(PackedVector2Array([U.to_screen(x * T + 1, y * T + 1), U.to_screen(x * T + 31, y * T + 1), U.to_screen(x * T + 31, y * T + 31), U.to_screen(x * T + 1, y * T + 31)]), c)

func _draw_ghost() -> void:
	if ghost == "": return
	if ghost == "wall":
		var n := 0
		var cost := Economy.cost_of("wall")
		var money := S.players[0].credits
		var plan := {}
		var line := Economy.wall_line(wall_from if wall_from.x >= 0 else ghost_tile, ghost_tile, wall_box)
		for c in line: if S.can_place("wall", c.x, c.y, 0, true): plan[c] = true
		for c in line:
			var fits := plan.has(c)
			if fits: n += 1
			# sariq: joyi bor, lekin pul yetmaydi
			_tile_poly(c.x, c.y, Color(1, 0.24, 0.24, 0.4) if not fits else Color(1, 0.78, 0.3, 0.4) if n * cost > money else Color(0.3, 1, 0.3, 0.35))
		var show: Array = plan.keys()
		show.sort_custom(func(a: Vector2i, b: Vector2i) -> bool: return a.x + a.y < b.x + b.y)
		for c: Vector2i in show:   # bo'lajak devorning o'zi, ulanishlari bilan
			_blit(_over, Sprites.pair("b|%s|0|5|0|0|0" % Sprites.skin(_wall_kind(c.x, c.y, 0, plan), 0))[0], U.to_screen((c.x + 0.5) * T, (c.y + 0.5) * T).round(), 0.6, DB.tint(0))
		if n > 0: _text(U.to_screen((ghost_tile.x + 0.5) * T, (ghost_tile.y + 0.5) * T) + Vector2(-90, -20), "%d × $%d = $%d" % [n, cost, n * cost], Color("ffc04a") if n * cost <= money else Color("ff7a5a"), 12, 180)
		return
	var d: Dictionary = DB.buildings[ghost]
	var good := S.can_place(ghost, ghost_tile.x, ghost_tile.y, 0, true)
	for y in range(ghost_tile.y, ghost_tile.y + int(d.h)):
		for x in range(ghost_tile.x, ghost_tile.x + int(d.w)):
			var tile_ok := x >= 0 and y >= 0 and x < S.W and y < S.H
			if tile_ok:
				var i := y * S.W + x
				tile_ok = (S.terrain[i] == U.Ter.WATER if d.get("naval", false) else S.terrain[i] < 2 or (d.get("float", false) and S.terrain[i] == U.Ter.WATER)) and not S.bld[i] and not S.ice[i] and S.ore[i] == 0 and S.explored[i] == 1
			_tile_poly(x, y, Color(0.3, 1, 0.3, 0.3) if good else Color(1, 0.78, 0.3, 0.35) if tile_ok else Color(1, 0.24, 0.24, 0.4))
	var it := Item.new()
	it.pos = U.to_screen((ghost_tile.x + d.w / 2) * T, (ghost_tile.y + d.h / 2) * T).round()
	if good and d.get("float", false) and S.terrain[ghost_tile.y * S.W + ghost_tile.x] == U.Ter.WATER: _pontoon(_over, ghost_tile, Vector2i(d.w, d.h), 0.6)
	_model_parts(it, Sprites.skin(ghost, 0), DB.team_id(0), 5, 0, 1, 0, -PI / 4, Vector2.ZERO, 0, 0.6)
	for q in it.parts: _blit(_over, q[0], q[2], q[3], DB.tint(0))

## Suvdagi bino ostidagi ponton: taxta sahn, temir bochkalar va suvdagi soyasi
func _pontoon(n: Node2D, at: Vector2i, size: Vector2i, al := 1.0) -> void:
	var a := Vector2(at) * T - Vector2(3, 3)
	var b := Vector2(at + size) * T + Vector2(3, 3)
	var p: Array[Vector2] = [U.to_screen(a.x, a.y), U.to_screen(b.x, a.y), U.to_screen(b.x, b.y), U.to_screen(a.x, b.y)]
	var dn := Vector2(0, 6)
	n.draw_colored_polygon(PackedVector2Array([p[3] + dn, p[2] + dn, p[1] + dn, p[1] + dn * 1.7, p[2] + dn * 1.9, p[3] + dn * 1.7]), Color(0.03, 0.08, 0.13, 0.5 * al))
	n.draw_colored_polygon(PackedVector2Array([p[3], p[2], p[2] + dn, p[3] + dn]), Color(Color(look.wood[2]), al))
	n.draw_colored_polygon(PackedVector2Array([p[1], p[2], p[2] + dn, p[1] + dn]), Color(Color(look.wood[2]).lightened(0.12), al))
	n.draw_colored_polygon(PackedVector2Array(p), Color(Color(look.wood[0]), al))
	for k in size.x * 2 + 1:
		var f := (k + 0.5) / (size.x * 2 + 1)
		n.draw_line(p[3].lerp(p[2], f) + Vector2(0, 1), p[3].lerp(p[2], f) + dn, Color(Color8(24, 23, 21), al), 2.0)
	for k in size.y * 2 + 1:
		var f := (k + 0.5) / (size.y * 2 + 1)
		n.draw_line(p[1].lerp(p[2], f) + Vector2(0, 1), p[1].lerp(p[2], f) + dn, Color(Color8(34, 33, 30), al), 2.0)
	n.draw_polyline(PackedVector2Array([p[0], p[1], p[2], p[3], p[0]]), Color(Color(look.ink), al), 1.0)

## Bino atrofidagi bosilgan yer: poydevor maysaga yopishtirilgandek ko'rinmasin
var _ore_got := {}   # katak -> [rasm, joyi, kattaligi]
func _yard_add(e: Ent, state: int) -> void:
	_yard.append(e.id * 2 + state)
	_yard_e.append(e)

func _apron(n: Node2D, e: Ent) -> void:
	var rim := func(g: float, rough: float, salt: int) -> PackedVector2Array:   # notekis chet: har 10 pikselda bir nuqta
		var pts := PackedVector2Array()
		var a := Vector2(e.tx, e.ty) * T - Vector2(g, g)
		var b := Vector2(e.tx + e.w, e.ty + e.h) * T + Vector2(g, g)
		var c := [a, Vector2(b.x, a.y), b, Vector2(a.x, b.y)]
		for side in 4:
			var from: Vector2 = c[side]
			var to: Vector2 = c[(side + 1) % 4]
			var out := (to - from).normalized().orthogonal()
			var cnt := int(from.distance_to(to) / 10)
			for k in cnt:
				var q := from.lerp(to, (k + 0.5) / cnt) + out * (U.hash2(e.tx * 7 + k, e.ty * 5 + side, salt) - 0.3) * rough
				pts.append(U.to_screen(q.x, q.y))
		return pts
	n.draw_colored_polygon(rim.call(8.0, 9.0, 401), look.dirt)
	n.draw_colored_polygon(rim.call(5.0, 5.0, 402), look.dirt)
	n.draw_colored_polygon(rim.call(2.5, 0.0, 403), Color(0, 0, 0, 0.16))   # poydevor tagidagi soya
	# chetga sochilgan shag'al (yorug' usti, to'q tagi) va orasidan chiqqan o't
	var lit := PackedVector2Array()
	var low := PackedVector2Array()
	var weed := PackedVector2Array()
	var around := (e.w + e.h) * 2 * T
	for k in int(around / 9):
		var h := U.hash2(e.tx * 11 + k, e.ty * 3, 404)
		var at := fposmod(k * 9.0 + h * 9, around)
		var far := 3.0 + U.hash2(e.tx + k, e.ty * 13, 405) * 9
		var q := Vector2(e.tx, e.ty) * T
		var w := e.w * T
		var d := e.h * T
		if at < w: q += Vector2(at, -far)
		elif at < w + d: q += Vector2(w + far, at - w)
		elif at < w * 2 + d: q += Vector2(at - w - d, d + far)
		else: q += Vector2(-far, at - w * 2 - d)
		var v := U.to_screen(q.x, q.y).round()
		if h < 0.3: weed.append_array([v, v + Vector2(0, -3), v + Vector2(2, 0), v + Vector2(3, -2)])
		else:
			var wide := 2.0 if h < 0.75 else 3.0
			lit.append_array([v, v + Vector2(wide, 0)])
			low.append_array([v + Vector2(0, 1), v + Vector2(wide + 1, 1)])
	if not low.is_empty(): n.draw_multiline(low, Color(0, 0, 0, 0.38), 1)
	if not lit.is_empty(): n.draw_multiline(lit, Color(look.rock[2]).lightened(0.1), 1)
	if not weed.is_empty(): n.draw_multiline(weed, Color(look.grass[2]).lightened(0.12), 1)

## Har obyektning yeri alohida tugunda bir marta chiziladi: kamera siljib yangisi ko'ringanda qolganlari qayta chizilmaydi
var _yard_nodes := {}   # id * 2 + holat -> tugun
func _lay_yard() -> void:
	var on := {}
	for i in _yard.size():
		var k := _yard[i]
		on[k] = true
		if _yard_nodes.has(k):
			_yard_nodes[k].visible = true
			continue
		var n := Node2D.new()
		var e := _yard_e[i]
		n.draw.connect(func() -> void:
			if e.kind == "bridge": _bridge(n, e)
			elif e.afloat: _pontoon(n, Vector2i(e.tx, e.ty), Vector2i(e.w, e.h))
			elif not e.def.get("naval", false): _apron(n, e))
		_bridges.add_child(n)
		if e.kind != "bridge": _bridges.move_child(n, 0)   # ko'prik binolar yeridan keyin chiziladi
		_yard_nodes[k] = n
	for k: int in _yard_nodes.keys():
		if on.has(k): continue
		if _yard_nodes.size() > 300:
			_yard_nodes[k].queue_free()
			_yard_nodes.erase(k)
		else: _yard_nodes[k].visible = false

func _clear_yard() -> void:
	for n: Node2D in _yard_nodes.values(): n.queue_free()
	_yard_nodes.clear()

## Yog'och ko'prik: ikki uchida tosh tayanch, alohida taxtalar, pastida to'sin va ustunlar, yonlarida panjara.
## u — ko'prik bo'ylab, v — ko'ndalang (piksel), z — balandlik; v ning katta tomoni tomoshabinga yaqin
func _bridge(n: Node2D, e: Ent) -> void:
	var along := e.w >= e.h
	var L := maxi(e.w, e.h) * T
	var B := mini(e.w, e.h) * T
	var o := Vector2(e.tx, e.ty) * T
	var at := func(u: float, v: float, z := 0.0) -> Vector2:
		return (U.to_screen(o.x + u, o.y + v) if along else U.to_screen(o.x + v, o.y + u)) - Vector2(0, z)
	var quad := func(u0: float, u1: float, v0: float, v1: float, z: float, c: Color) -> void:
		n.draw_colored_polygon(PackedVector2Array([at.call(u0, v0, z), at.call(u1, v0, z), at.call(u1, v1, z), at.call(u0, v1, z)]), c)
	var face := func(u0: float, u1: float, v: float, z0: float, z1: float, c: Color) -> void:   # yon devor
		n.draw_colored_polygon(PackedVector2Array([at.call(u0, v, z1), at.call(u1, v, z1), at.call(u1, v, z0), at.call(u0, v, z0)]), c)
	var ink := Color(look.ink)
	var hurt: bool = e.hp / e.def.hp < 0.5
	var wood: Array = look.wood.map(func(c: String) -> Color: return Color(c).darkened(0.22 if hurt else 0.0))
	var stone := Color(look.left).lerp(Color(look.rock[2]), 0.5)
	# suv yoki jar ustidagi soya, ustunlar va ko'ndalang to'sinlar
	quad.call(4.0, L - 4.0, 8.0, B + 2.0, -15.0, Color(ink, 0.35))
	for k in range(1, maxi(2, int(L / 32))):
		var u := L * k / float(maxi(2, int(L / 32)))
		for v: float in [6.0, B - 5.0]:
			n.draw_line(at.call(u, v, 0), at.call(u, v, -19), ink, 5.0)
			n.draw_line(at.call(u, v, 0), at.call(u, v, -18), wood[2], 3.0)
			n.draw_line(at.call(u, v, 0) - Vector2(1, 0), at.call(u, v, -18) - Vector2(1, 0), wood[1], 1.0)
		n.draw_line(at.call(u - 13, B - 3, -3), at.call(u, B - 3, -14), ink, 3.0)
		n.draw_line(at.call(u + 13, B - 3, -3), at.call(u, B - 3, -14), ink, 3.0)
		n.draw_line(at.call(u - 13, B - 3, -3), at.call(u, B - 3, -14), wood[1], 1.0)
		n.draw_line(at.call(u + 13, B - 3, -3), at.call(u, B - 3, -14), wood[1], 1.0)
	# tosh tayanchlar: egilgan qirg'oqni yopib, quruqlikka kirib turadi
	for u: float in [-15.0, L - 5.0]:
		face.call(u, u + 20, B + 2, -10, 0, stone.darkened(0.42))
		n.draw_colored_polygon(PackedVector2Array([at.call(u + 20, -2), at.call(u + 20, B + 2), at.call(u + 20, B + 2, -10), at.call(u + 20, -2, -10)]), stone.darkened(0.3))
		quad.call(u, u + 20, -2, B + 2, 0, stone.darkened(0.55))
		var rows := int(B / 12)
		for r in rows:
			for c in 2:
				var v0 := -1.0 + (B + 2.0) * r / rows
				var j := U.hash2(e.tx + r, e.ty + c, 301 + int(u))
				quad.call(u + 1 + c * 10 - (r % 2) * c * 3, u + 10 + c * 9 - (r % 2) * (1 - c) * 3, v0 + 0.5, v0 + (B + 2.0) / rows - 1, 0, stone.lightened(0.16 * j).darkened(0.12 * (1 - j)))
	# taxtalar: har birining tusi va uzunligi boshqa; shikastlangan ko'prikda ba'zilari yo'q
	var cnt := int(L / 6)
	var w := float(L) / cnt
	for k in cnt:
		var h := U.hash2(e.tx * 7 + k, e.ty, 311)
		var g := U.hash2(e.tx * 7 + k, e.ty, 312)
		if hurt and h > 0.8 and k % 2 == 1: continue
		var u := k * w
		var c: Color = wood[0].lerp(wood[1], g * 0.75)
		quad.call(u, u + w, 1 - h * 2, B - 1 + g * 2, 0, wood[2])
		quad.call(u, u + w - 1.2, 1 - h * 2, B - 1 + g * 2, 0, c)
		n.draw_line(at.call(u + 0.6, 1 - h * 2), at.call(u + 0.6, B - 1 + g * 2), c.lightened(0.16), 1.0)
		var v := 14 + h * (B - 34)
		n.draw_line(at.call(u + w * 0.55, v), at.call(u + w * 0.55, v + 8 + g * 9), c.darkened(0.2), 1.0)
		for q: float in [7.0, B - 7.0]: n.draw_rect(Rect2((at.call(u + w * 0.45, q) as Vector2).round(), Vector2.ONE), ink)
	# g'ildirak izi va oldingi to'sin
	for v: float in [B * 0.34, B * 0.66]: quad.call(0, L, v - 3, v + 3, 0, Color(ink, 0.13))
	face.call(0, L, B + 1, -6, 0, wood[2])
	n.draw_line(at.call(0, B + 1, -1), at.call(L, B + 1, -1), wood[1], 1.0)
	n.draw_line(at.call(0, B + 1, -6), at.call(L, B + 1, -6), ink, 1.0)
	for k in int(L / 16): n.draw_rect(Rect2((at.call(k * 16 + 8.0, B + 1, -4) as Vector2).round(), Vector2(2, 2)), Color(look.left))
	# panjara: ustunchalar, tutqich va arqon
	for v: float in [0.0, B]:
		var m := int(L / 16)
		for k in range(0, m + 1):
			var u := float(L) * k / m
			n.draw_line(at.call(u, v), at.call(u, v, 9), ink, 4.0)
			n.draw_line(at.call(u, v), at.call(u, v, 8), wood[1], 2.0)
			if k < m and not (hurt and U.hash2(e.tx + k, e.ty + int(v), 313) > 0.7):
				var u1 := float(L) * (k + 1) / m
				var mid: Vector2 = at.call((u + u1) / 2, v, 2.5)
				n.draw_polyline(PackedVector2Array([at.call(u, v, 5), mid, at.call(u1, v, 5)]), wood[2], 1.0)
				n.draw_line(at.call(u, v, 8), at.call(u1, v, 8), ink, 3.0)
				n.draw_line(at.call(u, v, 8), at.call(u1, v, 8), wood[0].lightened(0.12), 1.0)
		for u: float in [-6.0, L + 6.0]:   # burchakdagi tosh ustun
			var c: Vector2 = (at.call(u, v) as Vector2).round()
			n.draw_rect(Rect2(c + Vector2(-5, -12), Vector2(10, 15)), ink)
			n.draw_rect(Rect2(c + Vector2(-4, -11), Vector2(4, 13)), stone)
			n.draw_rect(Rect2(c + Vector2(0, -11), Vector2(4, 13)), stone.darkened(0.3))
			n.draw_rect(Rect2(c + Vector2(-4, -11), Vector2(8, 3)), stone.lightened(0.25))
