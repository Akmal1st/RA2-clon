extends Node
## Oynasiz sinov: godot --headless --path godot res://tests/tests.tscn
## Qismlar (parallel ishlatsa bo'ladi): ... tests.tscn -- base duels=<0..2> ai=<koloniya>; standart: hammasi
## JS etalonlari (golden.json) bilan solishtiradi va harakat simulyatsiyasini tekshiradi.

var fails := 0

func ok(c: bool, msg: String) -> void:
	if not c:
		fails += 1
		print("  XATO: ", msg)

func h(a: Variant) -> int:
	var r := 7
	for v: int in a: r = (r * 31 + v + 5) % 2147483647
	return r

func _ready() -> void:
	seed(7)
	Store.dir = "res://tests/output/store_%d" % OS.get_process_id()   # o'yinchining haqiqiy saqlashlariga tegilmaydi
	var parts := OS.get_cmdline_user_args()
	if parts.is_empty(): parts = PackedStringArray(["base", "points", "terrain", "control", "campaign", "duels=0", "duels=1", "duels=2", "ai=arctic", "ai=sky", "ai=port", "ai=oasis", "ai=fort", "ai=caravan"])
	for p in parts:
		if p == "base": _base()
		elif p == "campaign": _campaign()
		elif p == "control": _control()
		elif p == "terrain": _terrain()
		elif p == "points": _points()
		elif p.begins_with("matrix="): _matrix(int(p.get_slice("=", 1)), p.get_slice(":", 1).split(",") if ":" in p else PackedStringArray())
		elif p.begins_with("duels="): _duels(int(p.substr(6)))
		elif p.begins_with("ai="): _ai(p.substr(3))
		elif p.begins_with("match="): _match(int(p.get_slice("=", 1)), "old" in p, "eco" in p, Array(p.get_slice("-", 1).split(",")) if "-" in p else [])
	_clean_store()
	print("NATIJA: ", "hammasi o'tdi" if fails == 0 else "%d ta xato" % fails)
	get_tree().quit(1 if fails else 0)

func _clean_store() -> void:
	if not DirAccess.dir_exists_absolute(Store.dir): return
	for f in DirAccess.get_files_at(Store.dir): DirAccess.remove_absolute(Store.dir.path_join(f))
	DirAccess.remove_absolute(Store.dir)

## Diskka saqlab qayta yuklash: holat aynan bir xil bo'lishi va o'yin davom etishi kerak
func _reload(S: Sim, label: String) -> Sim:
	S.compute_visibility()   # yuklashda tuman darhol yangilanadi
	var t0 := Time.get_ticks_msec()
	ok(Store.save_game("1", S, Vector2(5, 6)), label + ": yozilmadi")
	var t1 := Time.get_ticks_msec()
	var d := Store.load_game("1")
	ok(not d.is_empty() and d.cam == Vector2(5, 6), label + ": o'qilmadi")
	var S2 := Sim.restore(d.sim)
	print("saqlash %s: %d obyekt, yozish %d ms, yuklash %d ms, %d KB" % [label, S.entities.size(), t1 - t0, Time.get_ticks_msec() - t1, FileAccess.get_file_as_bytes(Store._path("save_1")).size() / 1024])
	var a := S.serialize()
	var b := S2.serialize()
	for k: String in a: ok(var_to_str(a[k]) == var_to_str(b[k]), label + ": yuklangandan keyin farq: " + k)
	ok(S.bld == S2.bld and S.brg == S2.brg, label + ": band kataklar farq qiladi")
	return S2

