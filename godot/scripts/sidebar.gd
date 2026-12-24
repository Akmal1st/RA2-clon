class_name Sidebar
extends PanelContainer
## Yon panel: mini-xarita, pul, vaqt, energiya, superqurol, turkumlar, buyruqlar, tanlangan obyekt.
## So'zlar o'rniga ikonkalar (icons.gd); nomlar va izohlar tooltip'da

signal build_clicked(kind: String, button: int, shift: bool)
signal action(name: String)
signal super_clicked
signal menu_clicked

const TABS := {
	building = ["Binolar", "Q"], defense = ["Mudofaa", "T"], infantry = ["Piyoda", "W"], vehicle = ["Texnika", "E"], airsea = ["Havo", "R"]}
const UNIT_TABS := {
	infantry = ["rifle", "engineer", "rocket", "grenad", "sniper", "shadow", "guard", "medic"],
	vehicle = ["harvester", "scout", "ltank", "mcv", "arty", "htank", "laser", "flame", "cryo", "rtruck"],
	airsea = ["gunboat", "destroyer", "heli", "cruiser", "sub", "jet", "bomber", "drone"]}

const GOLD := Color("f0cd45")
const TEXT := Color("e6e2c8")
const RED := Color("ff6a5a")
const GREEN := Color("9cc07a")
const BLUE := Color("7db8ff")
const DIM := Color("8f9a80")

var S: Sim
var mini := Minimap.new()
var tab := "building"
var touch := false
var march := true
var _top := Control.new()        # pul va vaqt
var _bar := Control.new()        # energiya
var _super := IconButton.new("strike", "", Vector2(0, 30), Color("ffb070"))
var _grid := GridContainer.new()
var _tab_btn := {}
var _btn := {}           # tur -> BuildButton
var _info := Control.new()
var _sel: Array[Ent] = []
var _hover := ""          # ustida sichqoncha turgan (sensorda: bosilgan) ikonka
var _hover_t := 0
var _act_btn := {}       # buyruq -> tugma
var _acts := HFlowContainer.new()
var _act_key := ""

func _init() -> void:
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("141a14")
	bg.border_color = Color("3a4a34")
	bg.border_width_left = 2
	bg.set_content_margin_all(8)
	add_theme_stylebox_override("panel", bg)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 5)
	add_child(v)
	v.add_child(mini)
	var row := HBoxContainer.new()
	_top.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_top.tooltip_text = "Pul va öyin vaqti"
	_top.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_top.draw.connect(_draw_top)
	row.add_child(_top)
	var gear := IconButton.new("gear", "Menyu (Esc)", Vector2(34, 30))
	gear.pressed.connect(func() -> void: menu_clicked.emit())
	row.add_child(gear)
	v.add_child(row)
	_bar.custom_minimum_size.y = 16
	_bar.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_bar.draw.connect(_draw_bar)
	v.add_child(_bar)
	_super.pressed.connect(func() -> void: super_clicked.emit())
	v.add_child(_super)
	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation", 2)
	for k: String in TABS:
		var b := IconButton.new(k, "%s (%s)" % TABS[k], Vector2(34, 34), Color("e6e2c8"), TABS[k][1])
		b.toggle_mode = true
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(set_tab.bind(k))
		tabs.add_child(b)
		_tab_btn[k] = b
	v.add_child(tabs)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_grid.columns = 3
	_grid.add_theme_constant_override("h_separation", 5)
	_grid.add_theme_constant_override("v_separation", 5)
	sc.add_child(_grid)
	v.add_child(sc)
	_info.custom_minimum_size.y = 84
	_info.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_info.draw.connect(_draw_info)
	v.add_child(_info)
	_acts.add_theme_constant_override("h_separation", 2)
	_acts.add_theme_constant_override("v_separation", 2)
	_acts.custom_minimum_size.y = 32
	v.add_child(_acts)

func start(sim: Sim) -> void:
	S = sim
	mini.start(S)
	for c in _grid.get_children(): c.free()
	_btn.clear()
	var lists := UNIT_TABS.duplicate()
	lists.building = DB.c.BUILD_ORDER
	lists.defense = DB.c.DEFENSE_ORDER
	for t: String in lists:
		for k: String in lists[t]:
			var d := DB.def_of(k)
			if (d.has("faction") and int(d.faction) != S.faction) or (d.has("colony") and d.colony != S.players[0].colony): continue
			var b := BuildButton.new(k, S.faction)
			b.set_meta("tab", t)
			b.pressed.connect(func(kind: String, btn: int, shift: bool) -> void:
				_set_hover(kind)
				build_clicked.emit(kind, btn, shift))
			b.mouse_entered.connect(_set_hover.bind(k))
			b.mouse_exited.connect(func() -> void: if _hover == k and not touch: _hover = "")
			_grid.add_child(b)
			_btn[k] = b
	set_tab("building")

