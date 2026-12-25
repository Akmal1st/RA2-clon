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

# ---------- Vazifalar ----------
static func _tagged(S: Sim, tag: String) -> Ent:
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
		"survive": return "done" if S.time >= o.time else ""
		"deadline": return "fail" if S.time >= o.time else "hold"
		"protect":
			var b := _tagged(S, o.tag)
			return "hold" if b and b.owner == 0 else "fail"
		"capture":
			var b := _tagged(S, o.tag)
			return "fail" if b == null else "done" if b.owner == 0 else ""
		"harvest": return "done" if S.players[0].stats.harvested >= o.amount else ""
		"train": return "done" if _trained(S, o.kind) >= o.n else ""
	return ""

## Har soniyada: "win", "loss" yoki ""
static func check(S: Sim) -> String:
	var m := get_mission(S.mission.id)
	if m.is_empty(): return ""
	var all := true
	for i in m.objectives.size():
		if S.mission.done[i]: continue
		var o: Dictionary = m.objectives[i]
		match _state(S, o):
			"fail": S.mission.failed = o.text
			"hold": pass
			"done":
				S.mission.done[i] = true
				S.notify("ready", o.get("arrive", "Vazifa bajarildi: " + o.text), "goal")
				if o.has("reinforce"): _add_units(S, 0, o.reinforce, S.starts[0].x, S.starts[0].y)
			_: all = false
		# O'quv missiyasida bir tekshiruvda faqat joriy vazifa ko'riladi
		if m.get("seq", false):
			all = all and i == m.objectives.size() - 1
			break
	if S.mission.failed != "": return "loss"
	if all:
		S.mission.done.fill(true)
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
		var t: String = o.text
		if not done:
			match o.type:
				"survive", "deadline": t += " · " + U.fmt_time(maxf(0, o.time - S.time))
				"harvest": t += " · $%d" % S.players[0].stats.harvested
				"destroyKind": t += " · %d ta qoldi" % _count(S, 1, o.kind)
				"train": t += " · %d/%d" % [mini(int(o.n), _trained(S, o.kind)), o.n]
		var cur: bool = m.get("seq", false) and not done
		out.append({text = t, state = "done" if done else "fail" if S.mission.failed == o.text else "", hint = o.get("hint", "") if cur else ""})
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
	Store.write("campaign", p)

static func unlocked(id: String, p := progress()) -> bool:
	var list := chapter_missions(get_mission(id).chapter)
	var i := list.find(get_mission(id))
	return i == 0 or p.stars.has(list[i - 1].id)

static func next(id: String) -> Dictionary:
	var m := get_mission(id)
	var list := chapter_missions(m.chapter)
	var i := list.find(m) + 1
	if i < list.size(): return list[i]
	return chapter_missions("ittifoq")[0] if m.chapter == "oquv" else {}
