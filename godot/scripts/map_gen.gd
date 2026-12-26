class_name MapGen
## Birinchi xarita generatori (kampaniya va eski saqlashlar). Natijasi o'zgarmasin: tests/golden.json bilan solishtiriladi.

const GRASS := U.Ter.GRASS
const SAND := U.Ter.SAND
const WATER := U.Ter.WATER
const ROCK := U.Ter.ROCK
const TREE := U.Ter.TREE
const EDGE := U.Ter.EDGE
const CHASM := U.Ter.CHASM
const NB4: Array[Vector2i] = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]

var R: U.Rng
var W: int
var H: int
var N: int
var a: int
var size: int
var terrain := PackedByteArray()
var ore := PackedInt32Array()
var height := PackedInt32Array()
var ramp := PackedByteArray()
var road := PackedByteArray()
var ice := PackedByteArray()       # muz: ustidan yuriladi, lekin qurib bo'lmaydi (yer turi GRASS)
var starts: Array[Vector2i] = []
var wells := PackedInt32Array()
var bridges: Array[PackedInt32Array] = []
var rect: Rect2

func _init(seed_: int, size_: int, relief := true) -> void:
	size = size_
	R = U.Rng.new(seed_)
	a = U.jround(size / sqrt(2.0))
	W = 2 * a + 1
	H = W
	N = W * H
	terrain.resize(N); ore.resize(N); height.resize(N); ramp.resize(N); road.resize(N); ice.resize(N)
	_generate(relief)

static func passable(t: int) -> bool:
	return t < 2

func _noise(cell: float) -> PackedFloat32Array:
	var gw := ceili(W / cell) + 2
	var gh := ceili(H / cell) + 2
	var g := PackedFloat32Array()
	g.resize(gw * gh)
	for i in g.size(): g[i] = R.next()
	var out := PackedFloat32Array()
	out.resize(N)
	for y in H:
		var fy := y / cell
		var iy := int(fy)
		var ty := fy - iy
		ty = ty * ty * (3 - 2 * ty)
		for x in W:
			var fx := x / cell
			var ix := int(fx)
			var tx := fx - ix
			tx = tx * tx * (3 - 2 * tx)
			var k := iy * gw + ix
			var p := g[k]
			var q := g[k + 1]
			var r := g[k + gw]
			var s := g[k + gw + 1]
			out[y * W + x] = p + (q - p) * tx + (r - p) * ty + (p - q - r + s) * tx * ty
	return out

func _fbm(cell: float) -> PackedFloat32Array:
	var p := _noise(cell)
	var q := _noise(cell / 2)
	var r := _noise(cell / 4)
	for i in N: p[i] = p[i] * 0.6 + q[i] * 0.28 + r[i] * 0.12
	return p

## To'rtburchak ichidagi nuqta: fu — chapdan o'ngga (-1..1), fv — yuqoridan pastga (-1..1)
func _pt(fu: float, fv: float) -> Array[float]:
	var u := fu * a
	var v := (W - 1) + fv * a
	return [(v + u) / 2, (v - u) / 2]

