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
	if parts.is_empty(): parts = PackedStringArray(["base", "saves", "maps", "crew", "build", "aiuse", "rescue", "points", "wood", "upgrades", "terrain", "control", "campaign", "duels=0", "duels=1", "duels=2", "ai=arctic", "ai=sky", "ai=port", "ai=oasis", "ai=fort", "ai=caravan"])
	for p in parts:
		if p == "base": _base()
		elif p == "campaign": _campaign()
		elif p == "control": _control()
		elif p == "terrain": _terrain()
		elif p == "points": _points()
		elif p == "wood": _wood()
		elif p == "maps": _maps()
		elif p == "crew": _crew()
		elif p == "build": _build()
		elif p == "aiuse": _aiuse()
		elif p == "rescue": _rescue()
		elif p == "upgrades": _upgrades()
		elif p.begins_with("matrix="): _matrix(int(p.get_slice("=", 1)), p.get_slice(":", 1).split(",") if ":" in p else PackedStringArray())
		elif p.begins_with("duels="): _duels(int(p.substr(6)))
		elif p == "multi": _multi()
		elif p == "bigmaps": _bigmaps()
		elif p == "huge": _huge()
		elif p == "saves": _old_saves()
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
	# bo'laklab yozilgan avtosaqlash bir yo'la yozilgani bilan bir xil
	ok(Store.save_game("auto", S, Vector2(5, 6), {}, false) and Store.saving(), label + ": avtosaqlash boshlanmadi")
	var parts := 0
	while Store.saving():
		Store.save_step(0)
		parts += 1
	var d2 := Store.load_game("auto")
	ok(parts >= 2 and var_to_bytes(d2.sim.entities) == var_to_bytes(d.sim.entities) and d2.sim.size() == d.sim.size() and d2.sim.players == d.sim.players, label + ": bo'laklab saqlash farq qiladi")
	Store.remove_game("auto")
	ok(not d.is_empty() and d.cam == Vector2(5, 6), label + ": o'qilmadi")
	var S2 := Sim.restore(d.sim)
	print("saqlash %s: %d obyekt, yozish %d ms, yuklash %d ms, %d KB" % [label, S.entities.size(), t1 - t0, Time.get_ticks_msec() - t1, FileAccess.get_file_as_bytes(Store._path("save_1")).size() / 1024])
	var a := S.serialize()
	var b := S2.serialize()
	for k: String in a: ok(var_to_str(a[k]) == var_to_str(b[k]), label + ": yuklangandan keyin farq: " + k)
	ok(S.bld == S2.bld and S.brg == S2.brg, label + ": band kataklar farq qiladi")
	return S2

## Eski versiyalarda yozilgan haqiqiy saqlashlar (tests/saves: <commit>_<raqam>.dat) aynan o'sha holatda ochiladi va o'yin davom etadi.
## izlar.json — yozilgan paytdagi obyektlar, yer va pul; uni yangilamang: farq chiqsa, eski saqlash buzilgan
func _old_saves() -> void:
	var marks: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/saves/izlar.json"))
	var keep := Store.dir
	var n := 0
	for file: String in marks:
		var z: Dictionary = marks[file]
		Store.dir = ProjectSettings.globalize_path("res://tests/output/saves/")
		DirAccess.make_dir_recursive_absolute(Store.dir)
		DirAccess.copy_absolute(ProjectSettings.globalize_path("res://tests/saves/" + file), Store._path("save_1"))
		var d := Store.load_game("1")
		ok(not d.is_empty(), file + ": ochilmadi")
		if d.is_empty(): continue
		var S := Sim.restore(d.sim)
		ok(S.entities.size() == int(z.n) and str(S.entities.map(func(e: Ent) -> Array: return [e.id, e.kind, e.owner, e.x, e.y, e.hp])).md5_text() == z.ents, file + ": obyektlar farq qiladi")
		ok(str([S.terrain, S.height, S.ore, S.bld]).md5_text() == z.land, file + ": yer, ruda yoki binolar o'rni farq qiladi")
		for i in S.players.size(): ok(is_equal_approx(S.players[i].credits, z.credits[i]), file + ": pul farq qiladi")
		for k in 300: S.step(0.1)
		ok(S.time > 200 and Store.save_game("1", S, Vector2.ZERO) and not Store.load_game("1").is_empty(), file + ": davom etmadi")
		S.close()
		n += 1
	Store.dir = keep
	ok(n >= 10, "eski saqlashlar soni: %d" % n)

## Bosqichli missiya: voqealar, tanlov, artilleriya, saqlash, yutish va yutqazish
func _stages() -> void:
	for q: Dictionary in Campaign.data.MISSIONS:
		for st: Dictionary in q.get("stages", []):
			ok(Look.ALL.has(st.theme), q.id + ": bosqich mavzusi")
			for ev: Dictionary in st.events:
				var acts: Array = [ev] + ev.get("choice", {}).get("options", [])
				for a: Dictionary in acts:
					for l: Array in a.get("say", []): ok(Campaign.data.SPEAKERS.has(l[0]), q.id + ": gapiruvchi " + l[0])
					for u: Array in a.get("units", []) + a.get("attack", []): ok(DB.c.UNITS.has(u[0]), q.id + ": birlik " + u[0])
	var m := Campaign.get_mission("zavod")
	var S := Sim.for_mission(m, "normal")
	ok(Campaign.hud(S).size() == 4, "1-bosqich vazifalari: %d" % Campaign.hud(S).size())
	ok(Campaign._tagged(S, "zavod").hp < Campaign._tagged(S, "zavod").max_hp, "bino shikastlangan holda boshlanadi")
	_run(S, 2.1)
	ok(S.events.any(func(e: Dictionary) -> bool: return e.type == "say" and e.who == "zuhra"), "dialog voqeasi")
	for e in S.entities: if e.kind == "power" and e.owner == 0: e.hp = e.max_hp
	Campaign._add_units(S, 0, [["rifle", 5]], S.starts[0].x + 2, S.starts[0].y + 9)
	_run(S, 1.1)
	ok(S.mission.stage == 1 and S.theme == "shom" and S.over == "", "2-bosqich boshlandi")
	# artilleriya
	S.mission.since = S.time - 24
	_run(S, 2.1)
	ok(S.strikes.size() == 1 and S.strikes[0].kind == "shell", "artilleriya nishoni")
	var at := Vector2(S.strikes[0].x, S.strikes[0].y)
	_run(S, 6)
	ok(S.strikes.is_empty() and S.entities.any(func(e: Ent) -> bool: return e.owner == 0 and not e.is_unit and e.hp < e.max_hp and U.hyp(e.x - at.x, e.y - at.y) < 100), "artilleriya zarar beradi")
	# tanlov: saqlab ochilgandan keyin ham turadi, bir marta ishlaydi
	S.mission.since = S.time - 200
	_run(S, 1.1)
	ok(S.mission.choice.get("options", []).size() == 2, "tanlov taklifi")
	var S2 := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S2.mission == S.mission, "bosqich holati saqlanadi")
	S2.close()
	var n := Campaign.fighters(S)
	Campaign.choose(S, 1)
	Campaign.choose(S, 1)
	ok(Campaign.fighters(S) == n + 1 and S.mission.choice.is_empty(), "tanlov: og'ir tank")
	_run(S, 2)
	ok(S.mission.choice.is_empty(), "tanlov takrorlanmaydi")
	S.mission.since = S.time - 421
	_run(S, 1.1)
	ok(S.mission.stage == 2 and Campaign.hud(S).size() == 4, "3-bosqich")
	Campaign._add_units(S, 0, [["rifle", 15]], S.starts[1].x, S.starts[1].y)
	for e in S.entities: if e.owner == 1: e.dead = true
	_run(S, 1.1)
	ok(S.mission.stage == 3 and S.over == "", "4-bosqich")
	S.mission.since = S.time - 20
	S.players[0].stats.buildings_lost = 1
	_run(S, 1.1)
	ok(S.over == "win" and not S.mission.done[-1] and S.mission.done[0], "g'alaba, qo'shimcha vazifasiz")
	Campaign.record(S)
	S.close()
	var it2 := Sim.for_mission(Campaign.get_mission("it2"), "normal")
	ok(it2.mission.sent >= 15, "jo'natilgan birliklar keyingi missiyaga o'tadi")
	it2.close()
	S = Sim.for_mission(m, "normal")
	Campaign._tagged(S, "zavod").dead = true
	_run(S, 1.1)
	ok(S.over == "loss", "zavod buzilsa mag'lubiyat")
	S.close()
	Store.write("campaign", {})

