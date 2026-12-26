extends "res://tests/suite.gd"
## Generatorlar: etalon (kampaniya), qoidalar, muz, nuqtalar, katta xaritalar

const TESTS := {
	etalon = KERAK,
	izlar = KERAK,
	qoidalar = KERAK,
	muz = KERAK,
	nuqtalar_joyi = KERAK,
	olchamlar = KERAK,
	katta = KERAK,
	qoidalar_toliq = CHUQUR,
	katta_toliq = CHUQUR,
}

## Chiqarilgan generatorlar (gen 2-6) natijasi o'zgarmaydi: saqlashda xarita urug'dan qayta yaratiladi.
## Farq chiqsa, maps.json ni yangilamang: yangi raqamli generator oching. Yangi gen qo'shilganda etalonga yozing
func izlar() -> void:
	var marks: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/maps.json"))
	for id: String in marks: ok(_mark(id) == marks[id], "chiqarilgan xarita o'zgardi, eski saqlashlar buziladi: gen-o'lcham-bazalar-urug' " + id)
	ok(marks.size() >= 20, "etalon to'liq emas")

func _mark(id: String) -> String:
	var q := id.split("-")
	var n := int(q[2])
	var S := Sim.new(int(q[3]), int(q[1]), 0, "normal", "", "", true, true, int(q[0]), _lobby(n, range(n)) if n > 2 else [])
	var land := [S.terrain, S.height, S.ramp, S.ore, S.ice, S.wells, S.starts, S.entities.filter(func(e: Ent) -> bool: return not e.is_unit).map(func(e: Ent) -> Array: return [e.kind, e.owner, e.tx, e.ty])]
	S.close()
	return str(land).md5_text()

## gen 1 xaritasi, tasodifiy sonlar va yo'l topish golden.json bilan aynan bir xil: kampaniya va eski saqlashlar shunga tayanadi
func etalon() -> void:
	var g: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden.json"))
	var R := U.Rng.new(42)
	for v: float in g.rng: ok(absf(R.next() - v) < 1e-12, "rng")
	for v: Array in g.hash: ok(absf(U.hash2(int(v[0]), int(v[1]), int(v[2])) - v[3]) < 1e-12, "hash")
	for m: Dictionary in g.maps: _golden(m)

func _golden(m: Dictionary) -> void:
	var t0 := Time.get_ticks_msec()
	DB.load_data(false)   # etalonda faqat JS obyektlari bor (Neft va Kuzatuv minoralarisiz)
	var S := Sim.new(int(m.seed), int(m.size), 0, "normal", "", "", true, true, 1)
	DB.load_data(true)
	var t1 := Time.get_ticks_msec()
	var name_ := "seed %d, %d: " % [m.seed, m.size]
	ok(S.W == int(m.W), name_ + "o'lcham")
	for k: String in ["terrain", "ore", "height", "ramp"]: ok(h(S.get(k)) == int(m[k]), name_ + k)
	ok(Array(S.wells) == m.wells.map(func(v: float) -> int: return int(v)), name_ + "quduqlar")
	ok(S.bridge_spots.size() == m.bridges.size(), name_ + "ko'priklar soni")
	ok(S.entities.size() == m.ents.size(), name_ + "obyektlar soni %d / %d" % [S.entities.size(), m.ents.size()])
	for i in mini(S.entities.size(), m.ents.size()):
		var e := S.entities[i]
		var q: Array = m.ents[i]
		ok(e.kind == q[0] and e.owner == int(q[1]) and is_equal_approx(e.x, q[2]) and is_equal_approx(e.y, q[3]) and e.floors == int(q[4]), name_ + "obyekt " + str(q))
	var bad := 0
	var t2 := Time.get_ticks_msec()
	for k in m.paths.size():
		var q: Array = m.paths[k]
		var a := int(q[0])
		var b := int(q[1])
		var f: Variant = S.path.find(a % S.W, a / S.W, b % S.W, b / S.W, Pathfinder.LAND, k % 2 == 1)
		if (f.size() if f != null else -1) != int(q[2]) or (h(f) if f != null else 0) != int(q[3]): bad += 1
	ok(bad == 0, name_ + "%d / %d yo'l JS dan farq qiladi" % [bad, m.paths.size()])
	S.close()
	print(name_, "yaratish %d ms, yo'l o'rtacha %.1f ms" % [t1 - t0, float(Time.get_ticks_msec() - t2) / m.paths.size()])

