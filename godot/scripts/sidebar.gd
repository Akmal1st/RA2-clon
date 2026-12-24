class_name Sidebar
extends PanelContainer
## Yon panel: mini-xarita, pul, energiya, superqurol, qurilish turkumlari, tanlangan obyekt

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

var S: Sim
var mini := Minimap.new()
var tab := "building"
var touch := false
var march := true
var _credits := Label.new()
var _clock := Label.new()
var _power := Label.new()
var _bar := Control.new()
var _super := Button.new()
var _grid := GridContainer.new()
var _tab_btn := {}
var _btn := {}           # tur -> BuildButton
var _info := Label.new()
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
	_credits.add_theme_font_size_override("font_size", 20)
	_credits.add_theme_color_override("font_color", Color("f0cd45"))
	_credits.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(_credits)
	row.add_child(_clock)
	v.add_child(row)
	_power.add_theme_font_size_override("font_size", 12)
	v.add_child(_power)
	_bar.custom_minimum_size.y = 6
	_bar.draw.connect(_draw_bar)
	v.add_child(_bar)
	_super.focus_mode = Control.FOCUS_NONE
	_super.add_theme_font_size_override("font_size", 12)
	_super.pressed.connect(func() -> void: super_clicked.emit())
	v.add_child(_super)
	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation", 2)
	for k: String in TABS:
		var b := Button.new()
		b.text = TABS[k][0]
		b.tooltip_text = "%s (%s)" % TABS[k]
		b.toggle_mode = true
		b.focus_mode = Control.FOCUS_NONE
		b.clip_text = true
		for st: String in ["normal", "hover", "pressed", "hover_pressed"]:
			var sb := StyleBoxFlat.new()
			sb.bg_color = Color("3a4a34") if st.ends_with("pressed") else Color("1f281d")
			sb.content_margin_top = 5
			sb.content_margin_bottom = 5
			b.add_theme_stylebox_override(st, sb)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_font_size_override("font_size", 9)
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
	_info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_info.custom_minimum_size.y = 96
	_info.max_lines_visible = 8
	_info.clip_text = true
	_info.add_theme_font_size_override("font_size", 12)
	v.add_child(_info)
	v.add_child(_acts)
	var m := Button.new()
	m.text = "Menyu (Esc)"
	m.focus_mode = Control.FOCUS_NONE
	m.pressed.connect(func() -> void: menu_clicked.emit())
	v.add_child(m)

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
			b.pressed.connect(func(kind: String, btn: int, shift: bool) -> void: build_clicked.emit(kind, btn, shift))
			_grid.add_child(b)
			_btn[k] = b
	set_tab("building")

func set_tab(t: String) -> void:
	tab = t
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
	_credits.text = "$%d" % p.credits
	_clock.text = U.fmt_time(S.time)
	_power.text = ("Energiya yetmaydi: %d / %d" if p.low_power else "Energiya: %d / %d") % [p.power, p.power_used]
	_power.modulate = Color("ff8a6a") if p.low_power else Color.WHITE
	_bar.queue_redraw()
	mini.enabled = not p.low_power and (p.counts.has("radar") or p.counts.has("superradar"))
	var sw := own_super()
	_super.visible = sw != null
	if sw:
		var w: Dictionary = sw.def.superweapon
		_super.disabled = sw.charge < w.charge
		_super.text = "%s: %s" % [w.name, "TAYYOR" if sw.charge >= w.charge else U.fmt_time(w.charge - sw.charge)]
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
		b.note = "PUL YÖQ" if head and p.credits < 1 else ""
		b.tooltip_text = "%s — $%d\n%s%s%s" % [b.title, b.cost, DB.def_of(k).desc, _unlocks(k), "\n" + why if why != "" else ""]
		b.queue_redraw()
	var compact := size.y < 620   # telefon ekrani
	mini.custom_minimum_size.y = 84 if compact else 110
	_info.custom_minimum_size.y = 50 if compact else 96
	_info.max_lines_visible = 3 if compact else 8
	_info.add_theme_font_size_override("font_size", 11 if compact else 12)
	_info.text = _info_text(selected)
	_refresh_actions(selected)

func _draw_bar() -> void:
	var p := S.players[0] if S else null
	_bar.draw_rect(Rect2(Vector2.ZERO, _bar.size), Color("0a0d0a"))
	if p == null: return
	var m := maxf(1, maxf(p.power, p.power_used))
	_bar.draw_rect(Rect2(0, 0, _bar.size.x * p.power / m, _bar.size.y), Color("cf3a2c") if p.low_power else Color("3ccf5a"))
	_bar.draw_rect(Rect2(_bar.size.x * p.power_used / m - 2, 0, 2, _bar.size.y), Color("ff8a6a"))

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
		a = [["stop", "Töxta", "S: töxtaş, navbatni bekor qiliş"], ["amove", "Hujum", "A: hujumkor yuriş"], ["patrol", "Patrul", "Z: hozirgi joy va nuqta orasida qöriqlaş (Shift: yana nuqta)"],
			["hold", "Joyida tur", "X: joyidan siljimay, faqat yetgan nişonga otadi", own.all(func(e: Ent) -> bool: return e.stance == Ent.HOLD)],
			["cease", "Öt oçma", "C: buyruqsiz otmaydi", own.all(func(e: Ent) -> bool: return e.stance == Ent.CEASE)],
			["march", "Saf", "F: guruh teng tezlikda yuradi", march]]
		if sel.any(func(e: Ent) -> bool: return e.kind == "mcv"): a.append(["deploy", "Joylaştiriş"])
	elif b:
		if b.kind == "house":
			if not b.garrison.is_empty(): a = [["evac", "Çiqariş"]]
		else:
			a = [["repair", "Töxtatiş" if b.repairing else "Ta'mir"], ["sell", "Sotiş"]]
			if b.def.has("produces"): a.append(["primary", "Asosiy"])
	var key := str(a)
	if key == _act_key: return
	_act_key = key
	for c in _acts.get_children(): c.queue_free()
	for q in a:
		var btn := Button.new()
		btn.text = q[1]
		btn.focus_mode = Control.FOCUS_NONE
		btn.add_theme_font_size_override("font_size", 11)
		if q.size() > 2: btn.tooltip_text = q[2]
		btn.toggle_mode = q.size() > 3
		btn.set_pressed_no_signal(q.size() > 3 and q[3])
		btn.pressed.connect(func() -> void: action.emit(q[0]))
		_acts.add_child(btn)