func _campaign() -> void:
	for g: Dictionary in JSON.parse_string(FileAccess.get_file_as_string("res://tests/missions.json")):
		var S := Sim.for_mission(Campaign.get_mission(g.id), "normal")
		ok(S.entities.size() == g.ents.size(), "%s: obyektlar %d / %d" % [g.id, S.entities.size(), g.ents.size()])
		for i in mini(S.entities.size(), g.ents.size()):
			var e := S.entities[i]
			var q: Array = g.ents[i]
			ok(e.kind == q[0] and e.owner == int(q[1]) and is_equal_approx(e.x, q[2]) and is_equal_approx(e.y, q[3]) and e.floors == int(q[4]) and e.tag == q[5], "%s: %s %s,%s o'rniga %s" % [g.id, e.kind, e.x, e.y, q])
		_run(S, 90)
		ok(S.over != "loss", g.id + ": 90 soniyada mag'lubiyat")
		var S2 := _reload(S, g.id)
		S.close()
		_run(S2, 10)
		S2.close()
	# Vazifa mantig'i
	var t := func(id: String, f: Callable) -> String:
		var S := Sim.for_mission(Campaign.get_mission(id), "normal")
		f.call(S)
		_run(S, 1.1)
		var r := S.over + ":" + ",".join(S.mission.done.map(func(b: bool) -> String: return "1" if b else "0"))
		S.close()
		return r
	var kill := func(S: Sim, f: Callable) -> void: for e in S.entities: if f.call(e): e.dead = true
	var r: String = t.call("lg1", func(S: Sim) -> void: kill.call(S, func(e: Ent) -> bool: return e.owner == 1 and e.kind == "power"))
	ok(r == "win:1,1", "destroyKind " + r)
	r = t.call("lg1", func(S: Sim) -> void: S.time = 901)
	ok(r.begins_with("loss"), "deadline " + r)
	r = t.call("lg1", func(S: Sim) -> void: kill.call(S, func(e: Ent) -> bool: return e.owner == 0))
	ok(r.begins_with("loss"), "lose units " + r)
	r = t.call("it2", func(S: Sim) -> void: kill.call(S, func(e: Ent) -> bool: return e.tag == "protect"))
	ok(r.begins_with("loss"), "protect " + r)
	r = t.call("it2", func(S: Sim) -> void: S.time = 421)
	ok(r == "win:1,1", "survive " + r)
	r = t.call("it3", func(S: Sim) -> void: S._alive(0); for e in S.entities: if e.tag == "capture": e.owner = 0)
	ok(r == ":1,0", "capture " + r)
	r = t.call("lg2", func(S: Sim) -> void: S.players[0].stats.harvested = 7001.0)
	ok(r == "win:1", "harvest " + r)
	r = t.call("lg3", func(S: Sim) -> void: kill.call(S, func(e: Ent) -> bool: return e.tag == "target"))
	ok(r == ":1,0", "destroyTag " + r)
	# O'quv missiyasi: vazifalar ketma-ket
	var S := Sim.for_mission(Campaign.get_mission("tut"), "normal")
	S.create_building(0, "power", S.starts[0].x + 4, S.starts[0].y + 4)
	_run(S, 1.5)
	ok(not S.mission.done[1] and Campaign.hud(S).size() == 1, "o'quv: vazifa navbatsiz")
	for e in S.entities.duplicate(): if e.kind == "mcv": ok(Economy.deploy(S, e), "ko'chma shtab joylashmadi")
	_run(S, 5)
	var hud := Campaign.hud(S)
	ok(S.mission.done[0] and S.mission.done[1] and not S.mission.done[2] and hud.size() == 3 and hud[2].hint != "", "o'quv: ketma-ketlik")
	S.close()
	# Progress va statistika
	S = Sim.for_mission(Campaign.get_mission("it1"), "hard")
	ok(not Campaign.unlocked("it2"), "it2 boshida ochiq")
	S.over = "win"
	Campaign.record(S)
	Store.record_result(S)
	ok(Campaign.unlocked("it2") and Campaign.progress().stars.it1 == 3 and Campaign.next("it1").id == "it2" and Campaign.next("tut").id == "it1", "progress")
	var p := Store.profile()
	ok(p.wins == 1 and p.history.size() == 1, "statistika")
	S.close()
	# Buzilgan fayl o'yinni yiqitmaydi
	var f := FileAccess.open(Store._path("save_2"), FileAccess.WRITE)
	f.store_string("buzilgan")
	f.close()
	ok(Store.load_game("2").is_empty() and Store.load_game("3").is_empty(), "buzilgan saqlash")

## Bo'sh maydonli sim: faqat shtablar qoladi. Maydonning chap cheti c (katak)
func _arena() -> Array:
	var S := Sim.new(1, 64, 0, "normal", "", "", true, false)   # tekis xarita: jarliklar yo'lni buzmasin
	S.ai.enabled = false
	for e in S.entities: if not e.is_unit and e.kind != "hq": S.mark_bld(e, 0)
	S.entities = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq")
	S.explored.fill(1)
	return [S, _open_field(S)]