## Har turdan bir nechta xarita: bog'langanlik, simmetriya, relyef qoidalari
func qoidalar() -> void:
	_rules(4)
	ok(MapGen2.new(5, 48, true, 2).height != MapGen2.new(5, 48).height and MapGen2.new(5, 64, true, 2).height == MapGen2.new(5, 64).height, "gen 3 faqat kichik xaritani o'zgartiradi")

func qoidalar_toliq() -> void:
	_rules(20)

func _rules(last: int) -> void:
	for kind: Array in [[48, 3], [64, 3], [80, 3], [48, 4], [64, 4], [48, 5], [64, 5], [48, 6], [64, 6]]:
		var size: int = kind[0]
		var gen: int = kind[1]   # 3 — vodiy, 4 — cho'l, 5 — qish, 6 — yarim orol
		var sum := [0, 0, 0, 0, 0]
		var slow := 0
		for seed_ in range(1, last + 1):
			var t0 := Time.get_ticks_msec()
			var m := MapGen3.new(seed_ * 37, size, true, gen) if gen == 6 else MapGen2.new(seed_ * 37, size, true, gen)
			slow = maxi(slow, Time.get_ticks_msec() - t0)
			var n := "xarita %d/%s: " % [seed_ * 37, kind]
			var wet := 0
			var seen: PackedByteArray = m._reach(m._at(m.starts[0]))[1]
			ok(seen[m._at(m.starts[1])] == 1, n + "bazalar bog'lanmagan")
			for w in m.wells: ok(seen[w] == 1 and m.ore[w] > 0, n + "konga yo'l yo'q")
			var bad := {}
			var open := 0
			var got := 0
			for i in m.N:
				var j := m._mir(i)
				if m.terrain[i] != m.terrain[j] or m.height[i] != m.height[j] or m.ramp[i] != m.ramp[j] or m.ore[i] != m.ore[j]: bad["simmetriya"] = i
				if m.terrain[i] == U.Ter.EDGE: continue
				var x := i % m.W
				var y := i / m.W
				if m.ice[i] and (m.terrain[i] != U.Ter.GRASS or m.ore[i] > 0 or m.ice[j] != 1): bad["muz"] = i
				wet += int(m.ice[i] == 1 or (gen in [4, 6] and m.terrain[i] == U.Ter.WATER))
				if m.terrain[i] < 2:
					open += 1
					got += seen[i]
				if m.ramp[i]: sum[3] += 1
				sum[0 if m.terrain[i] == U.Ter.WATER else 1 if m.height[i] > 0 else 2 if m.height[i] < 0 else 4] += 1
				for d in [1, m.W]:
					var k: int = i + d
					if k >= m.N or (d == 1 and x == m.W - 1) or m.terrain[k] == U.Ter.EDGE: continue
					if absi(m.height[i] - m.height[k]) > 1: bad["balandlik farqi"] = i
					if (m.terrain[i] == U.Ter.WATER or m.terrain[k] == U.Ter.WATER) and m.height[i] != m.height[k]: bad["suv chetida jarlik"] = i
				# faqat burchagi tegib turgan maydonlar
				if x + 1 < m.W and y + 1 < m.H:
					var q := [m.height[i], m.height[i + 1], m.height[i + m.W], m.height[i + m.W + 1]]
					if q[0] == q[3] and q[1] == q[2] and q[0] != q[1] and m.terrain[i + 1] != U.Ter.EDGE and m.terrain[i + m.W] != U.Ter.EDGE and m.terrain[i + m.W + 1] != U.Ter.EDGE: bad["burchak"] = i
			ok(bad.is_empty(), n + str(bad))
			if gen > 3: ok(wet > size * size / 100, n + ("voha yo'q" if gen == 4 else "muz yo'q" if gen == 5 else "dengiz yo'q"))
			if gen == 6: _peninsula(m, n)
			ok(got > open * 0.93, n + "yetib bo'lmaydigan yer %d%%" % (100 - got * 100 / open))
			ok(m.bridges.size() > 0 or size == 48 or gen > 3, n + "ko'prik yo'q")
		var all: int = sum[0] + sum[1] + sum[2] + sum[4]
		print("xarita %s: suv %d%%, tepalik %d%%, pastlik %d%%, qiyalik kataklari o'rtacha %d, eng sekin %d ms" % [kind, sum[0] * 100 / all, sum[1] * 100 / all, sum[2] * 100 / all, sum[3] / last, slow])

