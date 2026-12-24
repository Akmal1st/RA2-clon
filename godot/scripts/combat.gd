class_name Combat
## Jang, maxsus mexanikalar, samolyotlar, garnizon, superqurollar (js/entities.js)

const T := U.TILE

static func can_hit(w: Dictionary, e: Ent) -> bool:
	if e.is_air(): return w.get("canAir", false)
	if w.get("airOnly", false): return false
	if w.get("torpedo", false): return e.naval if e.is_unit else e.coast
	return true

## Nuqtadan obyektgacha masofa (bino uchun chetigacha)
static func dist_pt(x: float, y: float, e: Ent) -> float:
	if not e.is_unit:
		return U.hyp(x - clampf(x, e.tx * T, (e.tx + e.w) * T), y - clampf(y, e.ty * T, (e.ty + e.h) * T))
	return maxf(0, U.hyp(x - e.x, y - e.y) - e.radius * 0.5)

static func dist_to(u: Ent, e: Ent) -> float:
	return dist_pt(u.x, u.y, e)

## Portlash hisobi: bino chetigacha yoki birlik markazigacha
static func _blast_dist(x: float, y: float, e: Ent) -> float:
	return U.hyp(x - e.x, y - e.y) if e.is_unit else dist_pt(x, y, e)

static func find_enemy(S: Sim, src: Ent, range_tiles: float, units_first: bool, w: Dictionary, strict := false) -> Ent:
	var best: Ent = null
	var bd := 1e9
	# strict: aniq otish masofasi (tepadan uzoqroq), aks holda ko'rish doirasi
	var r := (range_tiles + (Sim.HIGH_RANGE if strict else 0.0)) * T
	var reach := r + 100
	var min_r: float = w.get("minRange", 0.0) * T if not src.is_unit else 0.0
	for e in S.entities:
		if e.owner == src.owner or e.owner == 2 or src.owner == 2 or e.dead: continue
		if absf(e.x - src.x) > reach or absf(e.y - src.y) > reach or e.kind == "wall" or e.def.has("hold"): continue
		if not w.is_empty() and not can_hit(w, e): continue
		var d := dist_to(src, e)
		if strict and not _in_range(S, src, e, w, d): continue
		if not S.spots(src.owner, e): continue
		if d > r or d < min_r: continue
		if not e.is_unit: d += 2000.0 if units_first else 120.0
		elif e.kind == "harvester": d += 40
		if d < bd:
			bd = d
			best = e
	return best

static func _in_range(S: Sim, src: Ent, t: Ent, w: Dictionary, d := -1.0) -> bool:
	if d < 0: d = dist_to(src, t)
	return d >= w.get("minRange", 0.0) * T and (d <= w.range * T or (d <= (w.range + Sim.HIGH_RANGE) * T and S.above(src, t)))

static func _aim_and_fire(S: Sim, u: Ent, t: Ent, dt: float) -> void:
	var w := u.weapon
	var ang := atan2(t.y - u.y, t.x - u.x)
	if u.has_turret:
		u.tdir = U.turn(u.tdir, ang, (4.5 if u.is_unit else 3.5) * dt)
		# to'xtab otayotgan tank old zirhini sekin dushmanga buradi
		if u.is_unit and u.mode == Pathfinder.LAND and not u.moving(): u.dir = U.turn(u.dir, ang, 1.2 * dt)
	elif u.infantry: u.dir = ang
	else:
		u.dir = U.turn(u.dir, ang, 4 * dt)
		u.tdir = u.dir
	if u.cool > 0: return
	if not u.infantry and absf(U.ang_diff(u.tdir, ang)) >= 0.15: return
	u.cool = w.rate * (0.9 + randf() * 0.2)
	fire(S, u, t, w)
	if w.has("salvo"):
		u.shots += 1
		if u.shots >= w.salvo:
			u.shots = 0
			u.cool = w.reload

static func _rammable(e: Ent) -> bool:
	return e.is_unit and e.mode == Pathfinder.LAND and not e.infantry

static func _engage(S: Sim, u: Ent, t: Ent, dt: float) -> void:
	var w := u.weapon
	u.pace = 0   # jangda har kim o'z tezligida
	var dist := dist_to(u, t)
	var in_range := _in_range(S, u, t, w, dist)
	# Qo'chqor: taran tayyor bo'lsa, texnikaga urilguncha yaqinlashadi
	if u.def.has("ram") and _rammable(t) and S.time >= u.ram_t and dist > 4:
		if in_range: _aim_and_fire(S, u, t, dt)
		u.repath_t -= dt
		if u.repath_t <= 0 or not u.moving():
			u.repath_t = 0.5
			S.set_path(u, t.x, t.y)
		S.move_along(u, dt)
		return
	if in_range:
		u.clear_path()
		_aim_and_fire(S, u, t, dt)
		return
	u.repath_t -= dt
	if u.repath_t <= 0 or not u.moving():
		u.repath_t = 0.9 + randf() * 0.5
		if dist < w.get("minRange", 0.0) * T:
			var a := atan2(u.y - t.y, u.x - t.x)
			S.set_path(u, u.x + cos(a) * T * 3, u.y + sin(a) * T * 3)
		else: S.set_path(u, t.x, t.y)
	S.move_along(u, dt)

