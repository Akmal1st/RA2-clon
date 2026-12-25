class_name MapGen2
extends MapGen
## Tezkor jang xaritasi (faqat Godot, Sim.gen = 2). Qoidalar:
##  - relyef 5x5 katakli bloklardan yig'iladi, burchaklari 45° kesiladi: chetlar faqat to'g'ri chiziq;
##  - qo'shni bloklar balandligi ko'pi bilan 1 ga farq qiladi, parchalar (2x2 blokdan kichik) yo'q;
##  - suv faqat pastlik o'rtasida, qirg'og'i tekis va qumli (baza ko'li tekis yerda);
##  - har bir tepalik va pastlikka 3 katak kenglikdagi, 2 katak chuqurlikdagi qiyaliklar olib boradi;
##  - jar (CHASM) faqat tekis yerda, to'g'ri, o'rtasida ko'prik bilan;
##  - jarlik cheti va qiyalik oldida daraxt va qoya turmaydi.
## Hamma yozuv i va N-1-i ga birga qilinadi: xarita 180° simmetrik.

const B := 5
const V := 3                       # o'simlik va qum bloki
const FLAT_R := 13.0               # baza atrofidagi tekis doira

var slots := 2                     # bazalar soni (juft): 2, 4, 6 yoki 8; starts[k + slots/2] — starts[k] ning aksi
var lakes: Array[Vector2i] = []    # bazalar birinchi yarmining ko'llari (markazi)
var dense := false                 # kichik xarita (gen 3): tekis joylar torroq, tepalik ko'proq

func _init(seed_: int, size_: int, relief := true, gen := 3, slots_ := 2) -> void:
	slots = slots_
	dense = gen >= 3 and size_ < 64
	super(seed_, size_, relief)

## Baza joylari (u, v: -1..1) soat yo'nalishida va ularning xarita ichiga qaragan tomoni
const SPOTS := {
	2: [[-1, 0]], 4: [[-1, 1], [-1, -1]], 6: [[-1, 0], [-0.5, -1], [0.5, -1]], 8: [[-1, 0], [-1, -1], [0, -1], [1, -1]]}

func _generate(relief: bool) -> void:
	var fields: Array[Array] = []   # [x, y, radius, boymi]
	var half: Array[Vector2i] = []
	lakes.clear()
	for q: Array in SPOTS[slots]:
		var edge := 12.0 if slots == 2 else 14.0
		var sp := _pt(q[0] * (1 - edge / a) if absf(q[0]) == 1 else float(q[0]), q[1] * (1 - edge / a))
		var s := Vector2i(U.jround(sp[0]), U.jround(sp[1]))
		half.append(s)
		# konlar va ko'l bazaga nisbatan bir xil joyda: chap bazaning tartibi burib qo'yiladi
		var into := Vector2(-q[0] if absf(q[0]) == 1 else 0.0, -q[1])
		var turn := Vector2(into.y + into.x, into.y - into.x).angle() + PI / 4
		for f: Array in [[8, -3, 3.0], [2, -11, 2.5]]:
			var at := s + Vector2i(Vector2(f[0], f[1]).rotated(turn).round())
			fields.append([at.x, at.y, f[2], false])
		lakes.append(s + Vector2i(Vector2(12, 4).rotated(turn).round()))
	starts = half.duplicate()
	for s in half: starts.append(Vector2i(W - 1 - s.x, H - 1 - s.y))
	if slots == 2 and size <= 80:
		for q: Array in [[-0.12, 0.12, 3.5, true], [0.05, -0.62, 3.0, true], [-0.45, 0.6, 2.5, false]]:
			if q[0] == -0.45 and size < 64: continue
			var p := _pt(q[0], q[1])
			fields.append([U.jround(p[0]), U.jround(p[1]), q[2], q[3]])
	else: _free_fields(fields)
	for attempt in 12:
		terrain.fill(GRASS); height.fill(0); ramp.fill(0); ore.fill(0)
		for y in H: for x in W: if absi(x - y) > a or absi(x + y - (W - 1)) > a: terrain[y * W + x] = EDGE
		_shape(relief, fields)
		if relief:
			_ramps()
			_join()
		var seen: PackedByteArray = _reach(_at(starts[0]))[1]
		if starts.all(func(s: Vector2i) -> bool: return seen[_at(s)] == 1): break
	wells = PackedInt32Array()
	for f in fields:
		var w: int = f[1] * W + f[0]
		if terrain[w] == EDGE: continue
		wells.append(w)
		wells.append(N - 1 - w)
		_field_ore(f)
	_plants(fields)
	bridges = []
	if relief: _ravines()
	_open_ways()
	_trim()
	_untouch()
	var T := U.TILE
	rect = Rect2(-a * T, (W - a) * T / 2.0, 2 * a * T, a * T)

