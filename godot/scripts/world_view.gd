class_name WorldView
extends Node2D
## Dunyoni chizish. Qatlamlar (pastdan yuqoriga): yer, ko'priklar, soyalar (bitta niqob), ruda va
## tanlash belgilari, chuqurlik bo'yicha saralangan obyektlar, havo birliklari, snaryad va effektlar,
## tuman, HP va belgilar.
## O'yin holatini o'zgartirmaydi.

const T := U.TILE
const PATROL := Color("7db8ff")
const SEL := Color("9cff9c")
const SEL_ENEMY := Color("ec6a50")

class Item:
	var d: float
	var pos: Vector2
	var tile := -1          # daraxt/qoya katagi
	var e: Ent
	var parts: Array = []   # [[Spr, soya, pos, alpha], ...]

var S: Sim
var selected := {}          # id -> true
var marker := Vector2.INF
var marker_t := 1.0
var marker_col := SEL
var view := Rect2()         # ko'rinadigan ekran sohasi (proyeksiya koordinatalarida)
var hover := 0
var ghost := ""             # joylashtirilayotgan bino
var ghost_tile := Vector2i.ZERO
var wall_from := Vector2i(-1, -1)
var fog_tex: ImageTexture
var _fog_ver := -1
var _ore: Array[Array] = []   # ko'rinadigan ruda: [sprite juftligi, joy, boymi]
var alpha := 1.0            # qadamlar orasidagi silliqlash
var _statics: Array[Item] = []
var _water := PackedInt32Array()
var _ground: Array[Item] = []
var _air: Array[Item] = []
var terrain := TerrainView.new()
var _bridges := Node2D.new()
var _sh_group := CanvasGroup.new()
var _shadows := Node2D.new()
var _decals := Node2D.new()
var _objects := Node2D.new()
var _fx := Node2D.new()
var _fog := Sprite2D.new()
var _over := Node2D.new()

func _init() -> void:
	_sh_group.self_modulate = Color(1, 1, 1, 92 / 255.0)
	for n: Node2D in [terrain, _bridges, _sh_group, _decals, _objects, _fx, _fog, _over]: add_child(n)
	_sh_group.add_child(_shadows)
	_bridges.draw.connect(_draw_bridges)
	_shadows.draw.connect(_draw_shadows)
	_decals.draw.connect(_draw_decals)
	_objects.draw.connect(_draw_objects)
	_over.draw.connect(_draw_over)
	_fx.draw.connect(_draw_fx)
	_fog.centered = false
	_fog.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func start(sim: Sim) -> void:
	S = sim
	selected.clear()
	visible = true
	selected.clear()
	terrain.build(S)
	_fog_ver = -1
	fog_tex = null
	_statics.clear()
	_water.clear()
	for y in S.H:
		for x in S.W:
			var i := y * S.W + x
			match S.terrain[i]:
				U.Ter.TREE:
					for k in 1 + int(U.hash2(x, y, 70) * 2.2):
						var sc := U.jround((0.75 + U.hash2(x, y, 85 + k) * 0.45) * 8)
						_static((x + 0.2 + U.hash2(x, y, 71 + k) * 0.6) * T, (y + 0.2 + U.hash2(x, y, 75 + k) * 0.6) * T, "tree|%d|%d" % [int(U.hash2(x, y, 80 + k) * 4), sc], i)
				U.Ter.ROCK:
					for k in 2:
						var sc := U.jround((0.9 + U.hash2(x, y, 60 + k) * 0.5) * 4)
						_static((x + 0.3 + U.hash2(x, y, 30 + k) * 0.5) * T, (y + 0.3 + U.hash2(x, y, 40 + k) * 0.5) * T, "rock|%d|%d" % [int(U.hash2(x, y, 50 + k) * 6), sc], i)
				U.Ter.WATER: _water.append(i)
	_statics.sort_custom(func(a: Item, b: Item) -> bool: return a.d < b.d)

func _static(x: float, y: float, key: String, tile: int) -> void:
	var it := Item.new()
	it.d = x + y
	it.pos = U.to_screen(x, y).round()
	it.tile = tile
	var p := Sprites.pair(key)
	it.parts = [[p[0], p[1], it.pos, 1.0]]
	_statics.append(it)