func _generate(relief: bool) -> void:
	var hn := _fbm(14)
	var rn := _fbm(10)
	var tn := _fbm(7)
	var sn := _fbm(9)
	for i in N:
		var t := GRASS
		if hn[i] < 0.3: t = WATER
		elif rn[i] > 0.7: t = ROCK
		elif tn[i] > 0.66: t = TREE
		elif sn[i] > 0.6 or hn[i] < 0.34: t = SAND
		terrain[i] = t

	# Bazalar chap va o'ng chetda
	var sp := _pt(-1 + 12.0 / a, 0)
	var s0 := Vector2i(U.jround(sp[0]), U.jround(sp[1]))
	starts = [s0, Vector2i(W - 1 - s0.x, H - 1 - s0.y)]
	for s in starts:
		for y in range(-9, 10):
			for x in range(-9, 10):
				var d := U.hyp(x, y)
				var tx := s.x + x
				var ty := s.y + y
				var inside := tx >= 0 and ty >= 0 and tx < W and ty < H
				if d < 7.5:
					if inside: terrain[ty * W + tx] = GRASS
				elif d < 9 and R.next() < 0.5:
					if inside and terrain[ty * W + tx] != GRASS: terrain[ty * W + tx] = SAND

	var b := starts[0]
	var b1 := starts[1]
	var t1 := _pt(0.15, 0.65)
	var t2 := _pt(-0.15, -0.65)
	_carve(b.x, b.y, W / 2.0, H / 2.0, 1.6)
	_carve(b.x, b.y, t1[0], t1[1], 1.2)
	_carve(b.x, b.y, t2[0], t2[1], 1.2)
	_carve(b1.x, b1.y, W / 2.0, H / 2.0, 1.6)
	_carve(b1.x, b1.y, W - 1 - t1[0], H - 1 - t1[1], 1.2)
	_carve(b1.x, b1.y, W - 1 - t2[0], H - 1 - t2[1], 1.2)

	# Baza yonidagi ko'l
	for y in range(-5, 6):
		for x in range(-6, 7):
			var d := U.hyp(x / 1.3, y)
			var tx := b1.x - 12 + x
			var ty := b1.y - 4 + y
			if tx < 0 or ty < 0 or tx >= W or ty >= H: continue
			if d < 3.4 + R.next() * 0.6: terrain[ty * W + tx] = WATER
			elif d < 4.6 and terrain[ty * W + tx] == WATER: terrain[ty * W + tx] = SAND

	_ore_field(b.x + 8, b.y - 3, 3, false)
	_ore_field(b.x + 2, b.y - 11, 2.5, false)
	var c1 := _pt(-0.12, 0.12)
	var c2 := _pt(0.05, -0.62)
	var c3 := _pt(-0.45, 0.6)
	_ore_field(c1[0], c1[1], 3.5, true)
	_ore_field(c2[0], c2[1], 3, true)
	if size >= 64: _ore_field(c3[0], c3[1], 2.5, false)

	if relief: _build_relief()
	# 180° simmetriya
	for i in range(N / 2 + 1, N):
		var j := N - 1 - i
		terrain[i] = terrain[j]; ore[i] = ore[j]; height[i] = height[j]; ramp[i] = ramp[j]
	var all_wells := PackedInt32Array()
	for w in wells:
		all_wells.append(w)
		all_wells.append(N - 1 - w)
	for y in H:
		for x in W:
			if absi(x - y) > a or absi(x + y - (W - 1)) > a: terrain[y * W + x] = EDGE
	for i in N:
		if terrain[i] >= 2: ore[i] = 0
	if relief:
		for rnd in 20:
			for s in starts: _flatten_base(s)
			var p := _limit_slopes()
			var q := _connect_relief()
			if not p and not q and rnd > 0: break
		_limit_slopes()
		_carve_ravines(all_wells)
	wells = PackedInt32Array()
	for w in all_wells:
		if terrain[w] != EDGE: wells.append(w)
	var T := U.TILE
	rect = Rect2(-a * T, (W - a) * T / 2.0, 2 * a * T, a * T)

func _flatten_base(s: Vector2i) -> void:
	for oy in range(-12, 13):
		for ox in range(-12, 13):
			var tx := s.x + ox
			var ty := s.y + oy
			if tx >= 0 and ty >= 0 and tx < W and ty < H and ox * ox + oy * oy <= 144 and terrain[ty * W + tx] != WATER:
				height[ty * W + tx] = 0

## Bazalarni bog'laydigan ilonsimon yo'l
func _carve(ax: float, ay: float, bx: float, by: float, width: float) -> void:
	var x := ax
	var y := ay
	var steps := 0
	while absf(x - bx) > 1 or absf(y - by) > 1:
		if steps >= 2000: break
		steps += 1
		var ang := atan2(by - y, bx - x) + (R.next() - 0.5) * 1.4
		x += cos(ang)
		y += sin(ang)
		var oy := -width
		while oy <= width:
			var ox := -width
			while ox <= width:
				var tx := U.jround(x + ox)
				var ty := U.jround(y + oy)
				if tx >= 0 and ty >= 0 and tx < W and ty < H:
					var i := ty * W + tx
					road[i] = 1
					var t := terrain[i]
					if t == WATER or t == ROCK or t == TREE:
						terrain[i] = SAND if U.hyp(ox, oy) > width - 0.5 else GRASS
				ox += 1
			oy += 1

