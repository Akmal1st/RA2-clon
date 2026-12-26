extends "res://tests/suite.gd"
## Atlas, kadrlar, ovoz, ikonka va shrift to'liqligi; silliq harakat, tuman va radar hisobi (oynasiz)

const TESTS := {
	spritelar = KERAK,
	fraksiyalar = KERAK,
	kadrlar = KERAK,
	mavzular = KERAK,
	effektlar = KERAK,
	ovozlar = KERAK,
	ikonkalar = KERAK,
	tasvirlar = KERAK,
	shriftlar = KERAK,
	tuman_ruda = KERAK,
	yaqin_atrof = KERAK,
	ravonlik = KERAK,
}

func spritelar() -> void:
	for kind: String in DB.units:
		var e := Ent.new()
		e.is_unit = true; e.kind = kind; e.def = DB.units[kind]; e.infantry = e.def.get("infantry", false)
		for owner in 2:   # 0 — Shimol, 1 — Legion ko'rinishi; ranglarni shader beradi
			e.owner = owner
			ok(Sprites.has(Sprites.unit_key(e, 0.0)), "sprite yo'q: " + Sprites.unit_key(e, 0.0))
			if not e.infantry and Sprites.models[Sprites.look(e)].turret != null: ok(Sprites.has("ut|%s|0|5|1" % Sprites.look(e)), "minora sprite'i yo'q: " + kind)
	for kind: String in DB.buildings:
		if kind == "bridge": continue
		for owner in 2: _building_sprites(Sprites.skin(kind if kind != "wall" else "wall0", owner))

func _building_sprites(k: String) -> void:
	ok(Sprites.has("b|%s|0|5|0|0|0" % k), "bino sprite'i yo'q: " + k)
	var m: Dictionary = Sprites.models[k]
	ok(m.turret == null or m.muzzle[0] > 3 and m.muzzle[0] < 45, "stvol uchi topilmadi: %s %s" % [k, m.get("muzzle")])
	if m.part != null: for f in 32: ok(Sprites.has("bp|%s|0|%d" % [k, f]), "aylanuvchi qism kadri yo'q: %s %d" % [k, f])

## Ikki fraksiyaning umumiy obyektlari har xil: Legionda o'z modeli, ikonkasi va tasviri bor; egallangan bino asl ko'rinishida qoladi
func fraksiyalar() -> void:
	for kind: String in DB.units.keys() + DB.buildings.keys():
		var d := DB.def_of(kind)
		if d.has("faction") or d.has("colony") or d.has("pilot") or d.get("neutral", false) or kind in ["bridge", "house", "workshop", "derrick", "watchtower"]: continue
		var k := Sprites.skin(kind, 1)
		if kind == "wall": k = "wall_l"
		ok(k != kind, "Legionda o'z ko'rinishi yo'q: " + kind)
		ok(Sprites.skin(kind, 0) == kind, "Shimol ko'rinishi o'zgargan: " + kind)
		ok(PortraitCard.picture(k) != null and PortraitCard.picture(k).get_size() == Vector2(256, 256), "Legion tasviri yo'q: " + k)
		ok(not kind in Sprites.ui.icons or k in Sprites.ui.icons, "Legion ikonkasi yo'q: " + k)
	for i in 16: ok(Sprites.has("b|%s|0|5|0|0|0" % Sprites.skin("wall%d" % i, 1)) and Sprites.skin("wall%d" % i, 1) != "wall%d" % i, "Legion devori yo'q: %d" % i)
	var S := Sim.new(5, 48, 0, "normal", "", "", false, false)
	var b := S.create_building(1, "power", 20, 20)
	ok(Sprites.look(b) == "power_l", "dushman binosi Legionniki emas")
	ok(DB.tint(0) - 1 == DB.HOME[0] and DB.tint(1) - 1 == DB.HOME[1] and DB.icon_row(0) == 0 and DB.icon_row(1) == 2, "odatdagi ranglar")
	ok(Sprites.icons.get_height() == 144, "sariq ikonkalar qatori yo'q")
	var lb := Lobby.new({players = [{faction = 0, colony = "", difficulty = "normal", team = 0, color = 0, pos = 0}, {faction = 1, colony = "", difficulty = "normal", team = 1, color = 1, pos = 1}]})
	ok(lb.rows[1].color == DB.HOME[1] and lb.rows[0].color == 0, "eski tanlovdagi Legion rangi yangilanmadi")
	lb.free()
	Combat.take(b, 0)
	ok(Sprites.look(b) == "power_l" and b.owner == 0, "egallangan bino ko'rinishi o'zgardi")
	var back := Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))
	ok(Sprites.look(back.get_ent(b.id)) == "power_l", "ko'rinish saqlanmadi")
	var team := Sim.new(5, 96, 0, "normal", "", "", true, true, 3, _lobby(4, [0, 0, 1, 1]))
	for o in team.sides: ok(DB.styles[o] == team.players[o].faction, "ega %d ko'rinishi fraksiyasiga mos emas" % o)