static func fire(S: Sim, src: Ent, t: Ent, w: Dictionary, from := Vector2.INF) -> void:
	var ang := src.tdir if src.has_turret or not src.is_unit else src.dir
	var r := src.radius + 2 if src.is_unit else 12.0
	var p := Vector2(src.x, src.y) if from == Vector2.INF else from
	var mx := p.x + cos(ang) * r
	var my := p.y + sin(ang) * r
	var dmg: float = w.dmg * (1 + 0.25 * src.rank())
	var mz := src.alt() - 2 if src.is_air() else 10.0 if src.is_unit else 14.0
	var tz := t.alt() if t.is_air() else 6.0
	src.fired_t = S.time
	if src.def.has("ammo"): src.ammo = maxi(0, src.ammo - 1)
	S.fx("flash", mx, my, 0.08, 4 if w.proj == "bullet" else 7, mz)
	match w.proj:
		"rail":
			var a := atan2(t.y - my, t.x - mx)
			var l: float = w.range * T + T
			var ex := mx + cos(a) * l
			var ey := my + sin(a) * l
			S.fx("beam", mx, my, 0.5, 0, mz).merge({x2 = ex, y2 = ey, z2 = 6.0, team = src.owner, wide = true})
			for e in S.entities:
				if e.dead or not S.is_enemy(e.owner, src.owner) or e.is_air() or (e != t and not S.seen_by(src.owner, e)): continue
				var k := clampf(((e.x - mx) * (ex - mx) + (e.y - my) * (ey - my)) / (l * l), 0, 1)
				var px := mx + (ex - mx) * k
				var py := my + (ey - my) * k
				if e == t or (U.hyp(e.x - px, e.y - py) < e.radius + 6 if e.is_unit else dist_pt(px, py, e) < 4):
					damage(S, e, dmg, w.warhead, src)
					S.fx("spark", e.x, e.y, 0.3, 0, 6)
			S.sound("laser", src.x, src.y)
		"cryo":
			S.fx("beam", mx, my, 0.25, 0, mz).merge({x2 = t.x, y2 = t.y, z2 = tz, col = Color("bfefff")})
			if t.is_unit and not t.is_air():
				var was := t.slow_k if t.slow_t > S.time else 0.0
				t.slow_t = maxf(t.slow_t, S.time + 1)
				t.slow_k = maxf(w.slow, was)
				t.cryo_acc = t.cryo_acc + S.time - t.cryo_last if S.time - t.cryo_last < w.rate * 2 else 0.0
				t.cryo_last = S.time
				if t.cryo_acc >= w.freeze.after:
					t.cryo_acc = 0
					t.frozen_t = S.time + w.freeze.dur
					S.fx("bubble", t.x, t.y, w.freeze.dur, t.radius + 4)
			damage(S, t, dmg, w.warhead, src)
			S.sound("laser", src.x, src.y)
		"beam":
			S.fx("beam", mx, my, 0.35, 0, mz).merge({x2 = t.x, y2 = t.y, z2 = tz, team = src.owner})
			S.fx("spark", t.x, t.y, 0.3, 0, 6)
			damage(S, t, dmg, w.warhead, src)
			S.sound("laser", src.x, src.y)
		"flame":
			S.fx("flame", mx, my, 0.35).merge({x2 = t.x, y2 = t.y})
			damage(S, t, dmg, w.warhead, src)
			for e in S.entities:
				if e.dead or e == t or not S.is_enemy(e.owner, src.owner) or e.is_air() or not S.seen_by(src.owner, e): continue
				var dd := U.hyp(e.x - t.x, e.y - t.y) if e.is_unit else dist_to(t, e)
				if dd < w.splash * T: damage(S, e, dmg * 0.5, w.warhead, src)
			if randf() < 0.3: S.fx("smoke", t.x, t.y, 1, 4, 8)
			S.sound("flame", src.x, src.y)
		"bullet":
			for k in int(w.get("burst", 1)):
				if t.dead: break
				var jx := (randf() - 0.5) * 8
				var jy := (randf() - 0.5) * 8
				var o := (randf() - 0.5) * 12 if k else 0.0
				S.fx("tracer", mx + o, my + o, 0.07, 0, mz).merge({x2 = t.x + jx, y2 = t.y + jy, z2 = tz})
				S.fx("spark", t.x + jx, t.y + jy, 0.15, 0, tz)
				if w.has("mark"): t.mark_t = S.time + w.mark
				damage(S, t, dmg, w.warhead, src)
			S.sound("mg", src.x, src.y)
		_:
			var twin: bool = w.get("twin", false)
			for k in 2 if twin else 1:
				var off := 0.0 if not twin else 4.0 if k else -4.0
				var sx := mx - sin(ang) * off
				var sy := my + cos(ang) * off
				var spread := T * 0.6 if w.proj == "arty" else T * 0.3 if w.proj == "grenade" else 6.0
				var tx := t.x + (randf() - 0.5) * spread
				var ty := t.y + (randf() - 0.5) * spread
				S.projectiles.append({kind = w.proj, x = sx, y = sy, sx = sx, sy = sy, tx = tx, ty = ty, tid = t.id, t = 0.0,
					dur = maxf(0.08, U.hyp(tx - mx, ty - my) / w.speed), dmg = dmg, warhead = w.warhead, splash = w.get("splash", 0.0),
					owner = src.owner, src = src.id, z0 = mz, z1 = tz})
			S.sound({rocket = "rocket", arty = "arty", grenade = "click"}.get(w.proj, "shell"), src.x, src.y)

