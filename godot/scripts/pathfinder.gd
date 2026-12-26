class_name Pathfinder
## Yo'l topish: A* (8 yo'nalish), hududlar, ip tortish bilan tekislash.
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
# katak -> 8 qo'shnisidan qaysilariga o'tsa bo'ladi (bitlar NX/NY tartibida) va yonida to'siq bormi: qidiruvda hamma tekshiruv shu ikki o'qishga tushadi
var _nb: Array[PackedByteArray] = [PackedByteArray(), PackedByteArray(), PackedByteArray()]
var _wall: Array[PackedByteArray] = [PackedByteArray(), PackedByteArray(), PackedByteArray()]
const NX: Array[int] = [-1, 0, 1, -1, 1, -1, 0, 1]
const NY: Array[int] = [-1, -1, -1, 0, 0, 1, 1, 1]
var work := 0     # shu qadamda ko'rib chiqilgan kataklar (Sim.route yuklamani shunga qarab taqsimlaydi)
var _long: Array[Dictionary] = []   # katta xaritadagi so'nggi uzoq yo'llar: guruh bitta qidiruvni bo'lishadi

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
		_nb[m].clear()

## Rejimning qo'shnilar niqobi (birinchi so'ralganda to'liq hisoblanadi, keyin `changed` yangilab boradi)
func _masks(m: int) -> PackedByteArray:
	if _nb[m].is_empty():
		_all_masks(m)
	return _nb[m]

## O'yin boshlanishida (yuklanayotganda) chaqiriladi: birinchi buyruqda o'yin tutilmasin
func warm() -> void:
	for m: int in [LAND, WATER]:
		_refresh()
		_masks(m)
		regions(m)

## `_mask` ni hamma katak uchun bajaradi, lekin funksiya chaqirmay va o'tib bo'lmaydigan joylarni tashlab (natija bir xil, sinov: upgrades)
func _all_masks(m: int) -> void:
	var ps := _pass[m]
	var ht := S.height
	var ramp := S.ramp
	var land := m == LAND
	var nb := PackedByteArray()
	var near := PackedByteArray()
	nb.resize(N)
	near.resize(N)
	near.fill(1)
	for y in range(1, H - 1):
		for x in range(1, W - 1):
			var i := y * W + x
			var up := ps[i - W]
			var dn := ps[i + W]
			var lf := ps[i - 1]
			var rt := ps[i + 1]
			if not (up or dn or lf or rt): continue   # burchakka ham yon kataklar orqali o'tiladi
			var a := up and lf and ps[i - W - 1]
			var b := up and rt and ps[i - W + 1]
			var c := dn and lf and ps[i + W - 1]
			var d := dn and rt and ps[i + W + 1]
			if a and b and c and d and ps[i]: near[i] = 0
			var h := ht[i]
			if land and not (ht[i - W] == h and ht[i + W] == h and ht[i - 1] == h and ht[i + 1] == h and ht[i - W - 1] == h and ht[i - W + 1] == h and ht[i + W - 1] == h and ht[i + W + 1] == h):
				var hu := ht[i - W] == h
				var hd := ht[i + W] == h
				var hl := ht[i - 1] == h
				var hr := ht[i + 1] == h
				a = a and hu and hl and ht[i - W - 1] == h
				b = b and hu and hr and ht[i - W + 1] == h
				c = c and hd and hl and ht[i + W - 1] == h
				d = d and hd and hr and ht[i + W + 1] == h
				if up and not hu: up = 1 if absi(ht[i - W] - h) == 1 and (ramp[i] or ramp[i - W]) else 0
				if dn and not hd: dn = 1 if absi(ht[i + W] - h) == 1 and (ramp[i] or ramp[i + W]) else 0
				if lf and not hl: lf = 1 if absi(ht[i - 1] - h) == 1 and (ramp[i] or ramp[i - 1]) else 0
				if rt and not hr: rt = 1 if absi(ht[i + 1] - h) == 1 and (ramp[i] or ramp[i + 1]) else 0
			nb[i] = (1 if a else 0) | (2 if up else 0) | (4 if b else 0) | (8 if lf else 0) | (16 if rt else 0) | (32 if c else 0) | (64 if dn else 0) | (128 if d else 0)
	_nb[m] = nb
	_wall[m] = near
	# xarita cheti (odatda bo'sh) oddiy yo'l bilan
	for y in H: for x: int in ([0, W - 1] if y and y < H - 1 else range(W)): _mask(y * W + x, m)