## Navbat, patrul, holatlar, saf
func _control() -> void:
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
	# hujum navbati: ikki nishon, biri oldindan o'lgan bo'lsa ham davom etadi
	var tank: Ent = mk.call(0, "htank", 0, 0)
	var v: Array[Ent] = [mk.call(1, "harvester", 6, -2), mk.call(1, "harvester", 6, 0), mk.call(1, "harvester", 6, 2)]
	for e in v: e.hs = "idle"
	for i in 3: S.give(tank, {type = "attack", target = v[i].id}, i > 0)
	Combat.kill(S, v[1], 0, null)
	S.compute_visibility()
	_run(S, 60)
	ok(v[0].dead and v[2].dead, "hujum navbati")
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

## Balandlik, ko'rish, o'rmon, yo'nalishli zirh
func _terrain() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	S.relief = true
	# maydonning o'ng yarmi tepalik (x >= c.x + 6)
	for y in range(c.y - 3, c.y + 4): for x in range(c.x + 6, c.x + 15): S.height[y * S.W + x] = 1
	S.cover.fill(0)
	var mk := func(o: int, k: String, x: float, y := 0.0) -> Ent:
		var e := S.create_unit(o, k, (c.x + x) * 32 + 16, (c.y + y) * 32 + 16)
		e.hs = "idle"
		e.stance = Ent.HOLD
		return e
	var clear := func() -> void:
		for e in S.entities: if e.is_unit: e.dead = true
		S.step(U.TICK)
	for o in 2:
		# tepadagi tank 5.5 + 1 masofadan otadi, pastdagi otolmaydi
		var hi: Ent = mk.call(o, "htank", 8.0)
		var lo: Ent = mk.call(1 - o, "htank", 1.8)
		S.compute_visibility()
		ok(S.spots(o, lo) and not S.spots(1 - o, hi), "ko'rish: tepa pastni ko'radi, past tepani yo'q (ega %d)" % o)
		_run(S, 6)
		ok(lo.hp < lo.max_hp and hi.hp == hi.max_hp, "tepalik masofasi (ega %d): past %d, tepa %d" % [o, lo.hp, hi.hp])
		ok(S.spots(1 - o, hi), "tepadan otgan fosh bo'lmadi (ega %d)" % o)
		clear.call()
		# havodagi birlik tepani ochadi
		hi = mk.call(o, "htank", 9.0)
		mk.call(1 - o, "heli", 5.0)
		S.compute_visibility()
		ok(S.spots(1 - o, hi), "havodan ko'rish (ega %d)" % o)
		clear.call()
	# zarar koeffitsiyentlari
	var hit := func(t: Ent, from: Ent, wh: String) -> float:
		t.hp = t.max_hp
		Combat.damage(S, t, 10, wh, from)
		return (t.max_hp - t.hp) / (10 * DB.c.WARHEAD[wh][t.armor])
	var t: Ent = mk.call(1, "ltank", 3.0)
	var g: Ent = mk.call(0, "ltank", 5.0)
	var r: Array[float] = []
	for d in [0.0, PI / 2, PI]:
		t.dir = d
		r.append(hit.call(t, g, "shell"))
	ok(is_equal_approx(r[0], 1) and is_equal_approx(r[1], 1.15) and is_equal_approx(r[2], 1.3), "yo'nalish %s" % [r])
	ok(is_equal_approx(hit.call(t, g, "artillery"), 1), "artilleriya yo'nalishga bog'liq bo'lmasin")
	var h: Ent = mk.call(0, "ltank", 8.0)
	t.dir = 0
	ok(is_equal_approx(hit.call(t, h, "shell"), 1.15), "tepadan zarar")
	var man: Ent = mk.call(1, "rifle", 2.0, 2.0)
	ok(is_equal_approx(hit.call(man, g, "bullet"), 1), "himoyasiz piyoda")
	S.cover[S.tile_of(man.x, man.y)] = 1
	ok(is_equal_approx(hit.call(man, g, "bullet"), 0.75) and is_equal_approx(hit.call(man, g, "fire"), 1), "o'rmon himoyasi")
	S.close()
	# haqiqiy xaritalarda bu joylar qancha
	for seed_: int in [11, 12345, 777]:
		S = Sim.new(seed_, 64)
		var n: Array[int] = [0, 0, 0, 0]
		for i in S.W * S.H:
			if S.terrain[i] >= 2: continue
			n[0] += 1
			n[1] += 1 if S.height[i] > 0 else 0
			n[2] += 1 if S.height[i] < 0 else 0
			n[3] += S.cover[i]
		var t0 := Time.get_ticks_usec()
		for i in 50: S.compute_visibility()
		print("joy %d: tepalik %d%%, pastlik %d%%, o'rmon yoni %d%%, ko'rish hisobi %.2f ms" % [seed_, n[1] * 100 / n[0], n[2] * 100 / n[0], n[3] * 100 / n[0], (Time.get_ticks_usec() - t0) / 50000.0])
		S.close()

