class_name Campaign
## Kampaniya: missiyalarni joylash, vazifalarni tekshirish, progress.
## Missiyalar matni va joylashuvi data/campaign.json da.

const T := U.TILE
const STARS := {easy = 1, normal = 2, hard = 3}
static var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/campaign.json"))

static func get_mission(id: String) -> Dictionary:
	for m: Dictionary in data.MISSIONS: if m.id == id: return m
	return {}

static func chapter_missions(ch: String) -> Array:
	return data.MISSIONS.filter(func(m: Dictionary) -> bool: return m.chapter == ch)

static func faction_of(m: Dictionary) -> int:
	return int(m.faction)

# ---------- Joylashtirish ----------
static func _place_near(S: Sim, owner: int, kind: String, cx: int, cy: int) -> Ent:
	for r in 10:
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if maxi(absi(dx), absi(dy)) == r and S.can_place(kind, cx + dx, cy + dy): return S.create_building(owner, kind, cx + dx, cy + dy)
	return null

static func _add_units(S: Sim, owner: int, list: Array, cx: int, cy: int) -> void:
	var k := 0
	for q: Array in list:
		var d: Dictionary = DB.units[q[0]]
		var mode := Pathfinder.AIR if d.get("air", false) else Pathfinder.WATER if d.get("naval", false) else Pathfinder.LAND
		for i in int(q[1]):
			var ang := k * 2.4
			var rad := 2 + sqrt(k) * 1.1
			var p := S.path.nearest_free(U.jround(cx + cos(ang) * rad), U.jround(cy + sin(ang) * rad), cx, cy, 6, mode)
			if p.x >= 0: S.create_unit(owner, q[0], p.x * T + T / 2.0, p.y * T + T / 2.0)
			k += 1

static func setup(S: Sim, m: Dictionary) -> void:
	for owner in 2:
		var side: Dictionary = m.player if owner == 0 else m.enemy
		var st := S.starts[owner]
		var sx := 1 if S.W / 2.0 >= st.x else -1
		var sy := 1 if S.H / 2.0 >= st.y else -1
		for q: Array in side.base:
			var b := _place_near(S, owner, q[0], st.x - 1 + int(q[1]) * sx, st.y - 1 + int(q[2]) * sy)
			if b == null: continue
			if q.size() > 3: b.tag = q[3]
			if q.size() > 4: b.hp = b.max_hp * q[4]
			if q[0] == "refinery": _add_units(S, owner, [["harvester", 1]], b.tx + 1, b.ty + 3 * sy)
		var off := 0 if side.base.is_empty() else 4
		_add_units(S, owner, side.units, st.x + off * sx, st.y + off * sy)
		S.players[owner].credits = side.credits
	var e: Dictionary = m.enemy
	S.ai.mode = e.ai
	if e.has("firstWave"): S.ai.next_wave = e.firstWave
	if e.has("waveEvery"): S.ai.wave_every = e.waveEvery
	if e.has("waveSize"): S.ai.wave_size = int(e.waveSize)
	S.mission = {id = m.id, done = m.objectives.map(func(_o: Dictionary) -> bool: return false), failed = ""}
	if m.has("stages"): S.mission.merge({stage = 0, since = 0.0, fired = {}, choice = {}})
	if m.has("carry"): S.mission.sent = int(progress().get("sent", {}).get(m.carry, 0))

# ---------- Vazifalar ----------
static func _tagged(S: Sim, tag: String) -> Ent:
	if tag == "": return null
	for e in S.entities: if e.tag == tag and not e.dead: return e
	return null

## Tayyorlangan birliklar: robotli mashina asl mashina sifatida ham sanaladi (robotning o'zini _count garnizondan sanaydi)
static func _trained(S: Sim, kind: String) -> int:
	var n := _count(S, 0, kind)
	for e in S.entities:
		if e.is_unit and e.owner == 0 and not e.dead and e.def.has("pilot") and e.def.hull == kind: n += 1
	return n

static func _count(S: Sim, owner: int, kind: String, built := false) -> int:
	var n := 0
	for e in S.entities:
		if e.dead: continue
		if e.owner == owner and e.kind == kind and (not built or e.built >= 1): n += 1
		for g in e.garrison: if g.owner == owner and g.kind == kind: n += 1
	return n

## done, fail, hold (hozircha buzilmagan shart, g'alabaga xalaqit bermaydi) yoki bo'sh
static func _state(S: Sim, o: Dictionary) -> String:
	match o.type:
		"build": return "done" if _count(S, 0, o.kind, true) else ""
		"destroyAll": return "" if S._alive(1) else "done"
		"destroyKind": return "" if _count(S, 1, o.kind) else "done"
		"destroyTag": return "" if _tagged(S, o.tag) else "done"
		"survive": return "done" if _clock(S) >= o.time else ""
		"deadline": return "fail" if _clock(S) >= o.time else "hold"
		"fix":   # shu turdagi binolar butun (kamida n ta)
			var n := 0
			for e in S.entities:
				if e.dead or e.owner != 0 or e.kind != o.kind: continue
				if e.built < 1 or e.hp < e.max_hp * 0.99: return ""
				n += 1
			return "done" if n >= o.n else ""
		"army": return "done" if fighters(S) >= o.n else ""
		"reach": return "done" if _clock(S) >= o.get("wait", 0) and fighters(S, S.starts[1], o.r) >= o.n else ""   # shuncha birlik dushman boshlagan joyga yetdi
		"noLoss": return "fail" if S.players[0].stats.buildings_lost else "hold"
		"protect":
			var b := _tagged(S, o.tag)
			return "hold" if b and b.owner == 0 else "fail"
		"capture":
			var b := _tagged(S, o.tag)
			return "fail" if b == null else "done" if b.owner == 0 else ""
		"harvest": return "done" if S.players[0].stats.harvested >= o.amount else ""
		"train": return "done" if _trained(S, o.kind) >= o.n else ""
	return ""