static func update_projectiles(S: Sim, dt: float) -> void:
	var any := false
	for p in S.projectiles:
		p.t += dt
		var t := S.get_ent(p.tid)
		if p.kind == "rocket" and t and not t.dead:
			p.tx = t.x
			p.ty = t.y
		var k := clampf(p.t / p.dur, 0, 1)
		if p.kind == "rocket" and randf() < 0.6: S.fx("smoke", p.x, p.y, 0.5, 3, 8)
		p.x = lerpf(p.sx, p.tx, k)
		p.y = lerpf(p.sy, p.ty, k)
		if k < 1: continue
		any = true
		var src := S.get_ent(p.src)
		var from := Vector2(src.x, src.y) if src else Vector2(p.sx, p.sy)
		if t and not t.dead and (S.is_enemy(t.owner, p.owner) or t.kind == "bridge"):
			if _blast_dist(p.x, p.y, t) < (t.radius + 10 if t.is_unit else 10.0): damage(S, t, p.dmg, p.warhead, src, p.owner, from)
		if p.splash > 0:
			var r: float = p.splash * T
			for e in S.entities:
				if e.dead or not S.is_enemy(e.owner, p.owner) or e.id == p.tid or e.is_air(): continue
				var d := _blast_dist(p.x, p.y, e)
				if d < r and S.seen_by(p.owner, e): damage(S, e, p.dmg * (1 - d / r * 0.6), p.warhead, src, p.owner, from)
		var big: bool = p.kind == "arty" or p.kind == "grenade" or p.kind == "bomb"
		S.fx("exp", p.x, p.y, 0.6 if big else 0.35, 22 if p.kind == "arty" else 15 if big else 11, p.z1 if p.z1 > 20 else 0.0)
		if big: S.sound("boom", p.x, p.y)
	if any: S.projectiles = S.projectiles.filter(func(p: Dictionary) -> bool: return p.t < p.dur)

## Kuch maydoni generatori yaqinidagi o'z binolariga kamroq zarar
static func _field_mult(S: Sim, b: Ent) -> float:
	if S.players[b.owner].low_power or not S.players[b.owner].counts.has("forcegen"): return 1
	for g in S.entities:
		if g.kind == "forcegen" and not g.dead and g.owner == b.owner and g.built >= 1 and U.hyp(g.x - b.x, g.y - b.y) <= g.def.field.radius * T: return g.def.field.mult
	return 1

## Yerdagi texnikaga yondan (60–120°) va orqadan urilganda. Tepadan tushadigan (artilleriya, havo) zarbalarga tegishli emas
const SIDE_MULT := 1.15
const REAR_MULT := 1.3

static func facing_mult(t: Ent, from: Vector2) -> float:
	var a := absf(U.ang_diff(t.dir, atan2(from.y - t.y, from.x - t.x)))
	return 1.0 if a < PI / 3 else SIDE_MULT if a < PI * 2 / 3 else REAR_MULT

static func _place_mult(S: Sim, t: Ent, warhead: String, src: Ent, from: Vector2) -> float:
	var m := 1.0
	if S.in_cover(t) and warhead != "fire" and warhead != "super": m *= Sim.COVER_MULT
	if src == null: return m
	if S.above(src, t):
		m *= Sim.HIGH_DMG
		if t.owner < 2: src.spot[t.owner] = S.time + 2   # tepadan otgan o'zini fosh qiladi
	if _rammable(t) and from != Vector2.INF and warhead != "artillery" and not src.is_air(): m *= facing_mult(t, from)
	return m

