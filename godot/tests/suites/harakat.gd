extends "res://tests/suite.gd"
## Yo'l topish, buyruq navbati, patrul, holatlar, saf va qadamni bo'laklash

const TESTS := {
	yurish = KERAK,
	navbat = KERAK,
	ishga_qaytish = KERAK,
	hujum_navbati = KERAK,
	patrul = KERAK,
	holatlar = KERAK,
	saf = KERAK,
	saf_oraligi = KERAK,
	tor_joy = KERAK,
	jarlik = KERAK,
	aylanib_otish = KERAK,
	yol_xaritasi = KERAK,
	umumiy_yol = KERAK,
	bolaklash = KERAK,
}

## 40 birlik xarita bo'ylab yetib boradi va taqiqlangan katakka kirmaydi
func yurish() -> void:
	var S := Sim.new(12345, 64)
	var goal := S.starts[1]
	var units: Array[Ent] = []
	for i in 40:
		var p := S.path.nearest_free(S.starts[0].x + i % 7 - 3, S.starts[0].y + i / 7 + 3, S.starts[0].x, S.starts[0].y)
		units.append(S.create_unit(0, ["rifle", "htank", "scout", "harvester"][i % 4], p.x * 32 + 16, p.y * 32 + 16))
	S.ai.enabled = false
	S.entities = S.entities.filter(func(e: Ent) -> bool: return e.owner != 1 or not e.is_unit)
	S.order_group(units, goal.x * 32 - 160, goal.y * 32 + 160)
	var t0 := Time.get_ticks_usec()
	var worst := 0
	var illegal := 0
	var n := 0
	for i in 30 * 150:
		var t := Time.get_ticks_usec()
		S.step(U.TICK)
		n += 1
		worst = maxi(worst, Time.get_ticks_usec() - t)
		var busy := false
		for u in units:
			if not S.path.passable(S.tile_of(u.x, u.y), u.mode): illegal += 1
			busy = busy or u.moving()
		if not busy: break
	var arrived := 0
	var still := units.filter(func(u: Ent) -> bool: return u.moving())
	for u: Ent in still: print("  hali yurmoqda: ", u.kind, " ", Vector2(u.x, u.y), " -> ", u.path, " pi=", u.pi, " stuck=", u.stuck_t, " n=", u.stuck_n)
	ok(still.is_empty(), "%d birlik to'xtamadi" % still.size())
	for u in units:
		if U.hyp(u.x - goal.x * 32 + 160, u.y - goal.y * 32 - 160) < 32 * 8: arrived += 1
	ok(arrived == units.size(), "yetib borgan birliklar %d / %d" % [arrived, units.size()])
	ok(illegal == 0, "%d marta o'tib bo'lmaydigan katakda" % illegal)
	S.close()
	print("harakat: 40 birlik, %.0f s o'yin vaqti, qadam o'rtacha %.2f ms, eng yomoni %.1f ms" % [S.time, (Time.get_ticks_usec() - t0) / 1000.0 / n, worst / 1000.0])

func navbat() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# navbat: uch nuqta ketma-ket
	var u: Ent = mk.call(0, "scout", 0, 0)
	var pts: Array[Vector2] = [at.call(5, 0), at.call(5, 2), at.call(1, 2)]
	for i in 3: S.give(u, {type = "move", x = pts[i].x, y = pts[i].y}, i > 0)
	ok(u.queue.size() == 2, "navbat uzunligi")
	var hit := 0
	for i in 30 * 15:
		S.step(U.TICK)
		if hit < 3 and near.call(u, pts[hit]): hit += 1
	ok(hit == 3 and u.queue.is_empty() and u.order == "idle", "navbat bajarilmadi (%d)" % hit)
	# saqlash navbat, patrul va holatni saqlaydi; yangi buyruq navbatni o'chiradi
	S.give(u, {type = "move", x = pts[0].x, y = pts[0].y})
	S.give(u, {type = "amove", x = pts[1].x, y = pts[1].y, pace = 30.0}, true)
	u.stance = Ent.HOLD
	_reload(S, "navbat").close()
	S.give(u, {type = "move", x = pts[2].x, y = pts[2].y})
	ok(u.queue.is_empty(), "yangi buyruq navbatni o'chirmadi")
	S.order_stop(u)
	u.stance = Ent.HUNT
	S.close()