## "Temir yurak siri" bobi: joy belgisi, kuzatib borish, ta'qib, shartli voqealar, "ikkitadan biri", natijaning o'tishi
func _siri() -> void:
	var tag := func(S: Sim, t: String) -> Ent: return Campaign._tagged(S, t)
	Store.write("campaign", {})
	ok(not Campaign.unlocked("kor1", {stars = {it2 = 1}}) and Campaign.unlocked("kor1", {stars = {it3 = 1}}) and Campaign.next("it3").id == "kor1", "bob it3 dan keyin ochiladi")
	var S := Sim.for_mission(Campaign.get_mission("kor1"), "normal")
	var lab := S.path.regions(Pathfinder.LAND)
	for q: Variant in ["rear", "flank", 0.27, 0.5, 0.8, 1.0]:
		var v := Campaign._spot(S, q)
		ok(lab[v.y * S.W + v.x] == lab[Campaign._spot(S, 0.0).y * S.W + Campaign._spot(S, 0.0).x], "joyga borsa bo'ladi: %s" % q)
	ok(Campaign.marks(S).size() == 1, "karvon joyi belgilangan")
	var c := Campaign._spot(S, 0.8)
	Campaign._add_units(S, 0, [["ltank", 1]], c.x, c.y)
	_run(S, 2.2)
	var prof: Ent = tag.call(S, "prof")
	ok(S.mission.stage == 1 and prof != null and prof.speed < prof.def.speed and prof.hp > prof.def.hp, "professor mashinasi paydo bo'ldi")
	S.mission.since = S.time - 21
	_run(S, 1.1)
	ok(S.entities.any(func(e: Ent) -> bool: return e.tag == "hunt" and e.order == "amove"), "ta'qib guruhi")
	var S2 := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S2.mission == S.mission and Campaign._tagged(S2, "prof") != null, "bob holati saqlanadi")
	S2.close()
	for e in S.entities: if e.owner == 1: e.dead = true
	var home := Campaign._spot(S, 0.0)
	prof.x = home.x * 32; prof.y = home.y * 32
	_run(S, 1.1)
	ok(S.over == "win", "mashina postga yetdi")
	Campaign.record(S)
	var left := Campaign.fighters(S)
	S.close()
	S = Sim.for_mission(Campaign.get_mission("kor2"), "normal")
	ok(left > 0 and Campaign.fighters(S) == Campaign.progress().roster.kor1.values().reduce(func(a: int, b: int) -> int: return a + mini(4, b), 0), "omon qolganlar 2-missiyada")
	ok(Campaign.hud(S).size() == 2, "mayoq vazifasi hali yashirin")
	S.time = 241
	_run(S, 1.1)
	ok(Campaign.hud(S).size() == 3 and Campaign.marks(S).size() == 1, "mayoq vazifasi ochildi")
	Combat.take(tag.call(S, "arxiv"), 0)
	_run(S, 1.1)
	ok(S.mission.flags.has("beacon"), "mayoq topildi")
	S.time = 541
	_run(S, 1.1)
	ok(S.over == "win", "shifr ochildi")
	Campaign.record(S)
	S.close()
	for way: String in ["broken", "taken"]:
		S = Sim.for_mission(Campaign.get_mission("kor3"), "normal")
		ok(S.mission.flags.has("beacon"), "mayoq keyingi missiyaga o'tdi")
		S.time = 181
		_run(S, 1.1)
		ok(not S.mission.fired.has("0:1"), "mayoq topilgan bo'lsa, qo'shin kech qaytadi")
		if way == "broken": tag.call(S, "device").dead = true
		else: Combat.take(tag.call(S, "control"), 0)
		_run(S, 1.1)
		ok(S.over == "win" and S.mission.flags.has(way) and Campaign.outro(S).size() >= 3, "Zilzila to'xtadi: " + way)
		S.close()
	S = Sim.for_mission(Campaign.get_mission("kor3"), "normal")
	S.time = 300
	_run(S, 1.1)
	ok(S.entities.any(func(e: Ent) -> bool: return e.is_unit and e.slow_t > S.time), "yer silkinishi sekinlashtiradi")
	S.time = 901
	_run(S, 1.1)
	ok(S.over == "loss", "Zilzila ishga tushsa mag'lubiyat")
	S.close()
	Store.write("campaign", {})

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
	_stages()
	_siri()
	# Progress va statistika
	S = Sim.for_mission(Campaign.get_mission("it1"), "hard")
	ok(not Campaign.unlocked("it2"), "it2 boshida ochiq")
	S.over = "win"
	Campaign.record(S)
	Store.record_result(S)
	ok(Campaign.unlocked("it2") and Campaign.progress().stars.it1 == 3 and Campaign.next("it1").id == "zavod" and Campaign.unlocked("zavod") and Campaign.next("tut").id == "it1", "progress")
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
func _upgrades() -> void:
	var S := Sim.new(11, 64)
	S.ai.enabled = false
	var p := S.players[0]
	p.credits = 50000
	_run(S, 0.1)
	ok(not Economy.start_research(S, 0, "ammo"), "markazsiz yaxshilash")
	var hq: Ent = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq" and e.owner == 0)[0]
	var at := func(k: String) -> Ent:
		for r in range(2, 14): for y in range(hq.ty - r, hq.ty + r): for x in range(hq.tx - r, hq.tx + r): if S.can_place(k, x, y): return S.create_building(0, k, x, y)
		return null
	for i in 4: at.call("power")
	var tech: Ent = at.call("tech")
	var tank := S.create_unit(0, "htank", hq.x, hq.y + 120)
	var bot := S.create_unit(0, "rifle", hq.x + 60, hq.y + 120)
	var speed := tank.speed
	_run(S, 0.1)
	var c0 := p.credits
	ok(Economy.start_research(S, 0, "engine") and not Economy.start_research(S, 0, "ammo"), "bir vaqtda bittadan")
	_run(S, 10)
	ok(absf(p.research_p - 280) < 2 and absf(c0 - p.credits - p.research_p) < 0.1, "tadqiqot puli %.1f" % p.research_p)
	Economy.cancel_research(S, 0)
	ok(absf(p.credits - c0) < 0.1, "bekor qilishda pul qaytmadi")
	Economy.start_research(S, 0, "engine")
	_run(S, 10)
	tech.built = 0.5   # markaz ishlamasa to'xtab turadi
	var was := p.research_p
	Economy.research(S, 0, 1)
	ok(p.research_p == was and p.research == "engine", "markazsiz davom etdi")
	tech.built = 1.0
	var S2 := _reload(S, "yaxshilash")
	ok(S2.players[0].research == "engine" and absf(S2.players[0].research_p - was) < 0.01, "tadqiqot saqlanmadi")
	S2.close()
	_run(S, 41)
	ok(p.upgrades.has("engine") and p.research == "" and is_equal_approx(tank.speed, speed * 1.15), "motor")
	ok(is_equal_approx(S.create_unit(0, "ltank", hq.x, hq.y + 150).speed, DB.units.ltank.speed * 1.15) and bot.speed == DB.units.rifle.speed, "yangi birlik tezligi")
	# ta'sirlar
	var hurt := func(u: Ent) -> float:
		u.hp = u.max_hp
		Combat.damage(S, u, 20, "bullet", null, 1)
		return u.max_hp - u.hp
	var a: float = hurt.call(tank)
	var b: float = hurt.call(bot)
	p.upgrades.merge({armor = true, body = true})
	ok(is_equal_approx(hurt.call(tank), a * 0.85) and is_equal_approx(hurt.call(bot), b * 0.8), "zirh va korpus")
	bot.hp = 10
	Economy.field_repair(S)
	ok(bot.hp == 10, "yaxshilashsiz tiklandi")
	p.upgrades.nano = true
	bot.hit_t = S.time
	Economy.field_repair(S)
	ok(bot.hp == 10, "jangda tiklandi")
	bot.hit_t = S.time - 9
	Economy.field_repair(S)
	ok(is_equal_approx(bot.hp, 10 + bot.max_hp * 0.015), "o'zini tiklash")
	S.projectiles.clear()
	var foe := S.create_unit(1, "htank", tank.x + 100, tank.y)
	Combat.fire(S, tank, foe, tank.weapon)
	p.upgrades.ammo = true
	Combat.fire(S, tank, foe, tank.weapon)
	ok(is_equal_approx(S.projectiles[-1].dmg, S.projectiles[0].dmg * 1.12), "o'q-dori")
	# eski saqlash: yangi maydonlarsiz ham ochiladi
	var d := S.serialize()
	for q: Dictionary in d.players: for k: String in ["upgrades", "research", "research_p"]: q.erase(k)
	S2 = Sim.restore(d)
	ok(S2.players[0].upgrades.is_empty() and S2.players[0].research == "", "eski saqlash")
	_run(S2, 1)
	S2.close()
	S.close()
	_path_updates()
	_split_step()
	_around()

## Mahalliy yangilangan yo'l xaritasi va hududlar to'liq hisob bilan bir xil bo'lishi shart
## Bo'laklab hisoblangan qadam birdan hisoblangani bilan bir xil; tayyor qadam `finish` gacha ko'rsatilmaydi
func _split_step() -> void:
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

## Zich turgan to'da yo'lni to'sib qo'ymaydi, burchakda birliklar qotmaydi
func _around() -> void:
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

func _path_updates() -> void:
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
	S.order_enter(by.call(1, "engineer", d), d)
	_run(S, 4)
	ok(d.owner == 1, "raqib neftni egallashi")
	Combat.damage(S, d, 1e6, "super", null, 0)
	_run(S, 1)
	ok(d.dead and S.get_ent(d.id) == null and S.bld[d.ty * S.W + d.tx] == 0, "neft minorasi buzilmadi")
	# minora: yonida turish, bahs, raqibga o'tish, ko'rish
	var a: Ent = by.call(0, "rifle", w)
	_run(S, 3)
	ok(w.owner == 2 and w.cap_t > 2, "minora erta o'tdi")
	_run(S, 2)
	S.compute_visibility()
	var seen := 0
	for i in S.W * S.H: if S.vis[0][i] and Vector2(i % S.W - w.tx, i / S.W - w.ty).length() > 8: seen += 1
	ok(w.owner == 0 and seen > 30, "minora egallash va ko'rish (%d)" % seen)
	a.stance = Ent.CEASE
	var foe: Ent = by.call(1, "rifle", w)
	foe.stance = Ent.CEASE
	_run(S, 6)
	ok(w.owner == 0, "bahsli minora o'tib ketdi")
	a.dead = true
	_run(S, 5)
	ok(w.owner == 1, "raqib minorani egallashi")
	Combat.damage(S, w, 100, "super", null, 0)
	ok(w.hp == w.max_hp - 100, "minora shikastlanmadi")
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