func _set_hover(k: String) -> void:
	_hover = k
	_hover_t = Time.get_ticks_msec()

func set_tab(t: String) -> void:
	tab = t
	_hover = ""
	for k: String in _tab_btn: _tab_btn[k].set_pressed_no_signal(k == t)
	for k: String in _btn: _btn[k].visible = _btn[k].get_meta("tab") == t

func _unlocks(kind: String) -> String:
	var names: Array[String] = []
	for src: Dictionary in [DB.buildings, DB.units]:
		for k: String in src:
			var d: Dictionary = src[k]
			if kind in d.req and _btn.has(k): names.append(d.name)
	return "" if names.is_empty() else "\nOçadi: " + ", ".join(names)

func own_super() -> Ent:
	for e in S.entities:
		if e.owner == 0 and not e.is_unit and e.built >= 1 and e.def.has("superweapon"): return e
	return null

func refresh(selected: Array[Ent]) -> void:
	var p := S.players[0]
	_top.queue_redraw()
	_bar.queue_redraw()
	_bar.tooltip_text = "Energiya: %d işlab çiqariladi, %d sarflanadi%s" % [p.power, p.power_used, "\nYETMAYDI: işlab çiqariş sekinlaşadi, radar öçadi" if p.low_power else ""]
	mini.enabled = not p.low_power and (p.counts.has("radar") or p.counts.has("superradar"))
	var sw := own_super()
	_super.visible = sw != null
	if sw:
		var w: Dictionary = sw.def.superweapon
		_super.disabled = sw.charge < w.charge
		_super.badge = not _super.disabled
		_super.progress = -1.0 if _super.badge else sw.charge / w.charge
		_super.tooltip_text = "%s: %s" % [w.name, "tayyor, bosing va nişonni tanlang" if _super.badge else U.fmt_time(w.charge - sw.charge)]
		_super.queue_redraw()
	# turkum ikonkasida navbat ko'rinadi: boshqa tab ochiq bo'lsa ham
	for t: String in _tab_btn:
		var tb: IconButton = _tab_btn[t]
		tb.progress = -1
		tb.badge = false
		for k: String in _btn:
			if _btn[k].get_meta("tab") != t: continue
			var tq: Player.Queue = p.queues[Economy.cat_of(k)]
			if tq.list.is_empty() or tq.list[0] != k: continue
			if tq.ready: tb.badge = true
			else: tb.progress = maxf(tb.progress, tq.progress / _btn[k].cost)
		tb.queue_redraw()
	for k: String in _btn:
		var b: BuildButton = _btn[k]
		if not b.visible: continue
		var cat := Economy.cat_of(k)
		var q: Player.Queue = p.queues[cat]
		var why := Economy.blocked(S, 0, k)
		var head := not q.list.is_empty() and q.list[0] == k
		b.locked = why != ""
		b.count = q.list.count(k)
		b.progress = q.progress / b.cost if head else -1.0
		b.ready_ = head and q.ready
		b.poor = p.credits < b.cost
		b.stalled = head and not q.ready and p.credits < 1
		b.tooltip_text = "%s — $%d\n%s%s%s%s" % [b.title, b.cost, DB.def_of(k).desc, _versus(k), _unlocks(k), "\n" + why if why != "" else ""]
		b.queue_redraw()
	var compact := size.y < 620   # telefon ekrani
	mini.custom_minimum_size.y = 84 if compact else 110
	_info.custom_minimum_size.y = 62 if compact else 84
	if touch and Time.get_ticks_msec() - _hover_t > 3000: _hover = ""
	_sel = selected
	_info.tooltip_text = _info_text(selected)
	_info.queue_redraw()
	_refresh_actions(selected)

## Kimga qarshi yaxshi va kimdan qo'rqadi (data/balance.json, tools/godot-balance.py tekshiradi)
static func _versus(k: String) -> String:
	var d := DB.def_of(k)
	var names := func(a: Array) -> String: return ", ".join(a.map(func(u: String) -> String: return DB.units[u].name))
	return "\nKuçli: %s\nKuçsiz: %s" % [names.call(d.strong), names.call(d.weak)] if d.has("strong") else ""