## Neft va Kuzatuv minoralari, boy ruda
func _points() -> void:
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
	var S := Sim.new(11, 64)
	S.ai.enabled = false
	var d: Ent = null
	var w: Ent = null
	for e in S.entities:
		if e.kind == "derrick" and d == null: d = e
		if e.kind == "watchtower" and w == null: w = e
	var by := func(o: int, k: String, b: Ent, far := 1.0) -> Ent:
		var p := S.path.nearest_free(b.tx, b.ty + b.h, b.tx, b.ty + b.h, 6)
		return S.create_unit(o, k, p.x * 32 + 16, (p.y + far - 1) * 32 + 16)
	# neft: muhandis egallaydi, pul keladi, sotilmaydi, buzilsa neytral
	S.order_enter(by.call(0, "engineer", d), d)
	_run(S, 4)
	ok(d.owner == 0, "neftni egallash")
	var c0: float = S.players[0].credits
	_run(S, 20)
	ok(S.players[0].credits - c0 == 100, "neft daromadi %s" % (S.players[0].credits - c0))
	ok(Economy.sell(S, d) == -1, "neft sotildi")
	Combat.damage(S, d, 1e6, "super", null, 1)
	ok(not d.dead and d.owner == 2 and d.hp > 0, "neft neytralga qaytmadi")
	S.order_enter(by.call(1, "engineer", d), d)
	_run(S, 4)
	ok(d.owner == 1, "raqib neftni egallashi")
	# minora: yonida turish, bahs, raqibga o'tish, ko'rish
	var a: Ent = by.call(0, "rifle", w)
	_run(S, 3)
	ok(w.owner == 2 and w.cap_t > 2, "minora erta o'tdi")
	_run(S, 2)
	S.compute_visibility()
	var seen := 0
	for i in S.W * S.H: if S.visible[i] and Vector2(i % S.W - w.tx, i / S.W - w.ty).length() > 8: seen += 1
	ok(w.owner == 0 and seen > 30, "minora egallash va ko'rish (%d)" % seen)
	a.stance = Ent.CEASE
	var foe: Ent = by.call(1, "rifle", w)
	foe.stance = Ent.CEASE
	_run(S, 6)
	ok(w.owner == 0, "bahsli minora o'tib ketdi")
	a.dead = true
	_run(S, 5)
	ok(w.owner == 1, "raqib minorani egallashi")
	Combat.damage(S, w, 1e6, "super", null, 0)
	ok(w.hp == w.max_hp, "minora shikastlandi")
	_reload(S, "nuqtalar").close()
	# faqat nuqtasi qolgan o'yinchi yutqazadi
	for e in S.entities: if e.owner == 1 and not e.def.has("point"): e.dead = true
	_run(S, 2)
	ok(S.over == "win", "nuqta egasini tirik hisobladi")
	S.close()
	# boy ruda: bir xil yuk 1.5 baravar pul beradi
	var got: Array[float] = []
	for rich in 2:
		S = Sim.new(11, 64)
		S.ai.enabled = false
		var hq: Ent = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq" and e.owner == 0)[0]
		var spot := Vector2i(-1, -1)
		for y in range(hq.ty - 8, hq.ty + 9): for x in range(hq.tx - 8, hq.tx + 9): if spot.x < 0 and S.can_place("refinery", x, y, 0, true): spot = Vector2i(x, y)
		var r := S.create_building(0, "refinery", spot.x, spot.y)
		S._rich.fill(rich)
		for e in S.entities: if e.kind == "harvester": e.dead = true
		var h := S.create_unit(0, "harvester", r.x, (r.ty + r.h) * 32 + 16)
		var s0: float = S.players[0].stats.harvested
		var load_ := 0.0
		for i in 30 * 240:
			S.step(U.TICK)
			load_ = maxf(load_, h.cargo)
			if S.players[0].stats.harvested > s0 and h.cargo <= 0: break
		got.append((S.players[0].stats.harvested - s0) / load_)
		S.close()
	ok(got[0] > 0 and is_equal_approx(got[1], got[0] * 1.5), "boy ruda %s" % [got])