## src yo'q bo'lsa (o'lgan yoki superqurol) p_owner va p_from ishlatiladi
static func damage(S: Sim, t: Ent, raw: float, warhead: String, src: Ent, p_owner := -1, p_from := Vector2.INF) -> void:
	if t.dead or t.def.has("hold"): return
	var owner := src.owner if src else p_owner
	var from := Vector2(src.x, src.y) if src and p_from == Vector2.INF else p_from
	var amt: float = raw * DB.c.WARHEAD[warhead].get(t.armor, 1.0)
	if t.kind == "house": amt /= t.floors
	if amt <= 0: return
	if t.is_unit: amt *= 1 - 0.1 * t.rank()
	if t.mark_t > S.time: amt *= 1.25
	amt *= _place_mult(S, t, warhead, src, from)
	if not t.is_unit and t.owner < 2: amt *= _field_mult(S, t)
	if t.def.has("frontArmor") and from != Vector2.INF and absf(U.ang_diff(t.dir, atan2(from.y - t.y, from.x - t.x))) < 1.1: amt *= t.def.frontArmor
	if t.shield > 0:
		var ab := minf(t.shield, amt)
		t.shield -= ab
		amt -= ab
		if S.time - t.bub_t > 0.25:
			t.bub_t = S.time
			S.fx("bubble", t.x, t.y, 0.35, t.radius + 5)
	t.hp -= amt
	t.hit_t = S.time
	if owner >= 0 and owner != t.owner:
		if t.owner == 0 and S.time - S.last_alert > 12 and (not t.is_unit or t.kind == "harvester"):
			S.last_alert = S.time
			S.alert("Yiğuvçimiz hujumga uçradi!" if t.is_unit else "Bazamiz hujumga uçradi!", t.x, t.y)
		var bot := S.ai if t.owner == 1 else S.rival if t.owner == 0 else null
		if bot and from != Vector2.INF:
			bot.attacked = from
			bot.attacked_t = S.time
		# Qarshi hujum
		if t.is_unit and src and not t.weapon.is_empty() and t.target == 0 and t.order == "idle" and t.stance != Ent.CEASE and can_hit(t.weapon, src): t.target = src.id
	if t.hp <= 0: kill(S, t, owner, src)

static func kill(S: Sim, e: Ent, killer: int, src: Ent) -> void:
	if e.dead: return
	if e.def.has("point"):
		# Neft minorasi yo'q bo'lmaydi: yana neytral
		e.hp = e.max_hp * 0.4
		if e.owner == 2: return
		if e.owner == 0: S.alert(e.def.name + " qöldan ketdi!", e.x, e.y)
		take(e, 2)
		S.fx("exp", e.x, e.y, 0.7, 30)
		S.sound("boom", e.x, e.y)
		return
	e.dead = true
	e.hp = 0
	var enemy := killer >= 0 and killer != e.owner
	if e.is_unit:
		S.players[e.owner].stats.units_lost += 1
		if enemy:
			S.players[killer].stats.units_killed += 1
			if src: src.kills += 1 if src.is_unit else 0
		if e.infantry: S.fx("corpse", e.x, e.y, 6).merge({team = e.owner, kind = e.kind, dir = e.dir})
		else:
			S.fx("exp", e.x, e.y, 0.7, e.radius * 2)
			S.fx("scorch", e.x, e.y, 20, e.radius * 1.4)
			S.sound("boom", e.x, e.y)
		return
	S.mark_bld(e, 0)
	if e.kind == "bridge":
		# ustidagi yerdagi birliklar jarlikka qulaydi
		for u in S.entities:
			if u.is_unit and not u.dead and u.mode == Pathfinder.LAND and e.tiles.has(S.tile_of(u.x, u.y)): kill(S, u, killer, src)
		S.ruins.append({tiles = e.tiles, x = e.x, y = e.y, rep = 0.0})
		if e.seen: S.alert("Köprik buzildi!", e.x, e.y)
	if not e.garrison.is_empty(): evacuate(S, e)
	S.players[e.owner].stats.buildings_lost += 1
	if enemy: S.players[killer].stats.buildings_destroyed += 1
	for k in e.w * e.h + 2: S.fx("exp", (e.tx + randf() * e.w) * T, (e.ty + randf() * e.h) * T, 0.7, 18 + randf() * 14, 0, -randf() * 0.6)
	S.fx("scorch", e.x, e.y, 30, maxi(e.w, e.h) * T * 0.6)
	S.sound("bigboom", e.x, e.y)

# ---------- Garnizon va egallash ----------
static func evacuate(S: Sim, b: Ent) -> void:
	var lost := 0
	for g in b.garrison:
		var p := S.path.nearest_free(b.tx + b.w / 2, b.ty + b.h, b.tx, b.ty, 12)
		if p.x < 0:
			if g.owner == 0: lost += 1
			continue
		var u := S.create_unit(g.owner, g.kind, p.x * T + T / 2.0 + (randf() - 0.5) * 10, p.y * T + T / 2.0 + (randf() - 0.5) * 10)
		u.hp = g.hp
		u.kills = g.kills
	if lost: S.alert("Garnizondan %d ta birlik çiqa olmadi" % lost, b.x, b.y)
	b.garrison.clear()
	if not b.dead:
		b.owner = 2
		b.target = 0

## Bino yangi egaga o'tadi
static func take(b: Ent, owner: int) -> void:
	b.owner = owner
	b.repairing = false
	b.target = 0
	b.cap_t = 0
	b.inc_t = 0
	b.vis_key = -1   # ko'rish ro'yxati yangi ega uchun qayta hisoblanadi