## Yurish, og'ish va qo'nish kadrlari masofaga mos; birlik har holatda chiziladi
func kadrlar() -> void:
	var S := Sim.new(5, 48, 0, "normal", "", "", false, false)
	var v := WorldView.new()
	v.S = S
	var both: Array = []   # [tur, ega]: umumiy turlar ikkala fraksiya ko'rinishida
	for kind: String in DB.units: for o in 2: if o == 0 or Sprites.skin(kind, o) != kind: both.append([kind, o])
	for who: Array in both:
		var kind: String = who[0]
		var look := Sprites.skin(kind, who[1])
		var bot: bool = DB.units[kind].get("infantry", false)
		var m: Dictionary = Sprites.models[look]
		if not bot:
			if m.stride <= 0: continue
			for q in 32: for f in int(m.frames + m.legs): ok(Sprites.has("u|%s|0|%d|%d|0|1" % [Sprites.skin(DB.units[kind].get("hull", kind), who[1]), q, f]), "texnika kadri yo'q: %s %d %d" % [kind, q, f])
		else: for q in 16: for f in [0] + range(4, 22): ok(Sprites.has("i|%s|0|%d|%d" % [look, q, f]), "robot kadri yo'q: %s %d %d" % [kind, q, f])
		var stride: float = Sprites.models[look].stride
		if DB.units[kind].get("air", false): continue
		ok(stride > 3.9 and stride < 30, "qadam o'lchami: %s %.1f" % [kind, stride])
		var e := S.create_unit(who[1], kind, 400, 400)
		e.dir = 0.0
		ok(v._walk(e)[0] < 0 or not bot and m.legs == 0, "turgan robot yuryapti: " + kind)
		var was: float = v._gaits[e.id][1]
		for i in 20:
			e.x += stride / 20
			e.lx = e.x
			OS.delay_usec(300)
			ok(v._walk(e)[0] >= 0 or i < 4, "yurgan robot turibdi: " + kind)
		ok(absf(v._gaits[e.id][1] - was - stride) < 0.1, "qadam masofaga mos emas: " + kind)
		OS.delay_msec(400)
		ok(v._walk(e)[0] < 0 or not bot and m.legs == 0, "to'xtagan robot yuryapti: " + kind)
	# kema va samolyot: og'ish kadrlari bor, burilganda yonga og'adi, qo'nishda balandlik sakramaydi
	for who: Array in both:
		var kind: String = who[0]
		var look := Sprites.skin(kind, who[1])
		var m: Dictionary = Sprites.models[look]
		if not m.has("tilts"): continue
		for q in 32: for f in m.tilts.size() * int(m.spin): ok(Sprites.has("u|%s|0|%d|%d|0|1" % [look, q, f]), "og'ish kadri yo'q: %s %d %d" % [kind, q, f])
		var e := S.create_unit(who[1], kind, 400, 400)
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