func _base() -> void:
	var g: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden.json"))
	var R := U.Rng.new(42)
	for v: float in g.rng: ok(absf(R.next() - v) < 1e-12, "rng")
	for v: Array in g.hash: ok(absf(U.hash2(int(v[0]), int(v[1]), int(v[2])) - v[3]) < 1e-12, "hash")
	for m: Dictionary in g.maps: _test_map(m)
	_test_move()
	_test_sprites()
	_test_build()
	_test_special()

func _count(S: Sim, kind: String) -> int:
	return S.entities.filter(func(e: Ent) -> bool: return e.kind == kind and e.owner == 0).size()

## Iqtisod: ruda yig'iladi, bino quriladi, birlik chiqadi, talablar va bekor qilish ishlaydi
func _test_build() -> void:
	var S := Sim.new(12345, 64)
	S.ai.enabled = false
	var p := S.players[0]
	S.step(U.TICK)
	ok(Economy.blocked(S, 0, "factory") != "", "zavod talabsiz ochiq")
	for kind: String in ["power", "refinery", "barracks", "factory", "power", "radar", "power", "tech"]:
		p.credits = 5000
		ok(Economy.enqueue(S, 0, kind), kind + " navbatga qo'shilmadi: " + Economy.blocked(S, 0, kind))
		for i in 30 * 60:
			if p.queues.building.ready: break
			S.step(U.TICK)
		var b: Ent = null
		for r in range(2, 9):
			for y in range(-r, r + 1):
				for x in range(-r, r + 1):
					if b == null and maxi(absi(x), absi(y)) == r: b = Economy.place(S, 0, S.starts[0].x + x, S.starts[0].y + y, "building")
		ok(b != null, kind + " joylashmadi")
		for i in 60: S.step(U.TICK)
	var before := p.credits
	Economy.enqueue(S, 0, "ltank")
	for i in 60: S.step(U.TICK)
	Economy.cancel(S, 0, "ltank")
	ok(p.credits >= before and p.queues.vehicle.list.is_empty(), "bekor qilish pulni qaytarmadi")
	ok(Economy.enqueue(S, 0, "ltank", 3), "tank navbati")
	var n0 := _count(S, "ltank")
	var h0: float = p.stats.harvested
	for i in 30 * 60: S.step(U.TICK)
	ok(_count(S, "ltank") == n0 + 3, "3 ta tank chiqmadi")
	ok(p.stats.harvested > h0 + 500, "yig'uvchi pul olib kelmadi (%d)" % (p.stats.harvested - h0))
	print("iqtisod: yig'ilgan $%d, energiya %d/%d" % [p.stats.harvested, p.power, p.power_used])
	S.close()

func _run(S: Sim, sec: float) -> void:
	for i in int(sec * 30): S.step(U.TICK)

