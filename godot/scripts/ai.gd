class_name AI
extends RefCounted
## Kompyuter raqib. Tuman bilan cheklangan: faqat o'zi ko'rgan nishonlarni biladi.

const T := U.TILE
const PLAN: Array[Array] = [
	["power", 1], ["refinery", 1], ["barracks", 1], ["power", 2], ["factory", 1], ["turret", 1],
	["refinery", 2], ["depot", 1], ["airfield", 1], ["power", 3], ["turret", 2], ["cannon", 1], ["AA", 1], ["tech", 1],
	["power", 4], ["shipyard", 1], ["cannon", 2], ["LAB", 1], ["SUPP", 1], ["geotherm", 1], ["howitzer", 1], ["seafort", 1], ["AA", 2], ["power", 5], ["power", 6], ["SUPER", 1], ["barracks", 2],
	["power", 7], ["factory", 2], ["turret", 3], ["cannon", 3], ["power", 8],
]

## Kuchli raqib rejasi: avval iqtisod, keyin qo'shin bilan birga o'sadi (_short: qo'shin yetmasa bino kutadi)
const SMART_PLAN: Array[Array] = [
	["power", 1], ["refinery", 1], ["barracks", 1], ["factory", 1], ["power", 2], ["refinery", 2], ["turret", 1], ["airfield", 1], ["power", 3], ["refinery", 3],
	["depot", 1], ["cannon", 1], ["AA", 1], ["tech", 1], ["power", 4], ["LAB", 1], ["SUPP", 1], ["geotherm", 1], ["howitzer", 1], ["factory", 2], ["cannon", 2], ["shipyard", 1], ["seafort", 1],
	["power", 5], ["AA", 2], ["SUPER", 1], ["power", 6], ["barracks", 2], ["turret", 3], ["cannon", 3], ["power", 7], ["power", 8],
]
const CORE: Array[String] = ["power", "refinery", "barracks", "factory"]
const ARMY_SHARE := 0.4   # yig'ilgan pulning shu ulushi qiymatidagi tirik qo'shin bo'lishi kerak

var S: Sim
var me := 1               # qaysi tomon (0: faqat sinovda, ikki AI o'zaro o'ynaganda)
var foe := 0              # hozir ko'zlangan dushman (hujum, ov va mudofaa yo'nalishi shunga qarab)
var grudge := -1          # bazamizga oxirgi hujum qilgan dushman
var _foe_wave := -1
var enabled := true
var mode := ""            # "off": qurmaydi va hujum qilmaydi, faqat himoyalanadi; "defend": hujum qilmaydi
var wave_every := 60.0
var attacked := Vector2.INF
var attacked_t := -99.0
var wave_size: int
var next_wave: float
var waves := 0
var skip := {}            # bino turi -> qachongacha rejadan chiqarilgan
var made := {}
var seen := {}
var in_sight := {}
var enemy := {}           # ko'rilgan dushman birliklari: tur -> taxminiy son (asta unutiladi)
var raid := {}            # yig'uvchilarni ovlayotgan birliklar: id -> true
var raid_until := 0.0
var next_raid := 210.0
var fallbacks := 0
var raids := 0
var flank_wait := []       # asosiy safdan keyingi soniyada jo'naydigan qanot: [id lar, oraliq nuqta, nishon]
var _crew_t := 0.0
var crews := 0            # mashinaga chiqqan robotlar soni
var flanks := 0
var used := {}            # qaysi imkoniyat necha marta ishlatildi (sinov uchun)
var patroller := 0        # baza atrofini aylanib yuradigan birlik
var expand_at := Vector2.INF   # ikkinchi baza joyi
var _slow_t := 0.0
var off: Array = []        # sinov: o'chirilgan taktikalar (raid, flank, fall, pick, wait)
var tactics := true       # sinov: false bo'lsa faqat iqtisod yangi, taktika eskicha
var _broke := false       # yig'uvchi qolmagan: hamma pul yangisiga
var _had_miner := false
var _short := false       # qo'shin yoki yig'uvchi yetishmaydi
var _hill := Vector2.INF  # tepalikdagi yig'ilish joyi
var _t := 0.0
var _gar_t := 0.0
var _water := -1

func _init(sim: Sim, side := 1) -> void:
	S = sim
	me = side
	foe = 1 - side if side < 2 else 0
	if side > 2: _t = (side - 2) * 0.13   # kompyuterlar bitta qadamda birga o'ylamasin
	var d: Dictionary = DB.c.DIFFICULTY[S.players[me].level]
	wave_size = int(d.wave)
	next_wave = d.firstWave