## Katta va ko'p bazali xarita: betaraf konlar maydonga qarab, bazalar va bir-biridan uzoqda
func _free_fields(fields: Array[Array]) -> void:
	var want := size * size / 1700
	var rim := 1 - 10.0 / a
	for tries in 400:
		if want <= 0: return
		var p := _pt((R.next() * 2 - 1) * rim, (R.next() * 2 - 1) * rim)
		var c := Vector2i(U.jround(p[0]), U.jround(p[1]))
		var m := Vector2i(W - 1 - c.x, H - 1 - c.y)
		if U.hyp(c.x - m.x, c.y - m.y) < 13: continue
		if starts.any(func(s: Vector2i) -> bool: return U.hyp(s.x - c.x, s.y - c.y) < 21): continue
		if fields.any(func(f: Array) -> bool: return minf(U.hyp(f[0] - c.x, f[1] - c.y), U.hyp(f[0] - m.x, f[1] - m.y)) < 13): continue
		fields.append([c.x, c.y, 3.5 if want % 3 == 0 else 3.0, true])
		want -= 1

func _at(p: Vector2i) -> int:
	return p.y * W + p.x

func _set_t(i: int, t: int) -> void:
	if terrain[i] != EDGE: terrain[i] = t
	if terrain[N - 1 - i] != EDGE: terrain[N - 1 - i] = t

# ---------- Bloklar ----------
## Katak bloki: markaziy blok xarita markazida, shuning uchun bloklar ham simmetrik
func _blk(v: int, b: int) -> int:
	return floori((v - a + b / 2) / float(b)) + _k(b)

func _k(b: int) -> int:
	return ceili((a - b / 2) / float(b))

## Blok o'lchamidagi simmetrik shovqin
func _coarse(b: int, cell: float) -> PackedFloat32Array:
	var n := _fbm(cell)
	var k := _k(b)
	var m := 2 * k + 1
	var out := PackedFloat32Array()
	out.resize(m * m)
	for i in m * m / 2 + 1:
		var x := clampi(a + (i % m - k) * b, 0, W - 1)
		var y := clampi(a + (i / m - k) * b, 0, H - 1)
		out[i] = n[y * W + x]
		out[m * m - 1 - i] = out[i]
	return out

## Xarita ichidagi bloklarning eng katta `part` ulushini ajratadigan chegara
func _cut(f: PackedFloat32Array, b: int, part: float) -> float:
	var k := _k(b)
	var m := 2 * k + 1
	var s := PackedFloat32Array()
	for i in m * m:
		var x := i % m - k
		var y := i / m - k
		if absi(x - y) * b <= a and absi(x + y) * b <= a: s.append(f[i])
	s.sort()
	return s[clampi(int(s.size() * (1 - part)), 0, s.size() - 1)]

## Atrofidagi (r blok) biror blokda qiymat bormi
func _any(f: PackedInt32Array, m: int, i: int, r: int, v: int) -> bool:
	for y in range(maxi(0, i / m - r), mini(m, i / m + r + 1)):
		for x in range(maxi(0, i % m - r), mini(m, i % m + r + 1)): if f[y * m + x] == v: return true
	return false