func ishga_qaytish() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# yurgizilgan yig'uvchi ishga qaytadi, "Joyida tur" da qoladi
	var hv: Array[Ent] = [mk.call(0, "harvester", -3, 4), mk.call(0, "harvester", -3, 6)]
	hv[1].stance = Ent.HOLD
	for e in hv: S.give(e, {type = "move", x = e.x + 64, y = e.y})
	var stop_t := -1.0
	var back_t := -1.0
	for i in 30 * 15:
		S.step(U.TICK)
		if stop_t < 0 and hv[0].order == "idle": stop_t = S.time
		if stop_t >= 0 and back_t < 0 and hv[0].hs != "wait": back_t = S.time
	ok(stop_t >= 0 and absf(back_t - stop_t - 3) < 0.2, "yig'uvchi ishga qaytishi: %.1f s" % (back_t - stop_t))
	ok(hv[1].order == "idle" and hv[1].hs == "idle", "joyida tur: yig'uvchi qo'zg'aldi")
	for e in hv: e.dead = true
	S.close()

func hujum_navbati() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# hujum navbati: ikki nishon, biri oldindan o'lgan bo'lsa ham davom etadi
	var tank: Ent = mk.call(0, "htank", 0, 0)
	mk.call(0, "scout", 2, 0)   # nishonlar tankning o'z ko'rish doirasidan sal tashqarida
	var v: Array[Ent] = [mk.call(1, "harvester", 6, -2), mk.call(1, "harvester", 6, 0), mk.call(1, "harvester", 6, 2)]
	for e in v: e.hs = "idle"
	for i in 3: S.give(tank, {type = "attack", target = v[i].id}, i > 0)
	Combat.kill(S, v[1], 0, null)
	S.compute_visibility()
	_run(S, 60)
	ok(v[0].dead and v[2].dead, "hujum navbati")
	S.close()

func patrul() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	var u: Ent = mk.call(0, "scout", 0, 0)
	# patrul kamida ikki aylana qiladi va yangi nuqta qo'shiladi
	S.order_group([u], at.call(5, -2).x, at.call(5, -2).y, true, false, true)
	var home := Vector2(u.x, u.y)
	S.order_group([u], at.call(9, 1).x, at.call(9, 1).y, true, true, true)
	ok(u.patrol and u.queue.size() == 3, "patrul nuqtalari (%d)" % u.queue.size())
	var legs := 0
	var goals: Array[Vector2] = [at.call(5, -2), home, at.call(5, -2), at.call(9, 1), home]
	for i in 30 * 40:
		S.step(U.TICK)
		if legs < 5 and near.call(u, goals[legs]): legs += 1
	ok(legs == 5 and u.patrol, "patrul aylanmasi (%d)" % legs)
	S.order_stop(u)
	ok(not u.patrol and u.queue.is_empty(), "to'xtatish patrulni bekor qilmadi")
	S.close()

func holatlar() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# holatlar: nishon ko'rinadi, lekin otish masofasidan tashqarida (5.5 < 5.9)
	for e in S.entities: if e.is_unit: e.dead = true
	S.step(U.TICK)
	var res := {}
	for st in [Ent.HUNT, Ent.HOLD, Ent.CEASE]:
		for far in [true, false]:
			var g: Ent = mk.call(0, "htank", 0, 0)
			var f: Ent = mk.call(1, "harvester", 5.9 if far else 4.0, 0)
			f.hs = "idle"
			g.stance = st
			_run(S, 5)
			res["%d%s" % [st, "f" if far else "n"]] = [f.hp < f.max_hp, absf(g.x - at.call(0, 0).x) > 3]
			if st == Ent.CEASE and not far:
				S.give(g, {type = "attack", target = f.id})
				_run(S, 5)
				ok(f.hp < f.max_hp, "'o't ochma' aniq buyruqni bajarmadi")
			g.dead = true
			f.dead = true
			S.step(U.TICK)
	ok(res["0f"] == [true, true], "odatdagi holat quvmadi " + str(res))
	ok(res["1f"] == [false, false] and res["1n"] == [true, false], "'joyingda tur' " + str(res))
	ok(res["2f"] == [false, false] and res["2n"] == [false, false], "'o't ochma' " + str(res))
	S.close()