## Raqib har bir imkoniyatdan foydalana oladi (har biri uchun sun'iy vaziyat)
## Har bir daraxt va neytral bino buziladi
func _wood() -> void:
	var S := Sim.new(11, 64)
	S.ai.enabled = false
	var home := Vector2(S.starts[0])
	# atrofida yo'li bor eng yaqin o'rmon katagi
	var tile := -1
	for i in S.W * S.H:
		if S.terrain[i] != U.Ter.TREE or S.trees_at(i) < 2: continue
		if not MapGen.NB4.any(func(d: Vector2i) -> bool: return S.path.passable(i + d.y * S.W + d.x, Pathfinder.LAND)): continue
		if tile < 0 or home.distance_to(Vector2(i % S.W, i / S.W)) < home.distance_to(Vector2(tile % S.W, tile / S.W)): tile = i
	ok(tile >= 0, "o'rmon topilmadi")
	S.explored.fill(1)
	var n := S.trees_at(tile)
	var at := Vector2(tile % S.W, tile / S.W)
	var tank := func(kind := "ltank") -> Ent:
		var p := S.path.nearest_free(int(at.x), int(at.y), S.starts[0].x, S.starts[0].y, 8)
		return S.create_unit(0, kind, p.x * 32 + 16, p.y * 32 + 16)
	# bitta daraxt: faqat u yiqiladi, katak hali o'rmon
	var u: Ent = tank.call()
	S.give(u, {type = "attack", target = S.tree_id(tile, 0)})
	_run(S, 1)
	ok(u.order == "attack", "daraxtga hujum buyrug'i")
	var hurt := S.get_ent(S.tree_id(tile, 0))
	_run(S, 12)
	ok(not S.tree_up(tile, 0) and hurt.dead and S.trees_left(tile) == n - 1 and S.terrain[tile] == U.Ter.TREE, "bitta daraxt (%d dan %d qoldi)" % [n, S.trees_left(tile)])
	ok(u.order == "idle", "daraxt yiqilgach buyruq tugamadi")
	# yarim yiqilgan holat va shikast saqlanadi
	S.hurt_tree(S.tree_id(tile, 1), 40)
	var S2 := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S2.trees_left(tile) == n - 1 and S2.get_ent(S2.tree_id(tile, 1)).hp == 60, "saqlashda daraxt HP si")
	S2.close()
	# qolganlari navbat bilan: katak ochiladi, yo'l va qurilish xaritasi to'liq hisobga teng
	for k in range(1, n): S.give(u, {type = "attack", target = S.tree_id(tile, k)}, k > 1)
	_run(S, 25)
	ok(S.trees_left(tile) == 0 and S.terrain[tile] == U.Ter.GRASS and S.path.passable(tile, Pathfinder.LAND), "katak ochilmadi")
	S2 = Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S2.terrain == S.terrain and S2.cover == S.cover, "saqlashda ochilgan katak")
	var lab := S.path.regions(Pathfinder.LAND)
	var full := S2.path.regions(Pathfinder.LAND)
	var pair := {}
	var bad := 0
	for i in S.W * S.H:
		if S.path.passable(i, Pathfinder.LAND) != S2.path.passable(i, Pathfinder.LAND): bad += 1
		elif lab[i]:
			if not pair.has(lab[i]): pair[lab[i]] = full[i]
			elif pair[lab[i]] != full[i]: bad += 1
	ok(bad == 0, "yo'l xaritasida %d farq" % bad)
	S2.close()
	S.order_move(u, at.x * 32 + 16, at.y * 32 + 16)
	_run(S, 6)
	ok(S.tile_of(u.x, u.y) == tile, "ochilgan katakka tank kirmadi")
	# superqurol va artilleriya yaqindagi daraxtlarni yiqitadi, himoya xaritasi yangilanadi
	var count := func(S: Sim) -> int:
		var c := 0
		for i in S.W * S.H: if S.terrain[i] == U.Ter.TREE: c += S.trees_left(i)
		return c
	var was: int = count.call(S)
	S.strikes.append({kind = "orbital", x = at.x * 32, y = at.y * 32 + 90, t = 0.0, delay = 0.1, dmg = 900.0, radius = 4.0, owner = 0, done = false})
	_run(S, 1)
	var after: int = count.call(S)
	ok(after < was, "superqurol o'rmonga tegmadi")
	var cov := S.cover.duplicate()
	S.cover.fill(0)
	S._make_cover()
	ok(cov == S.cover, "o'rmon himoyasi eskirgan")
	# hamma daraxt buziladi
	for i in S.W * S.H: for k in S.trees_at(i): S.hurt_tree(S.tree_id(i, k), 1e6)
	ok(count.call(S) == 0 and not S.terrain.has(U.Ter.TREE), "yiqilmagan daraxt qoldi")
	print("daraxt: jami %d, superqurol %d tasini yiqitdi" % [was, was - after])
	# neytral binolar: buyruq bilan buziladi, o'zicha nishon bo'lmaydi
	for kind: String in ["house", "workshop", "derrick", "watchtower"]:
		var b: Ent = null
		for e in S.entities: if e.kind == kind and e.owner == 2 and b == null: b = e
		if b == null:
			ok(false, "xaritada yo'q: " + kind)
			continue
		b.seen = true
		var p := S.path.nearest_free(b.tx + b.w, b.ty + b.h, b.tx, b.ty, 6)
		var t := S.create_unit(0, "htank", p.x * 32 + 16, p.y * 32 + 16)
		t.def = t.def.duplicate()
		var hp := b.hp
		b.def = b.def.duplicate()
		b.def.erase("hold")   # yonidagi tank uni egallab olmasin
		_run(S, 3)
		ok(b.hp == hp, "neytral bino o'zicha nishon bo'ldi: " + kind)
		S.give(t, {type = "attack", target = b.id})
		_run(S, 6)
		ok(b.hp < hp, "neytral binoga otmadi: " + kind)
		b.hp = minf(b.hp, 20)
		_run(S, 5)
		ok(b.dead and S.get_ent(b.id) == null, "neytral bino buzilmadi: " + kind)
	# bombardimonchi ham
	var hs: Array = S.entities.filter(func(e: Ent) -> bool: return e.owner == 2 and not e.is_unit and e.kind != "bridge")
	if not hs.is_empty():
		var h: Ent = hs[0]
		h.seen = true
		var jet := S.create_unit(0, "bomber", h.x - 100, h.y)
		var hp := h.hp
		S.give(jet, {type = "attack", target = h.id})
		_run(S, 5)
		ok(h.hp < hp, "bombardimonchi neytral binoga")
	S.close()
	# raqib qurishga joy topmasa, o'rmonni tozalaydi
	S = Sim.new(11, 64)
	var hq: Ent = S.ai._find("hq")
	for k in 3: S.create_unit(1, "htank", hq.x + 60 + k * 30, hq.y + 80)
	was = count.call(S)
	ok(S.ai._clear_woods(Vector2(hq.x, hq.y)), "raqib o'rmon tozalashi")
	_run(S, 25)
	ok(count.call(S) < was and S.ai.used.get("wood", 0) > 0, "raqib daraxt kesmadi")
	S.close()

## Yarim orol: raqib vaqtida Kema zavodi quradi, floti yurishga chiqadi; vodiyda va oson darajada bu mantiq ishlamaydi
func _sea_ai() -> void:
	seed(5)
	var S := Sim.new(8, 64, 0, "normal", "", "", true, true, 6)
	S.players[1].credits = 9000
	S.players[1].stats.harvested = 3000
	# o'yinchi bazasi buzilmaydi: aks holda o'yin flot yig'ilguncha tugab qoladi
	for e in S.entities: if e.owner == 0 and not e.is_unit:
		e.max_hp = 1e8
		e.hp = 1e8
	var yard := 0.0
	var sailed := false
	while S.time < 420 and not sailed and S.over == "":
		S.step(0.1)
		S.events.clear()
		S.sounds.clear()
		if yard == 0 and S.ai._find("shipyard"): yard = S.time
		for u in S.ai._fleet(): sailed = sailed or u.wave
	ok(yard > 0 and yard < 300, "yarim orolda Kema zavodi: %d s" % yard)
	ok(sailed, "yarim orolda flot yurishga chiqmadi (%d s, kema %d)" % [S.time, S.ai._fleet().size()])
	ok(S.ai._shore(0) != Vector2.INF, "dushman bazasi yaqinidagi suv")
	for q: Array in [["normal", 3], ["easy", 6]]:
		var X := Sim.new(8, 64, 0, q[0], "", "", true, true, q[1])
		X.ai._water = 1
		ok(not X.ai._sea(), "flot mantig'i faqat yarim orolda: %s %d" % q)

func _aiuse() -> void:
	_sea_ai()
	var S := Sim.new(777, 64, 1, "normal", "", "")
	var ai := S.ai
	var hq := S.starts[1]
	var bpos := Vector2(hq) * 32
	var p := S.players[1]
	p.credits = 60000
	seed(5)
	var worst := 0
	var t0 := Time.get_ticks_msec()
	var run := func(sec: float) -> int:
		var w := 0
		for i in int(sec * 10):
			var t := Time.get_ticks_usec()
			S.step(0.1)
			w = maxi(w, Time.get_ticks_usec() - t)
			S.events.clear()
			S.sounds.clear()
		return w
	# o'yinchi bazasi buzilmaydi: o'yin oxirigacha nishon bor
	for k: String in ["refinery", "power", "tech"]:
		for r in range(3, 12):
			var done := false
			for q in 24:
				var at := S.starts[0] + Vector2i((Vector2.from_angle(q * TAU / 24) * r).round())
				if S.can_place(k, at.x, at.y):
					S.create_building(0, k, at.x, at.y)
					done = true
					break
			if done: break
	for e in S.entities: if e.owner == 0 and not e.is_unit:
		e.max_hp = 1e8
		e.hp = 1e8
	for i in 12:
		worst = maxi(worst, run.call(60))
		if i > 3: p.credits = maxf(p.credits, 7000)
		# raqib o'yinchi shtabini egallab olsa, ikkinchi baza qurishiga hojat qolmaydi: sinov uchun qaytariladi
		for e in S.entities: if e.kind == "hq" and e.owner == 1 and Vector2(e.tx, e.ty).distance_to(Vector2(S.starts[0])) < 6: Combat.take(e, 0)
	var u := ai.used
	print("imkoniyat: ", JSON.stringify(u), " ekipaj ", ai.crews, ", qadam o'rtacha %.1f ms, eng yomoni %.0f ms" % [(Time.get_ticks_msec() - t0) / 7200.0, worst / 1000.0])
	for k: String in ["wall", "patrol", "expand", "air"]: ok(u.get(k, 0) > 0, "raqib ishlatmadi: " + k)
	ok(ai.crews > 0, "robotli mashina yo'q")
	var hqs := S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq" and e.owner == 1 and not e.dead)
	ok(hqs.size() >= 2, "ikkinchi baza (%d)" % hqs.size())
	for h: Ent in hqs.slice(1): ok(S.entities.any(func(e: Ent) -> bool: return e.kind == "refinery" and e.owner == 1 and U.hyp(e.x - h.x, e.y - h.y) < 32 * 10), "ikkinchi bazada Ruda zavodi")
	# devor bazani yopib qo'ymagan: shtabdan dushman bazasiga yo'l bor
	var lab := S.path.regions(Pathfinder.LAND)
	var a := S.path.nearest_free(hq.x, hq.y, hq.x, hq.y, 8)
	var b := S.path.nearest_free(S.starts[0].x, S.starts[0].y, S.starts[0].x, S.starts[0].y, 8)
	ok(lab[a.y * S.W + a.x] == lab[b.y * S.W + b.x], "raqib o'z yo'lini to'sib qo'ydi")
	# ponton: Kema zavodi bor, suvda uchtadan kam minora
	ok(ai._find("shipyard") != null, "raqib Kema zavodi qurmadi")
	var wet := Vector2i(-1, -1)
	for i in 8: if wet.x < 0: wet = ai._water_spot("cannon", bpos, Vector2(S.starts[0]) * 32)
	ok(wet.x >= 0 and S.terrain[wet.y * S.W + wet.x] == U.Ter.WATER and S.can_place("cannon", wet.x, wet.y, 1, true), "ponton joyi")
	# havo mudofaasi va sotish
	var tw: Ent = null
	for e in S.entities: if e.owner == 1 and Combat.role(e.def) == "ground" and not e.dead: tw = e
	# havo kuchi ko'rilsa, havo mudofaasi ko'payadi va zenitsiz bino yonidan joy oladi
	ai.enemy = {ltank = 5.0}
	ok(ai._aa_need() == 0, "havo xavfi yo'q")
	ai.enemy = {jet = 2.0, heli = 1.0}
	ok(ai._aa_need() == 3, "havo mudofaasi: %d" % ai._aa_need())
	ok(ai._uncovered(Vector2.ZERO) != Vector2.ZERO, "himoyasiz bino")
	tw.hp = tw.max_hp * 0.1
	tw.hit_t = S.time
	ai._sell_lost()
	ok(tw.dead and u.get("sell", 0) > 0, "yiqilayotgan binoni sotish")
	# muhandis: ko'prik va Ta'mirchi-mex
	for e in S.entities: if e.def.has("point") and not e.def.has("hold"): Combat.take(e, 1)
	for e in S.entities: if e.owner == 1 and (e.kind == "engineer" or e.kind == "scout_engineer"): e.dead = true
	var spot := S.path.nearest_free(hq.x, hq.y + 5, hq.x, hq.y, 8)
	var eng := S.create_unit(1, "engineer", spot.x * 32 + 16, spot.y * 32 + 16)
	var br: Ent = null
	for e in S.entities: if e.kind == "bridge": br = e
	if br:
		Combat.kill(S, br, 0, null)
		ai._engineers()
		ok(u.get("bridge", 0) > 0 and eng.moving(), "ko'prikni tiklashga yuborish")
		S.ruins.clear()
		S.order_stop(eng)
	var car := S.create_unit(1, "scout", eng.x + 20, eng.y)
	ai._engineers()
	ok(eng.order == "enter", "muhandis mashinaga")
	_run(S, 4)
	ok(car.kind == "scout_engineer", "Ta'mirchi-mex (%s)" % car.kind)
	_reload(S, "aiuse").close()
	S.close()