## Bosqich boshlanganidan beri o'tgan vaqt (bosqichsiz missiyada butun vaqt)
static func _clock(S: Sim) -> float:
	return S.time - S.mission.get("since", 0.0)

## Jangovar birliklar soni; at berilsa, shu katakdan r katak ichidagilari
static func fighters(S: Sim, at := Vector2i(-1, -1), r := 0.0) -> int:
	var n := 0
	for e in S.entities:
		if e.is_unit and e.owner == 0 and not e.dead and not e.weapon.is_empty() and (at.x < 0 or U.hyp(e.x / T - at.x, e.y / T - at.y) <= r): n += 1
	return n

# ---------- Bosqichlar va voqealar ----------
# Missiyada `stages` bo'lsa, vazifalar bosqichma-bosqich ochiladi: vazifaning `stage` i — bosqich raqami, `always` — hamma bosqichda, `optional` — majburiy emas.
# Bosqich: {theme, events}. Voqea: at — bosqich boshidan soniya, every va n — takrori; amallari `_act` da.
static func _stages(S: Sim, m: Dictionary) -> void:
	var st: Dictionary = m.stages[S.mission.stage]
	var now := _clock(S)
	for i in st.events.size():
		var ev: Dictionary = st.events[i]
		var n: int = S.mission.fired.get(i, 0)
		if n >= int(ev.get("n", 1)) or now < ev.at + n * ev.get("every", 0.0): continue
		S.mission.fired[i] = n + 1
		_act(S, ev, n)

static func _act(S: Sim, ev: Dictionary, n := 0) -> void:
	for q: Array in ev.get("say", []): S.events.append({type = "say", who = q[0], text = q[1]})
	if ev.has("units"):
		var b := _tagged(S, ev.get("near", ""))
		_add_units(S, 0, ev.units, b.tx + 1 if b else S.starts[0].x, b.ty + b.h + 1 if b else S.starts[0].y)
	if ev.has("heal"):
		var b := _tagged(S, ev.heal)
		if b: b.hp = b.max_hp
	if ev.has("attack"): _raid(S, ev.attack, n)
	if ev.has("shell"): _shell(S, ev.shell)
	if ev.has("choice"): S.mission.choice = ev.choice

## Hujum guruhi dushman lageridan chiqib, bazaga yuradi. Soni qiyinlikka va takroriga qarab o'sadi
static func _raid(S: Sim, list: Array, n: int) -> void:
	var k: float = {easy = 0.7, normal = 1.0, hard = 1.4}[S.difficulty]
	var from := S.next_id
	_add_units(S, 1, list.map(func(q: Array) -> Array: return [q[0], maxi(1, U.jround(q[1] * k * (1 + n * 0.2)))]), S.starts[1].x, S.starts[1].y)
	var band: Array[Ent] = []
	for e in S.entities: if e.id >= from and e.owner == 1: band.append(e)
	S.order_group(band, S.starts[0].x * T, S.starts[0].y * T, true)
	S.alert("Duşman hujumga ötdi!")

## Artilleriya zarbasi: tasodifiy binoga, joyi oldindan ko'rinadi
static func _shell(S: Sim, q: Dictionary) -> void:
	var l := S.entities.filter(func(e: Ent) -> bool: return e.owner == 0 and not e.is_unit and not e.dead and e.kind != "wall")
	if l.is_empty(): return
	var b: Ent = l[randi() % l.size()]
	S.strikes.append({kind = "shell", x = b.x, y = b.y, t = 0.0, delay = q.delay, dmg = q.dmg, radius = 1.6, owner = 1, done = false})
	S.alert("Artilleriya nişonga oldi: " + b.def.name, b.x, b.y)

## O'yinchi tanlovi (S.mission.choice dagi i-variant)
static func choose(S: Sim, i: int) -> void:
	var c: Dictionary = S.mission.get("choice", {})
	if c.is_empty(): return
	S.mission.choice = {}
	_act(S, c.options[i])

## Joriy bosqich vazifasimi
static func _live(S: Sim, o: Dictionary) -> bool:
	return not S.mission.has("stage") or o.get("always", false) or int(o.get("stage", 0)) == S.mission.stage