func _str(on: Control, at: Vector2, t: String, px: int, c: Color, w := -1.0, al := HORIZONTAL_ALIGNMENT_LEFT) -> void:
	on.draw_string(get_theme_default_font(), at, t, al, w, px, c)

func _draw_top() -> void:
	if S == null: return
	var y := _top.size.y / 2
	Icons.put(_top, "coin", Vector2(0, y - 12), 24, GOLD)
	_str(_top, Vector2(29, y + 7), "%d" % S.players[0].credits, 20, GOLD)
	Icons.put(_top, "clock", Vector2(_top.size.x - 58, y - 6), 12, DIM)
	_str(_top, Vector2(_top.size.x - 43, y + 5), U.fmt_time(S.time), 13, TEXT)

func _draw_bar() -> void:
	var p := S.players[0] if S else null
	if p == null: return
	var c := Color("ff6a4a") if p.low_power else Color("3ccf5a")
	# yetmasa miltillaydi
	Icons.put(_bar, "bolt", Vector2(0, 2), 12, Color(c, 0.4) if p.low_power and Time.get_ticks_msec() % 800 < 400 else c)
	var r := Rect2(16, 4, _bar.size.x - 74, 8)
	_bar.draw_rect(r, Color("0a0d0a"))
	var m := maxf(1, maxf(p.power, p.power_used))
	_bar.draw_rect(Rect2(r.position, Vector2(r.size.x * p.power / m, r.size.y)), c)
	_bar.draw_rect(Rect2(r.position.x + r.size.x * p.power_used / m - 2, 2, 2, 12), Color("ffe09a"))
	_str(_bar, Vector2(_bar.size.x - 56, 13), "%d/%d" % [p.power, p.power_used], 12, c if p.low_power else TEXT, 56, HORIZONTAL_ALIGNMENT_RIGHT)

## Kichik rasm (qurilish ikonkasi); atlasda yo'q obyektlar uchun umumiy belgi
func _pic(k: String, owner_id: int, r: Rect2) -> void:
	_info.draw_rect(r, Color("0e130d"))
	if k in Sprites.ui.icons: _info.draw_texture_rect_region(Sprites.icons, r, Sprites.icon_rect(k, DB.team_id(owner_id) if owner_id < 2 else 0))
	else: Icons.put(_info, {derrick = "coin", watchtower = "radar"}.get(k, "building"), r.get_center() - Vector2(12, 12), 24, DIM)

## Ikonka va son; keyingi bo'sh joyni qaytaradi
func _chip(at: Vector2, id: String, t: String, c: Color) -> Vector2:
	Icons.put(_info, id, at, 12, c)
	_str(_info, at + Vector2(15, 10), t, 11, TEXT)
	return at + Vector2(19 + get_theme_default_font().get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 11).x, 0)