func _mask(i: int, m: int) -> void:
	var ps := _pass[m]
	var x := i % W
	var y := i / W
	var bits := 0
	for k in 8:
		var nx := x + NX[k]
		var ny := y + NY[k]
		if nx < 0 or ny < 0 or nx >= W or ny >= H: continue
		var j := ny * W + nx
		if not ps[j]: continue
		if NX[k] and NY[k]:
			if not _diag_ok(i, y * W + nx, ny * W + x, j, m, ps): continue
		elif not step_ok(i, j, m): continue
		bits |= 1 << k
	_nb[m][i] = bits
	_wall[m][i] = 1 if _near_wall(x, y, ps) else 0

## Bino qo'yildi yoki olindi (Sim.mark_bld, bld_ver oshgandan keyin): faqat o'zgargan kataklar yangilanadi.
## Hududlar yaqin atrofda bog'langanligicha qolsa saqlanadi, aks holda keyingi so'rovda to'liq hisoblanadi.
func changed(r: Rect2i) -> void:
	if _pver != S.bld_ver - 1: return
	_pver = S.bld_ver
	for m: int in [LAND, WATER]:
		var cells: Array[int] = []
		var on := 0
		for y in range(r.position.y, r.end.y):
			for x in range(r.position.x, r.end.x):
				var i := y * W + x
				var t := S.terrain[i]
				var v := 0
				if not S.bld[i]:
					if m == WATER: v = 1 if t == U.Ter.WATER else 0
					else: v = 1 if (t < 2 or (t == U.Ter.CHASM and S.brg[i])) and not S.wells.has(i) else 0
				if v == _pass[m][i]: continue
				_pass[m][i] = v
				on += v
				cells.append(i)
		if not cells.is_empty() and not _nb[m].is_empty():
			var box := r.grow(1).intersection(Rect2i(0, 0, W, H))
			for y in range(box.position.y, box.end.y): for x in range(box.position.x, box.end.x): _mask(y * W + x, m)
		if _lver[m] != _pver - 1: continue
		if cells.is_empty() or ((on == 0 or on == cells.size()) and _relabel(m, r, cells, on > 0)): _lver[m] = _pver

func _relabel(m: int, r: Rect2i, cells: Array[int], opened: bool) -> bool:
	var ps := _pass[m]
	var lab := _lab[m]
	var ring := {}
	for i in cells:
		if S.height[i] != S.height[cells[0]] or S.ramp[i]: return false
		for d: int in [1, -1, W, -W]:
			var j := i + d
			if j < 0 or j >= N or absi(j % W - i % W) > 1 or not ps[j] or j in cells or not step_ok(i, j, m): continue
			ring[j] = true
	if opened:
		if cells.size() != r.get_area(): return false
		var id := 0
		for j: int in ring:
			if id and lab[j] != id: return false
			id = lab[j]
		if id == 0: return false
		for i in cells: _lab[m][i] = id
		_boxes[m].clear()
		return true
	if ring.size() > 1:
		var box := r.grow(7).intersection(Rect2i(0, 0, W, H))
		var left := ring.size() - 1
		var first: int = ring.keys()[0]
		var seen := {first: true}
		var todo: Array[int] = [first]
		var k := 0
		while left > 0 and k < todo.size():
			var i := todo[k]
			k += 1
			for d: int in [1, -1, W, -W]:
				var j := i + d
				if seen.has(j) or not box.has_point(Vector2i(j % W, j / W)) or absi(j % W - i % W) > 1 or not ps[j] or not step_ok(i, j, m): continue
				seen[j] = true
				todo.append(j)
				if ring.has(j): left -= 1
		if left > 0: return false
	for i in cells: _lab[m][i] = 0
	_boxes[m].clear()
	return true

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
	var nb := _masks(mode)
	var lab := PackedInt32Array()
	lab.resize(N)
	var step := PackedInt32Array()
	for k in 8: step.append(NY[k] * W + NX[k])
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
			var bits := nb[cur]
			for k in 8:
				if not bits & (1 << k): continue
				var ni := cur + step[k]
				if lab[ni]: continue
				lab[ni] = id
				stack[top] = ni
				top += 1
	_lab[mode] = lab
	_boxes[mode].clear()
	return lab

## Hudud egallagan to'rtburchak: kichik hududdan (yopiq ko'l) uzoqdagi nishonga eng yaqin katakni butun xaritani aylanmay topish uchun
var _boxes: Array[Dictionary] = [{}, {}, {}]
func _box(mode: int, lab: PackedInt32Array, id: int) -> Rect2i:
	if _boxes[mode].has(id): return _boxes[mode][id]
	var y0 := lab.find(id) / W
	var y1 := lab.rfind(id) / W
	var x0 := W
	var x1 := -1
	for y in range(y0, y1 + 1):
		var a := lab.find(id, y * W)
		if a >= 0 and a < y * W + W: x0 = mini(x0, a - y * W)
		var b := lab.rfind(id, y * W + W - 1)
		if b >= y * W: x1 = maxi(x1, b - y * W)
	var box := Rect2i(x0, y0, x1 - x0 + 1, y1 - y0 + 1)
	_boxes[mode][id] = box
	return box

