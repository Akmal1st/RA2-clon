extends "res://tests/suite.gd"
## Ruda, qurilish, navbat, yaxshilash, xarita nuqtalari, devor va suvga qurish

const TESTS := {
	qurilish = KERAK,
	zavod_egasi = KERAK,
	yaxshilash = KERAK,
	zaxira = KERAK,
	nuqtalar = KERAK,
	egallangan_joy = KERAK,
	aerodrom = KERAK,
	qurib_bolmaydigan = KERAK,
	boy_ruda = KERAK,
	ponton = KERAK,
	devor = KERAK,
}

## Ruda yig'iladi, bino quriladi, birlik chiqadi, talablar va bekor qilish ishlaydi
func qurilish() -> void:
	var S := Sim.new(12345, 64)
	S.ai.enabled = false
	var p := S.players[0]
	S.step(U.TICK)
	ok(Economy.blocked(S, 0, "factory") != "", "zavod talabsiz ochiq")
	for kind: String in ["power", "refinery", "barracks", "factory", "power", "airfield", "power", "tech"]:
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

## Yig'uvchi egallab olingan zavodga yuk to'kmaydi
func zavod_egasi() -> void:
	var S := _yard()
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
	S.close()

## Tadqiqot puli, bekor qilish, saqlash va har bir yaxshilashning ta'siri
func yaxshilash() -> void:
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
	S.close()

## Zaxira yig'uvchi: ikkala tomonga teng, bir marta, faqat pul tugaganda
func zaxira() -> void:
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

## Neft va Kuzatuv minoralari: egallash, daromad, bahs, ko'rish, buzish
func nuqtalar() -> void:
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

## Muhandis egallagan bino atrofida qurish mumkin, Kuzatuv minorasi atrofida esa yo'q; yo'qotilsa, ruxsat ham yo'qoladi
func egallangan_joy() -> void:
	var S := Sim.new(11, 64)
	S.ai.enabled = false
	S.show_all = true
	S.explored.fill(1)
	var spot := func(b: Ent) -> Vector2i:
		for r in range(1, 4): for y in range(b.ty - r - 1, b.ty + b.h + r): for x in range(b.tx - r - 1, b.tx + b.w + r):
			if S.why_not("turret", x, y, 0, true) in ["", "Bazadan uzoq"] and S.can_place("turret", x, y): return Vector2i(x, y)
		return Vector2i(-1, -1)
	var kinds := {}
	for b in S.entities.duplicate():
		if not b.kind in ["derrick", "workshop", "watchtower"] or kinds.has(b.kind): continue
		var at: Vector2i = spot.call(b)
		if at.x < 0: continue
		var was := S.why_not("turret", at.x, at.y, 0, true)
		if was != "Bazadan uzoq" or S.can_place("turret", at.x, at.y, 1, true): continue   # baza yonidagi nuqta: farqi bilinmaydi
		kinds[b.kind] = true
		if b.kind == "watchtower": Combat.take(b, 0)
		else:
			var p := S.path.nearest_free(b.tx, b.ty + b.h, b.tx, b.ty + b.h, 6)
			S.order_enter(S.create_unit(0, "engineer", p.x * 32 + 16, p.y * 32 + 16), b)
			_run(S, 4)
		ok(b.owner == 0, b.kind + " egallanmadi")
		ok(S.can_place("turret", at.x, at.y, 0, true) == (b.kind != "watchtower"), "%s atrofida qurish: %s" % [b.kind, S.why_not("turret", at.x, at.y, 0, true)])
		ok(not S.can_place("turret", at.x, at.y, 1, true), b.kind + ": raqib ham qura oladi")
		Combat.take(b, 1)
		ok(not S.can_place("turret", at.x, at.y, 0, true), b.kind + ": yo'qotilgach ham qurilyapti")
	ok(kinds.has("derrick") and kinds.has("watchtower"), "sinalgan nuqtalar: %s" % [kinds.keys()])
	S.close()

## Boy ruda: bir xil yuk 1.5 baravar pul beradi
func boy_ruda() -> void:
	var got: Array[float] = []
	for rich in 2:
		var S := Sim.new(11, 64)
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

## Har xaritada Kema zavodi va pontonga joy bor
func ponton() -> void:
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
			if q == [1, 48]: _reload(M, "ponton").close()
		ok(pont.x >= 0, "pontonga joy yo'q %s" % [q])
		M.close()
	print("suv: Kema zavodiga joy bor xaritalar %d / 6" % yards)
	ok(yards >= 5, "Kema zavodiga joy yo'q")

## Devor chizish: navbatsiz, pul yetguncha
func devor() -> void:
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

	ok(Economy.wall_line(Vector2i(1, 1), Vector2i(4, 3)).size() == 6, "devor chizig'i")