## Yagona yig'uvchi boshida o'ldirilsa, raqib tiklanadi (turli paytda, har xil xaritada)
func _rescue() -> void:
	# qoida ikkala tomonga teng, bir marta; pul bo'lsa yoki kampaniyada ishlamaydi
	for o in 2:
		var a := _arena()
		var Q: Sim = a[0]
		var pl := Q.players[o]
		var at := Q.starts[o]
		for r in range(3, 10): for x in range(at.x - r, at.x + r): if not pl.counts.has("refinery") and Q.can_place("refinery", x, at.y + 3):
			Q.create_building(o, "refinery", x, at.y + 3)
			Economy.count_and_power(Q)
		var cnt := func() -> int: return Q.entities.filter(func(e: Ent) -> bool: return e.kind == "harvester" and e.owner == o and not e.dead).size()
		for e in Q.entities: if e.kind == "harvester": e.dead = true
		pl.stats.harvested = 100.0
		pl.credits = 5000
		_run(Q, 40)
		ok(cnt.call() == 0, "pul bor: zaxira kerak emas")
		pl.credits = 100
		_run(Q, 25)
		ok(cnt.call() == 0, "zaxira erta keldi")
		_run(Q, 10)
		ok(cnt.call() == 1 and pl.aid_used, "zaxira yig'uvchi kelmadi (tomon %d)" % o)
		for e in Q.entities: if e.kind == "harvester": e.dead = true
		pl.credits = 100
		_run(Q, 45)
		ok(cnt.call() == 0, "zaxira faqat bir marta")
		Q.close()
	for q: Array in [[174, 48, 50], [174, 48, 70], [174, 48, 90], [11, 64, 60], [11, 64, 80], [5, 48, 110]]:
		var R := Sim.new(q[0], q[1], 1, "normal", "", "")
		seed(q[2])
		var killed := false
		while R.time < 330:
			R.step(0.1)
			R.events.clear()
			R.sounds.clear()
			if not killed and R.time >= q[2]:
				killed = true
				for e in R.entities: if e.kind == "harvester" and e.owner == 1 and not e.dead: Combat.kill(R, e, 0, null)
		var miners := R.entities.filter(func(e: Ent) -> bool: return e.kind == "harvester" and e.owner == 1 and not e.dead).size()
		print("imkoniyat: tiklanish %s: yig'uvchi %d, yig'ilgan $%d, %s" % [q, miners, R.players[1].stats.harvested, JSON.stringify(R.ai.used)])
		ok(miners > 0, "raqib tiklanmadi %s" % [q])
		R.close()

## Suvga qurish, devor chizish, otish sektori
func _build() -> void:
	# --- suv: har xaritada Kema zavodi va pontonga joy bor
	var yards := 0
	for q: Array in [[1, 48], [2, 48], [3, 48], [11, 64], [777, 64], [5, 80]]:
		var M := Sim.new(q[0], q[1], 0, "normal", "", "", true)
		M.explored.fill(1)
		var st := M.starts[0]
		var yard := false
		var pont := Vector2i(-1, -1)
		for y in range(maxi(0, st.y - 16), mini(M.H, st.y + 17)): for x in range(maxi(0, st.x - 16), mini(M.W, st.x + 17)):
			if not yard and M.can_place("shipyard", x, y, 0, true): yard = true
			if pont.x < 0 and M.terrain[y * M.W + x] == U.Ter.WATER and M.can_place("cannon", x, y, 0, true): pont = Vector2i(x, y)
		yards += 1 if yard else 0
		if pont.x >= 0:
			ok(not M.can_place("cannon", pont.x, pont.y) and not M.can_place("barracks", pont.x, pont.y, 0, true) and not M.can_place("wall", pont.x, pont.y, 0, true), "suvga faqat ruxsat etilganlar")
			var near0 := M._near_own_base(0, pont.x, pont.y + 8, 1, 1, 3)
			var b := M.create_building(0, "cannon", pont.x, pont.y)
			ok(b.afloat and M.level(b) >= 0 and M._near_own_base(0, pont.x, pont.y + 8, 1, 1, 3) == near0, "ponton bazani kengaytirmaydi")
			_reload(M, "ponton").close()
		ok(pont.x >= 0, "pontonga joy yo'q %s" % [q])
		M.close()
	print("suv: Kema zavodiga joy bor xaritalar %d / 6" % yards)
	ok(yards >= 5, "Kema zavodiga joy yo'q")
	# --- devor
	var a := _arena()
	var S: Sim = a[0]
	var hq := S.starts[0]
	var p := S.players[0]
	var cost := Economy.cost_of("wall")
	ok(cost == 25, "devor narxi")
	Economy.count_and_power(S)
	var box := Economy.wall_line(Vector2i(2, 2), Vector2i(7, 6), true)
	var uniq := {}
	for q in box: uniq[q] = true
	ok(box.size() == 18 and uniq.size() == 18, "to'rtburchak devor (%d)" % box.size())
	var from := Vector2i(-1, -1)
	for y in range(hq.y - 6, hq.y + 7): for x in range(hq.x - 6, hq.x - 1): if from.x < 0 and range(5).all(func(i: int) -> bool: return S.can_place("wall", x, y + i, 0, true)): from = Vector2i(x, y)
	p.credits = 1000
	p.queues.defense.list.assign(["wall"])   # eski saqlashdagi navbat
	var built: int = p.stats.buildings_built
	ok(Economy.place_walls(S, 0, from, from + Vector2i(0, 4)) == 5 and is_equal_approx(p.credits, 1000 - 5 * cost), "5 bo'lak birdan ($%d)" % p.credits)
	ok(p.queues.defense.list.is_empty() and p.stats.buildings_built == built, "devor navbat va ballga ta'sir qilmaydi")
	p.credits = 60
	for e in S.entities: if e.kind == "wall": e.hp = 0; Combat.kill(S, e, 1, null)
	_run(S, 0.1)
	ok(Economy.place_walls(S, 0, from, from + Vector2i(0, 4)) == 2 and p.credits == 10, "pul yetguncha")
	S.close()
	# --- raqib devor bilan o'ralgan bazaga yorib kiradi
	a = _arena()
	S = a[0]
	hq = S.starts[0]
	for q in Economy.wall_line(hq - Vector2i(4, 4), hq + Vector2i(4, 4), true):
		if S.path.passable(q.y * S.W + q.x, Pathfinder.LAND): S.create_building(0, "wall", q.x, q.y)
	var c: Vector2i = a[1]
	var tanks: Array[Ent] = []
	for i in 5:
		var u := S.create_unit(1, "htank", (c.x + i) * 32, c.y * 32)
		u.wave = true
		tanks.append(u)
	ok(S.ai._walled(tanks[0], Vector2(hq) * 32), "devor o'rab oldi")
	var base: Ent = null
	for e in S.entities: if e.kind == "hq" and e.owner == 0: base = e
	S.ai.seen[base.id] = S.time
	for i in 120:
		_run(S, 1)
		var wave: Array[Ent] = []
		wave.assign(tanks.filter(func(u: Ent) -> bool: return not u.dead))
		S.ai._lead(wave, Vector2(tanks[0].x, tanks[0].y), Vector2(tanks[0].x, tanks[0].y))
		if base.hp < base.max_hp * 0.9 or base.dead: break
	ok(base.hp < base.max_hp, "raqib devordan o'tolmadi")
	S.close()
	# --- minoralar: 360°, har biri o'z vazifasi bo'yicha
	for k: String in DB.buildings:
		var role := Combat.role(DB.buildings[k])
		if role == "" or k == "vortex": continue
		ok(role == ("air" if k in ["flak", "ironshield"] else "ground"), k + ": vazifasi")
		a = _arena()
		S = a[0]
		c = a[1]
		var tw := S.create_building(0, k, c.x + 6, c.y)
		for i in 3: S.create_building(0, "power", S.starts[0].x - 5 + i * 2, S.starts[0].y + 3)
		for n in 4:
			var foes: Array[Ent] = []
			for kind: String in ["ltank", "heli"]:
				var at := Vector2(tw.x, tw.y) + Vector2.from_angle(n * TAU / 4 + 0.3) * 32 * 5
				var u := S.create_unit(1, kind, at.x, at.y)
				u.stance = Ent.CEASE
				u.hp = 9000
				u.max_hp = 9000
				foes.append(u)
			S.compute_visibility()
			_run(S, 6)
			ok((foes[0].hp < 9000) == (role == "ground") and (foes[1].hp < 9000) == (role == "air"), "%s, %d-tomon: tank %d, vertolyot %d" % [k, n, foes[0].hp, foes[1].hp])
			for u in foes: u.dead = true
		if k == "cannon": _reload(S, "minora").close()
		S.close()