## Eng yaqin mos katak (halqama-halqa). lab berilsa — shu hudud ichidan. Topilmasa (-1, -1).
func _nearest(gx: int, gy: int, sx: int, sy: int, max_r: int, mode: int, lab := PackedInt32Array(), id := 0) -> Vector2i:
	_refresh()
	var ps := _pass[mode]
	var from := 0
	var top := 0
	var low := H - 1
	if id:
		var box := _box(mode, lab, id)
		top = box.position.y
		low = box.end.y - 1
		from = maxi(maxi(top - gy, gy - low), maxi(0, maxi(box.position.x - gx, gx - box.end.x + 1)))   # bundan yaqinida hudud yo'q
	for r in range(from, max_r + 1):
		var best := Vector2i(-1, -1)
		var bd := 1e9
		for y in range(maxi(top, gy - r), mini(low, gy + r) + 1):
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
	var far := S.gen > 1 and mode != AIR and maxi(absi(sx - gx), absi(sy - gy)) > (40 if N >= 14000 else 28)
	if far:
		var got := _share(sx, sy, gx, gy, mode, wide, avoid)
		if not got.is_empty(): return got
	_gen += 1
	var gen := _gen
	var use_avoid := not avoid.is_empty()
	wide = wide and mode != AIR
	var ramp := S.ramp
	var hilly := mode != AIR
	var nb := _masks(mode)
	var near := _wall[mode]
	# ishchi massivlar mahalliy o'zgaruvchida: tez, nusxalanmasligi uchun a'zo o'zgaruvchi vaqtincha bo'shatiladi
	var cost := _g
	var from := _from
	var stamp := _stamp
	var closed := _closed
	_g = PackedFloat32Array(); _from = PackedInt32Array(); _stamp = PackedInt32Array(); _closed = PackedInt32Array()
	var hi := PackedInt32Array()
	var hf := PackedFloat64Array()
	var step := PackedInt32Array()
	for k in 8: step.append(NY[k] * W + NX[k])
	var dx0 := absi(sx - gx)
	var dy0 := absi(sy - gy)
	# katta xaritada uzoq yo'l: maqsadga ko'proq intiladi (yo'l bir necha foiz uzunroq, qidiruv bir necha barobar tez)
	var pull := 1.05 if N < 14000 else 1.05 + clampf((maxi(dx0, dy0) - 25) / 100.0, 0, 0.35)
	var best := start
	var best_h := maxi(dx0, dy0) + 0.414 * mini(dx0, dy0)
	stamp[start] = gen
	cost[start] = 0
	from[start] = -1
	hi.append(start)
	hf.append(best_h)
	var size := 1
	while size > 0:
		# uyumdan eng arzoni olinadi
		var cur := hi[0]
		size -= 1
		var li := hi[size]
		var lf := hf[size]
		var p := 0
		while true:
			var c := 2 * p + 1
			if c >= size: break
			if c + 1 < size and hf[c + 1] < hf[c]: c += 1
			if hf[c] >= lf: break
			hi[p] = hi[c]
			hf[p] = hf[c]
			p = c
		hi[p] = li
		hf[p] = lf
		if closed[cur] == gen: continue
		closed[cur] = gen
		work += 1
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
		var gc := cost[cur]
		var bits := nb[cur]
		for k in 8:
			if not bits & (1 << k): continue
			var ni := cur + step[k]
			if closed[ni] == gen and cost[ni] <= gc: continue
			var ng := gc + (1.414 if NX[k] and NY[k] else 1.0)
			if hilly and ramp[ni]: ng += 0.33
			if use_avoid and avoid[ni] and ni != target: ng += 2.5
			if wide and near[ni]: ng += 0.35
			if stamp[ni] != gen or ng < cost[ni]:
				stamp[ni] = gen
				cost[ni] = ng
				from[ni] = cur
				ax = absi(cx + NX[k] - gx)
				ay = absi(cy + NY[k] - gy)
				var f := ng + (maxi(ax, ay) + 0.414 * mini(ax, ay)) * pull
				p = size
				if size == hi.size():
					hi.append(ni)
					hf.append(f)
				size += 1
				while p > 0:
					var q := (p - 1) >> 1
					if hf[q] <= f: break
					hi[p] = hi[q]
					hf[p] = hf[q]
					p = q
				hi[p] = ni
				hf[p] = f
	_g = cost; _from = from; _stamp = stamp; _closed = closed
	var path := PackedInt32Array()
	var c := best
	while c != start and c != -1:
		path.append(c)
		c = _from[c]
	path.reverse()
	if far and best == target:
		_long.append({at = S.time, ver = S.bld_ver, mode = mode, wide = wide, path = path})
		if _long.size() > 40: _long.pop_front()
	return path