## Muzdan yuriladi, lekin qurib bo'lmaydi; saqlashdan keyin ham
func muz() -> void:
	# muz: yuriladi, lekin qurib bo'lmaydi; saqlashdan keyin ham shunday
	var S := Sim.new(37, 64, 0, "normal", "", "", true, true, 5)
	var S2 := _copy(S)
	ok(S2.gen == 5 and S2.ice == S.ice and S2.terrain == S.terrain, "qishki xarita saqlanadi")
	var at := -1
	for i in S.W * S.H:
		if at < 0 and S.ice[i] and S.ice[i + 1] and S.ice[i + S.W] and S.ice[i + S.W + 1]: at = i
	ok(S2.why_not("power", at % S.W, at / S.W) == "Muz ustiga qurib bölmaydi", "muzga qurilmaydi")
	ok(S2.path.nearest_free(at % S.W, at / S.W, at % S.W, at / S.W, 1) == Vector2i(at % S.W, at / S.W), "muzdan yuriladi")
	for q: Sim in [S, S2]: q.close()

## Yarim orol: dengiz bitta, konlarning ko'pi bazalardan uzoqda
func _peninsula(m: MapGen3, n: String) -> void:
	var seen := {}
	var parts := []
	for s in m.N:
		if m.terrain[s] != U.Ter.WATER or seen.has(s): continue
		var q := [s]
		seen[s] = true
		while not q.is_empty():
			var i: int = q.pop_back()
			for d: int in [1, -1, m.W, -m.W]:
				var j := m._near(i, d)
				if j < 0 or seen.has(j) or m.terrain[j] != U.Ter.WATER: continue
				seen[j] = true
				q.append(j)
		parts.append(s)
	ok(parts.size() == 1, n + "dengiz %d bo'lak" % parts.size())
	var far := Array(m.wells).filter(func(w: int) -> bool: return m.starts.all(func(s: Vector2i) -> bool: return U.hyp(w % m.W - s.x, w / m.W - s.y) > 14)).size()
	ok(far >= (2 if m.size < 64 else 4), n + "yarim orolda kon kam: %d" % far)
	for s in m.starts:
		var sea := false
		for i in m.N: if m.terrain[i] == U.Ter.WATER and U.hyp(i % m.W - s.x, i / m.W - s.y) < 14: sea = true
		ok(sea, n + "bazadan dengiz uzoq")

## Neft va minoralar soni, simmetriyasi, yo'li; boy konlar uzoqda
func nuqtalar_joyi() -> void:
	for q in [[1, 48], [2, 48], [11, 64], [12345, 64], [777, 64], [5, 80], [99999, 80]]:
		var S := Sim.new(q[0], q[1])
		var n := {derrick = 0, watchtower = 0}
		var high := 0
		for e in S.entities:
			if not e.def.has("point"): continue
			n[e.kind] += 1
			if e.kind == "watchtower" and S.level(e) > 0: high += 1
			ok(S.entities.any(func(o: Ent) -> bool: return o.kind == e.kind and o.tx == S.W - e.w - e.tx and o.ty == S.H - e.h - e.ty), "nuqta simmetriyasi")
			for s in S.starts:
				var pt = S.path.find(s.x, s.y + 3, e.tx, e.ty + e.h)
				ok(pt != null and not pt.is_empty() and Vector2(pt[-1] % S.W, pt[-1] / S.W).distance_to(Vector2(e.tx, e.ty + e.h)) < 1.5, "%s ga yo'l yo'q (%d)" % [e.kind, q[0]])
		# baza yonidagi konlar oddiy, uzoqdagilar boy
		var rich := 0
		for w in S.wells:
			var near: float = S.starts.map(func(s: Vector2i) -> float: return Vector2(s.x - w % S.W, s.y - w / S.W).length()).min()
			ok(S.is_rich(w) == (near >= 14), "boy kon (baza %.0f)" % near)
			rich += 1 if S.is_rich(w) else 0
		var want := 4 if q[1] >= 64 else 2
		ok(n.derrick == want and n.watchtower == want, "nuqtalar soni %s (%s)" % [n, q])
		ok(rich >= 2 and rich < S.wells.size(), "boy konlar soni")
		print("nuqta %d/%d: neft %d, minora %d (tepalikda %d), boy kon %d / %d" % [q[0], q[1], n.derrick, n.watchtower, high, rich, S.wells.size()])
		S.close()