## r kasr bo'lishi mumkin: JS dagi kabi indeks butun songa tushadi (W toq), shuning uchun kasr koordinatalar saqlanadi
func _ore_field(cxf: float, cyf: float, r: float, rich: bool) -> void:
	var cx := U.jround(cxf)
	var cy := U.jround(cyf)
	if cx < 2 or cy < 2 or cx >= W - 2 or cy >= H - 2: return
	var y := -r - 1
	while y <= r + 1:
		var x := -r - 1
		while x <= r + 1:
			var tx := cx + x
			var ty := cy + y
			if tx >= 0 and ty >= 0 and tx < W and ty < H:
				var i := int(ty * W + tx)
				var d := U.hyp(x, y)
				if i < N and d <= r + 0.5 and terrain[i] >= 2: terrain[i] = GRASS if d < r - 1 else SAND
				if d <= r and R.next() < 1.1 - d / (r + 1):
					var v := U.jround((300 if rich else 200) + R.next() * 150 - d * 25)
					if i < N: ore[i] = v
			x += 1
		y += 1
	wells.append(cy * W + cx)

func _limit_slopes() -> bool:
	var any := false
	var h := height
	for pass_ in 400:
		var changed := false
		var i := 0
		for y in H:
			for x in W:
				var v := h[i]
				if x + 1 < W and v - h[i + 1] > 1: v = h[i + 1] + 1; changed = true
				if x > 0 and v - h[i - 1] > 1: v = h[i - 1] + 1; changed = true
				if y + 1 < H and v - h[i + W] > 1: v = h[i + W] + 1; changed = true
				if y > 0 and v - h[i - W] > 1: v = h[i - W] + 1; changed = true
				h[i] = v
				i += 1
		if not changed: break
		any = true
	height = h
	return any

func _step_ok(i: int, j: int) -> bool:
	var d := height[j] - height[i]
	return d == 0 or ((d == 1 or d == -1) and (ramp[i] or ramp[j]))

func _near(i: int, k: int) -> int:
	var j := i + k
	if j < 0 or j >= N: return -1
	if (k == 1 or k == -1) and j / W != i / W: return -1
	return j

func _connect_relief() -> bool:
	var nb: Array[int] = [1, -1, W, -W]
	var any := false
	for iter in 400:
		var comp := PackedInt32Array()
		comp.resize(N)
		comp.fill(-1)
		var nc := 0
		var sizes := PackedInt32Array()
		var q := PackedInt32Array()
		q.resize(N)
		for s in N:
			if comp[s] >= 0 or terrain[s] >= 2: continue
			var top := 1
			q[0] = s
			comp[s] = nc
			var n := 0
			while top > 0:
				top -= 1
				var i := q[top]
				n += 1
				var x := i % W
				var h := height[i]
				var ri := ramp[i]
				for k in nb:
					if (k == 1 and x == W - 1) or (k == -1 and x == 0): continue
					var j := i + k
					if j < 0 or j >= N or comp[j] >= 0 or terrain[j] >= 2: continue
					var d := height[j] - h
					if d != 0 and (absi(d) != 1 or not (ri or ramp[j])): continue
					comp[j] = nc
					q[top] = j
					top += 1
			sizes.append(n)
			nc += 1
		var main := comp[starts[0].y * W + starts[0].x]
		# har bo'lakning kataklari (o'sish tartibida)
		var cells: Array[PackedInt32Array] = []
		cells.resize(nc)
		for i in N:
			if comp[i] >= 0 and comp[i] != main: cells[comp[i]].append(i)
		var changed := false
		for c in nc:
			if changed: break
			if c == main: continue
			if sizes[c] < 8:
				var lo := 99
				for i in cells[c]:
					for k in nb:
						var j := _near(i, k)
						if j >= 0 and terrain[j] < 2 and comp[j] != c: lo = mini(lo, height[j])
				if lo < 99:
					for i in cells[c]:
						if height[i] > lo:
							height[i] = lo
							height[N - 1 - i] = lo
							changed = true
				continue
			for i in cells[c]:
				if changed: break
				for k in nb:
					var j := _near(i, k)
					if j < 0 or comp[j] != main or absi(height[i] - height[j]) != 1: continue
					var lo := i if height[i] < height[j] else j
					ramp[lo] = 1
					ramp[N - 1 - lo] = 1
					var side := W if absi(k) == 1 else 1
					for s2: int in [side, -side]:
						var m := _near(lo, s2)
						if m >= 0 and terrain[m] < 2 and height[m] == height[lo]:
							ramp[m] = 1
							ramp[N - 1 - m] = 1
							break
					changed = true
					break
		if not changed: break
		any = true
	return any