## Aralash guruh birga yetadi, tanklar oldinda
func saf() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# saf: aralash guruh birga yetadi, tanklar oldinda, artilleriya orqada
	var spread := {}
	for march in [false, true]:
		var g: Array[Ent] = []
		for i in 12: g.append(mk.call(0, ["arty", "scout", "htank", "rifle"][i % 4], i % 3 * 0.8, (i / 3 - 1.5) * 0.8))
		S.order_group(g, at.call(11, 0).x, at.call(11, 0).y, false, false, false, march)
		var t := {}
		var t0 := S.time
		for i in 30 * 30:
			S.step(U.TICK)
			for e in g: if e.order == "idle" and not t.has(e): t[e] = S.time - t0
		ok(t.size() == 12, "saf yetib bormadi (%d)" % t.size())
		spread[march] = t.values().max() - t.values().min()
		var x := {}
		for e in g: x[e.kind] = x.get(e.kind, 0.0) + e.x / 3
		ok(x.htank > x.rifle and x.rifle > x.arty and x.scout > x.arty, "saf tartibi " + str(x))
		print("boshqaruv: saf %s, birinchi va oxirgi yetgan orasi %.1f s, eng uzun yo'l %.1f s" % ["teng" if march else "erkin", spread[march], t.values().max()])
		for e in g: e.dead = true
		S.step(U.TICK)
	ok(spread[true] < spread[false] * 0.4, "teng tezlik ishlamadi " + str(spread))
	S.close()

func saf_oraligi() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# qat'iy oraliq: tarqoq turgan guruh yo'l o'rtasida saf bo'lib yuradi, hech kim boshqasiga yaqinlashmaydi
	var kinds := {tank = ["htank"], aralash = ["htank", "ltank", "rifle", "rocket"], piyoda = ["rifle"]}
	for name_: String in kinds:
		var g: Array[Ent] = []
		for i in 9: g.append(mk.call(0, kinds[name_][i % kinds[name_].size()], i % 3 * 0.9, (i / 3 - 1) * 0.9))
		S.order_group(g, at.call(9, 0).x, at.call(9, 0).y)
		var worst := INF
		var shape := 0.0
		var goals_ := {}
		for e in g: goals_[e] = e.path[-1]
		for i in 30 * 40:
			S.step(U.TICK)
			if not g.all(func(e: Ent) -> bool: return e.moving()): break
			var mid := Vector2.ZERO
			var mg := Vector2.ZERO
			for e in g:
				mid += Vector2(e.x, e.y) / 9
				mg += goals_[e] / 9
			var left := mid.distance_to(mg)
			if left > 32 * 4: continue
			for a_ in 9:
				shape = maxf(shape, ((Vector2(g[a_].x, g[a_].y) - mid) - (goals_[g[a_]] - mg)).length())
				for b_ in range(a_ + 1, 9): worst = minf(worst, Vector2(g[a_].x - g[b_].x, g[a_].y - g[b_].y).length() / ((g[a_].gap + g[b_].gap) / 2))
		if worst < 0.85 or shape > 14: print(g.map(func(e: Ent) -> String: return "%s %d,%d gap%d tight%d n%d" % [e.kind, e.x - g[4].x, e.y - g[4].y, e.gap, e.tight, e.stuck_n]))
		_run(S, 5)
		print("saf %s: eng yaqin juftlik oraliqning %.0f%% i, shakldan og'ish %.1f piksel" % [name_, worst * 100, shape])
		ok(worst > 0.85 and worst < 2 and shape < 14, "saf oralig'i buzildi: %s %.2f %.1f" % [name_, worst, shape])
		ok(g.all(func(e: Ent) -> bool: return e.order == "idle"), "saf yetib bormadi: " + name_)
		for e in g: e.dead = true
		S.step(U.TICK)
	S.close()