## Kun vaqti va fasl: ranglar to'liq, sprite'lar bor, simulyatsiyaga ta'sir qilmaydi
func mavzular() -> void:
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
	# ranglar: ko'kdan boshqa hammasi bir-biridan ajraladi
	for i in DB.colors.size(): for j in i: ok(Color(DB.colors[i].color).to_html() != Color(DB.colors[j].color).to_html(), "bir xil rang: %d %d" % [i, j])

## Yo'q bo'lish effektlari va otishda stvol egasi
func effektlar() -> void:
	var S := Sim.new(5, 48, 0, "normal", "", "", false, false)
	var types := func() -> Array: return S.effects.map(func(f: Dictionary) -> String: return f.type)
	Combat.kill(S, S.create_unit(1, "heli", 700, 700), 0, null)
	ok(types.call().has("crash"), "samolyot qulash effekti yo'q")
	for f in S.effects: if f.type == "crash": ok(Sprites.has("u|heli_l|0|0|0|0|1"), "qulash kadri yo'q")
	S.effects.clear()
	Combat.kill(S, S.create_unit(1, "htank", 700, 700), 0, null)
	ok(types.call().has("hulk") and types.call().has("toss") and types.call().has("exp") and not types.call().has("crash"), "texnika portlashi noto'g'ri")
	for k: String in DB.units:   # yonayotgan korpus va uchgan minora rasmi bor
		var d: Dictionary = DB.units[k]
		if d.get("infantry", false) or d.has("naval") or d.get("air", false): continue
		S.effects.clear()
		Combat.kill(S, S.create_unit(1, k, 700, 700), 0, null)
		for f in S.effects:
			if f.type == "hulk": ok(Sprites.has("u|%s|0|0|0|0|1" % Sprites.skin(d.get("hull", k), 1)), "korpus rasmi yo'q: " + k)
			if f.type == "toss": ok(Sprites.has("ut|%s|0|0|1" % Sprites.skin(k, 1)), "minora rasmi yo'q: " + k)
		ok(types.call().has("hulk"), "korpus qolmadi: " + k)
	S.effects.clear()
	Combat.kill(S, S.create_unit(1, "gunboat", 700, 700), 0, null)
	ok(types.call().has("plume") and not types.call().has("hulk"), "kema portlashi noto'g'ri")
	S.effects.clear()
	Combat.kill(S, S.create_building(0, "hq", 20, 20), 1, null)
	ok(types.call().has("ruin"), "bino cho'kish effekti yo'q")
	S.effects.clear()
	var a := S.create_unit(0, "htank", 700, 700)
	var b := S.create_unit(1, "htank", 780, 700)
	Combat.fire(S, a, b, a.weapon)
	ok(S.effects.any(func(f: Dictionary) -> bool: return f.type == "flash" and f.src == a.id), "alanga stvolga bog'lanmagan")

## Ovoz fayllari bor, kodda chaqirilgan hamma nom ro'yxatda, joylashuvi to'g'ri
func ovozlar() -> void:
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
		if g[k].get("weapon"): ok(all.has("shot_" + k), "qurol ovozi: " + k)
	# har birlik va binoning o'z javobi bor va hech ikkitasi bitta yozuv emas
	for k: String in DB.units: for q in ["sel_", "go_", "att_", "new_"]: ok(all.has(q + k), "javob ovozi: %s%s" % [q, k])
	for k: String in DB.buildings: ok(all.has("sel_" + k), "bino ovozi: " + k)
	var was := {}
	for n: String in all: for i in all[n][0]:
		var f := "%s%s" % [n, "" if i == 0 else "_%d" % (i + 1)]
		var h := hash((load("res://data/sounds/%s.wav" % f) as AudioStreamWAV).data)
		ok(not was.has(h), "bir xil ovoz: %s va %s" % [f, was.get(h, "")])
		was[h] = f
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

