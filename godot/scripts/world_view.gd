class_name WorldView
extends Node2D
## Dunyoni chizish. Qatlamlar (pastdan yuqoriga): yer, ko'priklar, soyalar (bitta niqob), ruda va
## tanlash belgilari, chuqurlik bo'yicha saralangan obyektlar, havo birliklari, HP va belgilar.
## O'yin holatini o'zgartirmaydi.

const T := U.TILE
const SEL := Color("9cff9c")
const SEL_ENEMY := Color("ec6a50")

class Item:
	var d: float
	var pos: Vector2
	var tree := ""          # daraxt/qoya sprite kaliti
	var e: Ent
	var parts: Array = []   # [[Spr, soya, pos, alpha], ...]

var S: Sim
var selected := {}          # id -> true
var marker := Vector2.INF
var marker_t := 1.0
var view := Rect2()         # ko'rinadigan ekran sohasi (proyeksiya koordinatalarida)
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
var _over := Node2D.new()

func _init() -> void:
	_sh_group.self_modulate = Color(1, 1, 1, 92 / 255.0)
	for n: Node2D in [terrain, _bridges, _sh_group, _decals, _objects, _over]: add_child(n)
	_sh_group.add_child(_shadows)
	_bridges.draw.connect(_draw_bridges)
	_shadows.draw.connect(_draw_shadows)
	_decals.draw.connect(_draw_decals)
	_objects.draw.connect(_draw_objects)
	_over.draw.connect(_draw_over)

func start(sim: Sim) -> void:
	S = sim
	selected.clear()
	terrain.build(S)
	_statics.clear()
	_water.clear()
	for y in S.H:
		for x in S.W:
			var i := y * S.W + x
			match S.terrain[i]:
				U.Ter.TREE:
					for k in 1 + int(U.hash2(x, y, 70) * 2.2):
						var sc := U.jround((0.75 + U.hash2(x, y, 85 + k) * 0.45) * 8)
						_static((x + 0.2 + U.hash2(x, y, 71 + k) * 0.6) * T, (y + 0.2 + U.hash2(x, y, 75 + k) * 0.6) * T, "tree|%d|%d" % [int(U.hash2(x, y, 80 + k) * 4), sc])
				U.Ter.ROCK:
					for k in 2:
						var sc := U.jround((0.9 + U.hash2(x, y, 60 + k) * 0.5) * 4)
						_static((x + 0.3 + U.hash2(x, y, 30 + k) * 0.5) * T, (y + 0.3 + U.hash2(x, y, 40 + k) * 0.5) * T, "rock|%d|%d" % [int(U.hash2(x, y, 50 + k) * 6), sc])
				U.Ter.WATER: _water.append(i)
	_statics.sort_custom(func(a: Item, b: Item) -> bool: return a.d < b.d)

func _static(x: float, y: float, key: String) -> void:
	var it := Item.new()
	it.d = x + y
	it.pos = U.to_screen(x, y).round()
	it.tree = key
	var p := Sprites.pair(key)
	it.parts = [[p[0], p[1], it.pos, 1.0]]
	_statics.append(it)

func ent_pos(e: Ent) -> Vector2:
	if not e.is_unit: return U.to_screen(e.x, e.y)
	return U.to_screen(lerpf(e.lx, e.x, alpha), lerpf(e.ly, e.y, alpha))

## Har kadrda: ko'rinadigan obyektlar ro'yxati va qatlamlarni qayta chizish
func refresh(p_view: Rect2, p_alpha: float) -> void:
	if S == null: return
	view = p_view
	alpha = p_alpha
	var big := view.grow_individual(110, 180, 110, 140)
	_ground.clear()
	_air.clear()
	var dyn: Array[Item] = []
	for e in S.entities:
		if e.kind == "bridge": continue
		var p := ent_pos(e)
		if not big.has_point(p): continue
		var it := Item.new()
		it.e = e
		it.d = e.x + e.y
		it.pos = p.round()
		if e.is_unit: _unit_parts(it)
		else: _building_parts(it)
		if e.is_air(): _air.append(it)
		else: dyn.append(it)
	var by_d := func(a: Item, b: Item) -> bool: return a.d < b.d
	dyn.sort_custom(by_d)
	_air.sort_custom(by_d)
	# statik ro'yxat oldindan saralangan: birlashtirish yetarli
	var k := 0
	for s in _statics:
		if not big.has_point(s.pos): continue
		while k < dyn.size() and dyn[k].d <= s.d:
			_ground.append(dyn[k])
			k += 1
		_ground.append(s)
	while k < dyn.size():
		_ground.append(dyn[k])
		k += 1
	for n: Node2D in [_bridges, _shadows, _decals, _objects, _over]: n.queue_redraw()

func _part(it: Item, key: String, pos: Vector2, a := 1.0) -> void:
	var p := Sprites.pair(key)
	it.parts.append([p[0], p[1], pos, a])

