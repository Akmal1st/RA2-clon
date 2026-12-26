extends "res://tests/suite.gd"
## Missiyalar joylashuvi, vazifa turlari, bosqichlar, voqealar, progress

const TESTS := {
	joylashuv = KERAK,
	vazifalar = KERAK,
	oquv = KERAK,
	oxirgi_zavod = KERAK,
	temir_yurak = KERAK,
	progress = KERAK,
	missiyalar_yuradi = CHUQUR,
}

## Har missiya boshidagi obyektlar missions.json etaloniga teng
func joylashuv() -> void:
	for g: Dictionary in JSON.parse_string(FileAccess.get_file_as_string("res://tests/missions.json")):
		var S := Sim.for_mission(Campaign.get_mission(g.id), "normal")
		ok(S.entities.size() == g.ents.size(), "%s: obyektlar %d / %d" % [g.id, S.entities.size(), g.ents.size()])
		for i in mini(S.entities.size(), g.ents.size()):
			var e := S.entities[i]
			var q: Array = g.ents[i]
			ok(e.kind == q[0] and e.owner == int(q[1]) and is_equal_approx(e.x, q[2]) and is_equal_approx(e.y, q[3]) and e.floors == int(q[4]) and e.tag == q[5], "%s: %s %s,%s o'rniga %s" % [g.id, e.kind, e.x, e.y, q])
		_run(S, 2)
		ok(S.over == "", g.id + ": boshida tugab qoldi")
		S.close()

## Vazifa turlari: buzish, muddat, himoya, chidash, egallash, yig'ish
func vazifalar() -> void:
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

## O'quv missiyasi: vazifalar ketma-ket ochiladi
func oquv() -> void:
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

## Bosqichli missiya: voqealar, tanlov, artilleriya, saqlash, yutish va yutqazish
func oxirgi_zavod() -> void:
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

## Bob: joy belgisi, ta'qib, shartli voqealar, natijaning keyingi missiyaga o'tishi
func temir_yurak() -> void:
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

func progress() -> void:
	# Progress va statistika
	var S := Sim.for_mission(Campaign.get_mission("it1"), "hard")
	ok(not Campaign.unlocked("it2"), "it2 boshida ochiq")
	S.over = "win"
	Campaign.record(S)
	Store.record_result(S)
	ok(Campaign.unlocked("it2") and Campaign.progress().stars.it1 == 3 and Campaign.next("it1").id == "zavod" and Campaign.unlocked("zavod") and Campaign.next("tut").id == "it1", "progress")
	var p := Store.profile()
	ok(p.wins == 1 and p.history.size() == 1, "statistika")
	S.close()

## Har missiya 90 soniya o'ynaladi, saqlanadi va davom etadi
func missiyalar_yuradi() -> void:
	for g: Dictionary in JSON.parse_string(FileAccess.get_file_as_string("res://tests/missions.json")):
		var S := Sim.for_mission(Campaign.get_mission(g.id), "normal")
		_run(S, 90)
		ok(S.over != "loss", g.id + ": 90 soniyada mag'lubiyat")
		var S2 := _reload(S, g.id)
		S.close()
		_run(S2, 10)
		S2.close()