func _build_relief() -> void:
	var en := _fbm(16)
	var vn := _fbm(12)
	for i in N:
		var l := 0
		if en[i] > 0.62: l = 1
		if en[i] > 0.74: l = 2
		if vn[i] < 0.3: l = -1
		height[i] = l
	for y in H:
		for x in W:
			if terrain[y * W + x] != WATER: continue
			for oy in range(-2, 3):
				for ox in range(-2, 3):
					var tx := x + ox
					var ty := y + oy
					if tx >= 0 and ty >= 0 and tx < W and ty < H and ox * ox + oy * oy <= 5: height[ty * W + tx] = -1
	for s in starts: _flatten_base(s)
	for i in N:
		if road[i] and height[i] > 1: height[i] = 1
	for pass_ in 3:
		for y in range(1, H - 1):
			for x in range(1, W - 1):
				var i := y * W + x
				if terrain[i] == WATER: continue
				var h := height[i]
				var up := 0
				var dn := 0
				var sum := 0
				for k: int in [1, -1, W, -W]:
					var n := height[i + k]
					if n > h: up += 1
					if n < h: dn += 1
					sum += n
				if up >= 3 or dn >= 3: height[i] = U.jround(sum / 4.0)
	for i in N:
		if terrain[i] == WATER: height[i] = -1
	for pass_ in 50:
		var changed := false
		for y in H:
			for x in W:
				var i := y * W + x
				for d in NB4:
					var tx := x + d.x
					var ty := y + d.y
					if tx < 0 or ty < 0 or tx >= W or ty >= H: continue
					var j := ty * W + tx
					if height[i] - height[j] > 1:
						height[i] = height[j] + 1
						changed = true
		if not changed: break
	for y in H:
		for x in W:
			var i := y * W + x
			if not road[i]: continue
			for d in NB4:
				var tx := x + d.x
				var ty := y + d.y
				if tx < 0 or ty < 0 or tx >= W or ty >= H: continue
				var j := ty * W + tx
				if road[j] and height[j] == height[i] + 1: ramp[i] = 1
	for y in range(1, H - 1):
		for x in range(1, W - 1):
			var i := y * W + x
			if ramp[i] or terrain[i] == WATER or R.next() > 0.025: continue
			for d in NB4:
				if height[i + d.y * W + d.x] == height[i] + 1:
					ramp[i] = 1
					break

# ---- Jarliklar va ko'priklar ----
func _reach(from: int) -> Array:
	var seen := PackedByteArray()
	seen.resize(N)
	var q := PackedInt32Array([from])
	seen[from] = 1
	var n := 1
	while not q.is_empty():
		var i := q[-1]
		q.remove_at(q.size() - 1)
		for k: int in [1, -1, W, -W]:
			var j := _near(i, k)
			if j < 0 or seen[j] or terrain[j] >= 2 or not _step_ok(i, j): continue
			seen[j] = 1
			n += 1
			q.append(j)
	return [n, seen]