func _draw_info() -> void:
	if S == null: return
	var W := _info.size.x
	_info.draw_rect(Rect2(Vector2.ZERO, _info.size), Color("0f150f"))
	_info.draw_rect(Rect2(Vector2.ZERO, _info.size), Color("2b3727"), false, 1)
	if _hover != "":
		var d := DB.def_of(_hover)
		_str(_info, Vector2(6, 15), d.name, 12, TEXT, W - 60)
		_str(_info, Vector2(W - 56, 15), "$%d" % Economy.cost_of(_hover), 12, GOLD, 50, HORIZONTAL_ALIGNMENT_RIGHT)
		var at := Vector2(6, 22)
		at = _chip(at, "heart", str(int(d.hp)), Color("ff6a5a"))
		var pw := int(d.get("power", 0))
		if pw: at = _chip(at, "bolt", "%+d" % pw, Color("3ccf5a") if pw > 0 else Color("ffb070"))
		if d.has("weapon"): at = _chip(at, "amove", str(d.weapon.range).trim_suffix(".0"), Color("ff8a5a"))
		if d.has("speed"): at = _chip(at, "move", str(int(d.speed)), DIM)
		if d.has("strong"):
			for i in 2:
				Icons.put(_info, "check" if i == 0 else "skull", Vector2(5 + i * W / 2, 44), 12, Color("9cff9c") if i == 0 else Color("ff6a5a"))
				var l: Array = d.strong if i == 0 else d.weak
				for j in l.size(): _pic(l[j], 1, Rect2(20 + i * W / 2 + j * 29, 39, 28, 21))
		elif Economy.blocked(S, 0, _hover) != "":
			Icons.put(_info, "lock", Vector2(5, 42), 12, Color("ffb070"))
			var x := 20.0
			for q: String in d.req:
				if not S.players[0].counts.has(q):
					_pic(q, 0, Rect2(x, 38, 28, 21))
					x += 30
		return
	if _sel.is_empty():
		var hints: Array = [["", "infantry", "select"], ["", "move", "queue"]] if touch else [["L", "select", ""], ["R", "move", ""], ["A", "amove", ""], ["S", "stop", ""]]
		for i in hints.size():
			var h: Array = hints[i]
			var at := Vector2(16 + i % 2 * W / 2, 10 + i / 2 * (_info.size.y - 38) / 1.0)
			if h[0] in ["L", "R"]: Icons.put(_info, "mouse", at, 24, DIM, h[0] == "R")
			elif h[0] != "":
				_info.draw_rect(Rect2(at + Vector2(2, 2), Vector2(20, 20)), DIM, false, 1)
				_str(_info, at + Vector2(2, 17), h[0], 13, DIM, 20, HORIZONTAL_ALIGNMENT_CENTER)
			Icons.put(_info, h[1], at + Vector2(38, 0), 24, Color("9cc07a"))
		return
	if _sel.size() > 1:
		var cnt := {}
		for e in _sel: cnt[e.kind] = cnt.get(e.kind, 0) + 1
		var i := 0
		var per := 5
		for k: String in cnt:
			if i >= per * (2 if _info.size.y > 70 else 1): break
			var r := Rect2(4 + i % per * 43, 4 + i / per * 39, 40, 30)
			_pic(k, 0, r)
			_info.draw_string_outline(get_theme_default_font(), r.position + Vector2(0, 28), str(cnt[k]), HORIZONTAL_ALIGNMENT_RIGHT, 38, 13, 4, Color.BLACK)
			_str(_info, r.position + Vector2(0, 28), str(cnt[k]), 13, GOLD, 38, HORIZONTAL_ALIGNMENT_RIGHT)
			i += 1
		return
	var e := _sel[0]
	_pic(e.kind, e.owner, Rect2(4, 4, 64, 48))
	var x := 74.0
	_str(_info, Vector2(x, 14), e.def.name, 11, TEXT, W - x - 4)
	var f := clampf(e.hp / e.max_hp, 0, 1)
	_info.draw_rect(Rect2(x, 21, W - x - 6, 8), Color("0a0d0a"))
	_info.draw_rect(Rect2(x, 21, (W - x - 6) * f, 8), Color("3ccf5a") if f > 0.5 else Color("f0cd45") if f > 0.25 else Color("ff6a4a"))
	var chips: Array[Array] = [["heart", "%d/%d" % [ceili(e.hp), e.max_hp], Color("ff6a5a")]]
	if e.kills: chips.append(["skull", str(e.kills), DIM])
	if e.rank(): chips.append(["star", str(e.rank()), GOLD])
	if e.kind == "harvester": chips.append(["ore", str(int(e.cargo)), Color("9fc8e8")])
	if e.def.has("ammo"): chips.append(["ammo", "%d/%d" % [e.ammo, e.def.ammo], GOLD])
	if e.def.has("garrison"): chips.append(["infantry", "%d/%d" % [e.garrison.size(), e.gar_cap()], TEXT])
	if e.is_unit and S.relief and not e.is_air() and not e.naval and S.level(e) > 0: chips.append(["high", "+15%", Color("ffe09a")])
	if S.in_cover(e): chips.append(["tree", "-25%", Color("5fbf4a")])
	if e.stance: chips.append(["hold" if e.stance == Ent.HOLD else "cease", "", Color("7db8ff") if e.stance == Ent.HOLD else Color("ff8a5a")])
	if e.patrol: chips.append(["patrol", "", Color("7db8ff")])
	elif not e.queue.is_empty(): chips.append(["queue", str(e.queue.size()), Color("9cc07a")])
	var at := Vector2(x, 36)
	for q in chips.slice(1) if _info.size.y < 70 else chips:
		if at.x + 34 > W: at = Vector2(6, at.y + 18)
		at = _chip(at, q[0], q[1], q[2])