func _find(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == me and not e.dead: return e
	return null

func _find_spot(kind: String, cx: int, cy: int, toward: Vector2) -> Vector2i:
	var d: Dictionary = DB.buildings[kind]
	var bw := int(d.w)
	var bh := int(d.h)
	var best := Vector2i(-1, -1)
	var bd := 1e9
	for r in range(2, 17):
		for y in range(cy - r, cy + r + 1):
			for x in range(cx - r, cx + r + 1, 1 if absi(y - cy) == r else 2 * r):
				var tx := x - bw / 2
				var ty := y - bh / 2
				# arzon baho avval: yutqazgan katak uchun qimmat tekshiruv qilinmaydi
				var score := r + randf() * 2
				if toward != Vector2.INF: score += U.hyp(x - toward.x / T, y - toward.y / T) * 0.35
				if score >= bd: continue
				# Binolar orasida yo'lak qoldirish
				if bw > 1 and not _clear(tx - 1, ty - 1, tx + bw, ty + bh): continue
				if not S.can_place(kind, tx, ty, me, true): continue
				if S.terrain[ty * S.W + tx] == U.Ter.WATER and not DB.buildings[kind].get("naval", false) and kind != "seafort": continue   # ko'l kemalar uchun qoladi
				if _cuts(tx, ty, bw, bh): continue
				bd = score
				best = Vector2i(tx, ty)
		if best.x >= 0 and r > 4: break
	return best

## Bino yo'lakni berkitadimi: atrofidagi yuriladigan kataklar binosiz ham yaqin orada bog'langan bo'lishi kerak
func _cuts(tx: int, ty: int, bw: int, bh: int) -> bool:
	var W := S.W
	var foot := Rect2i(tx, ty, bw, bh)
	var ring: Array[int] = []
	for y in range(ty - 1, ty + bh + 1):
		for x in range(tx - 1, tx + bw + 1):
			if x < 0 or y < 0 or x >= W or y >= S.H or foot.has_point(Vector2i(x, y)): continue
			if S.path.passable(y * W + x, Pathfinder.LAND): ring.append(y * W + x)
	if ring.is_empty(): return false
	var box := foot.grow(9).intersection(Rect2i(0, 0, W, S.H))
	var seen_ := {ring[0]: true}
	var todo: Array[int] = [ring[0]]
	while not todo.is_empty():
		var i: int = todo.pop_back()
		for d: int in [1, -1, W, -W]:
			var j := i + d
			var p := Vector2i(j % W, j / W)
			if seen_.has(j) or not box.has_point(p) or foot.has_point(p): continue
			if not S.path.passable(j, Pathfinder.LAND) or not S.path.step_ok(i, j, Pathfinder.LAND): continue
			seen_[j] = true
			todo.append(j)
	var lab := S.path.regions(Pathfinder.LAND)
	return ring.any(func(i: int) -> bool: return lab[i] == lab[ring[0]] and not seen_.has(i))

func _clear(x0: int, y0: int, x1: int, y1: int) -> bool:
	for y in range(maxi(0, y0), mini(S.H - 1, y1) + 1):
		for x in range(maxi(0, x0), mini(S.W - 1, x1) + 1):
			if S.bld[y * S.W + x]: return false
	return true

## seen (binolar) Sim.compute_visibility da yangilanadi
func _update_vision() -> void:
	in_sight.clear()
	for e in S.entities:
		if S.is_enemy(e.owner, me) and e.is_unit and not e.dead and S.spots(me, e): in_sight[e.id] = true

## Kuchli raqib: tarkibni moslaydi, saf bilan ikki tomondan hujum qiladi, yutqazsa chekinadi, yig'uvchilarni ovlaydi.
## Oson darajada va kampaniyada (missiya balansi o'zgarmasin) o'chiq.
func smart() -> bool:
	return S.players[me].level != "easy" and S.mission.is_empty()

## Ko'p tomonli jangda nishon: tirik dushmanlardan eng yaqini. Bazamizga hujum qilgan undan 1.6 baravar yaqin hisoblanadi.
## Har to'lqindan keyin uchdan bir ehtimol bilan navbatdagi dushman tanlanadi
func _choose_foe() -> void:
	if S.sides.size() < 3: return
	if _foe_wave == waves and not S.players[foe].lost: return
	_foe_wave = waves
	var list: Array[int] = []
	for o in S.sides: if S.is_enemy(o, me) and not S.players[o].lost: list.append(o)
	if list.is_empty(): return
	var home := Vector2(S.starts[me])
	var far := func(o: int) -> float: return home.distance_to(S.starts[o]) / (1.6 if o == grudge and S.time - attacked_t < 180 else 1.0)
	list.sort_custom(func(a: int, b: int) -> bool: return far.call(a) < far.call(b))
	var was := foe
	foe = list[1] if list.size() > 1 and randf() < 0.33 else list[0]
	if foe != was: _hill = Vector2.INF

func _remember() -> void:
	var now := {}
	for id: int in in_sight:
		var e := S.get_ent(id)
		if e and not e.weapon.is_empty(): now[e.kind] = now.get(e.kind, 0) + 1
	for k: String in enemy: enemy[k] *= 0.995   # ~2.5 daqiqada yarmi unutiladi
	for k: String in now: enemy[k] = maxf(enemy.get(k, 0), now[k])

## Ro'yxatdan tanlash (takror = asosiy vazn). Ko'rilgan qo'shinga qarshi kuchlilar ko'proq, zaiflar kamroq tanlanadi
func _pick(opts: Array[String]) -> String:
	if not smart() or not tactics or "pick" in off: return opts.pick_random()
	var total := 0.0
	for k: String in enemy: total += enemy[k] * DB.units[k].cost
	var w: Array[float] = []
	var sum := 0.0
	for o in opts:
		var d: Dictionary = DB.units[o]
		var v := 1.0
		if total > 0:
			for k: String in enemy:
				var share: float = enemy[k] * DB.units[k].cost / total
				var base: String = DB.units[k].get("hull", k)   # robotli mashina ham asli mashina
				if base in d.get("strong", []) or (DB.units[k].get("air", false) and d.get("weapon", {}).get("canAir", false)): v += 3 * share
				elif base in d.get("weak", []): v -= 0.9 * share
		w.append(maxf(0.1, v))
		sum += w[-1]
	var r := randf() * sum
	for i in opts.size():
		r -= w[i]
		if r <= 0: return opts[i]
	return opts[-1]

func _worth(e: Ent) -> float:
	return e.def.cost * e.hp / e.max_hp

func _known(e: Ent) -> bool:
	if e.def.has("hold"): return false   # buzib bo'lmaydi
	return in_sight.has(e.id) or (not e.is_unit and S.is_enemy(e.owner, me) and (seen.has(e.id) if me else e.seen))

func _player_home() -> Vector2:
	return Vector2(S.starts[foe]) * T + Vector2(T, T) / 2

func _near_water(x: float, y: float, r: int) -> bool:
	var cx := floori(x / T)
	var cy := floori(y / T)
	for yy in range(maxi(0, cy - r), mini(S.H - 1, cy + r) + 1):
		for xx in range(maxi(0, cx - r), mini(S.W - 1, cx + r) + 1):
			if S.terrain[yy * S.W + xx] == U.Ter.WATER: return true
	return false

## Ma'lum bo'lgan eng yaqin nishon; topilmasa o'yinchining boshlang'ich joyi (kemalar uchun INF)
func _target(from: Vector2, naval := false) -> Vector2:
	var best := Vector2.INF
	var bd := 1e9
	for e in S.entities:
		if not S.is_enemy(e.owner, me) or e.dead or e.is_air() or e.kind == "wall" or not _known(e): continue
		if naval and not _near_water(e.x, e.y, 5 if _sea() else 4): continue
		var d := U.hyp(e.x - from.x, e.y - from.y) + (300.0 if e.is_unit else 0.0)
		if d < bd:
			bd = d
			best = Vector2(e.x, e.y)
	return best if best != Vector2.INF or naval else _player_home()

## Bitta "o'ylash" bir necha bo'lakka bo'lingan: `begin` boshlaydi, `more` navbatdagi bo'lakni bajaradi (Sim._slice har birini alohida chaqiradi, kadr tutilmasin).
## Ketma-ketligi va natijasi bir yo'la bajarilgandagidek
func update(dt: float) -> void:
	begin(dt)
	while more(): pass

var _todo := 0        # navbatdagi bo'lak (0: ish yo'q)
var _ctx := {}        # bo'laklar orasidagi oraliq hisob
func begin(dt: float) -> void:
	_todo = 0
	if not enabled: return
	_t -= dt
	if _t > 0: return
	_t = 1
	var p := S.players[me]
	if mode == "off":
		_repair(p)
		return
	_choose_foe()
	_update_vision()
	_remember()
	var hq := _find("hq")
	var base := hq
	if base == null:
		for e in S.entities:
			if e.owner == me and not e.is_unit and not e.dead and not e.def.has("point"):
				base = e
				break
	for u in S.entities:
		if u.kind != "mcv" or u.owner != me or u.dead: continue
		if hq and expand_at != Vector2.INF and U.hyp(u.x - expand_at.x, u.y - expand_at.y) > T * 1.5:
			if u.order == "idle":
				if U.hyp(u.x - expand_at.x, u.y - expand_at.y) < T * 6 and Economy.deploy(S, u): _use("expand")
				else: S.order_move(u, expand_at.x, expand_at.y)
			continue
		if Economy.deploy(S, u): _use("expand" if hq else "mcv")
		elif not u.moving():
			S.order_move(u, u.x + (randf() - 0.5) * T * 6, u.y + (randf() - 0.5) * T * 6)
	if base == null: return
	if _water < 0: _water = 1 if _near_water(base.x, base.y, 14) else 0
	var home := _player_home()
	var bpos := Vector2(base.x, base.y)
	if smart():
		var worth := 0.0
		var miners := 0
		var built := 0.0
		for e in S.entities:
			if e.owner != me or e.dead: continue
			if not e.is_unit:
				if not e.def.has("point"): built += e.def.cost
				continue
			if e.kind == "harvester": miners += 1
			elif not e.weapon.is_empty(): worth += e.def.cost
		_short = p.counts.has("factory") and (miners < mini(5, p.counts.get("refinery", 0) * 2) or worth < minf(16000, 400 + p.stats.harvested * ARMY_SHARE))
		# qo'shin doim yo'qotilib tursa ham texnologiya butunlay to'xtamasin
		if miners >= 3 and built < 9000 + p.stats.harvested * 0.35: _short = false
		if miners: _had_miner = true
		_broke = miners == 0 and _had_miner and hq != null and _rescue(p)
	var army: Array[Ent] = []
	var harvesters := 0
	for e in S.entities:
		if not e.is_unit or e.owner != me or e.dead: continue
		if e.kind == "harvester": harvesters += 1
		elif not e.weapon.is_empty() or e.def.has("healer"): army.append(e)
	_ctx = {army = army, harvesters = harvesters, bpos = bpos, home = home, hq = hq}
	_todo = 1

## Yana bo'lak qolgan bo'lsa true
func more() -> bool:
	if _todo == 0: return false
	var p := S.players[me]
	var army: Array[Ent] = _ctx.army
	var bpos: Vector2 = _ctx.bpos
	var home: Vector2 = _ctx.home
	var hq: Ent = _ctx.hq
	_todo += 1
	match _todo - 3:   # qurilish joyini qidirish og'ir: ikki turkum alohida bo'lakda
		-1: if not _broke or p.queues.building.ready: _build(p, "building", hq, bpos, home)
		0: if not _broke: _build(p, "defense", hq, bpos, home)
		1: _think_base(p, army, _ctx.harvesters, bpos)
		2: if smart(): _save_miners()
		3: _think_extra(p, army, bpos, home)
		4:
			if smart() and tactics:
				_raids(army)
				_smart_army(army, bpos, _gather(bpos, home))
			else: _army(p, army, bpos, bpos.lerp(home, 0.22))
		_:
			_think_last(p, hq)
			_todo = 0
			_ctx = {}
	return _todo > 0

func _think_base(p: Player, army: Array[Ent], harvesters: int, bpos: Vector2) -> void:
	if not _broke: _train(p, harvesters)
	if smart() and not _broke: _research(p, army)
	_super()
	_engineers()
	# Kuchli raqib boshida askarlarini tarqatmaydi: yagona yig'uvchini qo'riqlaydi
	if not smart() or S.time > 150:
		_garrison(bpos)
		_towers(army)

func _think_extra(p: Player, army: Array[Ent], bpos: Vector2, home: Vector2) -> void:
	if _sea(): _sail(bpos)
	if smart() and tactics:
		_crews(army, bpos)
		_air(army)
		_sell_lost()
		_slow_t -= 1
		if _slow_t <= 0 and not _broke:
			_slow_t = 12
			_walls(p)
			_expand(p, bpos, home)
			_patrol(army, bpos)

func _think_last(p: Player, hq: Ent) -> void:
	# Shtab yo'q bo'lsa — Ko'chma shtab
	var vq: Player.Queue = p.queues.vehicle
	if hq == null and p.counts.has("factory") and not vq.list.has("mcv") and _find("mcv") == null:
		p.credits += vq.progress
		vq.list.push_front("mcv")
		vq.progress = 0
	_repair(p)

const SPARE: Array[String] = ["cannon", "turret", "depot", "barracks", "radar", "airfield"]

static func _refund(b: Ent) -> float:
	var back: float = b.def.get("sellValue", b.def.cost) * 0.5 * b.hp / b.max_hp
	return back - (Economy.cost_of("rifle") if back >= 200 else 0)

func _resale(kinds: Array) -> float:
	var sum := 0.0
	for b in S.entities: if b.owner == me and not b.dead and b.built >= 1 and b.kind in kinds: sum += _refund(b)
	return sum

## Yig'uvchi qolmagan. Ikkala zavod bor bo'lsa yangisi yasaladi ($1400), aks holda yangi Ruda zavodi quriladi (u bepul yig'uvchi beradi).
## Boshqa hamma xarajat to'xtaydi, pul yetmasa eng keraksiz binolar sotiladi. false: tiklanish shart emas (pul yetarli)
func _rescue(p: Player) -> bool:
	if Economy.aid_due(S, p): return true   # Shtab zaxira yig'uvchi yuboradi: hech narsa sotilmaydi, pul sarflanmaydi
	var both := p.counts.has("factory") and p.counts.has("refinery")
	if both:
		# yig'uvchi puliga yetmasa, lekin zavodlarni sotib yangi Ruda zavodi qurish mumkin bo'lsa — shu yo'l
		var cash := p.credits
		for c: String in p.queues: if not p.queues[c].ready: cash += p.queues[c].progress
		var small := _resale(SPARE)
		if cash + small < Economy.cost_of("harvester") and cash + small + _resale(["factory", "refinery"]) >= Economy.cost_of("refinery"): both = false
	var cat := "vehicle" if both else "building"
	var kind := "harvester" if both else "refinery"
	var need := float(Economy.cost_of(kind))
	var q: Player.Queue = p.queues[cat]
	var ours := not q.list.is_empty() and q.list[0] == kind
	if both and p.credits >= need and not ours: return false   # _train o'zi buyuradi
	if not ours and q.ready: return true   # tayyor bino avval joylanadi
	for c: String in p.queues:
		var o: Player.Queue = p.queues[c]
		if o.ready or o.list.is_empty() or (c == cat and ours): continue
		p.credits += o.progress
		o.progress = 0
		o.list.clear()
	if not ours:
		if both: q.list.push_front(kind)
		elif Economy.blocked(S, me, kind) != "" or not Economy.enqueue(S, me, kind): return false   # Elektr stansiyasi ham yo'q: odatdagi reja quradi
		_use("rescue")
	for b in S.entities: if b.owner == me and b.repairing: b.repairing = false   # ta'mir ham kutadi
	if q.ready: return true
	# eski Ruda zavodi oxirida: yangisi baribir uning o'rnini bosadi
	var order: Array = SPARE.duplicate()
	order.append("power")
	if not both: order.append_array(["factory", "refinery"])
	var list: Array[Ent] = []
	var sum := p.credits + q.progress
	var plants: int = p.counts.get("power", 0) - 1   # bittasi qoladi
	for k in order:
		for b in S.entities:
			if b.kind != k or b.owner != me or b.dead or b.built < 1 or sum >= need: continue
			if k == "power":
				if plants <= 0: continue
				plants -= 1
			list.append(b)
			sum += _refund(b)
	if sum >= need: for b in list: Economy.sell(S, b)   # baribir yetmasa, bekorga sotilmaydi
	return true

func _repair(p: Player) -> void:
	for e in S.entities:
		if e.owner == me and not e.is_unit and not e.dead and e.hp < e.max_hp * 0.6 and p.credits > 500 and not _broke: e.repairing = true

func _build(p: Player, cat: String, hq: Ent, base: Vector2, home: Vector2) -> void:
	var q: Player.Queue = p.queues[cat]
	var c := p.counts
	if q.ready:
		var kind := q.list[0]
		var def := cat == "defense"
		var at := base.lerp(home, 0.18) if def else base
		if kind == "refinery":
			var second := _bare_hq()
			if second: at = Vector2(second.x, second.y)
		var aa := smart() and Combat.role(DB.buildings[kind]) == "air"
		if aa:
			# havo mudofaasi old chiziqda emas, zenitsiz qolgan eng qimmat bino yonida
			at = _uncovered(base)
		elif def:
			var post := _outpost(base)
			if post: at = Vector2(post.x, post.y)
		var spot := _water_spot(kind, base, home)
		if spot.x < 0: spot = _find_spot(kind, floori(at.x / T), floori(at.y / T), home if def and not aa else Vector2.INF)
		if spot.x < 0 or Economy.place(S, me, spot.x, spot.y, cat) == null:
			Economy.cancel(S, me, kind)
			skip[kind] = S.time + 240
			if smart() and _can_use("wood"): _clear_woods(base)
		return
	if not q.list.is_empty() or hq == null: return
	var next := ""
	if cat == "building" and p.power_used + 40 > p.power and c.get("power", 0) < 10: next = "power"
	else:
		var f := p.faction
		var names := {SUPER = ["orbital", "missile"][f], LAB = ["railgun", "vortex"][f], AA = ["ironshield", "flak"][f], SUPP = ["forcegen", "bazaar"][f]}
		if cat == "defense" and smart() and c.get(names.AA, 0) < _aa_need() and S.time >= skip.get(names.AA, 0) and Economy.blocked(S, me, names.AA) == "":
			next = names.AA
			_use("aa")
		elif cat == "building" and _sea() and c.has("turret") and not c.has("shipyard") and p.stats.harvested > 2500 and S.time >= skip.get("shipyard", 0) and Economy.blocked(S, me, "shipyard") == "": next = "shipyard"
		else: for step in (SMART_PLAN if smart() else PLAN):
			var k: String = names.get(step[0], step[0])
			if Economy.cat_of(k) != cat or S.time < skip.get(k, 0): continue
			if (k == "shipyard" or k == "seafort") and _water == 0: continue
			if c.get(k, 0) < step[1] and Economy.blocked(S, me, k) == "":
				if _short and not k in CORE: return
				next = k
				break
		if cat == "building" and p.credits > 1200 and _bare_hq(): next = "refinery"
		if next == "" and p.credits > 2500:
			if cat == "defense" and c.get("turret", 0) + c.get("cannon", 0) < 12: next = "turret" if randf() < 0.5 else "cannon"
			elif cat == "building" and c.get("power", 0) < 10: next = "power"
	if next != "": Economy.enqueue(S, me, next)

## Dushman havo kuchi ko'rilsa, unga yetarli havo mudofaasi kerak (ko'rilmagan bo'lsa odatdagi reja)
func _aa_need() -> int:
	if not _can_use("aa"): return 0
	var worth := 0.0
	for k: String in enemy: if DB.units[k].get("air", false): worth += enemy[k] * DB.units[k].cost
	return mini(6, ceili(worth / 1500))

## Muhandis egallagan uzoqdagi bino (neft, ustaxona, dushman binosi) yonida minora yo'q bo'lsa — keyingi minora o'sha yerga
func _outpost(base: Vector2) -> Ent:
	if not _can_use("outpost") or mode == "defend": return null
	if S.players[me].counts.get("turret", 0) + S.players[me].counts.get("cannon", 0) < 2: return null   # avval bazaning o'zi himoyalanadi
	for e in S.entities:
		if e.owner != me or e.is_unit or e.dead or not (e.kind == "workshop" or e.def.has("point")) or e.def.has("hold"): continue
		if U.hyp(e.x - base.x, e.y - base.y) < T * 9: continue
		if S.entities.any(func(q: Ent) -> bool: return q.owner == me and not q.is_unit and not q.dead and Combat.role(q.def) == "ground" and U.hyp(q.x - e.x, q.y - e.y) < T * 7): continue
		_use("outpost")
		return e
	return null

func _uncovered(base: Vector2) -> Vector2:
	var best := base
	var bs := 0.0
	for e in S.entities:
		if e.owner != me or e.is_unit or e.dead or e.def.has("point") or e.kind == "wall" or Combat.role(e.def) == "air": continue
		var v: float = e.def.cost
		for q in S.entities: if q.owner == me and not q.is_unit and not q.dead and Combat.role(q.def) == "air" and U.hyp(q.x - e.x, q.y - e.y) < T * 6: v *= 0.4
		if v > bs:
			bs = v
			best = Vector2(e.x, e.y)
	return best

## Yaxshilash: avval ruda, keyin qo'shin tarkibiga qarab
func _research(p: Player, army: Array[Ent]) -> void:
	if p.research != "" or p.credits < 700 or not Economy.has_tech(S, me): return
	var inf := 0.0
	var sum := 1.0
	for u in army:
		sum += u.def.cost
		if u.infantry: inf += u.def.cost
	var w := {mining = 5.0, ammo = 1.0, body = 2 * inf / sum, armor = 2 - 2 * inf / sum, engine = 0.5, nano = 0.6}
	var best := ""
	var bs := 0.0
	for id: String in DB.upgrades:
		var v: float = w.get(id, 0.5) * (0.6 + randf() * 0.8)
		if v > bs and not p.upgrades.has(id):
			bs = v
			best = id
	if best != "": Economy.start_research(S, me, best)

func _free_point() -> bool:
	return S.entities.any(func(e: Ent) -> bool: return e.def.has("point") and not e.def.has("hold") and e.owner == 2)

func _can(k: String) -> bool:
	return Economy.blocked(S, me, k) == ""

func _train(p: Player, harvesters: int) -> void:
	var c := p.counts
	var vq: Player.Queue = p.queues.vehicle
	var iq: Player.Queue = p.queues.infantry
	if c.has("factory") and harvesters + vq.list.count("harvester") < (mini(7, c.get("refinery", 0) * 2) if smart() else mini(6, ceili(c.get("refinery", 0) * 1.5))): Economy.enqueue(S, me, "harvester")
	# Qurilish navbatda bo'lsa, pulni binolar uchun saqlash
	var reserve := 0
	for cat: String in ["building", "defense"]:
		if not p.queues[cat].list.is_empty() and not p.queues[cat].ready: reserve = 1200
	if _short: reserve = -200
	var tech := c.has("tech")
	var f := p.faction
	if tech:
		for k: String in DB.units:
			if DB.units[k].get("colony", "") == p.colony and _find(k) == null and _can(k) and not p.queues[DB.units[k].cat].list.has(k): Economy.enqueue(S, me, k)
	if c.has("barracks") and iq.list.size() < 2 and p.credits > 300 + reserve:
		var inf: Array[String] = ["rifle", "rifle", "rocket"]
		if f == 1: inf.append_array(["grenad", "grenad"])
		elif Economy.has(p, "airfield"): inf.append("sniper")
		var sig := "shadow" if f == 0 else "guard"
		if tech: inf.append_array([sig, "rifle" if f == 0 else "guard"])
		var medics := 0
		for e in S.entities: medics += 1 if e.kind == "medic" and e.owner == me and not e.dead else 0
		if tech and medics < 2 and _can("medic"): inf.append("medic")
		if tech and _can("scorpion"): inf.append_array(["scorpion", "scorpion"])
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, me, sig)
			made[sig] = true
		elif S.time > 120 and _find("engineer") == null and p.credits > (700 if _free_point() else 1200) and randf() < (0.8 if smart() and _free_point() else 0.25): Economy.enqueue(S, me, "engineer")
		else: Economy.enqueue(S, me, _pick(inf))
	if c.has("factory") and vq.list.size() < 2 and p.credits > 800 + reserve:
		var opts: Array[String] = ["ltank", "ltank", "scout"]
		var sig := "laser" if f == 0 else "flame"
		if tech: opts.append_array(["htank", "htank", sig, sig])
		if Economy.has(p, "airfield"): opts.append("arty")
		for k: String in ["cryo", "rtruck", "seismic"]:
			if tech and _can(k): opts.append_array([k, k])
		if tech and _can("aegis") and S.entities.filter(func(e: Ent) -> bool: return e.kind == "aegis" and e.owner == me and not e.dead).size() < 2: opts.append_array(["aegis", "aegis"])
		if tech and not made.has(sig) and _can(sig):
			Economy.enqueue(S, me, sig)
			made[sig] = true
		elif smart() and tactics and not "crew" in off and _wants_car(): Economy.enqueue(S, me, "scout")
		else: Economy.enqueue(S, me, _pick(opts))
	if c.has("airfield") and p.queues.air.list.is_empty() and p.credits > 1500 and randf() < 0.5:
		var planes: Array[String] = ["jet" if f == 0 else "bomber"]
		if _can("drone"): planes.append("drone")
		var k: String = planes.pick_random()
		var first: bool = smart() and tech and not made.has(planes[0]) and _can(planes[0])   # o'z samolyotini hech bo'lmasa bir marta sinaydi
		if first: k = planes[0]
		if Economy.enqueue(S, me, k if first or (tech and randf() < 0.5 and _can(k)) else "heli"): made[k] = true
	if c.has("shipyard") and _sea() and _fleet().size() < mini(FLEET_MAX, 2 + int(S.time / 150)):
		if p.queues.naval.list.is_empty() and p.credits > 500 + reserve: _sea_ship(p, c)
	elif c.has("shipyard") and p.queues.naval.list.is_empty() and p.credits > 1200 and randf() < 0.4:
		var ships: Array[String] = ["gunboat"]
		if Economy.has(p, "airfield"): ships.append("destroyer")
		if tech: ships.append("cruiser" if f == 0 else "sub")
		var ship: String = ships.pick_random()
		if smart() and tech and not made.has(ships[-1]): ship = ships[-1]
		if Economy.enqueue(S, me, ship): made[ship] = true