## Bosqich tugadi: keyingisi boshlanadi (true) yoki hammasi bajarilgan (false)
static func _advance(S: Sim, m: Dictionary) -> bool:
	if not m.has("stages") or S.mission.stage + 1 >= m.stages.size(): return false
	S.mission.merge({stage = S.mission.stage + 1, since = S.time, fired = {}, choice = {}}, true)
	S.theme = m.stages[S.mission.stage].get("theme", S.theme)
	return true

## Har soniyada: "win", "loss" yoki ""
static func check(S: Sim) -> String:
	var m := get_mission(S.mission.id)
	if m.is_empty(): return ""
	if m.has("stages"): _stages(S, m)
	var all := true
	for i in m.objectives.size():
		if S.mission.done[i]: continue
		var o: Dictionary = m.objectives[i]
		if not _live(S, o): continue
		if o.get("optional", false):
			if _state(S, o) == "done": S.mission.done[i] = true
			continue
		match _state(S, o):
			"fail": S.mission.failed = o.text
			"hold": pass
			"done":
				S.mission.done[i] = true
				S.notify("ready", o.get("arrive", "Vazifa bajarildi: " + o.text), "goal")
				if o.has("reinforce"):
					# oldingi missiyadan jo'natilgan birliklar qancha ko'p bo'lsa, yordam ham shuncha katta
					var more := clampi((int(S.mission.get("sent", 0)) - 6) / 3, 0, 6)
					_add_units(S, 0, o.reinforce + ([["ltank", more]] if more else []), S.starts[0].x, S.starts[0].y)
			_: all = false
		# O'quv missiyasida bir tekshiruvda faqat joriy vazifa ko'riladi
		if m.get("seq", false):
			all = all and i == m.objectives.size() - 1
			break
	if S.mission.failed != "": return "loss"
	if all and _advance(S, m): return ""
	if all:
		for i in m.objectives.size():
			if not m.objectives[i].get("optional", false) or _state(S, m.objectives[i]) == "hold": S.mission.done[i] = true
		return "win"
	if m.lose == "units":
		for e in S.entities: if e.is_unit and e.owner == 0 and not e.dead: return ""
		S.mission.failed = "Zarba guruhi yöq qilindi"
		return "loss"
	if S._alive(0): return ""
	S.mission.failed = "Bazangiz vayron qilindi"
	return "loss"

## Vazifalar paneli: [{text, state: done | fail | "", hint}]
static func hud(S: Sim) -> Array[Dictionary]:
	var m := get_mission(S.mission.id)
	var out: Array[Dictionary] = []
	for i in m.objectives.size():
		var o: Dictionary = m.objectives[i]
		var done: bool = S.mission.done[i]
		if not _live(S, o): continue
		var t: String = o.text
		if not done:
			match o.type:
				"survive", "deadline": t += " · " + U.fmt_time(maxf(0, o.time - _clock(S)))
				"army": t += " · %d/%d" % [mini(int(o.n), fighters(S)), o.n]
				"reach": t += " · %d/%d" % [mini(int(o.n), fighters(S, S.starts[1], o.r)), o.n]
				"harvest": t += " · $%d" % S.players[0].stats.harvested
				"destroyKind": t += " · %d ta qoldi" % _count(S, 1, o.kind)
				"train": t += " · %d/%d" % [mini(int(o.n), _trained(S, o.kind)), o.n]
		var cur: bool = m.get("seq", false) and not done
		var opt: bool = o.get("optional", false)
		if opt: t = "Qöşimça: " + t
		var lost: bool = S.mission.failed == o.text or opt and not done and _state(S, o) == "fail"
		out.append({text = t, state = "done" if done else "fail" if lost else "", hint = o.get("hint", "") if cur or S.mission.has("stage") and not done else ""})
		if cur: break   # keyingi vazifalar yashirin
	return out

# ---------- Progress ----------
static func progress() -> Dictionary:
	var p: Variant = Store.read("campaign")
	return p if p is Dictionary and p.has("stars") else {stars = {}, best = {}}

static func stars_for(id: String, difficulty: String) -> int:
	return 3 if get_mission(id).chapter == "oquv" else STARS[difficulty]

static func record(S: Sim) -> void:
	if S.over != "win": return
	var p := progress()
	var id: String = S.mission.id
	p.stars[id] = maxi(p.stars.get(id, 0), stars_for(id, S.difficulty))
	p.best[id] = mini(p.best.get(id, 1 << 30), int(S.time))
	if get_mission(id).has("stages"): p.get_or_add("sent", {})[id] = fighters(S)
	Store.write("campaign", p)

static func unlocked(id: String, p := progress()) -> bool:
	var list := chapter_missions(get_mission(id).chapter)
	var i := list.find(get_mission(id))
	while i > 0:
		i -= 1
		if p.stars.has(list[i].id): return true
		if not list[i].get("side", false): return false   # `side`: qo'shimcha missiya, keyingisini to'smaydi
	return true

static func next(id: String) -> Dictionary:
	var m := get_mission(id)
	var list := chapter_missions(m.chapter)
	var i := list.find(m) + 1
	if i < list.size(): return list[i]
	return chapter_missions("ittifoq")[0] if m.chapter == "oquv" else {}
