extends "res://tests/suite.gd"
## Kompyuter raqib: ittifoqlar, imkoniyatlar, tiklanish, uzoq o'yinlar va o'lchovlar

const TESTS := {
	ittifoq = KERAK,
	devorni_yorish = KERAK,
	flot_sharti = KERAK,
	flot = CHUQUR,
	imkoniyatlar = CHUQUR,
	tiklanish = CHUQUR,
	sakkiz_tomon = CHUQUR,
	ulkan = CHUQUR,
	koloniya = CHUQUR,
	match = OLCHOV,
	matrix = OLCHOV,
	duels = ESKI,
}

# match, matrix, koloniya va duels parametr oladi: match=3:x-wall, koloniya=arctic
const COLONIES: Array[String] = ["arctic", "sky", "port", "oasis", "fort", "caravan", "aurora", "geyser", "quake", "scorpion"]

## 2x2: ittifoqchi ko'rinadi, unga otilmaydi; mag'lubiyat va g'alaba
func ittifoq() -> void:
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
	# mag'lubiyat: bittasi yiqilsa o'yin davom etadi, ikkalasi yiqilsa g'alaba
	for e in S.entities.duplicate(): if e.owner == 3: Combat.damage(S, e, 1e6, "super", null, 0, Vector2.INF)
	S._check_over()
	ok(S.players[3].lost and S.over == "", "bitta raqib yiqildi, o'yin tugadi: '%s'" % S.over)
	for e in S.entities.duplicate(): if e.owner == 4 and not e.is_unit: Combat.damage(S, e, 1e6, "super", null, 0, Vector2.INF)
	S._check_over()
	ok(S.over == "win" and S.entities.all(func(e: Ent) -> bool: return e.owner != 4 or e.dead), "ikkalasi yiqildi")
	S.close()

## Raqib devor bilan o'ralgan bazaga yorib kiradi
func devorni_yorish() -> void:
	# --- raqib devor bilan o'ralgan bazaga yorib kiradi
	var a := _arena()
	var S: Sim = a[0]
	var hq := S.starts[0]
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

## Flot mantig'i faqat yarim orolda va Oson darajadan tashqari
func flot_sharti() -> void:
	for q: Array in [["normal", 3], ["easy", 6]]:
		var X := Sim.new(8, 64, 0, q[0], "", "", true, true, q[1])
		X.ai._water = 1
		ok(not X.ai._sea(), "flot mantig'i faqat yarim orolda: %s %d" % q)

## Yarim orol: raqib vaqtida Kema zavodi quradi, floti yurishga chiqadi
func flot() -> void:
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
	S.close()

## Raqib har bir imkoniyatdan foydalana oladi (har biri uchun sun'iy vaziyat)
func imkoniyatlar() -> void:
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

## Yagona yig'uvchi boshida o'ldirilsa, raqib tiklanadi
func tiklanish() -> void:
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

## 8 tomon: hammasi quradi, kompyuterlar bir-biriga ham hujum qiladi
func sakkiz_tomon() -> void:
	# --- 8 tomon: hammasi quradi, kompyuterlar bir-biriga hujum qiladi
	var S := Sim.new(77, 128, 0, "normal", "", "", true, true, 3, _lobby(8, range(8)))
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
	var S2 := _reload(S, "8 tomon")
	_run(S2, 5)
	S2.close()
	S.close()

## 160 lik xarita, 8 tomon rivojlanadi
func ulkan() -> void:
	var S := Sim.new(77, 160, 0, "normal", "", "", true, true, 3, _lobby(8, range(8)))
	var worst := 0
	var t0 := Time.get_ticks_msec()
	var steps := 0
	while S.time < 360 and S.over == "":
		var t := Time.get_ticks_usec()
		S.step(0.1)
		worst = maxi(worst, Time.get_ticks_usec() - t)
		steps += 1
		S.events.clear(); S.sounds.clear(); S.effects.clear()
	print("saqlash o'rniga: ulkan, 8 tomon, %d s, obyekt %d, qadam o'rtacha %.1f ms, eng yomoni %.0f ms" % [S.time, S.entities.size(), (Time.get_ticks_msec() - t0) / float(steps), worst / 1000.0])
	for o in S.sides: if o: ok(S.players[o].stats.buildings_built >= 6 and S.players[o].stats.harvested > 3000, "ulkan: %d-raqib rivojlanmadi %s" % [o, S.players[o].stats])
	var S2 := _reload(S, "ulkan")
	S2.close()
	S.close()

## 12 daqiqalik o'yin: Tadqiqot markazi, laboratoriya va koloniya obyektlarigacha yetadi
func koloniya(colony: String) -> void:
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

func match(p: String) -> void:
	var n := int(p.get_slice(":", 0))
	_match(n, "old" in p, "eco" in p, Array(p.get_slice("-", 1).split(",")) if "-" in p else [])

## Yangi AI eskisiga qarshi (ai_old.gd): 2 o'yin, tomonlar almashadi. old: eski-eski; eco: raqibi taktikasiz AI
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

func matrix(p: String) -> void:
	_matrix(int(p.get_slice(":", 0)), p.get_slice(":", 1).split(",") if ":" in p else PackedStringArray())

const FIGHTERS: Array[String] = ["rifle", "rocket", "grenad", "sniper", "shadow", "guard", "scout", "ltank", "htank", "arty", "laser", "flame", "cryo", "rtruck", "heli", "scout_rifle", "scout_rocket", "scout_grenad", "scout_sniper", "scout_guard", "aegis", "seismic", "scorpion"]
## Teng puldagi to'liq jadval. only: faqat shu birliklar qatnashgan juftlar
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

## NOKERAK: brauzer versiyasi balansidagi duellar. Brauzer versiyasi o'chirilgan, jang hisobini `zarar` tekshiradi
func duels(shard: String) -> void:
	DB.load_data(false)   # JS balansi: bu yerda jang kodi solishtiriladi
	var sims := _duel_sims()
	var rows: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tests/duels.json"))
	for ri in range(int(shard), rows.size(), 3):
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