func ent_pos(e: Ent) -> Vector2:
	if not e.is_unit: return U.to_screen(e.x, e.y)
	return U.to_screen(lerpf(e.lx, e.x, alpha), lerpf(e.ly, e.y, alpha))

## Har kadrda: ko'rinadigan obyektlar ro'yxati va qatlamlarni qayta chizish
func stop() -> void:
	S = null
	visible = false

func refresh(p_view: Rect2, p_alpha: float) -> void:
	if S == null: return
	view = p_view
	alpha = p_alpha
	var big := view.grow_individual(110, 180, 110, 140)
	_ground.clear()
	_air.clear()
	var dyn: Array[Item] = []
	for e in S.entities:
		if e.kind == "bridge" or not S.visible_to_player(e): continue
		var p := ent_pos(e)
		if not big.has_point(p): continue
		var it := Item.new()
		it.e = e
		it.d = e.x + e.y
		it.pos = p.round()
		if e.is_unit: _unit_parts(it)
		else: _building_parts(it)
		if e.is_air() and not e.landed: _air.append(it)
		else: dyn.append(it)
	var by_d := func(a: Item, b: Item) -> bool: return a.d < b.d
	dyn.sort_custom(by_d)
	_air.sort_custom(by_d)
	# statik ro'yxat oldindan saralangan: birlashtirish yetarli
	var k := 0
	for s in _statics:
		if not big.has_point(s.pos) or not S.explored[s.tile]: continue
		while k < dyn.size() and dyn[k].d <= s.d:
			_ground.append(dyn[k])
			k += 1
		_ground.append(s)
	while k < dyn.size():
		_ground.append(dyn[k])
		k += 1
	_ore.clear()
	var ov := view.grow(40)
	for i in S.ore.size():
		if S.ore[i] <= 0 or not S.explored[i]: continue
		var p := _visible_tile_pos(i)
		if ov.has_point(p): _ore.append([Sprites.pair(_ore_key(i)), p, S.is_rich(i)])
	_update_fog()
	for n: Node2D in [_bridges, _shadows, _decals, _objects, _fx, _over]: n.queue_redraw()

func _update_fog() -> void:
	if _fog_ver == S.vis_ver: return
	_fog_ver = S.vis_ver
	var fw := S.W + 4
	var d := PackedByteArray()
	d.resize(fw * (S.H + 4) * 2)
	for i in range(1, d.size(), 2): d[i] = 255
	var i := 0
	for y in S.H:
		var o := ((y + 2) * fw + 2) * 2 + 1
		for x in S.W:
			d[o] = 0 if S.visible[i] or S.terrain[i] == 5 else 120 if S.explored[i] else 255
			o += 2
			i += 1
	var im := Image.create_from_data(fw, S.H + 4, false, Image.FORMAT_LA8, d)
	if fog_tex: fog_tex.update(im)
	else:
		fog_tex = ImageTexture.create_from_image(im)
		_fog.texture = fog_tex
		_fog.transform = Transform2D(Vector2(T, T / 2.0), Vector2(-T, T / 2.0), Vector2(0, -2 * T))

func _part(it: Item, key: String, pos: Vector2, a := 1.0) -> void:
	var p := Sprites.pair(key)
	it.parts.append([p[0], p[1], pos, a])

func _unit_parts(it: Item) -> void:
	var e := it.e
	if e.naval: it.pos.y = roundf(it.pos.y + sin(S.time * 2 + e.id) * 0.6)
	var al := 0.4 if e.cloaked else 1.0
	_part(it, Sprites.unit_key(e, S.time), it.pos, al)
	if e.infantry: return
	var pv: Variant = Sprites.models[e.kind].turret
	if pv != null:
		var o := Vector2(pv[0], pv[1]).rotated(Sprites.qdir(e.dir) / 32.0 * TAU)
		o += _recoil(e)
		_part(it, "ut|%s|%d|%d|1" % [e.kind, DB.team_id(e.owner), Sprites.qdir(e.tdir)], (it.pos + U.to_screen(o.x, o.y)).round(), al)
	if e.is_air() and not e.plane:
		_part(it, "rotor|%d" % ((int(S.time * 20) + e.id) % 4), it.pos, 0.75)