## Kuzatuv minorasi: yonida faqat bir tomonning jangovar birliklari tursa, unga o'tadi
static func _hold(S: Sim, b: Ent, dt: float) -> void:
	b.scan_t -= dt
	if b.scan_t > 0: return
	b.scan_t = 0.25
	var near: Array[bool] = [false, false]
	for u in S.entities:
		if u.is_unit and not u.dead and u.owner < 2 and u.mode == Pathfinder.LAND and not u.weapon.is_empty() and dist_to(u, b) < T * 2.5: near[u.owner] = true
	if near[0] and near[1]: return   # bahsli: vaqt to'xtaydi
	var by := 0 if near[0] else 1 if near[1] else -1
	if by < 0 or by == b.owner or by != b.cap_by:
		b.cap_t = 0
		b.cap_by = by
		return
	b.cap_t += 0.25
	if b.cap_t < b.def.hold: return
	var old := b.owner
	take(b, by)
	if by == 0:
		b.seen = true
		S.notify("unit", b.def.name + " egallandi")
	elif old == 0: S.alert(b.def.name + " qöldan ketdi!", b.x, b.y)

static func _enter_ok(u: Ent, b: Ent) -> bool:
	if b == null or b.dead or b.is_unit: return false
	if u.order == "enter":
		return b.def.has("garrison") and not u.flag("big") and not u.is_air() and b.garrison.size() < b.gar_cap() and (b.owner == 2 or b.owner == u.owner)
	return not (b.kind in ["house", "bridge", "wall"] or (b.owner == u.owner and b.hp >= b.max_hp) or (b.owner == 2 and b.kind != "workshop" and not b.def.has("point")) or b.def.has("hold"))

static func _enter_or_capture(S: Sim, u: Ent, dt: float) -> void:
	var b := S.get_ent(u.otarget)
	if not _enter_ok(u, b):
		S.go_idle(u)
		return
	if dist_to(u, b) >= T * 0.7:
		u.repath_t -= dt
		if u.repath_t <= 0 or not u.moving():
			u.repath_t = 1
			S.set_path(u, b.x, b.y)
		S.move_along(u, dt)
		return
	u.dead = true   # birlik binoga kiradi (yo'qotish emas)
	if u.order == "enter":
		b.garrison.append({kind = u.kind, owner = u.owner, hp = u.hp, kills = u.kills, cool = 0.0})
		b.owner = u.owner
		b.seen = true
		S.sound("select", b.x, b.y)
	elif b.owner == u.owner:
		b.hp = b.max_hp
		if u.owner == 0: S.notify("unit", b.def.name + " ta'mirlandi")
	else:
		var old := b.owner
		take(b, u.owner)
		b.rally = Vector2.INF
		b.seen = true
		b.charge = 0
		S.players[u.owner].stats.captured += 1
		if old == 0: S.alert(b.def.name + " duşman tomonidan egallandi!", b.x, b.y)
		elif u.owner == 0: S.notify("ready", b.def.name + " egallandi!")
		S.sound("place", b.x, b.y)

# ---------- Superqurol ----------
static func fire_super(S: Sim, b: Ent, x: float, y: float) -> bool:
	var sw: Dictionary = b.def.get("superweapon", {})
	if sw.is_empty() or b.charge < sw.charge or b.dead or b.built < 1 or b.owner > 1: return false
	if x < 0 or y < 0 or x >= S.W * T or y >= S.H * T: return false
	if b.owner == 0 and not S.explored[S.tile_of(x, y)]: return false
	b.charge = 0
	S.strikes.append({kind = b.kind, x = x, y = y, t = 0.0, delay = sw.delay, dmg = sw.dmg, radius = sw.radius, owner = b.owner, done = false})
	if b.owner != 0: S.alert("Duşman %s uçirdi!" % sw.name.to_lower(), x, y)
	return true

static func update_strikes(S: Sim, dt: float) -> void:
	for k in S.strikes:
		k.t += dt
		if k.t < k.delay or k.done: continue
		k.done = true
		var r: float = k.radius * T
		for e in S.entities:
			if e.dead or not S.is_enemy(e.owner, k.owner) or not S.seen_by(k.owner, e): continue
			var d := _blast_dist(k.x, k.y, e)
			if d < r: damage(S, e, k.dmg * (1 - d / r * 0.55), "super", null, k.owner, Vector2(k.x, k.y))
		for i in 16:
			var a := randf() * TAU
			var rr := randf() * r
			S.fx("exp", k.x + cos(a) * rr, k.y + sin(a) * rr, 0.9, 22 + randf() * 20, 0, -randf() * 0.5)
		S.fx("shock", k.x, k.y, 1.2, r * 1.4)
		S.fx("scorch", k.x, k.y, 60, r * 0.8)
		S.sound("bigboom")
		S.shake = 14
	S.strikes = S.strikes.filter(func(k: Dictionary) -> bool: return k.t < k.delay + 0.1)

## Buzilgan ko'prik yonida 20 soniya turgan muhandis uni tiklaydi
static func update_ruins(S: Sim, dt: float) -> void:
	for r in S.ruins:
		var eng: Ent = null
		for u in S.entities:
			if u.kind == "engineer" and not u.dead and U.hyp(u.x - r.x, u.y - r.y) < T * (1.6 + r.tiles.size() * 0.5): eng = u
		if eng == null:
			r.rep = 0.0
			continue
		r.rep += dt
		if r.rep >= 20:
			S.create_bridge(r.tiles).seen = true
			if eng.owner == 0: S.notify("ready", "Köprik tiklandi")
			S.sound("place", r.x, r.y)
	S.ruins = S.ruins.filter(func(r: Dictionary) -> bool: return r.rep < 20)