func _unit_parts(it: Item) -> void:
	var e := it.e
	if e.naval: it.pos.y = roundf(it.pos.y + sin(S.time * 2 + e.id) * 0.6)
	_part(it, Sprites.unit_key(e, S.time), it.pos)
	if e.infantry: return
	var pv: Variant = Sprites.models[e.kind].turret
	if pv != null:
		var a := Sprites.qdir(e.dir) / 32.0 * TAU
		var o := Vector2(pv[0], pv[1]).rotated(a)
		_part(it, "ut|%s|%d|%d|1" % [e.kind, DB.team_id(e.owner), Sprites.qdir(e.tdir)], (it.pos + U.to_screen(o.x, o.y)).round())
	if e.is_air() and not e.def.get("plane", false):
		_part(it, "rotor|%d" % ((int(S.time * 20) + e.id) % 4), it.pos, 0.75)

func _building_parts(it: Item) -> void:
	var e := it.e
	var team := DB.team_id(e.owner)
	var kind := e.kind
	if kind == "house" and e.floors > 1: kind += str(e.floors)
	var stage := 5 if e.built >= 1 else mini(4, int(e.built * 5))
	var f: float = e.hp / e.def.hp
	var dmg := 0 if stage < 5 or f >= 0.5 else 1 if f >= 0.25 else 2
	_part(it, "b|%s|%d|%d|%d|%d|0" % [kind, team, stage, dmg, int(S.time * 1.6 + e.id * 0.37) % 2], it.pos)
	if stage < 5: return
	var m: Dictionary = Sprites.models[kind]
	if m.turret != null:
		_part(it, "bt|%s|%d|%d" % [kind, team, Sprites.qdir(e.tdir)], (it.pos + U.to_screen(m.turret[0], m.turret[1])).round())
	if m.part != null:
		_part(it, "bp|%s|%d|%d" % [kind, team, (int(S.time * 5) + e.id) % 16], (it.pos + U.to_screen(m.part[0], m.part[1])).round())

static func _blit(n: Node2D, s: Sprites.Spr, p: Vector2, a := 1.0) -> void:
	n.draw_texture_rect_region(s.t, Rect2(p + s.off, s.src.size), s.src, Color(1, 1, 1, a))

func _visible_tile_pos(i: int) -> Vector2:
	return U.to_screen((i % S.W) * T + T / 2.0, (i / S.W) * T + T / 2.0).round()

func _ore_key(i: int) -> String:
	return "ore|%d|%d" % [mini(5, 1 + S.ore[i] / 90), (i % S.W * 7 + i / S.W * 13) % 6]

func _draw_shadows() -> void:
	if S == null: return
	var v := view.grow(40)
	for i in S.ore.size():
		if S.ore[i] <= 0: continue
		var p := _visible_tile_pos(i)
		if v.has_point(p):
			var sh: Sprites.Spr = Sprites.pair(_ore_key(i))[1]
			if sh: _blit(_shadows, sh, p)
	for w in S.wells: _blit(_shadows, Sprites.pair(_well_key(w))[1], _visible_tile_pos(w))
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
	for i in S.ore.size():
		if S.ore[i] <= 0: continue
		var p := _visible_tile_pos(i)
		if v.has_point(p): _blit(n, Sprites.pair(_ore_key(i))[0], p)
	# suv yuzasidagi yaltirashlar
	for i in _water:
		var x := i % S.W
		var y := i / S.W
		if not v.has_point(U.to_screen(x * T, y * T)): continue
		for k in 2:
			var ph := U.hash2(x, y, 200 + k)
			var life := fmod(S.time * (0.6 + ph * 0.8) + ph * 5, 3)
			if life > 1.2: continue
			var p := U.to_screen(x * T + fmod(ph * 97 + S.time * 6, T), y * T + U.hash2(x, y, 210 + k) * T).round()
			var c := Color("3e86aa") if life < 0.4 or life > 0.8 else Color("8cc4dc")
			n.draw_rect(Rect2(p, Vector2(3, 1)), c)
			n.draw_rect(Rect2(p + Vector2(1, -1), Vector2.ONE), c)
	for w in S.wells: _blit(n, Sprites.pair(_well_key(w))[0], _visible_tile_pos(w))
	for id: int in selected:
		var e: Ent = S.by_id.get(id)
		if e == null: continue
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
			for q: Array in it.parts: _blit(_objects, q[0], q[2], q[3])

func _draw_over() -> void:
	if S == null: return
	for list: Array[Item] in [_ground, _air]:
		for it in list:
			if it.e == null: continue
			var f: float = it.e.hp / it.e.def.hp
			if f >= 1 and not selected.has(it.e.id): continue
			if it.e.owner == 2 and not selected.has(it.e.id): continue
			var w := maxf(10, it.e.radius * 2) if it.e.is_unit else it.e.w * 22.0
			var top: float = it.parts[0][0].off.y - 6
			var p := (it.pos + Vector2(-w / 2, top)).round()
			_over.draw_rect(Rect2(p - Vector2.ONE, Vector2(roundf(w) + 2, 4)), Color("0e0c0a"))
			_over.draw_rect(Rect2(p, Vector2(maxf(1, roundf(w * f)), 2)), Color("3ccf5a") if f > 0.6 else Color("f0cd45") if f > 0.3 else Color("cf3a2c"))
	if marker_t < 0.6:
		_ellipse(_over, U.to_screen(marker.x, marker.y), (16 * (1 - marker_t / 0.6) + 4) * 1.4, SEL)

func _draw_bridges() -> void:
	if S == null: return
	for e in S.entities:
		if e.kind != "bridge" or not view.grow(120).has_point(U.to_screen(e.x, e.y)): continue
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