## Otgandan keyin minora biroz orqaga tepiladi
func _recoil(e: Ent) -> Vector2:
	return Vector2(-1.6, 0).rotated(e.tdir) if not e.weapon.is_empty() and e.cool > e.weapon.rate * 0.82 and e.weapon.rate > 0.5 else Vector2.ZERO

func _wall_kind(e: Ent) -> String:
	var m := 0
	var k := 0
	for d: Vector2i in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
		var x := e.tx + d.x
		var y := e.ty + d.y
		if x >= 0 and y >= 0 and x < S.W and y < S.H:
			var o := S.get_ent(S.bld[y * S.W + x])
			if o and o.kind == "wall": m |= 1 << k
		k += 1
	return "wall%d" % m

func _building_parts(it: Item) -> void:
	var e := it.e
	var kind := e.kind
	if kind == "house" and e.floors > 1: kind += str(e.floors)
	elif kind == "wall": kind = _wall_kind(e)
	var stage := 5 if e.built >= 1 else mini(4, int(e.built * 5))
	var f := e.hp / e.max_hp
	var dmg := 0 if stage < 5 or f >= 0.5 else 1 if f >= 0.25 else 2
	var ck := 0
	if stage == 5 and e.def.has("superweapon"):
		var c: float = e.charge / e.def.superweapon.charge
		ck = 2 if c > 0.99 else 1 if c > 0.5 else 0
	_model_parts(it, kind, DB.team_id(e.owner), stage, dmg, int(S.time * 1.6 + e.id * 0.37) % 2, ck, e.tdir, _recoil(e), int(S.time * 5) + e.id)

func _model_parts(it: Item, kind: String, team: int, stage: int, dmg: int, on: int, ck: int, tdir: float, recoil: Vector2, frame: int, a := 1.0) -> void:
	_part(it, "b|%s|%d|%d|%d|%d|%d" % [kind, team, stage, dmg, on, ck], it.pos, a)
	if stage < 5: return
	var m: Dictionary = Sprites.models[kind]
	if m.turret != null:
		_part(it, "bt|%s|%d|%d" % [kind, team, Sprites.qdir(tdir)], (it.pos + U.to_screen(m.turret[0] + recoil.x, m.turret[1] + recoil.y)).round(), a)
	if m.part != null:
		_part(it, "bp|%s|%d|%d" % [kind, team, frame % 16], (it.pos + U.to_screen(m.part[0], m.part[1])).round(), a)

static func _blit(n: Node2D, s: Sprites.Spr, p: Vector2, a := 1.0) -> void:
	n.draw_texture_rect_region(s.t, Rect2(p + s.off, s.src.size), s.src, Color(1, 1, 1, a))

func _visible_tile_pos(i: int) -> Vector2:
	return U.to_screen((i % S.W) * T + T / 2.0, (i / S.W) * T + T / 2.0).round()

func _ore_key(i: int) -> String:
	return "ore|%d|%d" % [mini(5, 1 + S.ore[i] / 90), (i % S.W * 7 + i / S.W * 13) % 6]

func _draw_shadows() -> void:
	if S == null: return
	for o in _ore:
		if o[0][1]: _blit(_shadows, o[0][1], o[1])
	for w in S.wells:
		if S.explored[w]: _blit(_shadows, Sprites.pair(_well_key(w))[1], _visible_tile_pos(w))
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			for q: Array in it.parts:
				if q[1]: _blit(_shadows, q[1], q[2])

func _well_key(w: int) -> String:
	return "well|%d" % ((int(S.time * 8) + w) % 16)