func tor_joy() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var at := func(x: float, y: float) -> Vector2: return Vector2(c.x + x, c.y + y) * 32
	var near := func(u: Ent, p: Vector2) -> bool: return Vector2(u.x, u.y).distance_to(p) < 32
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, at.call(x, y).x, at.call(x, y).y)
	# tor o'tish: devordagi ikki katakli teshikdan hamma o'tadi; yo'lda saqlab yuklansa ham saf davom etadi
	var walls: Array[Ent] = []
	for y in range(-7, 9): if y != 0 and y != 1: walls.append(S.create_building(0, "wall", c.x + 5, c.y + y))
	var g2: Array[Ent] = []
	for i in 9: g2.append(mk.call(0, ["htank", "ltank", "rifle"][i % 3], i % 3 * 0.9, (i / 3 - 1) * 0.9))
	S.order_group(g2, at.call(10, 0).x, at.call(10, 0).y)
	var t2 := S.time
	_run(S, 2)
	var S2 := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	var same: Array = S2.entities.filter(func(e: Ent) -> bool: return e.form == g2[0].form)
	ok(same.size() == 9 and g2[0].form > 0, "saqlashda saf yo'qoldi (%d)" % same.size())
	S2.close()
	while S.time < t2 + 40 and g2.any(func(e: Ent) -> bool: return e.order != "idle"): S.step(U.TICK)
	var off_ := 0.0
	for e in g2: off_ = maxf(off_, Vector2(e.x, e.y).distance_to(Vector2(e.ox, e.oy)))
	print("saf tor o'tish: %.1f s, joyidan eng ko'p og'ish %.0f piksel" % [S.time - t2, off_])
	ok(S.time - t2 < 25 and off_ < 24, "saf tor joydan o'tolmadi: %.1f s, %.0f" % [S.time - t2, off_])
	for e in g2: e.dead = true
	for e in walls: S.mark_bld(e, 0); e.dead = true
	S.step(U.TICK)
	S.close()

## Birlik jarlikdan sakrab o'tmaydi
func jarlik() -> void:
	# jarlik chetidan sakrab tushmaydi: birliklar turgan katak bazadan borib bo'ladigan joyda qoladi
	for seed_: int in [396, 470, 777]:
		var S := Sim.new(seed_, 48)
		S.ai.enabled = false
		var lab := S.path.regions(Pathfinder.LAND)
		var units: Array[Ent] = S.entities.filter(func(e: Ent) -> bool: return e.is_unit)
		for i in 10: units.append(S.create_unit(0, "harvester" if i % 2 else "scout", units[0].x, units[0].y))
		var home := lab[S.tile_of(units[0].x, units[0].y)]
		var R := U.Rng.new(seed_)
		var bad := 0
		for k in 12:
			for u in units: S.order_move(u, R.next() * S.W * 32, R.next() * S.H * 32)
			for i in 30 * 8:
				S.step(U.TICK)
				for u in units: if not u.dead and lab[S.tile_of(u.x, u.y)] != home: bad += 1
		ok(bad == 0, "jarlikdan sakradi: %d (%d)" % [bad, seed_])
		S.close()

