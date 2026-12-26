extends "res://tests/suite.gd"
## Zarar, joy taktikasi, egallash, garnizon, minoralar, havo, superqurol, robotli mashina, buzish

const TESTS := {
	zarar = KERAK,
	yurib_otish = KERAK,
	egallash = KERAK,
	garnizon = KERAK,
	kopriklar = KERAK,
	superqurol = KERAK,
	aviatsiya = KERAK,
	joy = KERAK,
	minoralar = KERAK,
	robotli_mashina = KERAK,
	koloniya_qurollari = KERAK,
	sekinlashtirish = KERAK,
	buzish = KERAK,
}

## Zarar jadvali: har birlik nishonning zirhiga mos zarar beradi, otish oralig'i va masofasi bo'yicha otadi
func zarar() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	for g: Dictionary in [DB.units, DB.buildings]: for k: String in g: for wh: String in DB.c.WARHEAD:
		ok(DB.c.WARHEAD[wh].has(g[k].armor), "zirh jadvali: %s %s" % [wh, k])
	for kind: String in ["rifle", "rocket", "ltank", "htank", "arty"]:
		var u := S.create_unit(0, kind, c.x * 32 + 16, c.y * 32 + 16)
		var w: Dictionary = u.weapon
		var t := S.create_unit(1, "htank", u.x + (w.range - 0.5) * 32, u.y)
		var eye := S.create_unit(0, "scout", t.x - 64, t.y + 80)   # uzoqqa otadigan qurolga nishonni ko'rsatadi
		eye.stance = Ent.CEASE
		t.stance = Ent.CEASE
		t.max_hp = 1e6
		t.hp = 1e6
		t.dir = PI   # yuzi otuvchiga qaragan: yo'nalish koeffitsiyenti 1
		S.compute_visibility()
		S.give(u, {type = "attack", target = t.id})
		_run(S, 12)
		var shots: float = 12.0 / w.rate * w.get("burst", 1) * (2 if w.get("twin", false) else 1)
		var want: float = shots * w.dmg * DB.c.WARHEAD[w.warhead].heavy * Combat.PACE
		ok(1e6 - t.hp > want * 0.7 and 1e6 - t.hp < want * 1.2, "%s: 12 soniyada %.0f zarar, kutilgani %.0f" % [kind, 1e6 - t.hp, want])
		ok(U.hyp(u.x - c.x * 32 - 16, u.y - c.y * 32 - 16) < 8, kind + ": masofada turib joyidan siljidi")
		for e: Ent in [u, t, eye]: e.dead = true
		S.projectiles.clear()
		_run(S, 0.1)
	S.close()

## Muhandis binoni egallaydi, bino sotiladi
func egallash() -> void:
	var S := _yard()
	var c := _open_field(S)
	var b := S.create_building(1, "power", c.x, c.y - 2)
	S.order_enter(_beside(S, 0, "engineer", b), b)
	_run(S, 6)
	ok(b.owner == 0, "muhandis binoni egallamadi")
	var money := S.players[0].credits
	ok(Economy.sell(S, b) > 0 and S.players[0].credits > money, "sotish")
	ok(b.dead and S.bld[b.ty * S.W + b.tx] == 0 and S.path.passable(b.ty * S.W + b.tx, Pathfinder.LAND), "sotilgan bino o'rni bo'shamadi")
	S.close()

func garnizon() -> void:
	var S := _yard()
	var c := _open_field(S)
	var house: Ent = null
	for e in S.entities: if e.kind == "house" and house == null: house = e
	S.order_enter(_beside(S, 0, "rifle", house), house)
	_run(S, 6)
	ok(house.garrison.size() == 1 and house.owner == 0, "garnizon")
	var foe: Ent = _beside(S, 1, "rifle", house)
	_run(S, 8)
	ok(foe.dead, "garnizon otmadi")
	Combat.evacuate(S, house)
	ok(house.owner == 2 and house.garrison.is_empty() and _count(S, "rifle") > 0, "garnizondan chiqish")
	S.close()

## Ko'prik buziladi, muhandis tiklaydi, radarda ham ko'rinadi
func kopriklar() -> void:
	var S := _yard()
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
	S.close()