## Aerodrom radarni ham bajaradi; eski alohida Radar ishlayveradi, lekin qayta qurilmaydi
func aerodrom() -> void:
	ok(not DB.c.BUILD_ORDER.has("radar") and DB.c.BUILD_ORDER.has("airfield"), "ro'yxatda faqat Aerodrom")
	for sec: Dictionary in [DB.units, DB.buildings]: for k: String in sec: ok(not "radar" in sec[k].get("req", []), k + " hali Radar talab qiladi")
	for old in [false, true]:
		var S := Sim.new(12345, 74)
		for b in S.bots: b.enabled = false
		var p := S.players[0]
		var at := S.starts[0]
		p.credits = 9000
		for q: Array in [["power", -5, 0], ["power", -5, 4], ["refinery", 0, 6], ["barracks", 5, 0], ["factory", 5, 4]]: S.create_building(0, q[0], at.x + q[1], at.y + q[2])
		Economy.count_and_power(S)
		ok(Economy.blocked(S, 0, "airfield") == "" and Economy.blocked(S, 0, "radar") != "", "Zavoddan keyin Aerodrom ochiladi, Radar yo'q")
		ok(Economy.blocked(S, 0, "tech") != "" and Economy.blocked(S, 0, "htank") != "", "Aerodromsiz texnologiya yopiq")
		S.create_building(0, "radar" if old else "airfield", at.x - 1, at.y - 6)
		Economy.count_and_power(S)
		for k: String in ["tech", "htank", "arty"]: ok(Economy.blocked(S, 0, k) == "", "%s ochilmadi (eski: %s)" % [k, old])
		ok((Economy.blocked(S, 0, "heli") == "") == not old, "vertolyot faqat Aerodromdan")
		ok(Economy.plane_room(S, 0) == (0 if old else 4), "samolyot joyi")

## Shu xaritada qurib bo'lmaydigan bino paneldan yo'qoladi; superqurollar o'chirilsa hech kim qurolmaydi, tanlov saqlanadi
func qurib_bolmaydigan() -> void:
	var hidden := 0
	for q: Array in [[3, 74], [5, 74], [6, 96], [4, 74], [4, 96]]:
		for seed_ in [97, 194]:
			var S := Sim.new(seed_, q[1], 0, "normal", "", "", true, true, q[0])
			var yes := S.possible("shipyard")
			ok(S.possible("gunboat") == yes, "kema zavod bilan birga")
			if q[0] != 4: ok(yes, "suvli xaritada kema bor (tur %d)" % q[0])
			elif not yes: hidden += 1
			ok(S.possible("factory") and S.possible("ltank") and S.possible("heli"), "quruqlik va havo doim bor")
			S.close()
	ok(hidden >= 2, "cho'lda kemalar yashirilmadi: %d / 4" % hidden)
	# suvsiz xaritada yo'q; baza suv bo'yiga yetsa ochiladi
	var S := Sim.new(5, 74)
	for i in S.terrain.size(): if S.terrain[i] == U.Ter.WATER: S.terrain[i] = U.Ter.GRASS
	for k: String in ["shipyard", "gunboat", "sub", "seafort"]: ok(not S.possible(k), "suvsiz xaritada chiqdi: " + k)
	var mid := Vector2i(S.W / 2, S.H / 2)
	for y in range(mid.y, mid.y + 6): for x in range(mid.x, mid.x + 6): S.terrain[y * S.W + x] = U.Ter.WATER
	var b := S.create_building(0, "power", mid.x - 4, mid.y)
	ok(not S.possible("shipyard") and S.possible("shipyard", 0, b) and S.possible("sub", 0, b), "suvga yetgan bino kemalarni ochadi")
	S.close()
	for on in [true, false]:
		S = Sim.new(12345, 74, 0)
		S.supers = on
		for o in 2:
			S.players[o].credits = 90000
			var at := S.starts[o]
			var k: String = "orbital" if S.players[o].faction == 0 else "missile"
			for need: String in ["power", "refinery", "barracks", "factory", "airfield", "tech"]:
				var spot := Vector2i(-1, -1)
				for r in range(3, 24):
					if spot.x >= 0: break
					for y in range(at.y - r, at.y + r): for x in range(at.x - r, at.x + r): if spot.x < 0 and S.can_place(need, x, y): spot = Vector2i(x, y)
				S.create_building(o, need, spot.x, spot.y)
			Economy.count_and_power(S)
			ok((Economy.blocked(S, o, k) == "") == on and S.possible(k) == on, "superqurol %s, yoqilgan: %s (%s)" % [k, on, Economy.blocked(S, o, k)])
			if not on:
				Economy.enqueue(S, o, k)
				ok(S.players[o].queues.building.list.is_empty(), "o'chirilgan superqurol navbatga tushdi")
		var back := Sim.restore(S.serialize())
		ok(back.supers == on, "tanlov saqlanmadi")
		back.close()
		S.close()