func _draw_decals() -> void:
	if S == null: return
	var n := _decals
	var v := view.grow(40)
	for f in S.effects:
		if f.type == "scorch": _crater(n, f)
		elif f.type == "corpse":
			var q := Sprites.qdir(f.dir, 16)
			_blit(n, Sprites.pair("i|%s|%d|%d|5" % [f.kind, DB.team_id(f.team), q])[0], U.to_screen(f.x, f.y).round(), clampf((f.dur - f.t) / 1.5, 0, 1))
	for o in _ore: n.draw_texture_rect_region(o[0][0].t, Rect2(o[1] + o[0][0].off, o[0][0].src.size), o[0][0].src, Color(1.35, 1.05, 0.45) if o[2] else Color.WHITE)
	# suv yuzasidagi yaltirashlar
	for i in _water:
		var x := i % S.W
		var y := i / S.W
		if not S.explored[i] or not v.has_point(U.to_screen(x * T, y * T)): continue
		for k in 2:
			var ph := U.hash2(x, y, 200 + k)
			var life := fmod(S.time * (0.6 + ph * 0.8) + ph * 5, 3)
			if life > 1.2: continue
			var p := U.to_screen(x * T + fmod(ph * 97 + S.time * 6, T), y * T + U.hash2(x, y, 210 + k) * T).round()
			var c := Color("3e86aa") if life < 0.4 or life > 0.8 else Color("8cc4dc")
			n.draw_rect(Rect2(p, Vector2(3, 1)), c)
			n.draw_rect(Rect2(p + Vector2(1, -1), Vector2.ONE), c)
	for w in S.wells:
		if S.explored[w]: _blit(n, Sprites.pair(_well_key(w))[0], _visible_tile_pos(w))
	for id: int in selected:
		var e: Ent = S.by_id.get(id)
		if e == null or not S.visible_to_player(e): continue
		var col := SEL if e.owner == 0 else SEL_ENEMY
		if e.is_unit: _ellipse(n, ent_pos(e).round(), (e.radius + 4) * 1.45, col)
		else:
			var a := U.to_screen(e.tx * T, e.ty * T)
			var b := U.to_screen((e.tx + e.w) * T, e.ty * T)
			var c := U.to_screen((e.tx + e.w) * T, (e.ty + e.h) * T)
			var d := U.to_screen(e.tx * T, (e.ty + e.h) * T)
			for s: Array in [[a, b], [b, c], [c, d], [d, a]]: n.draw_dashed_line(s[0], s[1], col, 1.0, 4.0)