# ---------- Dengiz xaritasi (yarim orol): flot ----------
const FLEET_MAX := 7
var _raid_t := 0.0        # flot keyingi yurishi
var _coast := {}          # dushman raqami -> uning bazasi yaqinidagi suv

## Dengizli xarita: raqib ertaroq Kema zavodi quradi va flotni alohida boshqaradi. Boshqa xaritalarda eski mantiq
func _sea() -> bool:
	return S.gen == 6 and _water == 1 and _can_use("sea")

func _fleet() -> Array[Ent]:
	return S.entities.filter(func(e: Ent) -> bool: return e.owner == me and e.naval and e.is_unit and not e.dead)

func _sea_ship(p: Player, c: Dictionary) -> void:
	var ships: Array[String] = ["gunboat"]
	if _can("destroyer"): ships.append_array(["destroyer", "destroyer"])   # qirg'oqdagi binolarni uzoqdan uradi
	var own := "cruiser" if p.faction == 0 else "sub"
	if _can(own) and (own == "sub" or enemy.keys().any(func(k: String) -> bool: return DB.units[k].get("air", false))): ships.append(own)
	var ship := _pick(ships)
	if Economy.enqueue(S, me, ship):
		made[ship] = true
		_use("sea")

## Dushman bazasiga eng yaqin suv (bo'lmasa INF)
func _shore(p: int) -> Vector2:
	if not _coast.has(p):
		var h: Vector2i = S.starts[p]
		var best := Vector2.INF
		var bd := 1e9
		for y in range(maxi(1, h.y - 18), mini(S.H - 1, h.y + 19)):
			for x in range(maxi(1, h.x - 18), mini(S.W - 1, h.x + 19)):
				var d := U.hyp(x - h.x, y - h.y)
				if d < bd and S.terrain[y * S.W + x] == U.Ter.WATER and S._open_water(x, y, 1, 1) >= Sim.YARD_WATER:
					bd = d
					best = Vector2(x + 0.5, y + 0.5) * T
		_coast[p] = best
	return _coast[p]

