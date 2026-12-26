class_name MapGen3
extends MapGen2
## "Temirga boy yarim orol" (Sim.gen = 6). Shimolda quruqlik, undan janubga, dengizga cho'zilgan yarim orol:
## tor bo'yin va kengaygan uchi, ichida zich boy temir konlari. Uning atrofi bitta tutash dengiz, kemalar aylanib o'tadi.
## 2 dan ortiq o'yinchida quruqlik chap va o'ng chetdan ham pastga davom etadi, bazalar shu yerda.
## Xarita ekranda chap-o'ng simmetrik: katak (x, y) ning juftligi (y, x).

const SEATS := {
	2: [[-0.62, -0.62]], 4: [[-0.8, -0.72], [-0.8, 0.62]], 6: [[-0.8, -0.78], [-0.8, 0], [-0.8, 0.78]], 8: [[-0.82, -0.82], [-0.82, -0.27], [-0.82, 0.27], [-0.82, 0.82]]}
const ARM := 22.0       # yon quruqlikning eni (katak)

func _mir(i: int) -> int:
	return i % W * W + i / W

func _twin(p: Vector2i) -> Vector2i:
	return Vector2i(p.y, p.x)

func _mirb(i: int, m: int) -> int:
	return i % m * m + i / m

func _coarse(b: int, cell: float) -> PackedFloat32Array:
	var n := _fbm(cell)
	var k := _k(b)
	var m := 2 * k + 1
	var out := PackedFloat32Array()
	out.resize(m * m)
	for y in m:
		for x in y + 1:
			var v := n[clampi(a + (y - k) * b, 0, H - 1) * W + clampi(a + (x - k) * b, 0, W - 1)]
			out[y * m + x] = v
			out[x * m + y] = v
	return out

## Katakning markazdan ekran bo'ylab masofasi (katakda): x — o'ngga, y — pastga
func _pos(x: float, y: float) -> Vector2:
	return Vector2(x - y, x + y - 2 * a) / sqrt(2.0)

func _tile(p: Vector2) -> Vector2i:
	var u := p.x * sqrt(2.0)
	var v := p.y * sqrt(2.0) + 2 * a
	return Vector2i(U.jround((v + u) / 2), U.jround((v - u) / 2))

func _north() -> float:
	return -size / 2.0 + maxf(22.0, size * 0.34)   # shimoliy quruqlikning qirg'og'i

## Yarim orolning shu balandlikdagi yarim eni: bo'yin tor, uchiga yaqin keng, oxiri yumaloq
func _half_width(y: float) -> float:
	var half := size / 2.0
	var top := _north()
	var tip := half * 0.74
	if y > tip: return 0
	var neck := maxf(6.5, half * 0.15)
	var wide := maxf(11.0, half * 0.4 if slots == 2 else minf(half * 0.4, half - ARM - 14.0))   # yon quruqlik bilan orasida kema o'tadi
	var t := clampf((y - top) / (tip - top), 0, 1)
	if t < 0.3: return neck
	if t < 0.55: return lerpf(neck, wide, smoothstep(0.3, 0.55, t))
	return wide * sqrt(maxf(0, 1 - pow((t - 0.55) / 0.5, 2)))