## Robot + mashina: chiqish, aylanish, tushish, omon qolish, ta'mir, taqsimlash, saqlash
func _crew() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var mk := func(o: int, k: String, x: float, y: float) -> Ent: return S.create_unit(o, k, (c.x + x) * 32, (c.y + y) * 32)
	var n := 0
	for kind: String in DB.units:
		var d: Dictionary = DB.units[kind]
		if not d.has("pilot"): continue
		n += 1
		var v: Ent = mk.call(0, "scout", 2, 0)
		var u: Ent = mk.call(0, d.pilot, 0, 0)
		v.hp = v.max_hp / 2
		v.kills = 3
		u.hp = 40
		ok(S.board([u], [v]) == 1, kind + ": buyruq")
		_run(S, 5)
		ok(u.dead and v.kind == kind and v.def == d and is_equal_approx(v.hp, d.hp / 2) and v.kills == 3, "%s: aylanmadi (%s)" % [kind, v.kind])
		ok(v.weapon == d.get("weapon", {}) and v.sight == d.sight and is_equal_approx(v.speed, d.speed), kind + ": xossalar")
		ok(d.cost == DB.units.scout.cost + DB.units[d.pilot].cost, kind + ": narx")
		var u2: Ent = mk.call(0, "rifle", 0, 0)
		ok(not Combat.can_board(u2, v), kind + ": band mashina")
		u2.dead = true
		_reload(S, kind).close()
		if n % 2:
			var out := Combat.unload(S, v)
			ok(out.kind == d.pilot and out.hp == 40 and v.kind == "scout" and is_equal_approx(v.hp, v.max_hp / 2) and v.garrison.is_empty(), kind + ": tushish")
			out.dead = true
			v.dead = true
		else:
			Combat.kill(S, v, 1, null)
			var alive := S.entities.filter(func(e: Ent) -> bool: return e.kind == d.pilot and not e.dead)
			ok(alive.size() == 1 and alive[0].hp == 20, kind + ": robot omon qolmadi")
			for e: Ent in alive: e.dead = true
		_run(S, 0.1)
	ok(n == 7, "%d tur" % n)
	# begona mashina va kvadrokopter mumkin emas; robotlar mashinalarga bittadan taqsimlanadi
	ok(not Combat.can_board(mk.call(0, "rifle", 0, 0), mk.call(1, "scout", 9, 6)) and not Combat.can_board(mk.call(0, "medic", 0, 0), mk.call(0, "scout", 2, 0)), "taqiqlar")
	for e in S.entities: if e.is_unit: e.dead = true
	_run(S, 0.1)
	var bots: Array[Ent] = [mk.call(0, "rifle", 0, 0), mk.call(0, "rocket", 0, 1), mk.call(0, "rifle", 0, 2)]
	var cars: Array[Ent] = [mk.call(0, "scout", 3, 0), mk.call(0, "scout", 3, 2)]
	ok(S.board(bots, cars) == 2, "taqsimlash")
	_run(S, 6)
	ok(cars.all(func(v: Ent) -> bool: return v.def.has("pilot")) and bots.filter(func(u: Ent) -> bool: return not u.dead).size() == 1, "ikki mashina to'lmadi")
	ok(Campaign._trained(S, "scout") == 2 and Campaign._trained(S, "rifle") == 2, "vazifa hisobi: robotli mashina")
	# ta'mirchi texnikani tiklaydi, robotni emas
	var fix: Ent = mk.call(0, "scout_engineer", 5, 1)
	var tank: Ent = mk.call(0, "htank", 6, 1)
	var bot: Ent = mk.call(0, "rifle", 5, 2)
	tank.hp = 100
	bot.hp = 50
	_run(S, 2)
	ok(absf(tank.hp - 128) < 2 and bot.hp == 50, "ta'mirchi: %.0f, %.0f" % [tank.hp, bot.hp])
	ok(fix.weapon.is_empty(), "ta'mirchi qurolsiz")
	S.close()

## Yangi xarita generatori qoidalari (map_gen2.gd)
func _maps() -> void:
	for kind: Array in [[48, 3], [64, 3], [80, 3], [48, 4], [64, 4], [48, 5], [64, 5], [48, 6], [64, 6]]:
		var size: int = kind[0]
		var gen: int = kind[1]   # 3 — vodiy, 4 — cho'l, 5 — qish, 6 — yarim orol
		var sum := [0, 0, 0, 0, 0]
		var slow := 0
		for seed_ in range(1, 21):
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
		print("xarita %s: suv %d%%, tepalik %d%%, pastlik %d%%, qiyalik kataklari o'rtacha %d, eng sekin %d ms" % [kind, sum[0] * 100 / all, sum[1] * 100 / all, sum[2] * 100 / all, sum[3] / 20, slow])
	# generator raqami saqlanadi, eski saqlash eski xaritada ochiladi
	var S := Sim.new(5, 48)
	var d := S.serialize()
	var S2 := Sim.restore(d)
	ok(S2.gen == 3 and S2.terrain == S.terrain and S2.height == S.height, "saqlashda xarita")
	d.erase("gen")
	var S3 := Sim.restore(d)
	ok(S3.gen == 1 and S3.terrain != S.terrain, "eski saqlash")
	for q: Sim in [S, S2, S3]: q.close()
	# muz: yuriladi, lekin qurib bo'lmaydi; saqlashdan keyin ham shunday
	S = Sim.new(37, 64, 0, "normal", "", "", true, true, 5)
	S2 = Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(S2.gen == 5 and S2.ice == S.ice and S2.terrain == S.terrain, "qishki xarita saqlanadi")
	var at := -1
	for i in S.W * S.H:
		if at < 0 and S.ice[i] and S.ice[i + 1] and S.ice[i + S.W] and S.ice[i + S.W + 1]: at = i
	ok(S2.why_not("power", at % S.W, at / S.W) == "Muz ustiga qurib bölmaydi", "muzga qurilmaydi")
	ok(S2.path.nearest_free(at % S.W, at / S.W, at % S.W, at / S.W, 1) == Vector2i(at % S.W, at / S.W), "muzdan yuriladi")
	for q: Sim in [S, S2]: q.close()
	ok(MapGen2.new(5, 48, true, 2).height != MapGen2.new(5, 48).height and MapGen2.new(5, 64, true, 2).height == MapGen2.new(5, 64).height, "gen 3 faqat kichik xaritani o'zgartiradi")

## Yarim orol: dengiz bitta (kemalar aylanib o'tadi), konlarning ko'pi uning ustida va bazalardan uzoqda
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

## Ko'p bazali va katta xaritalar
func _bigmaps() -> void:
	for q: Array in [[64, 4, 3], [96, 2, 3], [96, 6, 3], [128, 8, 3], [160, 8, 3], [64, 4, 4], [96, 6, 4], [160, 8, 4], [64, 4, 5], [96, 6, 5], [160, 8, 5], [96, 4, 6], [96, 6, 6], [128, 8, 6], [160, 8, 6], [128, 2, 6]]:
		var slow := 0
		for seed_ in range(1, 6 if q[2] == 3 else 4):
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

func _lobby(n: int, teams: Array, level := "normal") -> Array:
	var out := []
	for i in n: out.append({faction = i % 2, colony = DB.colonies_of(i % 2)[(i / 2 + 3) % 5], difficulty = level, team = teams[i], color = i, pos = i})
	return out

## Ulkan xarita: guruhning umumiy uzoq yo'llari to'g'ri va 8 tomon rivojlanadi
func _huge() -> void:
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
	# tuman: bo'laklab yangilangani to'liq hisoblanganiga teng; ruda ro'yxati ham
	var view := WorldView.new()
	view.start(S)
	for k in 12:
		var e := S.entities.filter(func(o: Ent) -> bool: return o.is_unit and o.owner == 0)[0] as Ent
		e.x += 40 * (k % 3)
		e.y += 25
		S.step(0.1)
		S.compute_visibility()
		view._fog_t = Time.get_ticks_msec() - 1000   # oldingi o'tish tugagan: yangisi shundan keyin boshlanadi
		view.refresh(Rect2(0, 0, 900, 600), 1.0)
	view.refresh(Rect2(0, 0, 900, 600), 1.0)   # yangi joy ochilgan kadrda tuman keyingisiga qoladi
	var bad_fog := 0
	var rim := {}   # xarita tashqarisidagi chet kataklar: qiymati eng yaqin haqiqiy katakniki
	for i in range(0, view._fog_rim.size(), 2):
		rim[view._fog_rim[i]] = true
		var c := view._fog_rim[i + 1] / 2
		var src := (c / (S.W + 4) - 2) * S.W + c % (S.W + 4) - 2
		if S.terrain[src] == 5 or view._fog_d[view._fog_rim[i]] != (0 if S.vis[0][src] else 120 if S.explored[src] else 255): bad_fog += 1
	ok(rim.size() > 0, "xarita cheti kataklari topilmadi")
	for i in S.W * S.H:
		var o := ((i / S.W + 2) * (S.W + 4) + 2 + i % S.W) * 2 + 1
		if rim.has(o):
			if S.terrain[i] != 5: bad_fog += 1
			continue
		var v := view._fog_d[o]
		if v != (0 if S.vis[0][i] or S.terrain[i] == 5 else 120 if S.explored[i] else 255): bad_fog += 1
	ok(bad_fog == 0, "tumanda %d noto'g'ri katak" % bad_fog)
	# ruda: ro'yxat to'liq va saralangan (keyin paydo bo'lgan katak ham), ekrandagilari to'g'ri tanlangan
	S.ore_seen[S.W * 40 + 60] = true
	view.refresh(Rect2(0, 0, 900, 600), 1.0)
	var have := {}
	for q in view._ore_keys: have[q % S.ore.size()] = true
	var sorted := view._ore_keys.duplicate()
	sorted.sort()
	ok(sorted == view._ore_keys and have.size() == S.ore_seen.size() and range(S.ore.size()).all(func(i: int) -> bool: return S.ore[i] <= 0 or have.has(i)), "ruda ro'yxati to'liq emas")
	var on := 0
	for i in S.ore.size(): if S.ore[i] > 0 and S.explored[i] and Rect2(0, 0, 900, 600).grow(40).has_point(view._visible_tile_pos(i)): on += 1
	ok(view._ore.size() == on, "ekrandagi ruda: %d / %d" % [view._ore.size(), on])
	# radar rasmidagi ruda ham S.ore ga mos
	var mm := Minimap.new()
	mm.start(S)
	var oc: int = S.ore_seen.keys().filter(func(i: int) -> bool: return S.ore[i] > 0)[0]
	var full := mm._im.get_pixel(oc % S.W, oc / S.W)
	var had := S.ore[oc]
	S.ore[oc] = 0
	mm._paint_ore(1 << 30)
	ok(not full.is_equal_approx(mm._im.get_pixel(oc % S.W, oc / S.W)), "tugagan ruda radardan o'chmadi")
	S.ore[oc] = had
	mm.free()
	view.free()
	var worst := 0
	var t0 := Time.get_ticks_msec()
	var steps := 0
	while S.time < 360 and S.over == "":
		var t := Time.get_ticks_usec()
		S.step(0.1)
		worst = maxi(worst, Time.get_ticks_usec() - t)
		steps += 1
		S.events.clear(); S.sounds.clear(); S.effects.clear()
	print("saqlash o'rniga: ulkan, 8 tomon, %d s, obyekt %d, qadam o'rtacha %.1f ms, eng yomoni %.0f ms; umumiy yo'l %d / %d, eng uzuni %.2f" % [S.time, S.entities.size(), (Time.get_ticks_msec() - t0) / float(steps), worst / 1000.0, shared, n, ratio])
	for o in S.sides: if o: ok(S.players[o].stats.buildings_built >= 6 and S.players[o].stats.harvested > 3000, "ulkan: %d-raqib rivojlanmadi %s" % [o, S.players[o].stats])
	var S2 := _reload(S, "ulkan")
	S2.close()
	S.close()