# ---------- Birlik ----------
static func update_unit(S: Sim, u: Ent, dt: float) -> void:
	if u.frozen_t > S.time: return
	if u.cool > 0: u.cool -= dt
	var d := u.def
	if d.has("healer"): _heal_around(S, u, dt)
	if u.kills >= 7 and u.hp < u.max_hp: u.hp = minf(u.max_hp, u.hp + u.max_hp * 0.02 * dt)
	if d.has("shield") and S.time - u.hit_t >= d.shield.delay: u.shield = minf(d.shield.max, u.shield + d.shield.regen * dt)
	if d.has("cloak") or d.has("sub"): _cloak(S, u)
	if d.has("ram") and S.time >= u.ram_t and (u.stance != Ent.CEASE or u.order == "attack"): _try_ram(S, u)
	# Bo'sh birlik navbatdagi buyruqqa o'tadi; o'q-dorisiz samolyot avval qayta qurollanadi
	if u.order == "idle" and not u.queue.is_empty() and not (u.plane and u.ammo <= 0): S.next_order(u)
	if u.order == "enter" or u.order == "capture": _enter_or_capture(S, u, dt)
	elif u.plane: _plane(S, u, dt)
	elif u.kind == "harvester": Economy.harvester(S, u, dt)
	elif u.weapon.is_empty():
		if u.moving() and S.move_along(u, dt): u.order = "idle"
	else: _combat(S, u, dt)

static func _combat(S: Sim, u: Ent, dt: float) -> void:
	var w := u.weapon
	if u.order == "attack":
		var a := S.get_ent(u.otarget)
		if a == null or a.dead or not can_hit(w, a) or not S.spots(u.owner, a): S.go_idle(u)
		else: _engage(S, u, a, dt)
		return
	var t := S.get_ent(u.target)
	if t == null or t.dead or not S.is_enemy(t.owner, u.owner) or not can_hit(w, t) or dist_to(u, t) > (u.sight + 2) * T or not S.spots(u.owner, t):
		t = null
		u.target = 0
	# "O't ochma": faqat aniq buyruq (hujum, hujumkor yurish, patrul) bilan otadi. "Joyingda tur": faqat yetgan nishonga
	var hold := u.stance == Ent.HOLD and u.order == "idle"
	if t and ((u.stance == Ent.CEASE and u.order != "amove") or (hold and not _in_range(S, u, t, w))):
		t = null
		u.target = 0
	u.scan_t -= dt
	if t == null and u.scan_t <= 0 and (u.stance != Ent.CEASE or u.order == "amove"):
		u.scan_t = 0.35 + randf() * 0.25
		if u.order != "move" or u.has_turret:
			var near := u.order == "move" or hold
			t = find_enemy(S, u, w.range if near else u.sight, false, w, near)
			if t: u.target = t.id
	match u.order:
		"move":
			var arrived := S.move_along(u, dt)
			if t and not u.has_turret: u.target = 0
			elif t and _in_range(S, u, t, w):
				var ang := atan2(t.y - u.y, t.x - u.x)
				u.tdir = U.turn(u.tdir, ang, 4.5 * dt)
				if u.cool <= 0 and absf(U.ang_diff(u.tdir, ang)) < 0.15:
					u.cool = w.rate
					fire(S, u, t, w)
			if arrived:
				u.order = "idle"
				u.gx = u.x; u.gy = u.y
		"amove":
			if t:
				_engage(S, u, t, dt)
				if t.dead:
					u.target = 0
					u.clear_path()
				return
			if not u.moving():
				if U.hyp(u.x - u.ox, u.y - u.oy) < T * 1.5 or u.tries > 3:
					S.go_idle(u)
					return
				u.tries += 1
				S.set_path(u, u.ox, u.oy)
			if S.move_along(u, dt) and U.hyp(u.x - u.ox, u.y - u.oy) < T * 1.5: S.go_idle(u)
		_:
			# qo'riqlash: nishonni quvadi, lekin joyidan juda uzoqlashmaydi
			var away := U.hyp(u.x - u.gx, u.y - u.gy)
			if hold:
				if t: _aim_and_fire(S, u, t, dt)
				elif u.moving(): S.move_along(u, dt)
				else:
					u.gx = u.x; u.gy = u.y
			elif t:
				if away > (u.sight + 4) * T and not _in_range(S, u, t, w):
					u.target = 0
					S.set_path(u, u.gx, u.gy)
				else: _engage(S, u, t, dt)
			elif u.moving(): S.move_along(u, dt)
			elif away > T * 2:
				S.set_path(u, u.gx, u.gy)
				if not u.moving():
					u.gx = u.x; u.gy = u.y