func _ravine_ok(x: int, y: int, well_set: Dictionary) -> bool:
	if x < 1 or y < 1 or x >= W - 1 or y >= H - 1: return false
	for s in starts:
		if U.hyp(s.x - x, s.y - y) < 14: return false
	for yy in range(maxi(0, y - 5), mini(H, y + 6)):
		for xx in range(maxi(0, x - 5), mini(W, x + 6)):
			if terrain[yy * W + xx] == CHASM: return false
	var i := y * W + x
	for k: int in [i, N - 1 - i]:
		var t := terrain[k]
		if not (t == GRASS or t == SAND or t == TREE) or ramp[k] or well_set.has(k) or ore[k] > 0: return false
	for d in NB4:
		var j := (y + d.y) * W + x + d.x
		if ramp[j] or ramp[N - 1 - j]: return false
	return true

func _restore(tiles: PackedInt32Array, s1: PackedByteArray, s2: PackedByteArray) -> void:
	for k in tiles.size():
		terrain[tiles[k]] = s1[k]
		terrain[N - 1 - tiles[k]] = s2[k]

func _carve_ravines(all_wells: PackedInt32Array) -> void:
	var well_set := {}
	for w in all_wells: well_set[w] = true
	var s0 := starts[0].y * W + starts[0].x
	var s1 := starts[1].y * W + starts[1].x
	var want := 2 if W >= 64 else 1
	for attempt in 40:
		if bridges.size() >= want * 2: break
		var x0 := 6 + int(R.next() * (W - 12))
		var y0 := 6 + int(R.next() * (H - 12))
		if U.hyp(starts[0].x - x0, starts[0].y - y0) < 17 or U.hyp(starts[1].x - x0, starts[1].y - y0) < 17: continue
		var length := 9 + int(R.next() * 7)
		var wide := R.next() < 0.5
		var ang := R.next() * PI * 2
		var fx := float(x0)
		var fy := float(y0)
		var tiles := PackedInt32Array()
		for s in length:
			var x := U.jround(fx)
			var y := U.jround(fy)
			if not _ravine_ok(x, y, well_set): break
			tiles.append(y * W + x)
			if wide:
				var ox := U.jround(-sin(ang))
				var oy := U.jround(cos(ang))
				if _ravine_ok(x + ox, y + oy, well_set): tiles.append((y + oy) * W + x + ox)
			ang += (R.next() - 0.5) * 0.7
			fx += cos(ang)
			fy += sin(ang)
		if tiles.size() < 8: continue
		var before: int = _reach(s0)[0]
		var sa := PackedByteArray()
		var sb := PackedByteArray()
		for i in tiles:
			sa.append(terrain[i])
			sb.append(terrain[N - 1 - i])
		for i in tiles:
			terrain[i] = CHASM
			terrain[N - 1 - i] = CHASM
		var after := _reach(s0)
		if not after[1][s1] or after[0] < before - tiles.size() * 2 - 6:
			_restore(tiles, sa, sb)
			continue
		var best := PackedInt32Array()
		var best_h := 0
		var best_s := -1e9
		var mid := tiles[tiles.size() >> 1]
		for i in tiles:
			for st: int in [1, W]:
				var p := i - st
				if terrain[p] == CHASM: continue
				var span := PackedInt32Array()
				var j := i
				while terrain[j] == CHASM and span.size() < 3:
					span.append(j)
					j += st
				if terrain[j] >= 2 or terrain[p] >= 2 or height[p] != height[j] or ramp[p] or ramp[j]: continue
				var sc := (20.0 if road[p] or road[j] else 0.0) - U.hyp(i % W - mid % W, i / W - mid / W)
				if sc > best_s:
					best_s = sc
					best = span
					best_h = height[p]
		if best.is_empty():
			_restore(tiles, sa, sb)
			continue
		for i in tiles:
			ore[i] = 0
			ore[N - 1 - i] = 0
		var mirror := PackedInt32Array()
		for i in best:
			height[i] = best_h
			height[N - 1 - i] = best_h
			mirror.append(N - 1 - i)
		mirror.reverse()
		bridges.append(best)
		bridges.append(mirror)