func _multi() -> void:
	# --- 2x2: ittifoqchilar
	var S := Sim.new(7, 64, 0, "normal", "", "", true, true, 3, _lobby(4, [0, 0, 1, 1]))
	ok(S.sides == [0, 1, 3, 4] and S.players.size() == 5 and S.starts.size() == 5, "egalar: %s" % [S.sides])
	ok(not S.is_enemy(0, 1) and S.is_enemy(0, 3) and S.is_enemy(1, 4) and not S.is_enemy(3, 4) and not S.is_enemy(0, 2), "ittifoqlar")
	for o in S.sides: ok(S.players[o].counts.get("hq", 0) == 1 or S.entities.any(func(e: Ent) -> bool: return e.owner == o and e.kind == "hq"), "%d-egada shtab yo'q" % o)
	S.step(0.1)
	S.compute_visibility()
	var ally := S.create_unit(1, "ltank", S.starts[1].x * 32.0 + 150, S.starts[1].y * 32.0)
	var foe := S.create_unit(3, "ltank", S.starts[3].x * 32.0, S.starts[3].y * 32.0 + 150)
	S.compute_visibility()
	ok(S.visible_to_player(ally) and not S.visible_to_player(foe), "ittifoqchi ko'rinadi, dushman ko'rinmaydi")
	var hq := S.entities.filter(func(e: Ent) -> bool: return e.owner == 1 and e.kind == "hq")[0] as Ent
	var eng := S.create_unit(0, "engineer", hq.x + 90, hq.y)
	ok(not Combat._enter_ok(S, eng, hq), "ittifoqchi binosi egallanmaydi")
	var mine := S.create_unit(0, "ltank", ally.x + 60, ally.y)
	ok(Combat.find_enemy(S, mine, 6, false, mine.weapon) == null, "ittifoqchiga o't ochilmaydi")
	var close := S.create_unit(3, "ltank", mine.x + 80, mine.y)
	S.compute_visibility()
	S._cells_t = -1
	ok(Combat.find_enemy(S, mine, 6, false, mine.weapon) == close and Combat.find_enemy(S, ally, 8, false, ally.weapon) == close, "dushman topiladi")
	# saqlash
	var S2 := _reload(S, "ittifoq")
	ok(S2.sides == S.sides and S2.bots.size() == S.bots.size() and not S2.is_enemy(0, 1) and S2.terrain == S.terrain, "saqlashda ishtirokchilar")
	S2.close()
	# mag'lubiyat: bittasi yiqilsa o'yin davom etadi, ikkalasi yiqilsa g'alaba
	for e in S.entities.duplicate(): if e.owner == 3: Combat.damage(S, e, 1e6, "super", null, 0, Vector2.INF)
	S._check_over()
	ok(S.players[3].lost and S.over == "", "bitta raqib yiqildi, o'yin tugadi: '%s'" % S.over)
	for e in S.entities.duplicate(): if e.owner == 4 and not e.is_unit: Combat.damage(S, e, 1e6, "super", null, 0, Vector2.INF)
	S._check_over()
	ok(S.over == "win" and S.entities.all(func(e: Ent) -> bool: return e.owner != 4 or e.dead), "ikkalasi yiqildi")
	S.close()

	# --- Yangi koloniya birliklari
	S = Sim.new(7, 48)
	S.ai.mode = "off"
	var c := Vector2(S.starts[0] + Vector2i(5, 5)) * 32.0
	var tank := S.create_unit(0, "ltank", c.x, c.y)
	S.create_unit(0, "aegis", c.x + 40, c.y)
	Economy.count_and_power(S)
	var hp := tank.hp
	Combat.damage(S, tank, 100, "shell", null, 1, Vector2.INF)
	var with_dome := hp - tank.hp
	hp = tank.hp
	S.domes.clear()
	Combat.damage(S, tank, 100, "shell", null, 1, Vector2.INF)
	ok(absf(with_dome / (hp - tank.hp) - 0.7) < 0.01, "gumbaz: zarar %.2f" % (with_dome / (hp - tank.hp)))
	for e in S.entities.duplicate(): if e.is_unit and e.owner == 0: Combat.kill(S, e, -1, null)   # sinovga aralashmasin
	for k: String in ["seismic", "scorpion"]:
		var u := S.create_unit(1, k, c.x + 110, c.y + 90)
		var t := S.create_unit(0, "htank", c.x, c.y + 90)
		t.stance = Ent.CEASE
		S.compute_visibility()
		u.target = t.id
		u.order = "attack"
		_run(S, 4)
		if k == "seismic": ok(t.slow_t > 0 and is_equal_approx(t.slow_k, 0.45), "seysmik: sekinlashtirish %s" % t.slow_k)
		else: ok(t.mark_t > 0, "chayon: belgi")
		ok(t.hp < t.max_hp, k + ": zarar yo'q")
		for e: Ent in [u, t]: Combat.damage(S, e, 1e6, "super", null, 2, Vector2.INF)
	S.close()

	# --- Eski (ikki tomonli) saqlash: yangi maydonlar standart qiymat oladi
	S = Sim.new(9, 48)
	_run(S, 20)
	var d: Dictionary = bytes_to_var(var_to_bytes(S.serialize()))
	d.erase("lobby")
	d.erase("bots")
	var cut := 0
	for q: Dictionary in d.entities:
		for f in ["spot", "rev"]: if q.has(f):
			q[f] = q[f].slice(0, 2)
			cut += 1
	S2 = Sim.restore(d)
	ok(cut > 0 and S2.entities.size() == S.entities.size() and S2.entities.all(func(e: Ent) -> bool: return e.rev.size() == Ent.OWNERS and e.spot.size() == Ent.OWNERS), "eski saqlash: %d maydon" % cut)
	_run(S2, 20)
	ok(S2.over == "" and S2.sides.size() == 2, "eski saqlash davom etadi")
	S2.close()
	S.close()

	# --- 8 tomon: hammasi quradi, kompyuterlar bir-biriga hujum qiladi
	S = Sim.new(77, 128, 0, "normal", "", "", true, true, 3, _lobby(8, range(8)))
	var t0 := Time.get_ticks_msec()
	var worst := 0
	var n := 0
	while S.time < 420 and S.over == "":
		var t := Time.get_ticks_usec()
		S.step(0.1)
		worst = maxi(worst, Time.get_ticks_usec() - t)
		n += 1
		S.events.clear(); S.sounds.clear(); S.effects.clear()
	print("saqlash o'rniga: 8 tomon, %d s, obyekt %d, qadam o'rtacha %.1f ms, eng yomoni %.0f ms" % [S.time, S.entities.size(), (Time.get_ticks_msec() - t0) / float(n), worst / 1000.0])
	for o in S.sides:
		if o == 0: continue
		ok(S.players[o].stats.buildings_built >= 6 and S.players[o].stats.harvested > 3000, "%d-raqib rivojlanmadi: %s" % [o, S.players[o].stats])
		ok(S.is_enemy(S.bot_of(o).foe, o), "%d-raqib nishoni" % o)
	ok(S.bots.any(func(b: AI) -> bool: return b.foe != 0), "hamma faqat o'yinchiga qarshi")
	S2 = _reload(S, "8 tomon")
	_run(S2, 5)
	S2.close()
	S.close()