## Egallash, garnizon, ko'prik, superqurol, sotish, devor, samolyot
func _test_special() -> void:
	var S := Sim.new(12345, 64)
	S.ai.enabled = false
	S.explored.fill(1)
	S.entities = S.entities.filter(func(e: Ent) -> bool: return not e.is_unit)
	var near := func(owner: int, kind: String, e: Ent) -> Ent:
		var c := S.path.nearest_free(e.tx + e.w / 2, e.ty + e.h, e.tx, e.ty, 8)
		return S.create_unit(owner, kind, c.x * 32 + 16, c.y * 32 + 16)
	var c := _open_field(S)
	var b := S.create_building(1, "power", c.x, c.y - 2)
	S.order_enter(near.call(0, "engineer", b), b)
	_run(S, 6)
	ok(b.owner == 0, "muhandis binoni egallamadi")
	var money := S.players[0].credits
	ok(Economy.sell(S, b) > 0 and S.players[0].credits > money, "sotish")
	var house: Ent = null
	for e in S.entities: if e.kind == "house" and house == null: house = e
	S.order_enter(near.call(0, "rifle", house), house)
	_run(S, 6)
	ok(house.garrison.size() == 1 and house.owner == 0, "garnizon")
	var foe: Ent = near.call(1, "rifle", house)
	_run(S, 8)
	ok(foe.dead, "garnizon otmadi")
	Combat.evacuate(S, house)
	ok(house.owner == 2 and house.garrison.is_empty() and _count(S, "rifle") > 0, "garnizondan chiqish")
	var br: Ent = null
	for e in S.entities: if e.kind == "bridge" and br == null: br = e
	ok(br != null, "xaritada ko'prik yo'q")
	if br:
		var tiles := br.tiles
		Combat.kill(S, br, 1, null)
		ok(S.brg[tiles[0]] == 0, "ko'prik buzilmadi")
		var p := S.path.nearest_free(int(br.x / 32), int(br.y / 32), int(br.x / 32), int(br.y / 32), 8)
		S.create_unit(0, "engineer", p.x * 32 + 16, p.y * 32 + 16)
		_run(S, 21)
		ok(S.brg[tiles[0]] == 1, "ko'prik tiklanmadi")
	for e in S.entities: if e.is_unit: e.dead = true
	_run(S, 0.1)
	var sw := S.create_building(0, "orbital", S.starts[0].x - 5, S.starts[0].y - 2)
	S.players[0].low_power = false
	sw.charge = sw.def.superweapon.charge
	var hq: Ent = null
	for e in S.entities: if e.kind == "hq" and e.owner == 1: hq = e
	hq.seen = true   # ko'rilmagan nishonga zarar tegmaydi
	ok(Combat.fire_super(S, sw, hq.x, hq.y), "superqurol uchmadi")
	_run(S, sw.def.superweapon.delay + 1)
	ok(hq.dead or hq.hp < hq.max_hp * 0.6, "superqurol zarari (%d/%d)" % [hq.hp, hq.max_hp])
	ok(Economy.wall_line(Vector2i(1, 1), Vector2i(4, 3)).size() == 6, "devor chizig'i")
	var af := S.create_building(0, "airfield", c.x, c.y - 2)
	var jet := S.create_unit(0, "jet", af.x, af.y)
	for i in 3: S.create_building(0, "power", S.starts[0].x - 6 + i * 3, S.starts[0].y - 6)
	var tank := S.create_unit(1, "harvester", af.x + 128, af.y)   # aerodrom ko'rish doirasida
	S.compute_visibility()
	jet.home = af.id
	S.order_attack(jet, tank)
	_run(S, 25)
	ok(tank.hp < tank.max_hp, "samolyot urmadi")
	ok(jet.dead or (jet.landed and jet.ammo == int(jet.def.ammo)), "samolyot qaytib o'q-dori olmadi (o'q-dori %d, %s)" % [jet.ammo, jet.order])
	S.close()

func _open_field(S: Sim) -> Vector2i:
	for y in range(8, S.H - 8):
		for x in range(8, S.W - 20):
			var good := true
			for yy in range(-3, 4):
				for xx in range(-2, 15):
					var i := (y + yy) * S.W + x + xx
					if S.terrain[i] >= 2 or S.bld[i]: good = false
			if good: return Vector2i(x, y)
	return Vector2i.ZERO

## Teng narxli duellar natijasi JS bilan yaqin bo'lishi kerak
func _duels(shard: int) -> void:
	DB.load_data(false)   # JS balansi: bu yerda jang kodi solishtiriladi
	var sims := _duel_sims()
	var rows: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tests/duels.json"))
	for ri in range(shard, rows.size(), 3):
		var r: Array = rows[ri]
		var v := _duel(sims, r[0], r[1], 12)
		ok(absf(v - r[2]) < 0.3, "duel %s/%s JS dan uzoq" % [r[0], r[1]])
		print("duel %-7s %-7s Godot %+.2f  JS %+.2f" % [r[0], r[1], v, r[2]])
	for S in sims: S.close()
	DB.load_data(true)

func _duel_sims() -> Array[Sim]:
	var sims: Array[Sim] = []
	for i in 3:
		sims.append(Sim.new(i + 1, 64))   # xarita JS etalonidagidek, faqat joy ustunligi o'chiriladi
		sims[i].relief = false
		sims[i].cover.fill(0)
		var S := sims[i]
		for e in S.entities:
			if not e.is_unit and e.kind != "hq": S.mark_bld(e, 0)
		S.entities = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq")
		for e in S.entities: e.hp = 1e9
	return sims