## Flot: bazani dengizdan himoya qiladi, yetarli bo'lsa birga yurishga chiqadi, shikastlangani zavod yoniga qaytadi
func _sail(base: Vector2) -> void:
	if mode == "defend": return
	var yard := _built("shipyard")
	var ready_: Array[Ent] = []
	var strike: Array[Ent] = []
	for u in _fleet():
		if u.wave:
			if u.hp < u.max_hp * 0.35 and yard:
				u.wave = false
				var back := S.path.nearest_free(int(yard.x / T), int(yard.y / T), int(u.x / T), int(u.y / T), 8, Pathfinder.WATER)
				if back.x >= 0: S.order_move(u, back.x * T + T / 2.0, back.y * T + T / 2.0)
			else: strike.append(u)
		elif u.hp >= u.max_hp * 0.35 and u.order == "idle" and u.target == 0: ready_.append(u)
	if S.time - attacked_t < 4 and _near_water(attacked.x, attacked.y, 6):
		for u in ready_: if U.hyp(u.x - attacked.x, u.y - attacked.y) < T * 26: S.order_move(u, attacked.x, attacked.y, true)
		return
	for u in strike:
		if u.order != "idle" or u.target != 0: continue
		var t := _target(Vector2(u.x, u.y), true)
		if t == Vector2.INF or U.hyp(t.x - u.x, t.y - u.y) <= T * 2: t = _shore(foe)
		if t != Vector2.INF and U.hyp(t.x - u.x, t.y - u.y) > T * 3: S.order_move(u, t.x, t.y, true)
		else: u.wave = false
	if ready_.size() < (2 if S.time > _raid_t + 90 else 3) or S.time < _raid_t: return
	var t := _target(Vector2(ready_[0].x, ready_[0].y), true)
	if t == Vector2.INF: t = _shore(foe)
	if t == Vector2.INF: return
	_send(ready_, t)
	_raid_t = S.time + 60