func _info_text(sel: Array[Ent]) -> String:
	if sel.is_empty() and touch: return "Birlikni bosing yoki «Hammasi» bilan tanlang. Yerni bosiş: yuriş, duşmanni bosiş: hujum. Ikonkani uzoq bosiş: bekor qiliş"
	if sel.is_empty(): return "Çap tugma: tanlaş, ramka\nÖng tugma: buyruq, sudrab kamera\nA yoki Ctrl+öng: hujumkor yuriş\nShift+öng: buyruqni navbatga qöşiş\nS: töxta, D: ştab joylaştiriş, H: baza\nCtrl+1..9: guruh saqlaş"
	if sel.size() > 1:
		var cnt := {}
		for e in sel: cnt[e.def.name] = cnt.get(e.def.name, 0) + 1
		return "Tanlangan: %d\n" % sel.size() + ", ".join(cnt.keys().map(func(k: String) -> String: return "%s ×%d" % [k, cnt[k]]))
	var e := sel[0]
	var out := "%s\nHP: %d / %d" % [e.def.name, ceili(e.hp), e.max_hp]
	if e.kills: out += "\nYöq qilgan: %d%s" % [e.kills, ["", " (Veteran)", " (Elita)"][e.rank()]]
	if e.kind == "harvester": out += "\nYuk: %d / %d" % [e.cargo, e.def.capacity]
	if e.def.has("ammo"): out += "\nÖq-dori: %d / %d" % [e.ammo, e.def.ammo]
	if e.is_unit and S.relief and not e.is_air() and not e.naval and S.level(e) > 0: out += "\nTepalikda: pastdagilarga +1 katak, +15% zarar"
	if S.in_cover(e): out += "\nÖrmon yonida: 25% kam zarar oladi"
	if e.stance: out += "\nHolat: " + ["", "joyida turadi", "öt oçmaydi"][e.stance]
	if e.patrol: out += "\nPatrulda"
	elif not e.queue.is_empty(): out += "\nNavbatda: %d buyruq" % e.queue.size()
	if e.def.has("garrison"): out += "\nIçida: %d / %d robot" % [e.garrison.size(), e.gar_cap()]
	return out + "\n" + e.def.desc

## Tugmalar faqat tanlov o'zgarganda qayta yaratiladi
func _refresh_actions(sel: Array[Ent]) -> void:
	var a: Array[Array] = []
	var units := false
	var b: Ent = null
	for e in sel:
		if e.owner != 0: continue
		if e.is_unit: units = true
		else: b = e
	var own := sel.filter(func(e: Ent) -> bool: return e.owner == 0 and e.is_unit)
	if units:
		# buyruq, ikonka, tooltip, harf, rang, (yoqiqmi)
		a = [["stop", "stop", "Töxtaş, navbatni bekor qiliş (S)", "S", RED], ["amove", "amove", "Hujumkor yuriş (A)", "A", Color("ff8a5a")],
			["patrol", "patrol", "Patrul: hozirgi joy va nuqta orasida (Z), Shift: yana nuqta", "Z", BLUE],
			["hold", "hold", "Joyida tur: faqat yetgan nişonga otadi (X)", "X", BLUE, own.all(func(e: Ent) -> bool: return e.stance == Ent.HOLD)],
			["cease", "cease", "Öt oçma: buyruqsiz otmaydi (C)", "C", Color("ff8a5a"), own.all(func(e: Ent) -> bool: return e.stance == Ent.CEASE)],
			["march", "march", "Saf: guruh teng tezlikda yuradi (F)", "F", GREEN, march]]
		if sel.any(func(e: Ent) -> bool: return e.kind == "mcv"): a.append(["deploy", "deploy", "Ştabni joylaştiriş (D)", "D", GOLD])
	elif b:
		if b.kind == "house":
			if not b.garrison.is_empty(): a = [["evac", "evac", "Robotlarni çiqariş", "", GOLD]]
		else:
			a = [["repair", "repair", "Ta'mirni töxtatiş" if b.repairing else "Ta'mirlaş", "", GREEN, b.repairing], ["sell", "sell", "Sotiş", "", GOLD]]
			if b.def.has("point"): a.pop_back()
			if b.def.has("hold"): a.clear()
			if b.def.has("produces"): a.append(["primary", "primary", "Asosiy bino: yangi birliklar şu yerdan çiqadi", "", BLUE])
	var key := str(a)
	if key == _act_key: return
	_act_key = key
	for c in _acts.get_children(): c.queue_free()
	_act_btn.clear()
	var w := minf(35, floorf((_acts.size.x - 2 * (a.size() - 1)) / maxi(1, a.size())))
	for q in a:
		var btn := IconButton.new(q[1], q[2], Vector2(w, 32), q[4], q[3])
		btn.toggle_mode = q.size() > 5
		btn.set_pressed_no_signal(q.size() > 5 and q[5])
		btn.pressed.connect(func() -> void: action.emit(q[0]))
		_acts.add_child(btn)
		_act_btn[q[0]] = btn