## Teng pulga duel: +1 — a yo'qotishsiz yutdi, -1 — b. swap: tomonlar har safar almashadi
func _duel(sims: Array[Sim], a: String, b: String, times: int, swap := false) -> float:
	var sum := 0.0
	for n in times:
		var S := sims[n % 3]
		var flip := swap and n % 2 == 1
		var r: Array[String] = [a, b]
		if flip: r.reverse()
		S.entities = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq")
		S.projectiles.clear()
		S.effects.clear()
		var c := _open_field(S)
		var side: Array[Array] = [[], []]
		for o in 2:
			var cost: float = DB.units[r[o]].cost
			for i in maxi(1, U.jround(6000 / cost)): side[o].append(S.create_unit(o, r[o], (c.x + o * 11 + i % 3 * 0.8) * 32, (c.y - 2 + i / 3 * 0.8) * 32))
		S.explored.fill(1)
		S.visible.fill(1)
		S.visible_ai.fill(1)
		var all: Array = side[0] + side[1]
		for t in 3600:
			var alive: Array[int] = [0, 0]
			for u: Ent in all:
				if u.dead: continue
				alive[u.owner] += 1
				if u.order == "idle": S.order_move(u, (c.x + (0 if u.owner else 12)) * 32, c.y * 32, true)
			if alive[0] == 0 or alive[1] == 0: break
			for e in S.entities:
				if e.is_unit and not e.dead: Combat.update_unit(S, e, 0.05)
			S.separate()
			Combat.update_projectiles(S, 0.05)
			S.time += 0.05
		var res := 0.0
		for u: Ent in all:
			if not u.dead: res += (-1.0 if u.owner else 1.0) * u.def.cost * u.hp / u.max_hp / 6000
		sum += -res if flip else res
	return sum / times

## Quruqlikdagi jangovar birliklarning teng puldagi to'liq jadvali (o'z balansi bilan)
const FIGHTERS: Array[String] = ["rifle", "rocket", "grenad", "sniper", "shadow", "guard", "scout", "ltank", "htank", "arty", "laser", "flame", "cryo", "rtruck", "heli"]
## only: faqat shu birliklar qatnashgan juftlar (sozlash paytida tezroq)
func _matrix(shard: int, only := PackedStringArray()) -> void:
	var sims := _duel_sims()
	var k := 0
	for i in FIGHTERS.size():
		for j in range(i + 1, FIGHTERS.size()):
			if not only.is_empty() and not only.has(FIGHTERS[i]) and not only.has(FIGHTERS[j]): continue
			k += 1
			if k % 9 != shard: continue
			print("juft %s %s %.2f" % [FIGHTERS[i], FIGHTERS[j], _duel(sims, FIGHTERS[i], FIGHTERS[j], 6, true)])
	for S in sims: S.close()

## AI 12 daqiqa o'ynaydi: Tadqiqot markazi va laboratoriya obyektlarigacha yetishi kerak (tests/balance.mjs dagi kabi)
func _ai(colony: String) -> void:
	var f := 0 if DB.colonies_of(0).has(colony) else 1
	var S := Sim.new(11, 64, 1 - f, "hard", "", colony)
	S.players[1].credits = 15000
	var kinds := {}
	var held := {}   # raqib hech bo'lmasa bir marta egallagan nuqtalar
	var ids := {}
	var tech := -1
	var worst := 0
	var t0 := Time.get_ticks_msec()
	for i in 12 * 60 * 10:
		var t := Time.get_ticks_usec()
		S.step(0.1)
		worst = maxi(worst, Time.get_ticks_usec() - t)
		S.events.clear()
		S.sounds.clear()
		for e in S.entities:
			if e.owner == 1 and e.def.has("point"): held[e.id] = e.kind
			if e.owner == 1 and not ids.has(e.id):
				ids[e.id] = true
				kinds[e.kind] = kinds.get(e.kind, 0) + 1
				if e.kind == "tech" and tech < 0: tech = int(S.time)
	var labs: Array = [["railgun", "shadow", "laser", "jet", "cruiser"], ["vortex", "guard", "flame", "bomber", "sub"]][f]
	var lab := labs.filter(func(k: String) -> bool: return kinds.has(k))
	var own: String = {arctic = "cryo", sky = "drone", port = "seafort", oasis = "medic", fort = "howitzer", caravan = "rtruck"}[colony]
	print("AI %s: tex %d s, lab %s, %s x%d, to'lqin %d, over '%s', qadam o'rtacha %.1f ms, eng yomoni %.0f ms" % [colony, tech, lab, own, kinds.get(own, 0), S.ai.waves, S.over, (Time.get_ticks_msec() - t0) / 7200.0, worst / 1000.0])
	S.create_unit(0, "htank", 300, 300)
	print("AI %s nuqtalari: neft %d, minora %d" % [colony, held.values().count("derrick"), held.values().count("watchtower")])
	var S2 := _reload(S, "ai " + colony)
	S2.over = ""
	_run(S2, 5)
	S2.close()
	ok(tech > 0, colony + ": Tadqiqot markazi qurilmadi")
	ok(lab.size() >= 2, colony + ": laboratoriya obyektlari kam")
	ok(own == "seafort" or kinds.has(own), colony + ": koloniya obyekti yo'q")
	S.close()