## Superqurol: o'yinchining eng zich to'plamiga
func _super() -> void:
	for b in S.entities:
		if b.is_unit or b.owner != me or b.dead or not b.def.has("superweapon") or b.charge < b.def.superweapon.charge: continue
		var list: Array[Ent] = []
		for e in S.entities:
			if S.is_enemy(e.owner, me) and not e.dead and (not e.is_unit or not e.weapon.is_empty()) and _known(e): list.append(e)
		var best: Ent = null
		var bs := 0
		for c in list:
			var sc := 0
			for e in list:
				if U.hyp(e.x - c.x, e.y - c.y) < T * 3.5: sc += 1 if e.is_unit else 3
			if sc > bs:
				bs = sc
				best = c
		if best: Combat.fire_super(S, b, best.x, best.y)

func _engineers() -> void:
	for u in S.entities:
		if u.kind != "engineer" or u.owner != me or u.dead or u.order == "capture" or u.order == "enter": continue
		if smart() and tactics and not _free_point() and (_fix_bridge(u) or _drive_fixer(u)): continue
		var best: Ent = null
		var bd := 1e9
		var points := smart() and _free_point()
		for e in S.entities:
			if e.is_unit or e.dead or e.kind == "wall" or S.friends(e.owner, me): continue
			if e.def.has("hold"): continue
			# bepul nuqtalar turganda muhandis dushman bazasida behuda o'lmaydi
			if points and S.is_enemy(e.owner, me) and not e.def.has("point"): continue
			var shop: bool = e.kind == "workshop" or e.def.has("point")
			if (e.owner == 2 and not shop) or (S.is_enemy(e.owner, me) and not _known(e)): continue
			var d := U.hyp(e.x - u.x, e.y - u.y) + (2000.0 if e.kind == "turret" or e.kind == "cannon" else 0.0) - (1500.0 if shop else 0.0)
			if d < bd:
				bd = d
				best = e
		if best: S.order_enter(u, best)

## Kuzatuv minoralariga bittadan birlik yuboradi (birlik -> minora)
var _tower_t := 40.0
var guards := {}
func _towers(army: Array[Ent]) -> void:
	for id: int in guards.keys():
		var u := S.get_ent(id)
		var b := S.get_ent(guards[id])
		if u == null or u.dead or u.wave or b == null or S.friends(b.owner, me):
			guards.erase(id)
			if u and u.stance == Ent.HOLD: u.stance = Ent.HUNT
			continue
		# minora yonida: quvib ketmaydi, joyida turib egallaydi
		if smart() and u.stance == Ent.HUNT and U.hyp(u.x - b.x, u.y - b.y) < T * 2:
			u.stance = Ent.HOLD
			_use("hold")
		if u.order == "idle" and u.target == 0:
			if U.hyp(u.x - b.x, u.y - b.y) > T * 2.4: S.order_move(u, b.x, b.y + T, true)
	_tower_t -= 1
	if _tower_t > 0: return
	_tower_t = 15
	var best: Ent = null
	var who: Ent = null
	var bd := 1e9
	for b in S.entities:
		if not b.def.has("hold") or S.friends(b.owner, me) or guards.values().has(b.id): continue
		for u in army:
			if u.mode != Pathfinder.LAND or u.weapon.is_empty() or u.wave or u.retreat or u.order != "idle" or u.target or guards.has(u.id): continue
			var d := U.hyp(u.x - b.x, u.y - b.y)
			if d < bd:
				bd = d
				best = b
				who = u
	if best: guards[who.id] = best.id

func _garrison(base: Vector2) -> void:
	_gar_t -= 1
	if _gar_t > 0: return
	_gar_t = 20
	for h in S.entities:
		if h.kind != "house" or h.dead or (h.owner != 2 and h.owner != me) or h.garrison.size() >= h.gar_cap() or U.hyp(h.x - base.x, h.y - base.y) >= T * 26: continue
		var n := mini(2, h.gar_cap() - h.garrison.size())
		for u in S.entities:
			if n <= 0: break
			if u.infantry and u.owner == me and not u.dead and not u.weapon.is_empty() and not u.flag("big") and not u.wave and u.order == "idle":
				S.order_enter(u, h)
				n -= 1
		return

func _army(p: Player, army: Array[Ent], base: Vector2, gather: Vector2) -> void:
	var depot := _built("depot")
	var shop := depot if depot else _built("factory")
	var idle: Array[Ent] = []
	var ships: Array[Ent] = []
	for u in army:
		# Og'ir shikastlanganlar ta'mirga chekinadi
		if u.mode == Pathfinder.LAND:
			var s := depot if u.infantry else shop
			if not u.retreat and s and u.hp < u.max_hp * 0.3:
				u.retreat = true
				u.wave = false
				S.order_move(u, (s.tx + s.w / 2.0) * T + (randf() - 0.5) * T * 3, (s.ty + s.h + 1.5) * T)
			elif u.retreat and (u.hp >= u.max_hp * 0.9 or s == null): u.retreat = false
			if u.retreat: continue
		if guards.has(u.id) or (u.naval and _sea()): continue
		if u.wave:
			# Hujumdagi birliklarga yangi nishon
			if u.order == "idle" and u.target == 0:
				var t := _target(Vector2(u.x, u.y), u.naval)
				if t != Vector2.INF and _walled(u, t) and _breach(u): continue
				if t != Vector2.INF and U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)
				elif u.naval: u.wave = false
			continue
		# Mudofaa
		if S.time - attacked_t < 4 and u.order == "idle" and U.hyp(u.x - base.x, u.y - base.y) < T * 22: S.order_move(u, attacked.x, attacked.y, true)
		if u.naval:
			if u.order == "idle" and u.target == 0: ships.append(u)
			continue
		idle.append(u)
		if u.order == "idle" and u.target == 0 and U.hyp(u.x - gather.x, u.y - gather.y) > T * 5:
			S.order_move(u, gather.x + (randf() - 0.5) * T * 4, gather.y + (randf() - 0.5) * T * 4, true)
	if not ships.is_empty() and S.time >= next_wave - 1 and not _sea():
		var t := _target(Vector2(ships[0].x, ships[0].y), true)
		if t != Vector2.INF: _send(ships, t)
	if mode != "defend" and S.time >= next_wave and idle.size() >= wave_size:
		var d: Dictionary = DB.c.DIFFICULTY[S.players[me].level]
		_send(idle, _target(base))
		waves += 1
		wave_size = mini(int(d.waveMax), wave_size + int(d.waveGrow))
		next_wave = S.time + wave_every
		if me and foe == 0: S.alert("Duşman hujumga ötdi!")