## 2x2 blokka kirmaydigan ingichka joylar o'chiriladi
func _solid(f: PackedInt32Array, m: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	out.resize(m * m)
	for y in m - 1:
		for x in m - 1:
			var i := y * m + x
			if f[i] and f[i + 1] and f[i + m] and f[i + m + 1]:
				for j: int in [i, i + 1, i + m, i + m + 1]: out[j] = 1
	return out

## Katak qiymati: blok burchagi uch qo'shnisi bir xil bo'lsa 45° kesiladi (leg: kesik o'lchami)
func _smooth(f: PackedInt32Array, b: int, x: int, y: int, leg: int) -> int:
	var k := _k(b)
	var m := 2 * k + 1
	var bx := _blk(x, b)
	var by := _blk(y, b)
	var v := f[by * m + bx]
	var dx := x - a - (bx - k) * b
	var dy := y - a - (by - k) * b
	if b / 2 - absi(dx) + b / 2 - absi(dy) > leg or dx == 0 or dy == 0: return v
	var nx := bx + signi(dx)
	var ny := by + signi(dy)
	if nx < 0 or ny < 0 or nx >= m or ny >= m: return v
	var o := f[by * m + nx]
	return o if o == f[ny * m + bx] and o == f[ny * m + nx] else v

# ---------- Balandlik va suv ----------
func _shape(relief: bool, fields: Array[Array]) -> void:
	var k := _k(B)
	var m := 2 * k + 1
	var hn := _coarse(B, 14)
	var en := _coarse(B, 16)
	var vn := _coarse(B, 12)
	# Tekis qoladigan bloklar: bazalar, baza ko'li, konlar
	var lock := PackedInt32Array()
	lock.resize(m * m)
	for i in m * m:
		var c := Vector2(a + (i % m - k) * B, a + (i / m - k) * B)
		var on := false
		for h in lakes.size():
			on = on or U.hyp(c.x - starts[h].x, c.y - starts[h].y) < (FLAT_R - 2 if dense else FLAT_R + 1)
			on = on or (absf(c.x - lakes[h].x) < (7 if dense else 8) and absf(c.y - lakes[h].y) < (6 if dense else 7))
		for f in fields: on = on or U.hyp(maxf(0, absf(c.x - f[0]) - 2), maxf(0, absf(c.y - f[1]) - 2)) <= f[2] + 0.5
		if on:
			lock[i] = 1
			lock[m * m - 1 - i] = 1
	var water := PackedInt32Array()
	water.resize(m * m)
	var wc := _cut(hn, B, 0.2)
	for i in m * m: water[i] = int(hn[i] >= wc and not _any(lock, m, i, 1, 1))
	water = _solid(water, m)
	_no_touch(water, m, lock)
	var lv := PackedInt32Array()
	lv.resize(m * m)
	if relief:
		var hill := PackedInt32Array()
		hill.resize(m * m)
		var ec := _cut(en, B, 0.8 if dense else 0.5)
		for i in m * m: hill[i] = int(en[i] >= ec and lock[i] == 0 and not _any(water, m, i, 2, 1))
		hill = _solid(hill, m)
		var low := PackedInt32Array()
		low.resize(m * m)
		var vc := _cut(vn, B, 0.34)
		for i in m * m: low[i] = int(vn[i] >= vc and lock[i] == 0 and not _any(hill, m, i, 1, 1))
		low = _solid(low, m)
		var tc := _cut(en, B, 0.16)
		for i in m * m:
			if hill[i]: lv[i] = 2 if en[i] >= tc and not _any(hill, m, i, 1, 0) else 1
			elif low[i] or _any(water, m, i, 1, 1): lv[i] = -1
		_no_touch(lv, m, lock)
	for i in N:
		if terrain[i] == EDGE: continue
		var x := i % W
		var y := i / W
		height[i] = _smooth(lv, B, x, y, 1)
		if _smooth(water, B, x, y, 1): terrain[i] = WATER
	# Baza yonidagi ko'l: burchaklari kesilgan to'rtburchak
	for lake in lakes:
		for y in range(-3, 4):
			for x in range(-4, 5):
				if absi(x) + absi(y) <= 5: _set_t((lake.y + y) * W + lake.x + x, WATER)
	var beach := PackedInt32Array()
	for i in N:
		if terrain[i] != GRASS: continue
		var x := i % W
		var y := i / W
		for yy in range(maxi(0, y - 1), mini(H, y + 2)):
			for xx in range(maxi(0, x - 1), mini(W, x + 2)): if terrain[yy * W + xx] == WATER: beach.append(i)
	for i in beach: terrain[i] = SAND

## Faqat burchagi bilan tegib turgan bloklar bo'lmasin: balandi pasaytiriladi (tekis joy bo'lsa, pasti ko'tariladi)
func _no_touch(f: PackedInt32Array, m: int, lock: PackedInt32Array) -> void:
	for pass_ in 12:
		var any := false
		for y in m - 1:
			for x in m - 1:
				var i := y * m + x
				var p: Array[int] = [i, i + m + 1]
				var q: Array[int] = [i + 1, i + m]
				if mini(f[p[0]], f[p[1]]) < mini(f[q[0]], f[q[1]]):
					var c := p
					p = q
					q = c
				if mini(f[p[0]], f[p[1]]) <= maxi(f[q[0]], f[q[1]]): continue
				var up := lock[p[0]] == 1 or lock[p[1]] == 1
				for j in (q if up else p):
					var v := maxi(f[q[0]], f[q[1]]) if not up else mini(f[p[0]], f[p[1]])
					f[j] = v
					f[m * m - 1 - j] = v
				any = true
		if not any: return

# ---------- Qiyaliklar ----------
## Bir xil balandlikdagi tutash maydonlar raqami (suv va chet: -1)
func _areas() -> PackedInt32Array:
	var lab := PackedInt32Array()
	lab.resize(N)
	lab.fill(-1)
	var n := 0
	for s in N:
		if lab[s] >= 0 or terrain[s] == WATER or terrain[s] == EDGE: continue
		var q := PackedInt32Array([s])
		lab[s] = n
		while not q.is_empty():
			var i := q[-1]
			q.remove_at(q.size() - 1)
			for d: int in [1, -1, W, -W]:
				var j := _near(i, d)
				if j < 0 or lab[j] >= 0 or terrain[j] == WATER or terrain[j] == EDGE or height[j] != height[i]: continue
				lab[j] = n
				q.append(j)
		n += 1
	return lab

## Qiyalik joyi: past tomonda i, yuqoriga d; 3 katak keng, oldi va orqasi ochiq
func _ramp_fits(i: int, d: int) -> bool:
	var side := W if absi(d) == 1 else 1
	for s in range(-2, 3):
		for t in range(-1, 3):
			if absi(s) == 2 and (t == -1 or t == 2): continue
			var j := i + side * s + d * t
			if j < 0 or j >= N or terrain[j] == WATER or terrain[j] == EDGE or ramp[j]: return false
			if height[j] != height[i] + (1 if t > 0 else 0): return false
	return true

func _ramps() -> void:
	var lab := _areas()
	var pairs := {}   # "past|baland" -> [[katak, yo'nalish], ...]
	for i in N:
		if lab[i] < 0: continue
		for d: int in [1, -1, W, -W]:
			var j := _near(i, d)
			if j < 0 or lab[j] < 0 or height[j] != height[i] + 1 or not _ramp_fits(i, d): continue
			var key := Vector2i(lab[i], lab[j])
			if not pairs.has(key): pairs[key] = []
			pairs[key].append([i, d])
	var done := {}
	for key: Vector2i in pairs:
		if done.has(key): continue
		var list: Array = pairs[key]
		var e: int = N - 1 - list[0][0]
		done[Vector2i(lab[e], lab[e - list[0][1]])] = true
		var picked: Array[Vector2i] = []
		var want := clampi(list.size() / 12, 1, 4)
		var cur: Array = list[int(R.next() * list.size())]
		while cur.size() > 0:
			if _ramp_fits(cur[0], cur[1]): _put_ramp(cur[0], cur[1])
			picked.append(Vector2i(cur[0] % W, cur[0] / W))
			cur = []
			if picked.size() >= want: break
			# keyingisi avvalgilaridan eng uzoqda
			var best := 8.0
			for c: Array in list:
				var near := INF
				for p in picked: near = minf(near, U.hyp(c[0] % W - p.x, c[0] / W - p.y))
				if near > best:
					best = near
					cur = c

func _put_ramp(i: int, d: int) -> void:
	var side := W if absi(d) == 1 else 1
	for s in range(-1, 2):
		for t in 2:
			var j := i + side * s + d * t
			ramp[j] = 1
			ramp[N - 1 - j] = 1

## Qiyalik sig'magan (odatda xarita chetidagi) maydon qo'shnisi bilan tekislanadi
func _join() -> void:
	for pass_ in 12:
		var seen: PackedByteArray = _reach(_at(starts[0]))[1]
		var lab := _areas()
		var to := {}
		for i in N:
			if lab[i] < 0 or not seen[i]: continue
			for d: int in [1, -1, W, -W]:
				var j := _near(i, d)
				if j >= 0 and lab[j] >= 0 and not seen[j] and not to.has(lab[j]): to[lab[j]] = height[i]
		if to.is_empty(): return
		for i in N:
			if lab[i] < 0 or not to.has(lab[i]) or seen[i]: continue
			height[i] = to[lab[i]]
			height[N - 1 - i] = to[lab[i]]
			ramp[i] = 0
			ramp[N - 1 - i] = 0
		_drop_ramps()

## Tekislangandan keyin hech qayerga olib bormaydigan qiyaliklar o'chiriladi
func _drop_ramps() -> void:
	var dead := PackedInt32Array()
	for i in N:
		if not ramp[i]: continue
		var good := false
		for d: int in [1, -1, W, -W]:
			var j := _near(i, d)
			good = good or (j >= 0 and ramp[j] == 1 and absi(height[j] - height[i]) == 1)
		if not good: dead.append(i)
	for i in dead: ramp[i] = 0

# ---------- Ruda, o'simlik ----------
func _field_ore(f: Array) -> void:
	for y in range(-4, 5):
		for x in range(-4, 5):
			var d := U.hyp(x, y)
			var i: int = (f[1] + y) * W + f[0] + x
			if d > f[2] or i < 0 or i >= N or terrain[i] >= 2 or ramp[i] or R.next() >= 1.1 - d / (f[2] + 1): continue
			ore[i] = U.jround((300 if f[3] else 200) + R.next() * 150 - d * 25)
			ore[N - 1 - i] = ore[i]

## Jarlik cheti, qiyalik yoki uning oldi: bo'sh turadi, chiziq aniq ko'rinadi
func _edge_near(i: int) -> bool:
	var x := i % W
	var y := i / W
	for yy in range(maxi(0, y - 2), mini(H, y + 3)):
		for xx in range(maxi(0, x - 2), mini(W, x + 3)):
			var j := yy * W + xx
			if ramp[j] or (absi(xx - x) < 2 and absi(yy - y) < 2 and height[j] != height[i]): return true
	return false

func _plants(fields: Array[Array]) -> void:
	var m := 2 * _k(V) + 1
	var kinds: Array[Array] = [[_coarse(V, 9), 0.22, SAND], [_coarse(V, 7), 0.36, TREE], [_coarse(V, 10), 0.16, ROCK]]
	var free := PackedInt32Array()
	free.resize(m * m)
	for q in kinds:
		var c := _cut(q[0], V, q[1])
		var on := PackedInt32Array()
		on.resize(m * m)
		for i in m * m: on[i] = int(q[0][i] >= c)
		on = _solid(on, m)
		_no_touch(on, m, free)
		for i in N / 2 + 1:
			if terrain[i] == EDGE or terrain[i] == WATER or not _smooth(on, V, i % W, i / W, 0): continue
			var p := Vector2i(i % W, i / W)
			if q[2] != SAND:
				if terrain[i] == SAND and _shore(i) or ore[i] > 0 or _edge_near(i): continue
				if starts.any(func(s: Vector2i) -> bool: return U.hyp(s.x - p.x, s.y - p.y) < 10): continue
				if fields.any(func(f: Array) -> bool: return U.hyp(f[0] - p.x, f[1] - p.y) < f[2] + 1.5 or U.hyp(W - 1 - f[0] - p.x, H - 1 - f[1] - p.y) < f[2] + 1.5): continue
			_set_t(i, q[2])

## Mayda (6 katakdan kichik) o't, qum, daraxt va qoya parchalari atrofidagi yerga qo'shiladi
func _trim() -> void:
	var seen := PackedByteArray()
	seen.resize(N)
	for s in N:
		if seen[s] or not terrain[s] in [GRASS, SAND, TREE, ROCK]: continue
		var q := PackedInt32Array([s])
		seen[s] = 1
		var k := 0
		var other := GRASS if terrain[s] != GRASS else SAND
		var keep := false
		while k < q.size():
			for d: int in [1, -1, W, -W]:
				var j := _near(q[k], d)
				if j < 0 or terrain[j] == EDGE: continue
				keep = keep or terrain[j] == WATER   # qirg'oq qumi
				if terrain[j] == SAND and terrain[s] != SAND: other = SAND
				if seen[j] or terrain[j] != terrain[s]: continue
				seen[j] = 1
				q.append(j)
			k += 1
		if q.size() < 6 and not keep: for i in q: _set_t(i, other)

## Faqat burchagi bilan tegib turgan qum kataklari o'tga aylanadi
func _untouch() -> void:
	for pass_ in 6:
		var any := false
		for y in H - 1:
			for x in W - 1:
				var i := y * W + x
				var sand := terrain[i] == SAND
				if sand != (terrain[i + W + 1] == SAND) or (terrain[i + 1] == SAND) == sand or (terrain[i + W] == SAND) == sand: continue
				for j: int in ([i, i + W + 1] if sand else [i + 1, i + W]):
					if _shore(j): continue
					_set_t(j, GRASS)
					any = true
					break
		if not any: return

func _shore(i: int) -> bool:
	for d: int in [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]:
		if i + d >= 0 and i + d < N and terrain[i + d] == WATER: return true
	return false

# ---------- Jar va ko'prik ----------
func _ravines() -> void:
	var want := maxi(2, size / 32) if size >= 64 else 1
	if size == 80 and slots == 2: want = 2   # eski saqlashlardagi xarita
	for attempt in 600:
		if bridges.size() >= want * 2: return
		var along := 1 if R.next() < 0.5 else W   # jar yo'nalishi
		var across := W if along == 1 else 1
		var length := 13 - attempt / 100
		var o := Vector2i(int(R.next() * W), int(R.next() * H))
		var x1 := o.x + (length if along == 1 else 2)
		var y1 := o.y + (length if along == W else 2)
		if o.x < 2 or o.y < 2 or x1 + 2 > W or y1 + 2 > H: continue
		var h := height[_at(o)]
		var good := true
		for y in range(o.y - 2, y1 + 2):
			for x in range(o.x - 2, x1 + 2):
				var i := y * W + x
				# jar o'zining aksiga tegmaydi, atrofi tekis va ochiq
				if terrain[i] == EDGE or terrain[i] == WATER or terrain[i] == CHASM or height[i] != h or ramp[i] or ore[i] > 0: good = false
				var rx := W - 1 - x
				var ry := H - 1 - y
				if rx >= o.x - 2 and rx < x1 + 2 and ry >= o.y - 2 and ry < y1 + 2: good = false
				if starts.any(func(s: Vector2i) -> bool: return U.hyp(s.x - x, s.y - y) < 14): good = false
				if not good: break
			if not good: break
		if not good: continue
		for y in range(o.y - 1, y1 + 1):
			for x in range(o.x - 1, x1 + 1): if terrain[y * W + x] != SAND: _set_t(y * W + x, GRASS)
		var span := PackedInt32Array()
		var mirror := PackedInt32Array()
		for s in length:
			for t in 2:
				var i := _at(o) + along * s + across * t
				_set_t(i, CHASM)
				if s == length / 2:
					span.append(i)
					mirror.append(N - 1 - i)
		mirror.reverse()
		bridges.append(span)
		bridges.append(mirror)

# ---------- Yo'llar ----------
## Bazadan ikkinchi baza, konlar va qiyaliklargacha yo'l ochiq bo'lsin: to'sgan daraxt va qoyalar kesiladi
func _open_ways() -> void:
	var from := PackedInt32Array()
	from.resize(N)
	from.fill(-2)
	var dist := PackedInt32Array()
	dist.resize(N)
	dist.fill(1 << 30)
	var bucket: Array[PackedInt32Array] = [PackedInt32Array([_at(starts[0])])]
	dist[_at(starts[0])] = 0
	from[_at(starts[0])] = -1
	var c := 0
	while c < bucket.size():
		for i in bucket[c]:
			if dist[i] != c: continue
			for d: int in [1, -1, W, -W]:
				var j := _near(i, d)
				if j < 0 or terrain[j] == WATER or terrain[j] == EDGE or terrain[j] == CHASM or not _step_ok(i, j): continue
				var nd := c + (8 if terrain[j] >= 2 else 1)
				if nd >= dist[j]: continue
				dist[j] = nd
				from[j] = i
				while bucket.size() <= nd: bucket.append(PackedInt32Array())
				bucket[nd].append(j)
		c += 1
	var goals := PackedInt32Array()
	for k in range(1, starts.size()): goals.append(_at(starts[k]))
	goals.append_array(wells)
	for i in N: if ramp[i]: goals.append(i)
	for g in goals:
		var i := g
		while i >= 0 and from[i] != -2:
			for d: int in [0, 1, -1, W, -W]:
				var j := _near(i, d)
				if j >= 0 and (terrain[j] == TREE or terrain[j] == ROCK): _set_t(j, GRASS)
			i = from[i]