func ikonkalar() -> void:
	for id: String in Icons.ART:
		var rows: PackedStringArray = Icons.ART[id].split(" ")
		ok(rows.size() == 12 and Array(rows).all(func(q: String) -> bool: return q.length() == 12), "ikonka 12x12 emas: " + id)
		for ch in Icons.ART[id].replace(" ", ""): ok(ch in ".#+" or Icons.PAL.has(ch), "ikonka rangi: %s '%s'" % [id, ch])
	for id: String in JSON.parse_string(FileAccess.get_file_as_string("res://data/ui24.json")):
		var im := Icons.image24(id, Color.RED)
		ok(Icons.ART.has(id) and im.get_size() == Vector2i(26, 26) and not im.is_invisible(), "24x24 ikonka: " + id)
	for id: String in DB.upgrades: ok(Icons.ART.has(DB.upgrades[id].icon), "yaxshilash ikonkasi: " + id)
	for id: String in GameMenu.ICON.values(): ok(Icons.ART.has(id), "menyu ikonkasi: " + id)

func tasvirlar() -> void:
	# 256x256 tasvirlar: ko'prikdan boshqa hamma obyektda bor
	for k: String in DB.units.keys() + DB.buildings.keys():
		if k == "bridge": continue
		var pic := PortraitCard.picture(k)
		ok(pic != null and pic.get_size() == Vector2(256, 256), "256x256 tasvir: " + k)

## Shriftlarda hamma ko'rinadigan harf bor
func shriftlar() -> void:
	for q in UiTheme.FACES:
		for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÖöĞğŞşÇçİı'$%/+-=×·—–•«»°.,:;!?()": ok(UiTheme.font(q[0]).has_char(ch.unicode_at(0)), "%s da '%s' yo'q" % [q[1], ch])

## Bo'laklab yangilangan tuman, ruda ro'yxati va radar to'liq hisobga teng
## Daraxt va qoyalar ro'yxati kadrlarga bo'lib yangilanadi: kamera siljiganda ham, sakraganda ham ekrandagisi to'liq bo'lsin
func yaqin_atrof() -> void:
	var S := Sim.new(78, 96, 0, "normal")
	S.show_all = true
	S.compute_visibility()
	var view := WorldView.new()
	view.start(S)
	view.room = 0   # har kadrda bittadan bo'lak: eng sekin holat
	var bad := 0
	var checked := 0
	var at := U.to_screen(S.starts[0].x * 32, S.starts[0].y * 32) - Vector2(450, 300)
	for k in 260:
		at += Vector2(-900, 420) if k == 130 else Vector2(9, 5 if k < 60 else -7)   # 130-kadrda birdan sakraydi
		var r := Rect2(at, Vector2(900, 600))
		view.refresh(r, 1.0)
		if k % 13 and k != 130: continue
		var have := {}
		for i in view._bands.size():
			var last := -INF
			for s in view._band_still[i]:
				have[s] = true
				if s.d < last or s.d < (view._band0 + i) * view.BAND and i > 0: bad += 1
				last = s.d
		for s in view._statics:
			if not r.has_point(s.pos) or not S.explored[s.tile] or s.tree >= 0 and not S.tree_up(s.tile, s.tree): continue
			checked += 1
			if not have.has(s): bad += 1
	ok(checked > 200 and bad == 0, "yaqin atrof: %d tadan %d tasi yo'q yoki o'rnida emas" % [checked, bad])
	view.free()
	S.close()

## Kadrlar kechiksa ko'rinish yengillashadi, tinchlansa qaytadi; sozlama o'zgarmaydi
func ravonlik() -> void:
	var m := preload("res://scripts/main.gd").new()
	m.S = Sim.new(79, 64, 0, "normal")
	m.menu.visible = false
	m.world.quality = 2
	for k in 300: m._pace(1 / 25.0)
	ok(m.world.ease_ == 2, "kechikkan kadrlarda yengillashmadi: %d" % m.world.ease_)
	for k in 60 * 40: m._pace(1 / 75.0)
	ok(m.world.ease_ == 0 and m.world.quality == 2, "tinchlangach qaytmadi: %d" % m.world.ease_)
	m.S.close()
	m.free()

func tuman_ruda() -> void:
	var S := Sim.new(77, 160, 0, "normal", "", "", true, true, 3, _lobby(8, range(8)))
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
	S.close()