func _base() -> void:
	var g: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden.json"))
	var R := U.Rng.new(42)
	for v: float in g.rng: ok(absf(R.next() - v) < 1e-12, "rng")
	for v: Array in g.hash: ok(absf(U.hash2(int(v[0]), int(v[1]), int(v[2])) - v[3]) < 1e-12, "hash")
	for m: Dictionary in g.maps: _test_map(m)
	_test_move()
	_test_sprites()
	_test_look()
	_test_walk()
	_test_fx()
	_test_sound()
	for id: String in Icons.ART:
		var rows: PackedStringArray = Icons.ART[id].split(" ")
		ok(rows.size() == 12 and Array(rows).all(func(q: String) -> bool: return q.length() == 12), "ikonka 12x12 emas: " + id)
		for ch in Icons.ART[id].replace(" ", ""): ok(ch in ".#+" or Icons.PAL.has(ch), "ikonka rangi: %s '%s'" % [id, ch])
	for id: String in JSON.parse_string(FileAccess.get_file_as_string("res://data/ui24.json")):
		var im := Icons.image24(id, Color.RED)
		ok(Icons.ART.has(id) and im.get_size() == Vector2i(26, 26) and not im.is_invisible(), "24x24 ikonka: " + id)
	for id: String in DB.upgrades: ok(Icons.ART.has(DB.upgrades[id].icon), "yaxshilash ikonkasi: " + id)
	# shriftlarda hamma ko'rinadigan harf bormi
	# 256x256 tasvirlar: ko'prikdan boshqa hamma obyektda bor
	for k: String in DB.units.keys() + DB.buildings.keys():
		if k == "bridge": continue
		var pic := PortraitCard.picture(k)
		ok(pic != null and pic.get_size() == Vector2(256, 256), "256x256 tasvir: " + k)
	for q in UiTheme.FACES:
		for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÖöĞğŞşÇçİı'$%/+-=×·—–•«»°.,:;!?()": ok(UiTheme.font(q[0]).has_char(ch.unicode_at(0)), "%s da '%s' yo'q" % [q[1], ch])
	for id: String in GameMenu.ICON.values(): ok(Icons.ART.has(id), "menyu ikonkasi: " + id)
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
	S.cover.fill(0)   # o'rmon himoyasi alohida sinaladi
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
		# radar ham ko'prikning buzilgani va tiklanganini ko'rsatadi
		var mini := Minimap.new()
		mini.start(S)
		var at := Vector2i(tiles[0] % S.W, tiles[0] / S.W)
		var whole := mini._im.get_pixelv(at)
		Combat.kill(S, br, 1, null)
		mini._paint_spans()
		ok(not mini._im.get_pixelv(at).is_equal_approx(whole), "buzilgan ko'prik radarda butun")
		ok(S.brg[tiles[0]] == 0, "ko'prik buzilmadi")
		var p := S.path.nearest_free(int(br.x / 32), int(br.y / 32), int(br.x / 32), int(br.y / 32), 8)
		S.create_unit(0, "engineer", p.x * 32 + 16, p.y * 32 + 16)
		_run(S, 21)
		ok(S.brg[tiles[0]] == 1, "ko'prik tiklanmadi")
		mini._paint_spans()
		ok(mini._im.get_pixelv(at).is_equal_approx(whole), "tiklangan ko'prik radarda yo'q")
		mini.free()
	# yig'uvchi egallab olingan zavodga yuk to'kmaydi
	var rs := S.create_building(0, "refinery", S.starts[0].x - 5, S.starts[0].y + 4)
	var hv := S.create_unit(0, "harvester", rs.x, (rs.ty + rs.h) * 32 + 16)
	hv.cargo = 400
	hv.ref_id = rs.id
	for state: String in ["toref", "unload"]:
		rs.owner = 1
		hv.hs = state
		hv.cargo = 400
		Economy.harvester(S, hv, 0.2)
		ok(hv.hs == "return" and hv.cargo == 400, "yuk raqib zavodiga to'kildi (%s)" % state)
	rs.dead = true
	hv.dead = true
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
	# to'rt samolyot: har biri o'z maydonchasida, bir tomonga qaragan; biri yo'qolsa qolganlari joyidan qo'zg'almaydi
	if not jet.dead: jet.dead = true
	var fleet: Array[Ent] = []
	for i in 4:
		var q := S.create_unit(0, "bomber" if i % 2 else "jet", af.x - 200, af.y - 60)
		q.home = af.id
		fleet.append(q)
	_run(S, 12)
	var spots := {}
	for q in fleet:
		spots[(Vector2(q.x - af.x, q.y - af.y)).round()] = true
		ok(q.landed and absf(U.ang_diff(q.dir, Combat.PARK)) < 0.05, "%s qo'nib, tekis turibdi (%.2f)" % [q.kind, q.dir])
	ok(spots.size() == 4 and spots.keys().all(func(v: Vector2) -> bool: return Combat.SLOTS.slice(0, 4).has(v)), "to'rtta alohida maydoncha: %s" % [spots.keys()])
	var stay := Vector2(fleet[3].x, fleet[3].y)
	fleet[0].dead = true
	_run(S, 2)
	ok(Vector2(fleet[3].x, fleet[3].y) == stay and fleet[3].landed, "qo'shnisi yo'qolsa ham joyida turadi")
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
		sims.append(Sim.new(i + 1, 64, 0, "normal", "", "", true, true, 1))   # xarita JS etalonidagidek, faqat joy ustunligi o'chiriladi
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
		S.vis[0].fill(1)
		S.vis[1].fill(1)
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
const FIGHTERS: Array[String] = ["rifle", "rocket", "grenad", "sniper", "shadow", "guard", "scout", "ltank", "htank", "arty", "laser", "flame", "cryo", "rtruck", "heli", "scout_rifle", "scout_rocket", "scout_grenad", "scout_sniper", "scout_guard", "aegis", "seismic", "scorpion"]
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
	var own: String = {arctic = "cryo", sky = "drone", port = "seafort", oasis = "medic", fort = "howitzer", caravan = "rtruck", aurora = "aegis", geyser = "geotherm", quake = "seismic", scorpion = "scorpion"}[colony]
	print("AI %s: tex %d s, lab %s, %s x%d, to'lqin %d, over '%s', yaxshilash %d, qadam o'rtacha %.1f ms, eng yomoni %.0f ms" % [colony, tech, lab, own, kinds.get(own, 0), S.ai.waves, S.over, S.players[1].upgrades.size(), (Time.get_ticks_msec() - t0) / 7200.0, worst / 1000.0])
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
		print("imkoniyat: ", JSON.stringify((S.rival if side == 0 else S.ai).used))
		print("ekipaj: raqib mashinaga chiqargan robotlar ", (S.rival if side == 0 else S.ai).crews)
		var worth: Array[float] = [1, 1]
		for e in S.entities: if e.owner < 2 and not e.def.has("point"): worth[e.owner] += e.def.cost * e.hp / e.max_hp
		lead = clampf(log(worth[side] / worth[1 - side]) / log(2), -3, 3)
		# natija "side" tomoni (yangi AI) uchun: g'alaba 1, vaqt tugasa mulk nisbatiga qarab
		var r: float = float(S.over == ("win" if side == 0 else "loss")) if S.over != "" else 1.0 if worth[side] > worth[1 - side] * 1.4 else 0.0 if worth[1 - side] > worth[side] * 1.4 else 0.5
		var st := [S.players[side].stats, S.players[1 - side].stats]
		print("match %d tomon %d: natija %.1f, %d s, mulk %d/%d, yig'gan %d/%d, yo'qotgan %d/%d, to'lqin %d/%d, chekinish %d, ov %d, qanot %d, yaxshilash %d, eng yomon qadam %d ms, ustunlik %+.2f" % [n, side, r, S.time, worth[side], worth[1 - side],
			st[0].harvested, st[1].harvested, st[0].units_lost, st[1].units_lost, (S.rival if side == 0 else S.ai).waves, (S.ai if side == 0 else S.rival).waves, (S.rival if side == 0 else S.ai).fallbacks, (S.rival if side == 0 else S.ai).raids, (S.rival if side == 0 else S.ai).flanks, S.players[side].upgrades.size(), worst / 1000, lead])
		S.close()

func _test_map(m: Dictionary) -> void:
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

## Kun vaqti va fasl: ranglar to'liq, sprite'lar bor, saqlanadi, simulyatsiyaga ta'sir qilmaydi
## Ovozlar: fayllari bor, kodda chaqirilgan hamma nom ro'yxatda, joylashuvi to'g'ri
func _test_sound() -> void:
	var snd: GDScript = load("res://scripts/snd.gd")
	var all: Dictionary = snd.SOUNDS
	for n: String in all: for i in all[n][0]:
		var w: AudioStreamWAV = load("res://data/sounds/%s%s.wav" % [n, "" if i == 0 else "_%d" % (i + 1)])
		ok(w != null and w.get_length() > 0.04 and w.get_length() < 6, "ovoz fayli: " + n)
	for n: String in snd.SONGS:
		var len := 0.0
		for f: String in snd.SONGS[n]:
			var o: AudioStreamOggVorbis = load("res://data/sounds/music_%s.ogg" % f)
			ok(o != null and o.get_length() > 60, "musiqa fayli: " + f)
			ok(len == 0 or absf(o.get_length() - len) < 0.0001, "qatlamlar uzunligi har xil: " + n)
			len = o.get_length()
	for n: String in snd.BAR:
		var len: float = (load("res://data/sounds/music_%s_calm.ogg" % n) as AudioStreamOggVorbis).get_length()
		ok(absf(len / snd.BAR[n] - roundf(len / snd.BAR[n])) < 0.001, "kuy butun taktlardan iborat: " + n)
	ok(snd.layers(0.0) == [1.0, 0.0, 0.0], "tinch paytda faqat sergak qatlam")
	ok(snd.layers(0.45)[1] > 1 and snd.layers(0.45)[2] == 0.0 and snd.layers(1.0)[2] > 1, "otishma va katta jang qatlamlari")
	var re := RegEx.create_from_string("(?:S\\.sound|Snd\\.play)\\(\"(\\w+)\"[,)]")
	for f in ["combat", "economy", "main", "menu", "lobby", "sim"]:
		for m in re.search_all(FileAccess.get_file_as_string("res://scripts/%s.gd" % f)): ok(all.has(m.get_string(1)), "noma'lum ovoz: %s (%s)" % [m.get_string(1), f])
	for g: Dictionary in [DB.units, DB.buildings]: for k: String in g:
		if g[k].get("weapon"): ok(all.has(Combat.shot_sound(g[k].weapon)), "qurol ovozi: " + k)
	# har tur birlik va bino javobi, otish va hodisa ovozlari ro'yxatda bormi
	for k: String in DB.units:
		var e := Ent.new()
		e.kind = k; e.def = DB.units[k]; e.is_unit = true
		e.infantry = e.def.get("infantry", false); e.naval = e.def.get("naval", false)
		e.mode = Pathfinder.AIR if e.def.get("air", false) else Pathfinder.LAND
		for q in ["sel_", "go_", "att_", "new_"]: ok(all.has(q + Combat.voice(e)), "javob ovozi: %s%s" % [q, k])
		if e.def.get("weapon"): ok(all.has(Combat.shot_sound(e.def.weapon, k)), "otish ovozi: " + k)
	for k: String in DB.buildings:
		var e := Ent.new()
		e.kind = k; e.def = DB.buildings[k]
		ok(all.has("sel_" + Combat.voice(e)), "bino ovozi: " + k)
	for n: String in snd.CALM: ok(all.has(n), "tuman ro'yxatidagi ovoz: " + n)
	var note := RegEx.create_from_string("notify\\(\"ready\".*\"(\\w+)\"\\)")
	for f in ["combat", "economy", "campaign"]:
		for m in note.search_all(FileAccess.get_file_as_string("res://scripts/%s.gd" % f)): ok(all.has(m.get_string(1)), "hodisa ovozi: " + m.get_string(1))
	var keep := [AudioServer.get_bus_volume_linear(AudioServer.get_bus_index("Musiqa")), AudioServer.get_bus_volume_linear(AudioServer.get_bus_index("Effekt"))]
	Snd.set_parts(0.5, 0.25)
	ok(absf(AudioServer.get_bus_volume_linear(AudioServer.get_bus_index("Musiqa")) - 0.5) < 0.01 and absf(AudioServer.get_bus_volume_linear(AudioServer.get_bus_index("Effekt")) - 0.25) < 0.01, "musiqa va effekt balandligi alohida")
	Snd.set_parts(keep[0], keep[1])
	var r := Rect2(100, 100, 800, 600)
	ok(snd.place_of(Vector2(500, 400), r) == [0.0, 1.0], "o'rtadagi ovoz")
	var a: Array = snd.place_of(Vector2(120, 400), r)
	var b: Array = snd.place_of(Vector2(1000, 400), r)
	ok(a[0] < -0.9 and b[0] == 1.0 and b[1] < a[1] and b[1] > 0, "chetdagi ovoz: %s %s" % [a, b])
	ok(snd.place_of(Vector2(1300, 400), r)[1] == 0.0, "uzoqdagi ovoz eshitilmasin")