## Zich turgan to'da yo'lni to'sib qo'ymaydi
func aylanib_otish() -> void:
	var S := Sim.new(11, 64, 0, "normal", "", "", false, false)
	S.ai.enabled = false
	for i in S.W * S.H:
		S.terrain[i] = 0; S.height[i] = 0; S.ramp[i] = 0; S.bld[i] = 0
	S.wells.clear()
	S.path = Pathfinder.new(S)
	for i in 42: S.create_unit(0, "htank", (28 + i % 6) * 32 + 16, (26 + i / 6) * 32 + 16)
	var goal := Vector2(50, 30) * 32.0
	var squad: Array[Ent] = []
	for i in 8: squad.append(S.create_unit(0, "ltank", (10 + i % 2 * 1.3) * 32, (28 + i / 2 * 1.3) * 32))
	for u in squad: S.order_move(u, goal.x, goal.y)
	_run(S, 40)
	for u in squad: ok(goal.distance_to(Vector2(u.x, u.y)) < 32 * 5, "to'dani aylanib o'tolmadi: %.0f" % goal.distance_to(Vector2(u.x, u.y)))
	S.close()

## Mahalliy yangilangan yo'l xaritasi to'liq hisob bilan bir xil
func yol_xaritasi() -> void:
	var kept := 0
	var n := 0
	for seed_: int in [11, 396, 777]:
		var S := Sim.new(seed_, 48)
		var R := U.Rng.new(seed_)
		var made: Array[Ent] = []
		for k in 250:
			for m in 2: S.path.regions(m)
			if made.size() > 60 or (not made.is_empty() and R.next() < 0.3):
				var e: Ent = made.pop_at(int(R.next() * made.size()))
				e.dead = true
				S.mark_bld(e, 0)
			else:
				var kind: String = ["wall", "power", "refinery", "wall", "shipyard"][int(R.next() * 5)]
				for t in 200:
					var x := int(R.next() * S.W)
					var y := int(R.next() * S.H)
					if not S.can_place(kind, x, y): continue
					made.append(S.create_building(0, kind, x, y))
					break
			var full := Pathfinder.new(S)
			for m in 2:
				n += 1
				kept += 1 if S.path._lver[m] == S.bld_ver else 0
				var a := S.path.regions(m)
				var b := full.regions(m)
				var same := S.path._pass[m] == full._pass[m]
				var ab := {}
				var ba := {}
				for i in S.W * S.H:
					if ab.get_or_add(a[i], b[i]) != b[i] or ba.get_or_add(b[i], a[i]) != a[i]: same = false
				same = same and S.path._masks(m) == full._masks(m) and S.path._wall[m] == full._wall[m]
				ok(same, "yo'l xaritasi farq qildi (%d, %d, %d)" % [seed_, k, m])
				if not same: return
		S.close()
	print("nuqta yo'l xaritasi: %d yangilash, %d%% mahalliy" % [n, 100 * kept / n])