func superqurol() -> void:
	var S := _yard()
	var sw := S.create_building(0, "orbital", S.starts[0].x - 5, S.starts[0].y - 2)
	S.players[0].low_power = false
	sw.charge = sw.def.superweapon.charge
	var hq: Ent = null
	for e in S.entities: if e.kind == "hq" and e.owner == 1: hq = e
	hq.seen = true   # ko'rilmagan nishonga zarar tegmaydi
	ok(Combat.fire_super(S, sw, hq.x, hq.y), "superqurol uchmadi")
	_run(S, sw.def.superweapon.delay + 1)
	ok(hq.dead or hq.hp < hq.max_hp * 0.6, "superqurol zarari (%d/%d)" % [hq.hp, hq.max_hp])
	S.close()

## Samolyot urib qaytadi, o'q-dori oladi; to'rttasi o'z maydonchasida turadi
func aviatsiya() -> void:
	var S := _yard()
	var c := _open_field(S)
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

## Balandlik, ko'rish, o'rmon, yo'nalishli zirh
func joy() -> void:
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
		return (t.max_hp - t.hp) / (10 * DB.c.WARHEAD[wh][t.armor] * Combat.PACE)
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

## Har minora 360° otadi va faqat o'z nishoniga
func minoralar() -> void:
	# --- minoralar: 360°, har biri o'z vazifasi bo'yicha
	for k: String in DB.buildings:
		var role := Combat.role(DB.buildings[k])
		if role == "" or k == "vortex": continue
		ok(role == ("air" if k in ["flak", "ironshield"] else "ground"), k + ": vazifasi")
		var a := _arena()
		var S: Sim = a[0]
		var c: Vector2i = a[1]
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

## Chiqish, tushish, omon qolish, ta'mir, taqsimlash, saqlash
func robotli_mashina() -> void:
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
		if n == 1: _reload(S, kind).close()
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

## Gumbaz, seysmik zarba, chayon belgisi
func koloniya_qurollari() -> void:
	var S := Sim.new(7, 48)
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

## Sekinlashtirish: ta'sir ostidagi tank bir xil vaqtda kamroq yo'l bosadi
func sekinlashtirish() -> void:
	var a := _arena()
	var S: Sim = a[0]
	var c: Vector2i = a[1]
	var went: Array[float] = []
	for slow in [false, true]:
		var u := S.create_unit(0, "ltank", c.x * 32 + 16, c.y * 32 + 16)
		var x := u.x
		if slow:
			u.slow_t = S.time + 10
			u.slow_k = 0.45
		S.order_move(u, u.x + 320, u.y)
		_run(S, 3)
		went.append(u.x - x)
		u.dead = true
		_run(S, 0.1)
	ok(went[0] > 60 and went[1] > went[0] * 0.4 and went[1] < went[0] * 0.75, "sekinlashgan tank yo'li: %s" % [went])
	S.close()

## Har bir daraxt va neytral bino buziladi
func buzish() -> void:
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

## Piyoda robot buyruq bo'yicha yurib borayotib ham yo'lidagi dushmanga otadi, joyiga yetadi; snayper to'xtamasdan otmaydi
func yurib_otish() -> void:
	for kind: String in ["rifle", "rocket", "sniper"]:
		var a := _arena()
		var S: Sim = a[0]
		var c: Vector2i = a[1]
		var u := S.create_unit(0, kind, c.x * 32 - 80, c.y * 32 + 16)
		var t := S.create_unit(1, "htank", c.x * 32 + 16, c.y * 32 + 80)
		t.stance = Ent.CEASE
		S.compute_visibility()
		var x0 := u.x
		S.give(u, {type = "move", x = u.x + 180, y = u.y})
		_run(S, 3.5)
		ok(u.order == "move", kind + ": hali yo'lda")
		ok((t.hp < t.max_hp) == (kind != "sniper"), kind + ": yurib otish")
		_run(S, 3.5)
		ok(u.dead or u.x > x0 + 120, kind + ": to'xtamay bordi")
		S.close()