## Yangi AI eskisiga qarshi (tests/ai_old.gd): har bo'lak 2 o'yin, tomonlar almashadi. old: eski-eski (o'lchovni tekshirish).
## eco: raqibi — yangi iqtisodli, lekin taktikasiz AI (taktikaning o'z hissasi)
func _match(n: int, both_old := false, eco := false, off := []) -> void:
	for side in 2:
		var seed_ := 100 + n * 37
		seed(seed_ + side)
		var S := Sim.new(seed_, [48, 64][n % 2], n / 2 % 2, "normal", "", "")
		var Old: GDScript = load("res://tests/ai_old.gd")
		S.ai = Old.new(S, 1) if both_old or side == 0 else AI.new(S, 1)
		S.rival = AI.new(S, 0) if side == 0 and not both_old else Old.new(S, 0)
		if eco:
			if side == 0: S.ai = AI.new(S, 1)
			else: S.rival = AI.new(S, 0)
			(S.ai if side == 0 else S.rival).tactics = false
		(S.rival if side == 0 else S.ai).off = off
		var worst := 0
		var lead := 0.0   # 10-daqiqada mulk nisbati (log2): teng kuchli AI larni solishtirish uchun sezgir
		while S.over == "" and S.time < 60 * (10 if eco else 25):
			var t := Time.get_ticks_usec()
			S.step(0.1)
			worst = maxi(worst, Time.get_ticks_usec() - t)
			S.events.clear()
			S.sounds.clear()
		var worth: Array[float] = [1, 1]
		for e in S.entities: if e.owner < 2 and not e.def.has("point"): worth[e.owner] += e.def.cost * e.hp / e.max_hp
		lead = clampf(log(worth[side] / worth[1 - side]) / log(2), -3, 3)
		# natija "side" tomoni (yangi AI) uchun: g'alaba 1, vaqt tugasa mulk nisbatiga qarab
		var r: float = float(S.over == ("win" if side == 0 else "loss")) if S.over != "" else 1.0 if worth[side] > worth[1 - side] * 1.4 else 0.0 if worth[1 - side] > worth[side] * 1.4 else 0.5
		var st := [S.players[side].stats, S.players[1 - side].stats]
		print("match %d tomon %d: natija %.1f, %d s, mulk %d/%d, yig'gan %d/%d, yo'qotgan %d/%d, to'lqin %d/%d, chekinish %d, ov %d, qanot %d, eng yomon qadam %d ms, ustunlik %+.2f" % [n, side, r, S.time, worth[side], worth[1 - side],
			st[0].harvested, st[1].harvested, st[0].units_lost, st[1].units_lost, (S.rival if side == 0 else S.ai).waves, (S.ai if side == 0 else S.rival).waves, (S.rival if side == 0 else S.ai).fallbacks, (S.rival if side == 0 else S.ai).raids, (S.rival if side == 0 else S.ai).flanks, worst / 1000, lead])
		S.close()

func _test_map(m: Dictionary) -> void:
	var t0 := Time.get_ticks_msec()
	DB.load_data(false)   # etalonda faqat JS obyektlari bor (Neft va Kuzatuv minoralarisiz)
	var S := Sim.new(int(m.seed), int(m.size))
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

func _test_move() -> void:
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

func _test_sprites() -> void:
	for kind: String in DB.units:
		var e := Ent.new()
		e.is_unit = true; e.kind = kind; e.def = DB.units[kind]; e.infantry = e.def.get("infantry", false)
		for owner in 2:
			e.owner = owner
			ok(Sprites.has(Sprites.unit_key(e, 0.0)), "sprite yo'q: " + Sprites.unit_key(e, 0.0))
	for kind: String in DB.buildings:
		if kind == "bridge": continue
		var k := kind if kind != "wall" else "wall0"
		ok(Sprites.has("b|%s|0|5|0|0|0" % k), "bino sprite'i yo'q: " + k)