## Ulkan xarita: guruh uzoq yo'lni bo'lishadi, yo'llar navbati qadamlarga taqsimlanadi
func umumiy_yol() -> void:
	var S := Sim.new(77, 160, 0, "normal", "", "", true, true, 3, _lobby(8, range(8)))
	var P := S.path
	var shared := 0
	var ratio := 0.0
	var n := 0
	for pair: Array in [[0, 4], [1, 5], [3, 7], [0, 6]]:
		var a := S.starts[pair[0]] + Vector2i(4, 4)
		var b := S.starts[pair[1]] + Vector2i(4, 4)
		for k in 9:
			var f := P.nearest_free(a.x + k % 3 * 2, a.y + k / 3 * 2, a.x, a.y)
			var g := P.nearest_free(b.x + k / 3 * 2, b.y + k % 3 * 2, b.x, b.y)
			var before := P._long.size()
			var last: Dictionary = P._long[-1] if before else {}
			var got: PackedInt32Array = P.find(f.x, f.y, g.x, g.y, Pathfinder.LAND, k % 2 == 0)
			if before and P._long[-1] == last: shared += 1
			P._long.clear()
			var own: PackedInt32Array = P.find(f.x, f.y, g.x, g.y, Pathfinder.LAND, k % 2 == 0)
			if k > 0 and not last.is_empty(): P._long.assign([last])
			ok(got[-1] == g.y * S.W + g.x, "yo'l oxiri")
			var prev := f.y * S.W + f.x
			var bad := 0
			for i in got:
				if maxi(absi(i % S.W - prev % S.W), absi(i / S.W - prev / S.W)) != 1 or not P.passable(i, Pathfinder.LAND): bad += 1
				elif absi(i - prev) in [1, S.W] and not P.step_ok(prev, i, Pathfinder.LAND): bad += 1
				prev = i
			ok(bad == 0, "umumiy yo'lda %d ta uzilish" % bad)
			ratio = maxf(ratio, float(got.size()) / own.size())
			n += 1
	ok(shared >= n * 0.7, "umumiy yo'l kam ishlatildi: %d / %d" % [shared, n])
	ok(ratio < 1.25, "umumiy yo'l uzun: %.2f" % ratio)
	# guruh buyrug'i: yo'llar qadamlarga taqsimlanadi, hamma baribir yo'lga chiqadi; to'xtatilgani navbatdan chiqadi
	P._long.clear()
	var squad: Array[Ent] = []
	var home := S.starts[0] + Vector2i(4, 4)
	for k in 16:
		var q := P.nearest_free(home.x + k % 4 * 2, home.y + k / 4 * 2, home.x, home.y)
		squad.append(S.create_unit(0, "ltank", q.x * 32.0 + 16, q.y * 32.0 + 16))
	var goal := Vector2(S.starts[4] + Vector2i(5, 5)) * 32.0
	for u in squad: S.order_move(u, goal.x + squad.find(u) * 8, goal.y)
	ok(S._path_q.size() > 0 and squad.all(func(u: Ent) -> bool: return u.moving()), "yo'llar navbati: %d" % S._path_q.size())
	squad[15].clear_path()
	var S3 := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S3._path_q.size() == S.entities.filter(func(e: Ent) -> bool: return e.waiting).size(), "saqlashda yo'llar navbati")
	S3.close()
	var from := squad.map(func(u: Ent) -> Vector2: return Vector2(u.x, u.y))
	_run(S, 4)
	ok(S._path_q.is_empty(), "navbat bo'shamadi: %d" % S._path_q.size())
	for k in 15: ok(from[k].distance_to(Vector2(squad[k].x, squad[k].y)) > 40, "navbatdagi %d-tank qo'zg'almadi" % k)
	ok(not squad[15].waiting and from[15].distance_to(Vector2(squad[15].x, squad[15].y)) < 40, "to'xtatilgan tank yurib ketdi")
	for u in squad: Combat.kill(S, u, -1, null)
	S.close()

## Bo'laklab hisoblangan qadam birdan hisoblangani bilan bir xil
func bolaklash() -> void:
	var out := []
	for split in [false, true]:
		seed(3)
		var S := Sim.new(5, 48)
		for i in 300:
			if not split:
				S.step(U.TICK)
				continue
			S.begin(U.TICK)
			var shown := S.entities.filter(func(e: Ent) -> bool: return e.is_unit).map(func(e: Ent) -> Vector2: return Vector2(e.nx, e.ny))
			var n := 0
			while S._stage < Sim.DONE:
				S.advance(Time.get_ticks_usec() + 1)
				n += 1
			ok(S.busy() and n > 1 and shown == S.entities.filter(func(e: Ent) -> bool: return e.is_unit).slice(0, shown.size()).map(func(e: Ent) -> Vector2: return Vector2(e.nx, e.ny)), "tayyor qadam vaqtidan oldin ko'rindi")
			S.finish()
			ok(not S.busy(), "qadam yopilmadi")
		out.append(S.entities.map(func(e: Ent) -> Array: return [e.kind, e.x, e.y, e.hp, e.order]) + [S.time, S.players[1].credits])
		S.close()
	ok(out[0] == out[1], "bo'laklab hisoblangan qadam natijasi farq qildi")