static func _cloak(S: Sim, u: Ent) -> void:
	var sub := u.flag("sub")
	if sub: u.cloaked = S.time - u.fired_t >= 3
	else:
		var p := Vector2(u.x, u.y)
		if u.still_pos == Vector2.INF or absf(p.x - u.still_pos.x) + absf(p.y - u.still_pos.y) > 0.3: u.still_t = S.time
		u.still_pos = p
		u.cloaked = S.time - u.still_t >= 2 and S.time - u.fired_t >= 2
	u.rev = [false, false]
	if not u.cloaked: return
	for e in S.entities:
		if e.dead or e.owner > 1 or e.owner == u.owner or u.rev[e.owner]: continue
		if dist_to(u, e) < maxf(2 if sub else 3, e.def.get("detect", 0)) * T: u.rev[e.owner] = true

static func _try_ram(S: Sim, u: Ent) -> void:
	for e in S.entities:
		if e.dead or not S.is_enemy(e.owner, u.owner) or not _rammable(e) or U.hyp(e.x - u.x, e.y - u.y) > u.radius + e.radius + 6: continue
		u.ram_t = S.time + u.def.ram.cd
		var a := atan2(e.y - u.y, e.x - u.x)
		S.fx("exp", (u.x + e.x) / 2, (u.y + e.y) / 2, 0.4, 14)
		S.fx("shock", e.x, e.y, 0.4, T * 0.8)
		S.sound("boom", e.x, e.y)
		damage(S, e, u.def.ram.dmg, "ram", u)
		if not e.dead: S._try_shift(e, cos(a) * 6, sin(a) * 6)
		return

static func _heal_around(S: Sim, u: Ent, dt: float) -> void:
	for e in S.entities:
		if e.dead or not e.infantry or e.owner != u.owner or e.hp >= e.max_hp or U.hyp(e.x - u.x, e.y - u.y) > u.def.healer.radius * T: continue
		e.hp = minf(e.max_hp, e.hp + u.def.healer.rate * dt)
		if randf() < dt * 2: S.fx("heal", e.x, e.y, 0.8, 0, 10)

# ---------- Samolyotlar ----------
static func _home_of(S: Sim, u: Ent) -> Ent:
	var h := S.get_ent(u.home)
	if h and not h.dead and h.owner == u.owner and h.kind == "airfield": return h
	var best: Ent = null
	var bd := INF
	for b in S.entities:
		if b.kind != "airfield" or b.dead or b.owner != u.owner or b.built < 1: continue
		var d := U.hyp(b.x - u.x, b.y - u.y)
		for e in S.entities:
			if e != u and not e.dead and e.home == b.id: d += T * 30
		if d < bd:
			bd = d
			best = b
	u.home = best.id if best else 0
	return best

const SLOTS: Array[Vector2] = [Vector2(-0.45, -0.45), Vector2(0.45, -0.45), Vector2(-0.45, 0.45), Vector2(0.45, 0.45), Vector2.ZERO]

static func _plane(S: Sim, u: Ent, dt: float) -> void:
	if u.order == "move" or (u.order != "idle" and u.ammo > 0):
		u.landed = false
		u.rearm_t = 0
		u.going_home = false
		if u.order == "move":
			if S.move_along(u, dt): u.order = "idle"
		elif u.def.has("bomb"): _bomber(S, u, dt)
		else:
			_combat(S, u, dt)
			if u.ammo <= 0: S.go_idle(u)
		return
	if u.order != "idle":
		u.order = "idle"
		u.target = 0
	var h := _home_of(S, u)
	if h == null:
		u.clear_path()
		u.landed = false
		return
	var n := 0   # aerodromdagi navbat raqami
	for e in S.entities:
		if e.is_unit and not e.dead and e.home == h.id and e.id < u.id: n += 1
	var sp := Vector2(h.x, h.y) + SLOTS[n % SLOTS.size()] * T * 1.6
	var dd := U.hyp(sp.x - u.x, sp.y - u.y)
	if dd > 6 and dd < T * 2:
		var st := minf(dd, u.speed * 0.4 * dt)
		u.x += (sp.x - u.x) / dd * st
		u.y += (sp.y - u.y) / dd * st
		u.landed = false
		u.clear_path()
		u.going_home = false
		return
	if dd > 6:
		u.landed = false
		if not u.going_home or not u.moving():
			S.set_path(u, sp.x, sp.y)
			u.going_home = true
		S.move_along(u, dt)
		return
	u.clear_path()
	u.landed = true
	u.going_home = false
	u.x = sp.x; u.y = sp.y; u.gx = u.x; u.gy = u.y
	if u.ammo < u.def.ammo:
		u.rearm_t += dt * (0.5 if S.players[u.owner].low_power else 1.0)
		if u.rearm_t >= u.def.rearm:
			u.ammo = int(u.def.ammo)
			u.rearm_t = 0