## Hujumga uchragan yig'uvchi zavodga qochadi
func _save_miners() -> void:
	for e in S.entities:
		if e.kind == "harvester" and e.owner == me and not e.dead and S.time - e.hit_t < 1.5 and e.hs in ["goto", "mine", "seek"]:
			e.hs = "return"
			e.ore_tile = -1

## Yig'ilish joyi: dushman tomondagi yaqin tepalik (pastdagilarga ustunlik)
func _gather(base: Vector2, home: Vector2) -> Vector2:
	if _hill != Vector2.INF: return _hill
	_hill = base.lerp(home, 0.22)
	var c := Vector2i(_hill / T)
	var lab := S.path.regions(Pathfinder.LAND)
	var b := S.path.nearest_free(c.x, c.y, c.x, c.y, 8)
	if b.x < 0: return _hill
	var bs := 0.0
	for y in range(maxi(1, c.y - 8), mini(S.H - 1, c.y + 9)):
		for x in range(maxi(1, c.x - 8), mini(S.W - 1, c.x + 9)):
			var i := y * S.W + x
			if lab[i] != lab[b.y * S.W + b.x] or S.ramp[i]: continue
			var v := S.height[i] * 6.0 - U.hyp(x - c.x, y - c.y)
			if v > bs:
				bs = v
				_hill = Vector2(x + 0.5, y + 0.5) * T
	return _hill

## Tezkor guruh dushman yig'uvchilarini ovlaydi
func _raids(army: Array[Ent]) -> void:
	for id: int in raid.keys():
		var u := S.get_ent(id)
		if u == null or u.dead or S.time > raid_until or u.hp < u.max_hp * 0.4:
			raid.erase(id)
			if u and not u.dead: S.order_move(u, _hill.x, _hill.y)
			continue
		var prey: Ent = null
		var bd := T * 14.0
		for k: int in in_sight:
			var e := S.get_ent(k)
			if e == null or e.dead or e.kind != "harvester": continue
			var d := U.hyp(e.x - u.x, e.y - u.y)
			if d < bd:
				bd = d
				prey = e
		if prey and u.otarget != prey.id: S.order_attack(u, prey)
		elif prey == null and u.order == "idle" and u.target == 0:
			raid.erase(id)
	if S.time < next_raid or "raid" in off: return
	next_raid = S.time + 80
	var team: Array[Ent] = []
	for kind: String in ["scout", "heli", "ltank"]:
		for u in army:
			if team.size() < 3 and u.def.get("hull", u.kind) == kind and not u.wave and not u.retreat and u.target == 0 and not guards.has(u.id): team.append(u)
	if team.size() < 2: return
	# konlar xaritadan ma'lum: dushman bazasiga eng yaqinlari
	var home := _player_home()
	var spots: Array[Vector2] = []
	for w in S.wells: spots.append(Vector2(w % S.W + 0.5, w / S.W + 0.5) * T)
	spots.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.distance_to(home) < b.distance_to(home))
	var at: Vector2 = spots[randi() % mini(3, spots.size())]
	raid_until = S.time + 70
	raids += 1
	for u in team:
		raid[u.id] = true
		S.order_move(u, at.x, at.y, u.def.get("hull", u.kind) != "scout")

## Bazadagi bo'sh Razvedka mashinasiga ko'rilgan qo'shinga mos robot chiqadi
func _crews(army: Array[Ent], base: Vector2) -> void:
	_crew_t -= 1
	if _crew_t > 0 or "crew" in off: return
	_crew_t = 4
	var free := func(u: Ent) -> bool: return not u.wave and not u.retreat and u.target == 0 and u.order != "enter" and not raid.has(u.id) and not guards.has(u.id) and U.hyp(u.x - base.x, u.y - base.y) < T * 20
	for v in army:
		if not v.def.has("crew") or not free.call(v): continue
		if army.any(func(u: Ent) -> bool: return u.order == "enter" and u.otarget == v.id): continue
		var near := {}
		for u in army:
			if Combat.can_board(u, v) and free.call(u) and U.hyp(u.x - v.x, u.y - v.y) < T * 9: near[v.kind + "_" + u.kind] = u
		if near.is_empty(): continue
		var opts: Array[String] = []
		opts.assign(near.keys())
		S.order_enter(near[_pick(opts)], v)
		crews += 1
		return

## Qurishga joy topilmasa, bazadagi bo'sh birliklar eng yaqin o'rmonni tozalaydi
func _clear_woods(base: Vector2) -> bool:
	var list: Array[int] = []
	var c := Vector2i(base / T)
	for y in range(maxi(0, c.y - 12), mini(S.H, c.y + 13)):
		for x in range(maxi(0, c.x - 12), mini(S.W, c.x + 13)):
			if S.terrain[y * S.W + x] == U.Ter.TREE: list.append(y * S.W + x)
	if list.is_empty(): return false
	var far := func(i: int) -> float: return Vector2(i % S.W - c.x, i / S.W - c.y).length()
	list.sort_custom(func(a: int, b: int) -> bool: return far.call(a) < far.call(b))
	var ids: Array[int] = []
	for i in list.slice(0, 6): for k in S.trees_at(i): if S.tree_up(i, k): ids.append(S.tree_id(i, k))
	var n := 0
	for u in S.entities:
		if n >= 4: break
		if not u.is_unit or u.dead or u.owner != me or u.order != "idle" or u.target or u.mode != Pathfinder.LAND or u.weapon.is_empty() or u.weapon.get("airOnly", false): continue
		if U.hyp(u.x - base.x, u.y - base.y) > T * 16: continue
		for k in ids.size(): S.give(u, {type = "attack", target = ids[(k + n * 3) % ids.size()]}, k > 0)
		n += 1
	if n: _use("wood")
	return n > 0

func _use(what: String) -> void:
	used[what] = used.get(what, 0) + 1

func _can_use(what: String) -> bool:
	return smart() and tactics and not what in off

# ---------- Qo'shimcha imkoniyatlar (faqat smart) ----------
## Bo'sh robotlar bor-u, ularga mashina yo'q
func _wants_car() -> bool:
	var bots := 0
	for u in S.entities:
		if u.owner != me or not u.is_unit or u.dead: continue
		if u.def.has("crew"): return false
		if u.infantry and u.order == "idle" and not u.wave and DB.units.has("scout_" + u.kind): bots += 1
	return bots >= 4 and randf() < 0.5

## Samolyotlar: qurollangach birga uchadi; nishon — qimmat, zenitlardan uzoq obyekt. Keyin o'zlari Aerodromga qaytadi
func _air(army: Array[Ent]) -> void:
	if not _can_use("air"): return
	var ready: Array[Ent] = []
	var planes := 0
	for u in army:
		if not u.plane: continue
		planes += 1
		if u.order == "idle" and u.landed and u.ammo >= int(u.def.ammo) and u.hp > u.max_hp * 0.4: ready.append(u)
	if ready.is_empty() or ready.size() < mini(2, planes): return
	var aa: Array[Ent] = []
	for e in S.entities:
		if S.is_enemy(e.owner, me) and not e.dead and e.weapon.get("canAir", false) and _known(e): aa.append(e)
	var worth := {orbital = 1600, missile = 1600, tech = 1100, refinery = 1000, howitzer = 900, harvester = 900, hq = 800, power = 700, factory = 700, radar = 600, airfield = 700}
	var best: Ent = null
	var bs := 0.0
	for e in S.entities:
		if not S.is_enemy(e.owner, me) or e.dead or e.is_air() or e.kind == "wall" or e.def.has("point") or not _known(e): continue
		var v: float = worth.get(e.kind, 350)
		for q in aa: if U.hyp(q.x - e.x, q.y - e.y) < T * 8: v -= 250
		v -= U.hyp(e.x - ready[0].x, e.y - ready[0].y) / T * 5
		if v > bs:
			bs = v
			best = e
	if best == null: return
	for u in ready: S.give(u, {type = "amove", x = best.x, y = best.y})
	_use("air")