## Yo'q bo'lish effektlari: samolyot qulaydi, texnika tutaydi, bino cho'kadi; otishda stvol egasi yoziladi
func _test_fx() -> void:
	var S := Sim.new(5, 48, 0, "normal", "", "", false, false)
	var types := func() -> Array: return S.effects.map(func(f: Dictionary) -> String: return f.type)
	Combat.kill(S, S.create_unit(1, "heli", 700, 700), 0, null)
	ok(types.call().has("crash"), "samolyot qulash effekti yo'q")
	for f in S.effects: if f.type == "crash": ok(Sprites.has("u|heli|0|0|0|0|1"), "qulash kadri yo'q")
	S.effects.clear()
	Combat.kill(S, S.create_unit(1, "htank", 700, 700), 0, null)
	ok(types.call().has("plume") and not types.call().has("crash"), "texnika portlashi noto'g'ri")
	S.effects.clear()
	Combat.kill(S, S.create_building(0, "hq", 20, 20), 1, null)
	ok(types.call().has("ruin"), "bino cho'kish effekti yo'q")
	S.effects.clear()
	var a := S.create_unit(0, "htank", 700, 700)
	var b := S.create_unit(1, "htank", 780, 700)
	Combat.fire(S, a, b, a.weapon)
	ok(S.effects.any(func(f: Dictionary) -> bool: return f.type == "flash" and f.src == a.id), "alanga stvolga bog'lanmagan")

## Robot qadami bosilgan masofaga mos: turganda tik turadi, surilganda bir sikl — `stride` piksel
func _test_walk() -> void:
	var S := Sim.new(5, 48, 0, "normal", "", "", false, false)
	var v := WorldView.new()
	v.S = S
	for kind: String in DB.units:
		var bot: bool = DB.units[kind].get("infantry", false)
		var m: Dictionary = Sprites.models[kind]
		if not bot:
			if m.stride <= 0: continue
			for q in 32: for f in int(m.frames + m.legs): ok(Sprites.has("u|%s|0|%d|%d|0|1" % [DB.units[kind].get("hull", kind), q, f]), "texnika kadri yo'q: %s %d %d" % [kind, q, f])
		else: for q in 16: for f in [0] + range(4, 22): ok(Sprites.has("i|%s|0|%d|%d" % [kind, q, f]), "robot kadri yo'q: %s %d %d" % [kind, q, f])
		var stride: float = Sprites.models[kind].stride
		if DB.units[kind].get("air", false): continue
		ok(stride > 3.9 and stride < 30, "qadam o'lchami: %s %.1f" % [kind, stride])
		var e := S.create_unit(0, kind, 400, 400)
		e.dir = 0.0
		ok(v._walk(e)[0] < 0 or not bot and m.legs == 0, "turgan robot yuryapti: " + kind)
		var was: float = v._gaits[e.id][1]
		for i in 20:
			e.x += stride / 20
			e.lx = e.x
			OS.delay_usec(300)
			ok(v._walk(e)[0] >= 0, "yurgan robot turibdi: " + kind)
		ok(absf(v._gaits[e.id][1] - was - stride) < 0.1, "qadam masofaga mos emas: " + kind)
		OS.delay_msec(400)
		ok(v._walk(e)[0] < 0 or not bot and m.legs == 0, "to'xtagan robot yuryapti: " + kind)
	# kema va samolyot: og'ish kadrlari bor, burilganda yonga og'adi, qo'nishda balandlik sakramaydi
	for kind: String in DB.units:
		var m: Dictionary = Sprites.models[kind]
		if not m.has("tilts"): continue
		for q in 32: for f in m.tilts.size() * int(m.spin): ok(Sprites.has("u|%s|0|%d|%d|0|1" % [kind, q, f]), "og'ish kadri yo'q: %s %d %d" % [kind, q, f])
		var e := S.create_unit(0, kind, 400, 400)
		e.dir = 0.0
		for turn: float in [1, -1]:
			for i in 200:
				e.dir += turn * 0.01
				e.x += 0.4
				e.lx = e.x
				OS.delay_usec(2000)
				v._gait(e)
			ok(v._gaits[e.id][6] == (1 if turn > 0 else 2), "burilishda og'madi: %s %s" % [kind, v._gaits[e.id]])
		if not e.plane: continue
		var h: float = v._gait(e)[7]
		e.landed = true
		OS.delay_msec(20)
		var now: float = v._gait(e)[7]
		ok(now < h and now > h - 8, "qo'nish sakradi: %s %.0f -> %.0f" % [kind, h, now])
	# silliq harakat: tekis yurishda kadrlar orasidagi siljish bir xil, boshlanishi keskin emas, to'xtagach aniq joyida turadi
	var tank := S.create_unit(0, "ltank", 400, 400)
	var steps: Array[float] = []
	var from := tank.x
	v._glide(tank)
	for i in 60:
		tank.x = from + (i + 1) * 1.2
		tank.lx = tank.x
		v.clk += 1 / 60.0
		var was := v.ent_pos(tank)
		v._glide(tank)
		steps.append(v.ent_pos(tank).distance_to(was))
	ok(steps[0] < steps[-1] * 0.4 and not v._shown[tank.id][3], "yurish keskin boshlandi: %s" % [steps.slice(0, 5)])
	ok(absf(steps[30] - steps[-1]) < 0.01, "yurish notekis: %.3f %.3f" % [steps[30], steps[-1]])
	for i in 40:
		v.clk += 1 / 60.0
		v._glide(tank)
	ok(v._shown[tank.id][3] and v.ent_pos(tank).distance_to(U.to_screen(tank.x, tank.y)) < 0.01, "to'xtagan birlik joyida emas")
	# ekrandan chiqqan birlikning eski joyi qolib ketmaydi: kamera u yerga borsa, "sharpa" ko'rinmasin
	S.show_all = true
	S.compute_visibility()
	var spot := U.to_screen(tank.x, tank.y)
	v.refresh(Rect2(spot - Vector2(100, 100), Vector2(200, 200)), 1)
	tank.x += 600
	tank.lx = tank.x
	v.refresh(Rect2(spot - Vector2(100, 100), Vector2(200, 200)), 1)
	ok(not v._ground.any(func(q: WorldView.Item) -> bool: return q.e == tank), "ekrandan ketgan birlik eski joyida chizildi")
	# har bir birlik va bino haqiqatan chiziladi: tanlangan kadrlar atlasda bor
	for kind: String in DB.units:
		for down: bool in [false, true]:
			var e := S.create_unit(0, kind, 400, 400)
			if down and not e.plane: continue
			e.landed = down
			var it := WorldView.Item.new()
			it.e = e
			v._unit_parts(it)
			ok(not it.parts.is_empty() and it.parts.all(func(q: Array) -> bool: return q[0] != null), "birlik chizilmadi: " + kind)
	v.free()
	S.close()

func _test_look() -> void:
	ok(Look.NAMES.keys() == Look.ALL.keys(), "mavzu nomlari")
	for id: String in Look.ALL:
		var q := Look.of(id)
		ok(q.keys() == Look.ALL.kun.keys(), "mavzu maydonlari: " + id)
		ok(Sprites.suns.has(id) or id == "chol", "mavzu quyoshi: " + id)   # cho'lda quyosh kunduzgidek
		Sprites.set_theme(id)
		var lone := 0
		for s: String in Sprites._s: if Sprites.pair(s)[1] == null and not s.begins_with("rotor"): lone += 1
		ok(lone == 0, "%s: soyasiz sprite'lar %d ta" % [id, lone])
		# soya aytilgan tomonga tushadi: tank soyasining o'rtasi
		var tank: Sprites.Spr = Sprites.pair("u|htank|0|4|0|0|1")[1]
		ok(signf(tank.off.x + tank.src.size.x / 2) == signf(Sprites.fall(1).x), id + ": soya yo'nalishi")
		for k: String in ["grass", "sand", "forest", "rock", "water", "wood"]: ok(q[k].size() == 3, "mavzu rangi: %s %s" % [id, k])
		for v in 6: for s in range(6, 11): ok(Sprites.has("%stree|%d|%d" % [q.pre, v, s]), "daraxt sprite'i yo'q: " + id)
		for v in 6: for s in range(3, 7): ok(Sprites.has("%srock|%d|%d" % [q.rocks, v, s]), "qoya sprite'i yo'q: " + id)
	ok(Look.of("yoq") == Look.ALL.kun, "noma'lum mavzu — kunduz")
	for q: Dictionary in Campaign.data.MISSIONS: ok(Look.ALL.has(q.get("theme", "kun")), "missiya mavzusi: " + q.id)
	ok(Sim.for_mission(Campaign.get_mission("it3"), "normal").theme == "tun", "tungi missiya")
	var pair: Array[Sim] = []
	for id: String in ["kun", "qish"]:   # umumiy tasodifiy sonlar bir xil bo'lsin: alohida, bir xil urug' bilan
		seed(9)
		var q := Sim.new(31, 48)
		q.theme = id
		for i in 200: q.step(U.TICK)
		pair.append(q)
	var a := pair[0]
	var b := pair[1]
	var da := a.serialize()
	var db := b.serialize()
	ok(Sim.restore(bytes_to_var(var_to_bytes(db))).theme == "qish", "mavzu saqlanadi")
	db.theme = "kun"
	ok(str(da.entities) == str(db.entities) and str(da.players) == str(db.players), "mavzu simulyatsiyaga ta'sir qilmaydi")
	db.erase("theme")
	ok(Sim.restore(bytes_to_var(var_to_bytes(db))).theme == "kun", "eski saqlash — kunduz")
	# ranglar: ko'kdan boshqa hammasi bir-biridan ajraladi
	for i in DB.colors.size(): for j in i: ok(Color(DB.colors[i].color).to_html() != Color(DB.colors[j].color).to_html(), "bir xil rang: %d %d" % [i, j])

func _test_sprites() -> void:
	for kind: String in DB.units:
		var e := Ent.new()
		e.is_unit = true; e.kind = kind; e.def = DB.units[kind]; e.infantry = e.def.get("infantry", false)
		for owner in 1:   # atlasda faqat ko'k jamoa, qolgan ranglarni shader beradi
			e.owner = owner
			ok(Sprites.has(Sprites.unit_key(e, 0.0)), "sprite yo'q: " + Sprites.unit_key(e, 0.0))
			if not e.infantry and Sprites.models[kind].turret != null: ok(Sprites.has("ut|%s|%d|5|1" % [kind, owner]), "minora sprite'i yo'q: " + kind)
	for kind: String in DB.buildings:
		if kind == "bridge": continue
		var k := kind if kind != "wall" else "wall0"
		ok(Sprites.has("b|%s|0|5|0|0|0" % k), "bino sprite'i yo'q: " + k)
		var m: Dictionary = Sprites.models[k]
		ok(m.turret == null or m.muzzle[0] > 3 and m.muzzle[0] < 45, "stvol uchi topilmadi: %s %s" % [k, m.get("muzzle")])
		if m.part != null: for f in 32: ok(Sprites.has("bp|%s|0|%d" % [k, f]), "aylanuvchi qism kadri yo'q: %s %d" % [k, f])