static func _bomber(S: Sim, u: Ent, dt: float) -> void:
	var t: Ent
	if u.order == "attack":
		t = S.get_ent(u.otarget)
		if t == null or t.dead or t.is_air() or not S.spots(u.owner, t):
			S.go_idle(u)
			return
	else:
		t = find_enemy(S, u, u.sight, false, {canAir = false})
		if t == null:
			if U.hyp(u.ox - u.x, u.oy - u.y) < T:
				S.go_idle(u)
				return
			if not u.moving(): S.set_path(u, u.ox, u.oy)
			S.move_along(u, dt)
			return
	if U.hyp(t.x - u.x, t.y - u.y) > T * 0.8:
		u.repath_t -= dt
		if u.repath_t <= 0 or not u.moving():
			u.repath_t = 0.3
			S.set_path(u, t.x, t.y)
		S.move_along(u, dt)
		return
	var b: Dictionary = u.def.bomb
	for i in int(b.count):
		var off: float = (i - (b.count - 1) / 2.0) * b.spacing * T
		S.projectiles.append({kind = "bomb", x = u.x, y = u.y, sx = u.x, sy = u.y, tx = t.x + cos(u.dir) * off, ty = t.y + sin(u.dir) * off, tid = 0,
			t = -i * 0.08, dur = 0.45, dmg = b.dmg * (1 + 0.25 * u.rank()), warhead = "artillery", splash = b.splash, owner = u.owner, src = u.id, z0 = 38.0, z1 = 0.0})
	S.sound("arty", u.x, u.y)
	u.ammo = 0
	u.fired_t = S.time
	S.go_idle(u)

# ---------- Bino ----------
static func update_building(S: Sim, b: Ent, dt: float) -> void:
	if b.built < 1:
		b.built = minf(1, b.built + dt / 1.5)
		return
	var d := b.def
	var p := S.players[b.owner]
	if d.has("hold"): _hold(S, b, dt)
	elif d.has("point") and b.owner == 2: b.hp = minf(b.max_hp, b.hp + b.max_hp * 0.01 * dt)
	if b.repairing: Economy.repair(p, b, dt)
	if b.owner < 2:
		if d.has("income"): Economy.income(S, p, b, dt)
		if d.has("repairArm"): Economy.repair_arm(S, b, dt)
		if d.has("superweapon"):
			var full: float = d.superweapon.charge
			var before := b.charge
			if not p.low_power: b.charge = minf(full, b.charge + dt)
			if before < full and b.charge >= full:
				if b.owner == 0: S.notify("ready", d.superweapon.name + " tayyor!")
				else: S.alert("Duşman superquroli tayyor!", b.x, b.y)
		if d.has("pulse"): _pulse(S, p, b, dt)
	if not b.garrison.is_empty(): _garrison(S, b, dt)
	if b.weapon.is_empty(): return
	if b.cool > 0: b.cool -= dt * (0.35 if p.low_power else 1.0)
	var t := S.get_ent(b.target)
	if t == null or t.dead or not S.is_enemy(t.owner, b.owner) or not _in_range(S, b, t, b.weapon) or not S.spots(b.owner, t):
		t = null
		b.target = 0
	b.scan_t -= dt
	if t == null and b.scan_t <= 0:
		b.scan_t = 0.4
		t = find_enemy(S, b, b.weapon.range, true, b.weapon, true)
		if t: b.target = t.id
	if t: _aim_and_fire(S, b, t, dt)

static func _pulse(S: Sim, p: Player, b: Ent, dt: float) -> void:
	b.cool -= dt * (0.35 if p.low_power else 1.0)
	if b.cool > 0: return
	var pl: Dictionary = b.def.pulse
	var hits: Array[Ent] = []
	for e in S.entities:
		if e.is_unit and not e.dead and e.mode == Pathfinder.LAND and S.is_enemy(e.owner, b.owner) and U.hyp(e.x - b.x, e.y - b.y) < pl.radius * T: hits.append(e)
	b.cool = 0.3 if hits.is_empty() else float(pl.rate)
	if hits.is_empty(): return
	S.fx("pulse", b.x, b.y, 0.7, pl.radius * T)
	S.sound("flame", b.x, b.y)
	for e in hits:
		e.slow_t = S.time + pl.dur
		e.slow_k = pl.slow
		damage(S, e, pl.dmg, "pulse", b)

static func _garrison(S: Sim, b: Ent, dt: float) -> void:
	var max_r := 0.0
	for g in b.garrison:
		var gw: Dictionary = DB.units[g.kind].get("weapon", {})
		if not gw.is_empty(): max_r = maxf(max_r, gw.range + 1)
	var t := S.get_ent(b.target)
	if t == null or t.dead or not S.is_enemy(t.owner, b.owner) or dist_to(b, t) > max_r * T:
		t = null
		b.target = 0
	b.scan_t -= dt
	if t == null and b.scan_t <= 0:
		b.scan_t = 0.4
		t = find_enemy(S, b, max_r, true, {})
		if t: b.target = t.id
	for g in b.garrison:
		g.cool -= dt
		if t == null or g.cool > 0: continue
		var w: Dictionary = DB.units[g.kind].get("weapon", {})
		if w.is_empty() or not can_hit(w, t) or dist_to(b, t) > (w.range + 1) * T: continue
		g.cool = w.rate * (0.9 + randf() * 0.2)
		b.tdir = atan2(t.y - b.y, t.x - b.x)
		var k := b.kills
		b.kills = g.kills
		fire(S, b, t, w, Vector2(b.x + (randf() - 0.5) * T, b.y + (randf() - 0.5) * T))
		b.kills = k
		if t.dead:
			g.kills += 1
			break