## Baribir yiqiladigan bino dushmanga qolmasin: qolgan qiymati qaytarib olinadi
func _sell_lost() -> void:
	if not _can_use("sell"): return
	for b in S.entities:
		if b.owner == me and not b.is_unit and not b.dead and b.built >= 1 and b.kind != "hq" and b.kind != "wall" and b.hp < b.max_hp * 0.15 and S.time - b.hit_t < 2:
			if Economy.sell(S, b) >= 0: _use("sell")

## Minoralar oldiga qisqa devor: dushman to'g'ridan-to'g'ri bostirib kelmasin. O'z yo'lagini yopmaydi
func _walls(p: Player) -> void:
	if not _can_use("wall") or _short or S.time < 300 or p.credits < 600 or p.counts.get("wall", 0) >= 30: return
	for b in S.entities:
		if b.owner != me or b.is_unit or b.dead or b.built < 1 or b.afloat or Combat.role(b.def) != "ground" or b.weapon.is_empty(): continue
		var f := Vector2.from_angle(Economy.default_face(S, me, b.x, b.y))
		var tiles: Array[Vector2i] = []
		var have := 0
		for i in range(-2, 3):
			var q := Vector2i(((Vector2(b.x, b.y) + (f * (1.7 + b.w / 2.0) + f.orthogonal() * i) * T) / T).floor())
			if tiles.has(q) or q.x < 0 or q.y < 0 or q.x >= S.W or q.y >= S.H: continue
			var o := S.get_ent(S.bld[q.y * S.W + q.x])
			if o: have += 1
			else: tiles.append(q)
		if have >= 2: continue
		var n := 0
		for q in tiles:
			if S.can_place("wall", q.x, q.y, me, true) and not _cuts(q.x, q.y, 1, 1): n += Economy.place_walls(S, me, q, q)
		if n:
			_use("wall")
			return

## Ponton: Kema zavodi qurilgach, ko'lga ko'pi bilan 3 ta minora (kemalar yo'lini to'smasdan)
func _water_spot(kind: String, base: Vector2, home: Vector2) -> Vector2i:
	var none := Vector2i(-1, -1)
	var d: Dictionary = DB.buildings[kind]
	if not _can_use("water") or not d.get("float", false) or not d.get("defense", false) or d.has("coastal") or _water == 0: return none
	var yard := _find("shipyard")
	var n := 0
	for e in S.entities: if e.owner == me and e.afloat and not e.dead: n += 1
	if n >= 3 or (yard == null and S.players[me].counts.has("factory") and S.time < skip.get("shipyard", 0)): return none
	if yard == null or (n > 0 and randf() < 0.5): return none
	var best := none
	var bd := 1e9
	var c := Vector2i(base / T)
	for y in range(maxi(0, c.y - 14), mini(S.H, c.y + 15)):
		for x in range(maxi(0, c.x - 14), mini(S.W, c.x + 15)):
			if S.terrain[y * S.W + x] != U.Ter.WATER or U.hyp(x + 0.5 - yard.x / T, y + 0.5 - yard.y / T) < 4: continue
			var v := U.hyp(x - home.x / T, y - home.y / T)
			if v >= bd or not S.can_place(kind, x, y, me, true) or S._open_water(x, y, 1, 1) < Sim.YARD_WATER: continue
			bd = v
			best = Vector2i(x, y)
	if best.x >= 0: _use("water")
	return best

## Yonida Ruda zavodi yo'q ikkinchi shtab
func _bare_hq() -> Ent:
	if not _can_use("expand"): return null
	var first: Ent = null
	for h in S.entities:
		if h.kind != "hq" or h.owner != me or h.dead or h.built < 1: continue
		if first == null:
			first = h
			continue
		if S.time < skip.get("refinery", 0): return null
		if not S.entities.any(func(e: Ent) -> bool: return e.kind == "refinery" and e.owner == me and not e.dead and U.hyp(e.x - h.x, e.y - h.y) < T * 10): return h
	return null

## Ikkinchi baza: boy bo'lganda o'z tomonidagi uzoq konga Ko'chma shtab yuboradi
func _expand(p: Player, base: Vector2, home: Vector2) -> void:
	if not _can_use("expand") or mode == "defend" or _short or S.time < 480 or p.credits < 2600 or not p.counts.has("factory"): return
	if p.counts.get("hq", 0) != 1 or _find("mcv") or p.queues.vehicle.list.has("mcv") or used.get("expand", 0) >= 2: return
	var lab := S.path.regions(Pathfinder.LAND)
	var mine := S.path.nearest_free(floori(base.x / T), floori(base.y / T), floori(base.x / T), floori(base.y / T), 6)
	if mine.x < 0: return
	var id := lab[mine.y * S.W + mine.x]
	var best := Vector2.INF
	var bs := -1e9
	for w in S.wells:
		var c := Vector2i(w % S.W, w / S.W)
		var at := (Vector2(c) + Vector2(0.5, 0.5)) * T
		if S.sides.any(func(o: int) -> bool: return o != me and not S.players[o].lost and U.hyp(S.starts[o].x - c.x, S.starts[o].y - c.y) < 15): continue
		if at.distance_to(base) < T * 14 or at.distance_to(base) > at.distance_to(home) * 0.9: continue
		if S.entities.any(func(e: Ent) -> bool: return S.is_enemy(e.owner, me) and not e.dead and _known(e) and U.hyp(e.x - at.x, e.y - at.y) < T * 9): continue
		var v := (12.0 if S.is_rich(w) else 0.0) - at.distance_to(base) / T
		if v <= bs: continue
		# konga yaqin, lekin rudadan tashqaridagi bo'sh joy
		for r in range(4, 9):
			var hit := false
			for q in 16:
				var s := c + Vector2i((Vector2.from_angle(q * TAU / 16) * r).round())
				if s.x < 1 or s.y < 1 or s.x >= S.W - 3 or s.y >= S.H - 3 or lab[(s.y + 1) * S.W + s.x + 1] != id or not S.can_place("hq", s.x, s.y, me): continue
				best = (Vector2(s) + Vector2(1.5, 1.5)) * T
				bs = v
				hit = true
				break
			if hit: break
	if best == Vector2.INF: return
	expand_at = best
	Economy.enqueue(S, me, "mcv")

## Bitta arzon birlik baza va eng uzoq o'z koni orasida patrul qiladi: hujumni oldindan ko'radi
func _patrol(army: Array[Ent], base: Vector2) -> void:
	if not _can_use("patrol") or S.time < 200: return
	var now := S.get_ent(patroller)
	if now and not now.dead and now.patrol: return
	patroller = 0
	var to := Vector2.INF
	for w in S.wells:
		var at := Vector2(w % S.W + 0.5, w / S.W + 0.5) * T
		if at.distance_to(base) < at.distance_to(_player_home()) * 0.9 and (to == Vector2.INF or at.distance_to(base) > to.distance_to(base)): to = at
	if to == Vector2.INF: return
	for kind: String in ["scout", "rifle"]:
		for u in army:
			if u.kind != kind or u.wave or u.retreat or u.order != "idle" or u.target or guards.has(u.id) or raid.has(u.id): continue
			patroller = u.id
			S.order_group([u] as Array[Ent], to.x, to.y, true, false, true)
			_use("patrol")
			return

## Buzilgan ko'prik: muhandis yonida turib tiklaydi
func _fix_bridge(u: Ent) -> bool:
	if "bridge" in off: return false
	for r in S.ruins:
		var at := Vector2(r.x, r.y)
		if at.distance_to(Vector2(u.x, u.y)) > T * 40: continue
		if at.distance_to(Vector2(u.x, u.y)) > T * (1.3 + r.tiles.size() * 0.5):
			if u.order != "idle": return true
			S.order_move(u, r.x, r.y)
			if not u.moving(): continue   # yo'l yo'q
			_use("bridge")
		return true
	return false