func _ellipse(n: Node2D, c: Vector2, rx: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for k in 25: pts.append(c + Vector2(cos(k / 24.0 * TAU) * rx, sin(k / 24.0 * TAU) * rx / 2))
	n.draw_polyline(pts, col, 1.0)

func _draw_objects() -> void:
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			var m := Color.WHITE if it.e == null or not it.e.is_unit or it.e.hp > it.e.max_hp * 0.35 else Color(0.72, 0.68, 0.66)
			if it.e and it.e.frozen_t > S.time: m = Color(0.7, 0.9, 1.3)
			for q: Array in it.parts:
				m.a = q[3]
				_objects.draw_texture_rect_region(q[0].t, Rect2(q[2] + q[0].off, q[0].src.size), q[0].src, m)

func _crater(n: Node2D, f: Dictionary) -> void:
	var r := maxf(3, f.r * 1.4)
	var a := minf(1, 2 * (1 - f.t / f.dur))
	n.draw_set_transform(U.to_screen(f.x, f.y).round(), 0, Vector2(1, 0.5))
	n.draw_circle(Vector2.ZERO, r, Color(0.18, 0.15, 0.11, a * 0.45))
	n.draw_circle(Vector2.ZERO, r * 0.7, Color(0.12, 0.1, 0.08, a * 0.6))
	n.draw_circle(Vector2.ZERO, r * 0.4, Color(0.06, 0.05, 0.035, a * 0.8))
	n.draw_set_transform(Vector2.ZERO)

# ---------- Snaryad va effektlar ----------
func _spr(group: String, v: int, p: Vector2, size: float, a: float, rot := 0.0) -> void:
	if a <= 0.01 or size <= 0: return
	_fx.draw_set_transform(p, rot)
	_fx.draw_texture_rect_region(Sprites.fx_tex, Rect2(-size / 2, -size / 2, size, size), Sprites.fx_rect(group, v), Color(1, 1, 1, minf(1, a)))
	_fx.draw_set_transform(Vector2.ZERO)

func _ring(p: Vector2, r: float, c: Color, w: float, ky := 0.5) -> void:
	_fx.draw_set_transform(p, 0, Vector2(1, ky))
	_fx.draw_arc(Vector2.ZERO, r, 0, TAU, 40, c, w)
	_fx.draw_set_transform(Vector2.ZERO)

func _draw_fx() -> void:
	if S == null: return
	for p in S.projectiles:
		if p.t < 0 or not S.visible[clampi(S.tile_of(p.x, p.y), 0, S.visible.size() - 1)]: continue
		var k: float = p.t / p.dur
		var z := lerpf(p.z0, p.z1, k)
		match p.kind:
			"torpedo":
				var a := U.to_screen(p.x, p.y, 1)
				_fx.draw_line(U.to_screen(p.x - (p.tx - p.sx) * 0.06, p.y - (p.ty - p.sy) * 0.06, 1), a, Color(0.9, 0.96, 1, 0.7), 2)
				_fx.draw_rect(Rect2(a.round() - Vector2.ONE, Vector2(3, 2)), Color("1a1916"))
			"arty", "grenade":
				_fx.draw_rect(Rect2(U.to_screen(p.x, p.y).round() - Vector2(2, 1), Vector2(4, 2)), Color(0, 0, 0, 0.3))
				var a := U.to_screen(p.x, p.y, 8 + sin(k * PI) * (90 if p.kind == "arty" else 35))
				_fx.draw_circle(a, 5, Color(1, 0.78, 0.4, 0.3))
				_fx.draw_circle(a, 2.5, Color("ffe09a"))
			"rocket":
				var d := (U.to_screen(p.tx, p.ty, p.z1) - U.to_screen(p.sx, p.sy, p.z0)).normalized()
				var a := U.to_screen(p.x, p.y, z)
				_fx.draw_line(a - d * 13, a - d * 5, Color(1, 0.65, 0.2, 0.8), 3)
				_fx.draw_line(a - d * 5, a + d * 4, Color("e8e8e8"), 2.5)
			"bomb": _fx.draw_circle(U.to_screen(p.x, p.y, z), 2.5, Color("2a2a26"))
			_:
				var a := U.to_screen(p.x, p.y, z)
				_fx.draw_circle(a, 4, Color(1, 0.9, 0.6, 0.3))
				_fx.draw_circle(a, 2, Color("fff3a0"))
	var big := view.grow(120)
	for f in S.effects:
		if f.t < 0 or not big.has_point(U.to_screen(f.x, f.y)): continue
		_draw_effect(f, f.t / f.dur)

func _draw_effect(f: Dictionary, k: float) -> void:
	var v := int(f.x * 7 + f.y * 13) & 1023
	var r: float = f.r
	var p := U.to_screen(f.x, f.y, f.z)
	match f.type:
		"exp":
			if k > 0.2:
				for i in 2: _spr("smoke", v + i, U.to_screen(f.x + cos(v + i * 3) * r * 0.3, f.y + sin(v + i * 3) * r * 0.3, f.z + 6 + k * 22 + i * 6), r * (1.2 + k * 1.8), minf(1, (k - 0.2) * 3) * (1 - k) * 0.9, v + i)
			for i in 3:
				var a := v + i * 2.1
				var d := r * 0.35 * (0.4 + k)
				_spr("fire", v + i, U.to_screen(f.x + cos(a) * d, f.y + sin(a) * d, f.z + 5 + k * 10), r * (1 + k * 1.4) * (0.8 if i else 1.1), 1.0 if k < 0.45 else (1 - k) / 0.55, a)
			if k < 0.35: _spr("flash", v, p - Vector2(0, 6), r * 2.6 * (0.6 + k), (1 - k / 0.35) * 0.9)
		"fire": _spr("fire", v, p - Vector2(0, k * 14), r * (1.6 + k), (k / 0.3 if k < 0.3 else (1 - k) / 0.7) * 0.95, v)
		"smoke": _spr("puff" if f.get("light", false) else "smoke", v, p - Vector2(0, k * 26), r * (1 + k * 2) * 2.6, (0.45 if f.get("light", false) else 0.7) * (1 - k) * minf(1, k * 6), v + k)
		"dust": _spr("puff", v, p - Vector2(0, 2 + k * 6), (3 + k * 7) * 2.6, 0.5 * (1 - k), v)
		"flash": _spr("flash", v, p, r * 3.4, 1 - k, v)
		"tracer": _fx.draw_line(p, U.to_screen(f.x2, f.y2, f.z2), Color(1, 0.94, 0.63, 1 - k), 1.2)
		"beam":
			var q := U.to_screen(f.x2, f.y2, f.z2)
			var c: Color = f.col if f.has("col") else Color(DB.teams[f.team].light)
			var w := 1.8 if f.has("wide") else 1.0
			_fx.draw_line(p, q, Color(c, (1 - k) * 0.35), 6 * w)
			_fx.draw_line(p, q, Color(1, 1, 1, 1 - k), 2 * w)
		"flame":
			for i in 7:
				var q := fmod(i / 7.0 + k * 0.6, 1)
				_spr("fire", v + i, U.to_screen(lerpf(f.x, f.x2, q), lerpf(f.y, f.y2, q), 8 - q * 3), (3 + q * 7) * 2, (1 - k) * 0.9, i)
		"shock": _ring(p, maxf(1, r * k * 1.414), Color(1, 0.9, 0.7, (1 - k) * 0.8), 4 * (1 - k) + 1)
		"pulse": _ring(p, r * (0.2 + k * 0.8) * 1.414, Color(0.89, 0.75, 0.43, (1 - k) * 0.85), 5 * (1 - k) + 1)
		"bubble": _ring(p - Vector2(0, 8), r * 1.3, Color(0.55, 0.86, 1, (1 - k) * 0.9), 1.5, 0.7)
		"spark": _fx.draw_rect(Rect2(p - Vector2(1.5, 1.5), Vector2(3, 3)), Color(1, 0.78, 0.4, 1 - k))
		"heal":
			var c := Color(0.43, 1, 0.5, 1 - k)
			p = (p - Vector2(0, k * 14)).round()
			_fx.draw_rect(Rect2(p - Vector2(1, 3), Vector2(2, 6)), c)
			_fx.draw_rect(Rect2(p - Vector2(3, 1), Vector2(6, 2)), c)

# ---------- Tuman ustidagi belgilar ----------
func _bar(p: Vector2, w: float, f: float, c := Color.TRANSPARENT) -> void:
	p = p.round()
	if c.a == 0: c = Color("3ccf5a") if f > 0.6 else Color("f0cd45") if f > 0.3 else Color("cf3a2c")
	_over.draw_rect(Rect2(p - Vector2.ONE, Vector2(roundf(w) + 2, 4)), Color("0e0c0a"))
	_over.draw_rect(Rect2(p, Vector2(maxf(1, roundf(w * clampf(f, 0, 1))), 2)), c)

func _text(p: Vector2, s: String, c: Color, size := 9) -> void:
	_over.draw_string_outline(ThemeDB.fallback_font, p, s, HORIZONTAL_ALIGNMENT_CENTER, 60, size, 3, Color("0e0c0a"))
	_over.draw_string(ThemeDB.fallback_font, p, s, HORIZONTAL_ALIGNMENT_CENTER, 60, size, c)

func _draw_over() -> void:
	if S == null: return
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			var e := it.e
			if e == null: continue
			var marked := selected.has(e.id) or hover == e.id
			var top := it.pos + Vector2(0, it.parts[0][0].off.y - 6)
			if not e.is_unit:
				var icon := top - Vector2(30, 3)
				if e.repairing and fmod(S.time * 3, 1) < 0.6: _text(icon, "TA'MIR", Color("f4f2ea"), 8)
				elif e.owner == 0 and e.def.power < 0 and S.players[0].low_power and e.built >= 1 and fmod(S.time * 2.5, 1) < 0.6: _text(icon, "ENERGIYA!", Color("f0cd45"), 8)
				if not e.garrison.is_empty(): _text(icon, "%d/%d" % [e.garrison.size(), e.gar_cap()], Color(DB.teams[e.owner].light))
				if e.cap_t > 0: _bar(top + Vector2(-9, 5), 18, e.cap_t / e.def.hold, Color(DB.teams[e.cap_by].light))
				if e.def.has("income") and e.owner < 2 and e.built >= 1: _bar(top + Vector2(-9, 5), 18, e.inc_t / e.def.income.every, Color("f0cd45"))
				if marked or e.hp < e.max_hp: _bar(top - Vector2((e.w + e.h) * 7.2, 0), (e.w + e.h) * 14.4, e.hp / e.max_hp)
				continue
			if not marked and (e.owner != 0 or e.hp >= e.max_hp * 0.999): continue
			var w := 12.0 if e.infantry else e.radius * 2.4
			_bar(top - Vector2(w / 2, 0), w, e.hp / e.max_hp)
			if e.def.has("shield"): _over.draw_rect(Rect2((top - Vector2(w / 2, 3)).round(), Vector2(roundf(w * e.shield / e.def.shield.max), 1)), Color("7fd6ff"))
			if e.cargo > 0 and marked: _over.draw_rect(Rect2((top + Vector2(-w / 2, 3)).round(), Vector2(roundf(w * e.cargo / e.def.capacity), 1)), Color("f0cd45"))
			if e.def.has("ammo") and e.owner == 0 and marked:
				for i in e.ammo: _over.draw_rect(Rect2((top + Vector2(-w / 2 + i * 4, 3)).round(), Vector2(3, 1)), Color("ffe09a"))
			if e.stance and marked: _over.draw_rect(Rect2((top + Vector2(-w / 2 - 6, -1)).round(), Vector2(4, 4)), PATROL if e.stance == Ent.HOLD else Color("ff8a5a"))
			if marked and S.relief and not e.is_air() and not e.naval and S.level(e) > 0:
				var q := top + Vector2(w / 2 + 7, 1)
				_over.draw_colored_polygon(PackedVector2Array([q + Vector2(-4, 3), q + Vector2(4, 3), q + Vector2(0, -4)]), Color("ffe09a"))
			if marked and S.in_cover(e): _over.draw_circle(top + Vector2(w / 2 + 15, 1), 3, Color("5fbf4a"))
			for i in e.rank(): _over.draw_rect(Rect2((top + Vector2(-3 + i * 4, -6)).round(), Vector2(3, 3)), Color("f0cd45"))
	_draw_orders()
	for id: int in selected:
		var b := S.get_ent(id)
		if b and not b.is_unit and b.owner == 0 and b.rally != Vector2.INF:
			var q := U.to_screen(b.rally.x, b.rally.y)
			_over.draw_dashed_line(U.to_screen(b.x, b.y), q, SEL, 1, 4)
			_ellipse(_over, q, 4, SEL)
	for st in S.strikes: _draw_strike(st)
	_draw_ghost()
	if marker_t < 0.6:
		_ellipse(_over, U.to_screen(marker.x, marker.y), (16 * (1 - marker_t / 0.6) + 4) * 1.4, marker_col)

## Tanlangan birliklarning yo'li: joriy manzil, keyin navbat
func _draw_orders() -> void:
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
			_over.draw_dashed_line(p, to, c, 1, 5)
			_over.draw_rect(Rect2(to.round() - Vector2.ONE, Vector2(3, 3)), c)
			p = to

func _draw_strike(st: Dictionary) -> void:
	var p := U.to_screen(st.x, st.y)
	var r: float = st.radius * T * 1.414
	var k := minf(1, st.t / st.delay)
	var c := Color(1, 0.24, 0.16, 0.6 + 0.4 * sin(S.time * 12))
	_ellipse(_over, p, r, c)
	_ellipse(_over, p, r * (1 - k), c)
	if st.kind == "orbital":
		var a := maxf(0, (k - 0.55) / 0.45)
		if a > 0:
			var w := 4 + a * 22
			_over.draw_rect(Rect2(p.x - w, p.y - 900, w * 2, 900), Color(0.47, 0.86, 1, 0.3 * a))
			_over.draw_rect(Rect2(p.x - w * 0.4, p.y - 900, w * 0.8, 900), Color(0.94, 1, 1, 0.4 + a * 0.6))
	elif k > 0.5:
		var m := p - Vector2(0, 700 * (1 - (k - 0.5) / 0.5))
		_over.draw_rect(Rect2(m + Vector2(-3, -50), Vector2(6, 28)), Color(1, 0.7, 0.3, 0.7))
		_over.draw_rect(Rect2(m + Vector2(-3, -22), Vector2(6, 22)), Color("dddddd"))
		_over.draw_colored_polygon(PackedVector2Array([m + Vector2(-3, 0), m + Vector2(3, 0), m + Vector2(0, 7)]), Color("cc3333"))

func _tile_poly(x: int, y: int, c: Color) -> void:
	_over.draw_colored_polygon(PackedVector2Array([U.to_screen(x * T + 1, y * T + 1), U.to_screen(x * T + 31, y * T + 1), U.to_screen(x * T + 31, y * T + 31), U.to_screen(x * T + 1, y * T + 31)]), c)

func _draw_ghost() -> void:
	if ghost == "": return
	if ghost == "wall":
		for c in Economy.wall_line(wall_from if wall_from.x >= 0 else ghost_tile, ghost_tile):
			_tile_poly(c.x, c.y, Color(0.3, 1, 0.3, 0.35) if S.can_place("wall", c.x, c.y, 0, true) else Color(1, 0.24, 0.24, 0.4))
		return
	var d: Dictionary = DB.buildings[ghost]
	var good := S.can_place(ghost, ghost_tile.x, ghost_tile.y, 0, true)
	for y in range(ghost_tile.y, ghost_tile.y + int(d.h)):
		for x in range(ghost_tile.x, ghost_tile.x + int(d.w)):
			var tile_ok := x >= 0 and y >= 0 and x < S.W and y < S.H
			if tile_ok:
				var i := y * S.W + x
				tile_ok = (S.terrain[i] == U.Ter.WATER if d.get("naval", false) else S.terrain[i] < 2) and not S.bld[i] and S.ore[i] == 0 and S.explored[i] == 1
			_tile_poly(x, y, Color(0.3, 1, 0.3, 0.3) if good else Color(1, 0.78, 0.3, 0.35) if tile_ok else Color(1, 0.24, 0.24, 0.4))
	var it := Item.new()
	it.pos = U.to_screen((ghost_tile.x + d.w / 2) * T, (ghost_tile.y + d.h / 2) * T).round()
	_model_parts(it, ghost, DB.team_id(0), 5, 0, 1, 0, -PI / 4, Vector2.ZERO, 0, 0.6)
	for q in it.parts: _blit(_over, q[0], q[2], q[3])

func _draw_bridges() -> void:
	if S == null: return
	for e in S.entities:
		if e.kind != "bridge" or not e.seen or not view.grow(120).has_point(U.to_screen(e.x, e.y)): continue
		var along := e.w >= e.h
		var a := Vector2(e.tx * T, e.ty * T) + (Vector2(-2, 3) if along else Vector2(3, -2))
		var b := Vector2((e.tx + e.w) * T, (e.ty + e.h) * T) + (Vector2(2, -3) if along else Vector2(-3, 2))
		var p: Array[Vector2] = [U.to_screen(a.x, a.y), U.to_screen(b.x, a.y), U.to_screen(b.x, b.y), U.to_screen(a.x, b.y)]
		var dk := 0.75 if e.hp / e.def.hp < 0.5 else 1.0
		var dn := Vector2(0, 7)
		var col := func(r: int, g: int, bb: int) -> Color: return Color8(int(r * dk), int(g * dk), int(bb * dk))
		var n := _bridges
		n.draw_colored_polygon(PackedVector2Array([p[3], p[2], p[2] + dn, p[3] + dn]), col.call(58, 44, 30))
		n.draw_colored_polygon(PackedVector2Array([p[1], p[2], p[2] + dn, p[1] + dn]), col.call(74, 56, 38))
		n.draw_colored_polygon(PackedVector2Array(p), col.call(132, 100, 64))
		var cnt := maxi(e.w, e.h) * 6
		for k in range(1, cnt):
			var t := float(k) / cnt
			if along: n.draw_line(p[0].lerp(p[1], t), p[3].lerp(p[2], t), col.call(92, 68, 42), 1.0)
			else: n.draw_line(p[0].lerp(p[3], t), p[1].lerp(p[2], t), col.call(92, 68, 42), 1.0)
		var up := Vector2(0, -3)
		var rails := [[p[0], p[1]], [p[3], p[2]]] if along else [[p[0], p[3]], [p[1], p[2]]]
		for r: Array in rails: n.draw_line(r[0] + up, r[1] + up, col.call(60, 46, 32), 2.0)
