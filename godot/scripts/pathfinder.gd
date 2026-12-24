class_name Pathfinder
## js/path.js ko'chirmasi: A* (8 yo'nalish), hududlar, ip tortish bilan tekislash.
## Rejimlar: LAND, WATER, AIR. O'tiluvchanlik xaritasi oldindan hisoblanadi (Sim.bld_ver o'zgarsa yangilanadi).

enum { LAND, WATER, AIR }

var S: Sim
var W: int
var H: int
var N: int
var _pass: Array[PackedByteArray] = [PackedByteArray(), PackedByteArray(), PackedByteArray()]
var _lab: Array[PackedInt32Array] = [PackedInt32Array(), PackedInt32Array(), PackedInt32Array()]
var _pver := -1
var _lver: Array[int] = [-1, -1, -1]
var _g := PackedFloat32Array()
var _from := PackedInt32Array()
var _stamp := PackedInt32Array()
var _closed := PackedInt32Array()
var _gen := 0
var _hi := PackedInt32Array()
var _hf := PackedFloat64Array()

func _init(sim: Sim) -> void:
	S = sim
	W = S.W
	H = S.H
	N = W * H
	_g.resize(N); _from.resize(N); _stamp.resize(N); _closed.resize(N)

func _refresh() -> void:
	if _pver == S.bld_ver: return
	_pver = S.bld_ver
	for m in 3:
		var p := PackedByteArray()
		p.resize(N)
		for i in N:
			var t := S.terrain[i]
			match m:
				AIR: p[i] = 1 if t != U.Ter.EDGE else 0
				WATER: p[i] = 1 if t == U.Ter.WATER and not S.bld[i] else 0
				_: p[i] = 1 if (t < 2 or (t == U.Ter.CHASM and S.brg[i])) and not S.bld[i] else 0
		if m == LAND:
			for w in S.wells: p[w] = 0
		_pass[m] = p

func passable(i: int, mode: int) -> bool:
	_refresh()
	return _pass[mode][i] == 1

func step_ok(i: int, j: int, mode: int) -> bool:
	if mode != LAND: return true
	var d := S.height[j] - S.height[i]
	return d == 0 or ((d == 1 or d == -1) and (S.ramp[i] or S.ramp[j]))

func _diag_ok(cur: int, a: int, b: int, ni: int, mode: int, ps: PackedByteArray) -> bool:
	if not ps[a] or not ps[b]: return false
	if mode != LAND: return true
	var h := S.height[cur]
	return S.height[a] == h and S.height[b] == h and S.height[ni] == h

## Bog'langan qismlar: maqsadga yetib bo'lmasa, A* butun xaritani behuda qidirmaydi
func regions(mode: int) -> PackedInt32Array:
	_refresh()
	if _lver[mode] == _pver: return _lab[mode]
	_lver[mode] = _pver
	var ps := _pass[mode]
	var lab := PackedInt32Array()
	lab.resize(N)
	var stack := PackedInt32Array()
	stack.resize(N)
	var id := 0
	for i in N:
		if lab[i] or not ps[i]: continue
		id += 1
		var top := 1
		stack[0] = i
		lab[i] = id
		while top > 0:
			top -= 1
			var cur := stack[top]
			var cx := cur % W
			var cy := cur / W
			for dy in range(-1, 2):
				var ny := cy + dy
				if ny < 0 or ny >= H: continue
				for dx in range(-1, 2):
					var nx := cx + dx
					if nx < 0 or nx >= W: continue
					var ni := ny * W + nx
					if lab[ni] or not ps[ni]: continue
					if dx and dy:
						if not _diag_ok(cur, cy * W + nx, ny * W + cx, ni, mode, ps): continue
					elif not step_ok(cur, ni, mode): continue
					lab[ni] = id
					stack[top] = ni
					top += 1
	_lab[mode] = lab
	return lab

## Eng yaqin mos katak (halqama-halqa). lab berilsa — shu hudud ichidan. Topilmasa (-1, -1).
func _nearest(gx: int, gy: int, sx: int, sy: int, max_r: int, mode: int, lab := PackedInt32Array(), id := 0) -> Vector2i:
	_refresh()
	var ps := _pass[mode]
	for r in max_r + 1:
		var best := Vector2i(-1, -1)
		var bd := 1e9
		for y in range(maxi(0, gy - r), mini(H - 1, gy + r) + 1):
			var edge := absi(y - gy) == r
			var x := gx - r
			while x <= gx + r:
				if x >= 0 and x < W and (lab[y * W + x] == id if id else ps[y * W + x] == 1):
					var d := U.hyp(x - gx, y - gy) * 2 + U.hyp(x - sx, y - sy) * 0.1
					if d < bd:
						bd = d
						best = Vector2i(x, y)
				x += 1 if edge or r == 0 else 2 * r
		if best.x >= 0: return best
	return Vector2i(-1, -1)

func nearest_free(gx: int, gy: int, sx: int, sy: int, max_r := 8, mode := LAND) -> Vector2i:
	return _nearest(gx, gy, sx, sy, max_r, mode)

func _push(i: int, f: float) -> void:
	var k := _hi.size()
	_hi.append(i)
	_hf.append(f)
	while k > 0:
		var p := (k - 1) >> 1
		if _hf[p] <= f: break
		_hi[k] = _hi[p]
		_hf[k] = _hf[p]
		k = p
	_hi[k] = i
	_hf[k] = f