func _generate(relief: bool) -> void:
	var half := size / 2.0
	var fields: Array[Array] = []
	var first: Array[Vector2i] = []
	for q: Array in SEATS[slots]:
		var at := Vector2(q[0], q[1]) * half
		var lim := half - 11.5
		at = at.clamp(Vector2(-lim, -lim), Vector2(lim, lim))
		if slots == 2: at.y = clampf(_north() - 10.0, -lim, lim)   # Kema zavodi bazadan qurilsin
		first.append(_tile(at))
		var up := 1.0 if at.y < half * 0.3 else -1.0     # konlar quruqlik ichkarisida
		for f: Array in ([[9.0, -4.0, 3.0], [7.0, 6.0, 2.5]] if size < 64 else [[9.0, -3.0, 3.0], [-1.0, -9.0 if at.y > -lim + 6 else 9.0, 2.5]] if slots == 2 else [[-1.0, 9.0 * up, 2.5], [6.0, 7.0 * up, 2.5]]):
			var c := _tile(at + Vector2(f[0], f[1]))
			fields.append([c.x, c.y, f[2], false])
	starts = first.duplicate()
	for s in first: starts.append(_twin(s))
	# yarim orol konlari: qator-qator, keng joyda juft
	var y := _north() + maxf(7.0, half * 0.2)
	while _half_width(y + 3) > 4.5:
		var w := _half_width(y)
		var c := _tile(Vector2(-w * 0.52 if w > 9.5 else 0.0, y))
		fields.append([c.x, c.y, 3.5 if w > 9.5 else 3.0, true])
		if w > 22: 
			var o := _tile(Vector2(0, y + 5))
			fields.append([o.x, o.y, 3.5, true])
		y += maxf(9.5, half * 0.17)
	for attempt in 12:
		terrain.fill(GRASS); height.fill(0); ramp.fill(0); ore.fill(0); ice.fill(0)
		for yy in H: for x in W: if absi(x - yy) > a or absi(x + yy - (W - 1)) > a: terrain[yy * W + x] = EDGE
		_shape(relief, fields)
		if relief:
			_ramps()
			_join()
		var seen: PackedByteArray = _reach(_at(starts[0]))[1]
		if starts.all(func(s: Vector2i) -> bool: return seen[_at(s)] == 1): break
	wells = PackedInt32Array()
	for f in fields:
		var w: int = f[1] * W + f[0]
		wells.append(w)
		if _mir(w) != w: wells.append(_mir(w))
		_field_ore(f)
	_plants(fields)
	bridges = []
	_open_ways()
	# xarita chetidagi yakka qirg'oq parchalari
	var land_: PackedByteArray = _reach(_at(starts[0]))[1]
	for i in N: if terrain[i] < 2 and not land_[i] and height[i] == 0 and _shore(i): _set_t(i, WATER)
	_trim()
	_untouch()
	var T := U.TILE
	rect = Rect2(-a * T, (W - a) * T / 2.0, 2 * a * T, a * T)

func _shape(relief: bool, fields: Array[Array]) -> void:
	var k := _k(B)
	var m := 2 * k + 1
	var en := _coarse(B, 14)
	var wn := _coarse(B, 9)
	var lock := PackedInt32Array()
	var water := PackedInt32Array()
	lock.resize(m * m)
	water.resize(m * m)
	var half := size / 2.0
	for i in m * m:
		var x := a + (i % m - k) * B
		var y := a + (i / m - k) * B
		var p := _pos(x, y)
		var j := (wn[i] - 0.5) * 9.0   # qirg'oq notekis
		for s in starts: if U.hyp(x - s.x, y - s.y) < 10.5: lock[i] = 1
		for f in fields:
			for c: Vector2i in [Vector2i(f[0], f[1]), Vector2i(f[1], f[0])]:
				if U.hyp(maxf(0, absf(x - c.x) - 2), maxf(0, absf(y - c.y) - 2)) <= f[2] + 0.5: lock[i] = 1
		var dry := p.y < _north() + j or absf(p.x) < _half_width(p.y) + (j * 0.4 if p.y > _north() + half * 0.35 and p.y < half * 0.6 else 0.0)
		if slots > 2: dry = dry or absf(p.x) > half - ARM + j * 0.5
		water[i] = int(not dry and lock[i] == 0)
	water = _solid(water, m)
	_no_touch(water, m, lock)
	var lv := PackedInt32Array()
	lv.resize(m * m)
	if relief:
		var hill := _mass(en, m, 0.13, func(i: int) -> bool: return lock[i] == 0 and not _any(water, m, i, 1, 1))
		for i in m * m: lv[i] = hill[i]
		_no_touch(lv, m, lock)
	for i in N:
		if terrain[i] == EDGE: continue
		if _smooth(water, B, i % W, i / W, 1): terrain[i] = WATER
		else: height[i] = _smooth(lv, B, i % W, i / W, 1)
	var beach := PackedInt32Array()
	for i in N: if terrain[i] == GRASS and _shore(i): beach.append(i)
	for i in beach: terrain[i] = SAND