## 4-8 bazali va 160 gacha xaritalar
func katta() -> void:
	_big(1)

func katta_toliq() -> void:
	_big(5)

## Lobbi ruxsat bergan eng kichik o'lchamda xarita yaroqli; eski (tartib raqamli) tanlov ham o'qiladi
func olchamlar() -> void:
	for kind in 4: for n in range(2, 9):
		var size: int = Lobby.SIZES[Lobby.min_size(n, kind)]
		var slots: int = Sim.slots_for(n)
		var m: MapGen2 = MapGen3.new(77, size, true, 6, slots) if kind == 3 else MapGen2.new(77, size, true, 3 + kind, slots)
		var seen: PackedByteArray = m._reach(m._at(m.starts[0]))[1]
		ok(m.starts.size() == slots and Array(m.starts).all(func(s: Vector2i) -> bool: return seen[m._at(s)] == 1), "%d o'yinchi, tur %d, o'lcham %d" % [n, kind, size])
	for q: Array in [[1, 74], [2, 96], [3, 124], [4, 156], [112, 112], [196, 196], [55, 74]]:
		var got: int = Lobby.SIZES[Lobby.saved_size(q[0])]
		ok(got == q[1], "tanlangan o'lcham %s -> %d" % [q, got])

func _big(last: int) -> void:
	for q: Array in [[64, 4, 3], [96, 2, 3], [96, 6, 3], [128, 8, 3], [160, 8, 3], [64, 4, 4], [96, 6, 4], [160, 8, 4], [64, 4, 5], [96, 6, 5], [160, 8, 5], [96, 4, 6], [96, 6, 6], [128, 8, 6], [160, 8, 6], [128, 2, 6], [74, 4, 3], [124, 8, 3], [196, 8, 3], [74, 4, 4], [124, 8, 5], [74, 2, 6], [124, 8, 6], [196, 8, 6]]:
		var slow := 0
		for seed_ in range(1, last + 1):
			var t0 := Time.get_ticks_msec()
			var m := MapGen3.new(seed_ * 41, q[0], true, 6, q[1]) if q[2] == 6 else MapGen2.new(seed_ * 41, q[0], true, q[2], q[1])
			slow = maxi(slow, Time.get_ticks_msec() - t0)
			var n := "xarita %d/%s: " % [seed_ * 41, q]
			var seen: PackedByteArray = m._reach(m._at(m.starts[0]))[1]
			ok(m.starts.size() == q[1], n + "bazalar soni")
			for i in m.starts.size():
				var s := m.starts[i]
				ok(seen[m._at(s)] == 1, n + "baza %d uzilgan" % i)
				ok(Array(m.wells).filter(func(w: int) -> bool: return U.hyp(w % m.W - s.x, w / m.W - s.y) < 14).size() >= 2, n + "baza %d yonida kon kam" % i)
				for j in i: ok(U.hyp(s.x - m.starts[j].x, s.y - m.starts[j].y) > 28, n + "bazalar yaqin")
				for y in range(-5, 6): for x in range(-5, 6): ok(m.terrain[m._at(s + Vector2i(x, y))] < 2 and m.height[m._at(s + Vector2i(x, y))] == 0, n + "baza %d joyi tekis emas" % i)
			for w in m.wells: ok(seen[w] == 1 and m.ore[w] > 0, n + "konga yo'l yo'q")
			for i in m.N / 2: if m.terrain[i] != m.terrain[m._mir(i)] or m.height[i] != m.height[m._mir(i)]:
				ok(false, n + "simmetriya")
				break
		print("xarita %s: eng sekin %d ms" % [q, slow])