## Orada qurilgan bino yo'lni to'smaganmi
func _still_open(p: PackedInt32Array, mode: int) -> bool:
	var ps := _pass[mode]
	for k in p.size():
		if not ps[p[k]]: return false
		if k == 0: continue
		var a := p[k - 1]
		var b := p[k]
		if a % W != b % W and a / W != b / W and not (ps[a / W * W + b % W] and ps[b / W * W + a % W]): return false
	return true

## Yaqinda shu atrofdan shu atrofga topilgan uzoq yo'l bo'lsa: boshi va oxiri qayta qidiriladi, o'rtasi umumiy
func _share(sx: int, sy: int, gx: int, gy: int, mode: int, wide: bool, avoid: PackedByteArray) -> PackedInt32Array:
	var out := PackedInt32Array()
	var tries := 0
	for q in _long:
		if S.time - q.at > 60 or q.mode != mode or (wide and not q.wide): continue
		var p: PackedInt32Array = q.path
		var a := p[10]
		var b := p[p.size() - 11]
		if maxi(absi(p[0] % W - sx), absi(p[0] / W - sy)) > 9 or maxi(absi(p[-1] % W - gx), absi(p[-1] / W - gy)) > 9: continue
		if q.ver != S.bld_ver:
			if not _still_open(p, mode): continue
			q.ver = S.bld_ver
		tries += 1
		if tries > 2: break   # har sinov ikkita qidiruv: mos kelmasa, o'zi qidirgani arzon
		var head: Variant = find(sx, sy, a % W, a / W, mode, wide, avoid)
		var tail: Variant = find(b % W, b / W, gx, gy, mode, wide, avoid)
		if head == null or tail == null or head.is_empty() or tail.is_empty() or head[-1] != a or tail[-1] != gy * W + gx: continue
		out.append_array(head)
		out.append_array(p.slice(11, p.size() - 10))
		out.append_array(tail)
		return out
	return out

## Ikki nuqta orasidagi r kenglikdagi yo'lak ochiqmi: o'tiladigan kataklar, balandlik faqat qiyalik orqali o'zgaradi.
## flat: hammasi bir xil darajada bo'lsin (saf joylari), avoid: band kataklarni ham kesmasin
func clear_line(a: Vector2, b: Vector2, r: float, mode: int, flat := false, avoid := PackedByteArray()) -> bool:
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
	var ht := S.height
	var ramp := S.ramp
	var busy := not avoid.is_empty()
	var last := floori(b.y / T) * W + floori(b.x / T)
	var first := clampi(floori(a.y / T), 0, H - 1) * W + clampi(floori(a.x / T), 0, W - 1)
	for o: int in [0, -1, 1]:
		var prev := first
		for k in steps + 1:
			var p := a + d * (float(k) / steps) + n * o
			var tx := floori(p.x / T)
			var ty := floori(p.y / T)
			if tx < 0 or ty < 0 or tx >= W or ty >= H: return false
			var i := ty * W + tx
			if i == prev and k: continue
			if not ps[i] or (busy and avoid[i] and i != last): return false
			if land:
				if flat:
					if ht[i] != ht[first] or ramp[i]: return false
				elif ht[i] != ht[prev]:
					var side := tx == prev % W or ty == prev / W
					if not side or absi(ht[i] - ht[prev]) > 1 or not (ramp[i] or ramp[prev]): return false
			prev = i
	return true

func smooth(from: Vector2, pts: PackedVector2Array, r: float, mode: int, avoid := PackedByteArray()) -> PackedVector2Array:
	if pts.size() < 2: return pts
	var out := PackedVector2Array()
	var cur := from
	var i := 0
	while i < pts.size():
		var j := i
		for k in range(mini(pts.size() - 1, i + 12), i, -1):
			work += 6   # chiziq tekshiruvi ham yo'l qidirish me'yoriga kiradi (Sim.PATH_WORK)
			if clear_line(cur, pts[k], r, mode, false, avoid):
				j = k
				break
		out.append(pts[j])
		cur = pts[j]
		i = j + 1
	return out