func _pop() -> int:
	var top := _hi[0]
	var n := _hi.size() - 1
	var li := _hi[n]
	var lf := _hf[n]
	_hi.resize(n)
	_hf.resize(n)
	if n > 0:
		var k := 0
		while true:
			var c := 2 * k + 1
			if c >= n: break
			if c + 1 < n and _hf[c + 1] < _hf[c]: c += 1
			if _hf[c] >= lf: break
			_hi[k] = _hi[c]
			_hf[k] = _hf[c]
			k = c
		_hi[k] = li
		_hf[k] = lf
	return top

func _near_wall(x: int, y: int, ps: PackedByteArray) -> bool:
	if x < 1 or y < 1 or x >= W - 1 or y >= H - 1: return true
	for yy in range(y - 1, y + 2):
		var i := yy * W + x
		if not ps[i - 1] or not ps[i] or not ps[i + 1]: return true
	return false

## Katak indekslari ro'yxati yoki null (yo'l yo'q). avoid: band kataklar (+narx), wide: katta texnika.
func find(sx: int, sy: int, gx: int, gy: int, mode := LAND, wide := false, avoid := PackedByteArray()) -> Variant:
	_refresh()
	var ps := _pass[mode]
	var goal := _nearest(gx, gy, sx, sy, 20 if mode == WATER else 8, mode)
	var start := sy * W + sx
	if mode != AIR:
		var lab := regions(mode)
		var id := lab[start]
		if id and (goal.x < 0 or lab[goal.y * W + goal.x] != id):
			goal = _nearest(gx, gy, sx, sy, maxi(W, H), mode, lab, id)
	if goal.x < 0: return null
	gx = goal.x
	gy = goal.y
	var target := gy * W + gx
	if start == target: return PackedInt32Array()
	_gen += 1
	_hi.clear()
	_hf.clear()
	var use_avoid := not avoid.is_empty()
	wide = wide and mode != AIR
	var ramp := S.ramp
	var land := mode == LAND
	var dx0 := absi(sx - gx)
	var dy0 := absi(sy - gy)
	var best := start
	var best_h := maxi(dx0, dy0) + 0.414 * mini(dx0, dy0)
	_stamp[start] = _gen
	_g[start] = 0
	_from[start] = -1
	_push(start, best_h)
	while not _hi.is_empty():
		var cur := _pop()
		if _closed[cur] == _gen: continue
		_closed[cur] = _gen
		if cur == target:
			best = cur
			break
		var cx := cur % W
		var cy := cur / W
		var ax := absi(cx - gx)
		var ay := absi(cy - gy)
		var hc := maxi(ax, ay) + 0.414 * mini(ax, ay)
		if hc < best_h:
			best_h = hc
			best = cur
		var gc := _g[cur]
		for dy in range(-1, 2):
			var ny := cy + dy
			if ny < 0 or ny >= H: continue
			for dx in range(-1, 2):
				var nx := cx + dx
				if nx < 0 or nx >= W or (dx == 0 and dy == 0): continue
				var ni := ny * W + nx
				if (not ps[ni] and ni != start) or _closed[ni] == _gen and _g[ni] <= gc: continue
				var ng := gc + 1.0
				if dx and dy:
					if not _diag_ok(cur, cy * W + nx, ny * W + cx, ni, mode, ps): continue
					ng = gc + 1.414
				elif land and not step_ok(cur, ni, mode): continue
				if ramp[ni] and mode != AIR: ng += 0.33
				if use_avoid and avoid[ni] and ni != target: ng += 2.5
				if wide and _near_wall(nx, ny, ps): ng += 0.35
				if _stamp[ni] != _gen or ng < _g[ni]:
					_stamp[ni] = _gen
					_g[ni] = ng
					_from[ni] = cur
					ax = absi(nx - gx)
					ay = absi(ny - gy)
					_push(ni, ng + (maxi(ax, ay) + 0.414 * mini(ax, ay)) * 1.05)
	var path := PackedInt32Array()
	var c := best
	while c != start and c != -1:
		path.append(c)
		c = _from[c]
	path.reverse()
	return path

## Ikki nuqta orasidagi r kenglikdagi yo'lak faqat o'tiladigan, bir xil darajadagi kataklardan o'tadimi
func clear_line(a: Vector2, b: Vector2, r: float, mode: int) -> bool:
	if mode == AIR: return true
	_refresh()
	var ps := _pass[mode]
	var d := b - a
	var l := d.length()
	if l < 1: return true
	var n := Vector2(-d.y, d.x) / l * r
	var steps := ceili(l / 6)
	var land := mode == LAND
	var T := float(U.TILE)
	var h0 := S.height[clampi(floori(a.y / T), 0, H - 1) * W + clampi(floori(a.x / T), 0, W - 1)]
	for k in steps + 1:
		var p := a + d * (float(k) / steps)
		for o in range(-1, 2):
			var tx := floori((p.x + n.x * o) / T)
			var ty := floori((p.y + n.y * o) / T)
			if tx < 0 or ty < 0 or tx >= W or ty >= H: return false
			var i := ty * W + tx
			if not ps[i] or (land and (S.height[i] != h0 or S.ramp[i])): return false
	return true

func smooth(from: Vector2, pts: PackedVector2Array, r: float, mode: int) -> PackedVector2Array:
	if pts.size() < 2: return pts
	var out := PackedVector2Array()
	var cur := from
	var i := 0
	while i < pts.size():
		var j := i
		for k in range(mini(pts.size() - 1, i + 12), i, -1):
			if clear_line(cur, pts[k], r, mode):
				j = k
				break
		out.append(pts[j])
		cur = pts[j]
		i = j + 1
	return out