## Muhandis bo'sh mashinaga chiqib, qo'shin bilan yuradigan Ta'mirchi-mex bo'ladi (bittasi yetadi)
func _drive_fixer(u: Ent) -> bool:
	if "fixer" in off or _find("scout_engineer"): return false
	for v in S.entities:
		if v.is_unit and not v.wave and not raid.has(v.id) and v.id != patroller and Combat.can_board(u, v) and U.hyp(u.x - v.x, u.y - v.y) < T * 16:
			S.order_enter(u, v)
			_use("fixer")
			return true
	return false

func _smart_army(army: Array[Ent], base: Vector2, gather: Vector2) -> void:
	if not flank_wait.is_empty():
		var flank: Array[Ent] = []
		for id: int in flank_wait[0]:
			var u := S.get_ent(id)
			if u and not u.dead and not u.retreat: flank.append(u)
		var via: Vector2 = flank_wait[1]
		if not flank.is_empty(): S.order_group(flank, via.x, via.y, true)
		for u in flank:
			u.wave = true
			S.give(u, {type = "amove", x = flank_wait[2].x, y = flank_wait[2].y}, true)
		flank_wait = []
	var depot := _built("depot")
	var shop := depot if depot else _built("factory")
	var idle: Array[Ent] = []
	var ships: Array[Ent] = []
	var wave: Array[Ent] = []
	var center := Vector2.ZERO
	for u in army:
		if u.mode == Pathfinder.LAND:
			var s := depot if u.infantry else shop
			if not u.retreat and s and u.hp < u.max_hp * 0.3 and u.def.cost >= 300:
				u.retreat = true
				u.wave = false
				raid.erase(u.id)
				S.order_move(u, (s.tx + s.w / 2.0) * T + (randf() - 0.5) * T * 3, (s.ty + s.h + 1.5) * T)
			elif u.retreat and (u.hp >= u.max_hp * 0.9 or s == null): u.retreat = false
			if u.retreat: continue
		if guards.has(u.id) or raid.has(u.id) or u.plane or u.id == patroller: continue
		if u.naval and _sea(): continue
		if u.naval:
			if u.wave:
				if u.order == "idle" and u.target == 0:
					var t := _target(Vector2(u.x, u.y), true)
					if t != Vector2.INF and U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)
					else: u.wave = false
			elif u.order == "idle" and u.target == 0: ships.append(u)
			continue
		if u.wave:
			wave.append(u)
			center += Vector2(u.x, u.y)
			continue
		# faqat o'z hududi: kichik xaritada dushman bazasigacha quvib ketmaydi
		if S.time - attacked_t < 4 and u.target == 0 and attacked.distance_to(base) < minf(T * 20.0, base.distance_to(_player_home()) * 0.45) and U.hyp(u.x - base.x, u.y - base.y) < T * 24: S.order_move(u, attacked.x, attacked.y, true)
		idle.append(u)
		if u.order == "idle" and u.target == 0 and U.hyp(u.x - gather.x, u.y - gather.y) > T * 5:
			S.order_move(u, gather.x + (randf() - 0.5) * T * 4, gather.y + (randf() - 0.5) * T * 4, true)
	if not wave.is_empty(): _lead(wave, center / wave.size(), gather)
	if not ships.is_empty() and S.time >= next_wave - 1 and not _sea():
		var t := _target(Vector2(ships[0].x, ships[0].y), true)
		if t != Vector2.INF: _send(ships, t)
	if mode == "defend" or S.time < next_wave or idle.size() < wave_size: return
	# Ko'rilgan qo'shindan ancha kuchsiz bo'lsa, to'plana turadi (2 daqiqadan ortiq kutmaydi)
	var mine := 0.0
	for u in idle: mine += _worth(u)
	var theirs := 0.0
	for k: String in enemy: theirs += enemy[k] * DB.units[k].cost
	if not "wait" in off and mine < theirs * 0.8 and S.time < next_wave + 120: return
	var d: Dictionary = DB.c.DIFFICULTY[S.players[me].level]
	var t := _target(base)
	var main := idle
	if idle.size() >= 14 and not "flank" in off:
		# ikkinchi guruh yondan aylanib boradi
		var fast := idle.duplicate()
		fast.sort_custom(func(a: Ent, b: Ent) -> bool: return a.speed > b.speed)
		var flank: Array[Ent] = []
		flank.assign(fast.slice(0, idle.size() / 3))
		main = idle.filter(func(u: Ent) -> bool: return not flank.has(u))
		var dir := (t - gather).normalized()
		var via := t - dir * T * 7 + dir.orthogonal() * T * 11 * (1 if randf() < 0.5 else -1)
		via = via.clamp(Vector2(T, T) * 2, Vector2(S.W - 2, S.H - 2) * T)
		flanks += 1
		# yo'l hisobi bitta qadamga to'planmasin
		flank_wait = [flank.map(func(u: Ent) -> int: return u.id), via, t]
	for u in main: u.wave = true
	S.order_group(main, t.x, t.y, true)
	waves += 1
	wave_size = mini(int(d.waveMax), wave_size + int(d.waveGrow))
	next_wave = S.time + wave_every
	if me and foe == 0: S.alert("Duşman hujumga ötdi!")

## Yo'li devor bilan to'silgan birlik eng yaqin devorni buzadi (quroli devorga ta'sir qilsa)
func _breach(u: Ent) -> bool:
	if u.naval or u.is_air() or u.weapon.is_empty() or DB.c.WARHEAD[u.weapon.warhead].get("wall", 0) <= 0: return false
	var best: Ent = null
	var bd := T * 6.0
	for e in S.entities:
		if e.kind != "wall" or not S.is_enemy(e.owner, me) or e.dead or not Combat.can_hit(u.weapon, e): continue
		var d := U.hyp(e.x - u.x, e.y - u.y)
		if d < bd:
			bd = d
			best = e
	if best: S.order_attack(u, best)
	return best != null

## Nishonga yerdan yo'l bormi (devor o'rab olgan bazaga yo'q)
func _walled(u: Ent, t: Vector2) -> bool:
	if u.mode != Pathfinder.LAND: return false
	var lab := S.path.regions(Pathfinder.LAND)
	var mine := lab[S.tile_of(u.x, u.y)]
	var c := S.tile_of(t.x, t.y)
	for y in range(maxi(0, c / S.W - 3), mini(S.H, c / S.W + 4)):
		for x in range(maxi(0, c % S.W - 3), mini(S.W, c % S.W + 4)):
			if lab[y * S.W + x] == mine: return false
	return true

## Hujumdagi qo'shin: yangi nishon yoki yutqazayotganda chekinish
func _lead(wave: Array[Ent], center: Vector2, gather: Vector2) -> void:
	var mine := 0.0
	for u in wave: if U.hyp(u.x - center.x, u.y - center.y) < T * 12: mine += _worth(u)
	var theirs := 0.0
	for e in S.entities:
		if not S.is_enemy(e.owner, me) or e.dead or e.weapon.is_empty() or not _known(e): continue
		if U.hyp(e.x - center.x, e.y - center.y) < T * 9: theirs += _worth(e)
	if not "fall" in off and theirs > mine * 2.0 and U.hyp(center.x - gather.x, center.y - gather.y) > T * 12:
		fallbacks += 1
		for u in wave:
			u.wave = false
			S.give(u, {type = "move", x = gather.x + (randf() - 0.5) * T * 4, y = gather.y + (randf() - 0.5) * T * 4})
		next_wave = maxf(next_wave, S.time + 30)
		return
	var free: Array[Ent] = []
	for u in wave: if u.order == "idle" and u.target == 0 and u.queue.is_empty(): free.append(u)
	if free.is_empty(): return
	var t := _target(center)
	for u in free:
		if _walled(u, t) and _breach(u): continue
		if U.hyp(t.x - u.x, t.y - u.y) > T * 2: S.order_move(u, t.x, t.y, true)

func _send(list: Array[Ent], t: Vector2) -> void:
	for u in list:
		u.wave = true
		S.order_move(u, t.x, t.y, true)

func _built(kind: String) -> Ent:
	for e in S.entities:
		if e.kind == kind and e.owner == me and not e.dead and e.built >= 1: return e
	return null
