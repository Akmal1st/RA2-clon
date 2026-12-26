class_name Sidebar
extends PanelContainer
## Yon panel: mini-xarita, pul, vaqt, energiya, superqurol, turkumlar, buyruqlar, tanlangan obyekt.
## So'zlar o'rniga ikonkalar (icons.gd); nomlar va izohlar tooltip'da

signal build_clicked(kind: String, button: int, shift: bool)
signal action(name: String)
signal super_clicked
signal menu_clicked
signal tool_clicked(name: String)
signal kind_clicked(kind: String, remove: bool)   # guruh oynasidagi rasm

const TABS := {
	building = ["Binolar", "Q"], defense = ["Mudofaa", "W"], infantry = ["Piyoda", "E"], vehicle = ["Texnika", "R"], airsea = ["Havo", "T"]}
const ROLE := {ground = ["Faqat yer va suvdagilarga otadi, 360°", "vs_ground", Color("ff8a5a")], air = ["Faqat havoga otadi, 360°", "vs_air", Color("7fd6ff")]}
## Doimiy tugmalar: nomi, harfi, rangi
const TOOLS := {
	repair = ["Ta'mirlaş: tugmani, keyin binoni bosing. Yana bosilsa ta'mir töxtaydi", "G", Color("b9cf4c")],
	sell = ["Sotiş: tugmani, keyin binoni bosing. Darhol sotiladi, narxining yarmi qaytadi", "Y", Color("ffc04a")]}
const UNIT_TABS := {
	infantry = ["rifle", "engineer", "rocket", "grenad", "sniper", "shadow", "guard", "medic", "scorpion"],
	vehicle = ["harvester", "scout", "ltank", "mcv", "arty", "htank", "laser", "flame", "cryo", "rtruck", "aegis", "seismic"],
	airsea = ["gunboat", "destroyer", "heli", "cruiser", "sub", "jet", "bomber", "drone"]}

const GOLD := Color("ffc04a")
const TEXT := Color("f1e7da")
const RED := Color("ff6a5a")
const GREEN := Color("b9cf4c")
const BLUE := Color("7db8ff")
const DIM := Color("b3a9bd")

var S: Sim
var mini := Minimap.new()
var tab := "building"
var march := true
var speed := 1.0             # main.gd beradi, 1 dan farqli bo'lsa soat ostida ko'rinadi
var _top := Control.new()        # pul va vaqt
var _bar := Control.new()        # energiya
var _super := IconButton.new("strike", "", Vector2(0, 30), Color("ffb070"))
var _grid := GridContainer.new()
var _tab_btn := {}
var _btn := {}           # tur -> BuildButton
var _info := Control.new()
var _info_box := UiTheme.box(Color("141218"), Color("40394a"), 0, 0, true)
var _sel: Array[Ent] = []
var card := PortraitCard.new()   # 256x256 tasvir: ustida turilgan ikonka yoki tanlangan obyekt
var _sel_key := 0         # tanlov o'zgarganini bilish uchun
var _cells: Array[Array] = []   # ma'lumot oynasidagi bosiladigan joylar: [Rect2, tur yoki "miner"]
var _money := 0.0         # ko'rinayotgan pul: haqiqiysiga asta yetadi
var _earned: Array[Vector2] = []   # oxirgi daqiqa: (vaqt, jami topilgan pul)
var _seen := {}          # atrofidagi suvi tekshirilgan o'z binolari
var _hover := ""          # ustida sichqoncha turgan ikonka
var tool := ""            # yoniq rejim, main.gd beradi
var _tool_btn := {}
var _act_btn := {}       # buyruq -> tugma
var _acts := HFlowContainer.new()
var _act_key := ""

func _init() -> void:
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("19161e")
	bg.border_color = Color("484052")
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
	var tools := HBoxContainer.new()
	tools.add_theme_constant_override("separation", 2)
	for k: String in TOOLS:
		var tb := IconButton.new(k, "%s (%s)" % [TOOLS[k][0], TOOLS[k][1]], Vector2(0, 30), TOOLS[k][2], TOOLS[k][1])
		tb.toggle_mode = true
		tb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tb.pressed.connect(func() -> void: tool_clicked.emit(k))
		tools.add_child(tb)
		_tool_btn[k] = tb
	v.add_child(tools)
	_super.pressed.connect(func() -> void: super_clicked.emit())
	v.add_child(_super)
	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation", 2)
	for k: String in TABS:
		var b := IconButton.new(k, "%s (%s)" % TABS[k], Vector2(34, 34), Color("f1e7da"), TABS[k][1])
		b.toggle_mode = true
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func() -> void:
			Snd.play("tab")
			set_tab(k))
		tabs.add_child(b)
		_tab_btn[k] = b
	v.add_child(tabs)
	var sc := ScrollContainer.new()
	sc.add_theme_stylebox_override("panel", UiTheme.box(Color("100f14"), Color("40394a"), 3, 3, true))
	sc.draw.connect(_draw_slots.bind(sc))
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_grid.columns = 3
	_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_grid.add_theme_constant_override("h_separation", 4)
	_grid.add_theme_constant_override("v_separation", 4)
	sc.add_child(_grid)
	v.add_child(sc)
	_info.custom_minimum_size.y = 84
	_info.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_info.draw.connect(_draw_info)
	add_child(card)
	_info.gui_input.connect(_info_click)
	v.add_child(_info)
	_acts.add_theme_constant_override("h_separation", 2)
	_acts.add_theme_constant_override("v_separation", 2)
	_acts.custom_minimum_size.y = 32
	v.add_child(_acts)

## Temir plita: chap qirra hajmli, chetlarida parchin mixlar
func _draw() -> void:
	draw_rect(Rect2(0, 0, 1, size.y), Color("0d0b0f"))
	draw_rect(Rect2(1, 0, 1, size.y), Color("6e6578"))
	draw_rect(Rect2(2, 0, 3, size.y), Color("2b2631"))
	draw_rect(Rect2(5, 0, 1, size.y), Color("0d0b0f"))
	# jamoa rangidagi qistirma va havorang chiroqlar: panel o'yinchining o'z texnikasidek
	var team := Color(DB.teams[0].color)
	for y in range(20, int(size.y) - 20, 92):
		draw_rect(Rect2(2, y, 3, 26), team.darkened(0.25))
		draw_rect(Rect2(2, y, 1, 26), team.lightened(0.25))
		draw_rect(Rect2(3, y + 32, 1, 8), UiTheme.VISOR)
	draw_rect(Rect2(6, 0, size.x - 6, 3), Color("2b2631"))
	draw_rect(Rect2(6, 0, size.x - 6, 1), Color("6e6578"))
	draw_rect(Rect2(6, 3, size.x - 6, 1), Color("0d0b0f"))
	draw_rect(Rect2(size.x / 2 - 26, 0, 58, 3), team)
	for y in range(6, int(size.y), 46):
		for x: float in [2.0, size.x - 5]:
			draw_rect(Rect2(x, y, 3, 3), Color("857a90"))
			draw_rect(Rect2(x + 1, y + 1, 2, 2), Color("36303f"))

## Bo'sh uyalar: bo'limda ikonka kam bo'lsa ham panel bo'sh ko'rinmaydi
func _draw_slots(sc: ScrollContainer) -> void:
	var n := 0
	for k: String in _btn: if _btn[k].visible: n += 1
	if _tab_btn.has(tab):
		var b: Control = _tab_btn[tab]
		sc.draw_rect(Rect2(b.global_position.x - sc.global_position.x + 4, 0, b.size.x - 8, 2), Color("b9cf4c"))
	var w := (sc.size.x - 6 - 8) / 3
	for i in range(n, 30):
		var r := Rect2(3 + i % 3 * (w + 4), 3 + i / 3 * 60, w, 56)
		if r.end.y > sc.size.y - 2: return
		sc.draw_rect(r, Color("16141a"))
		sc.draw_rect(r.grow(-0.5), Color("25212b"), false, 1)

func start(sim: Sim) -> void:
	S = sim
	mini.start(S)
	_money = S.players[0].credits
	_earned.clear()
	_sel = []   # oldingi o'yindagi obyektlar yangi xaritada chizilmasin
	_hover = ""
	_sel_key = 0
	for c in _grid.get_children(): c.free()
	_btn.clear()
	var lists := UNIT_TABS.duplicate()
	lists.building = DB.c.BUILD_ORDER
	lists.defense = DB.c.DEFENSE_ORDER
	_seen.clear()
	for t: String in lists:
		for k: String in lists[t]:
			var d := DB.def_of(k)
			if (d.has("faction") and int(d.faction) != S.faction) or (d.has("colony") and d.colony != S.players[0].colony): continue
			if d.has("superweapon") and not S.supers: continue
			var b := BuildButton.new(k, S.faction)
			b.set_meta("tab", t)
			b.set_meta("off", not S.possible(k))
			b.pressed.connect(func(kind: String, btn: int, shift: bool) -> void:
				_set_hover(kind)
				build_clicked.emit(kind, btn, shift))
			b.mouse_entered.connect(_set_hover.bind(k))
			b.mouse_exited.connect(func() -> void: if _hover == k: _hover = "")
			_grid.add_child(b)
			_btn[k] = b
	set_tab("building")

func _process(_dt: float) -> void:
	if S == null: return
	var x := global_position.x
	if _hover != "" and is_visible_in_tree():
		var at: Control = _btn.get(_hover, _grid)
		card.point(_hover, 0, Vector2(x, at.get_global_rect().get_center().y))
	elif _sel.size() == 1 and _info.is_visible_in_tree() and _info.get_global_rect().has_point(get_global_mouse_position()):
		card.point(_sel[0].kind, _sel[0].owner, Vector2(x, _info.global_position.y), _sel[0].side)
	else: card.point("", 0, Vector2.ZERO)

func _set_hover(k: String) -> void:
	_hover = k

func set_tab(t: String) -> void:
	tab = t
	_hover = ""
	for k: String in _tab_btn: _tab_btn[k].set_pressed_no_signal(k == t)
	for k: String in _btn: _btn[k].visible = _btn[k].get_meta("tab") == t and not _btn[k].get_meta("off")
	_grid.get_parent().queue_redraw()

## Baza kengayib suvga yetsa (yangi yoki egallangan bino orqali), yashirilgan suv inshootlari va kemalar panelga qaytadi
func _find_water() -> void:
	var off := _btn.keys().filter(func(k: String) -> bool: return _btn[k].get_meta("off"))
	if off.is_empty(): return
	for e in S.entities:
		if e.is_unit or e.dead or e.owner != 0 or e.built < 1 or _seen.has(e.id): continue
		_seen[e.id] = true
		var found := false
		for k: String in off:
			if S.possible(k, 0, e) or e.kind == DB.c.PRODUCER.naval:
				_btn[k].set_meta("off", false)
				found = true
		if found: set_tab(tab)
		return   # bir yangilashda bitta bino: kadr cho'zilmasin

## Tanlangan zavodning bo'limi ochiladi (faqat tanlov o'zgarganda, keyin o'yinchi boshqasiga o'ta oladi)
func _follow(sel: Array[Ent]) -> void:
	var key := hash(sel.map(func(e: Ent) -> int: return e.id))
	if key == _sel_key: return
	_sel_key = key
	if sel.size() != 1 or sel[0].is_unit or sel[0].owner != 0 or sel[0].built < 1: return
	var cats := _cats_of(sel[0].kind)
	if cats.is_empty() or "building" in cats: return
	for k: String in _btn:
		if Economy.cat_of(k) in cats:
			set_tab(_btn[k].get_meta("tab"))
			return

## Shu binoda ishlab chiqariladigan navbatlar
static func _cats_of(kind: String) -> Array:
	return DB.c.PRODUCER.keys().filter(func(c: String) -> bool: return DB.c.PRODUCER[c] == kind)

## Bo'limdagi joylashga tayyor inshoot yoki ""
func ready_in(t: String) -> String:
	if t != "building" and t != "defense": return ""
	var q: Player.Queue = S.players[0].queues[t]
	return q.list[0] if q.ready and not q.list.is_empty() else ""

func _income() -> int:
	if _earned.is_empty() or S.time - _earned[0].x < 10: return -1
	return int((S.players[0].stats.harvested - _earned[0].y) / (S.time - _earned[0].x) * 60)

func _info_click(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT): return
	for c in _cells:
		if not c[0].has_point(ev.position): continue
		if c[1] == "miner": action.emit("miner")
		else: kind_clicked.emit(c[1], ev.shift_pressed)
		return

func _unlocks(kind: String) -> String:
	var names: Array[String] = []
	for src: Dictionary in [DB.buildings, DB.units]:
		for k: String in src:
			var d: Dictionary = src[k]
			if kind in d.req and _btn.has(k) and not _btn[k].get_meta("off"): names.append(d.name)
	return "" if names.is_empty() else "\nOçadi: " + ", ".join(names)

func own_super() -> Ent:
	for e in S.entities:
		if e.owner == 0 and not e.is_unit and e.built >= 1 and e.def.has("superweapon"): return e
	return null

func refresh(selected: Array[Ent]) -> void:
	var p := S.players[0]
	_follow(selected)
	_find_water()
	_money = p.credits if absf(p.credits - _money) < 3 else lerpf(_money, p.credits, 0.4)
	if _earned.is_empty() or S.time - _earned[-1].x >= 5: _earned.append(Vector2(S.time, p.stats.harvested))
	while _earned.size() > 1 and S.time - _earned[1].x > 60: _earned.pop_front()
	_top.tooltip_text = "Pul va öyin vaqti" + ("\nDaromad: daqiqada $%d" % _income() if _income() >= 0 else "")
	_top.queue_redraw()
	_bar.queue_redraw()
	_bar.tooltip_text = "Energiya: %d işlab çiqariladi, %d sarflanadi%s" % [p.power, p.power_used, "\nYETMAYDI: işlab çiqariş sekinlaşadi, radar öçadi" if p.low_power else ""]
	mini.no_radar = not (Economy.has(p, "airfield") or p.counts.has("superradar"))
	mini.no_power = p.low_power
	mini.enabled = not p.low_power and not mini.no_radar
	for k: String in _tool_btn: _tool_btn[k].set_pressed_no_signal(k == tool)
	var sw := own_super()
	_super.visible = sw != null
	if sw:
		var w: Dictionary = sw.def.superweapon
		_super.disabled = sw.charge < w.charge
		_super.badge = not _super.disabled
		_super.label = "" if _super.badge else U.fmt_time(w.charge - sw.charge)
		_super.progress = -1.0 if _super.badge else sw.charge / w.charge
		_super.tooltip_text = "%s: %s" % [w.name, "tayyor, bosing va nişonni tanlang" if _super.badge else U.fmt_time(w.charge - sw.charge)]
		_super.sync()
	# turkum ikonkasida navbat ko'rinadi: boshqa tab ochiq bo'lsa ham
	for t: String in _tab_btn:
		var tb: IconButton = _tab_btn[t]
		tb.progress = -1
		tb.count = 0
		tb.badge = false
		for k: String in _btn:
			if _btn[k].get_meta("tab") != t: continue
			var tq: Player.Queue = p.queues[Economy.cat_of(k)]
			tb.count += tq.list.count(k)
			if tq.list.is_empty() or tq.list[0] != k: continue
			if tq.ready: tb.badge = true
			else: tb.progress = maxf(tb.progress, tq.progress / _btn[k].cost)
		tb.sync()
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
		if b.get_meta("why", "-") != why:   # izoh faqat to'siq sababi o'zgarganda qayta yoziladi
			b.set_meta("why", why)
			b.tooltip_text = "%s — $%d\n%s%s%s%s" % [b.title, b.cost, DB.def_of(k).desc, _versus(k), _unlocks(k), "\n" + why if why != "" else ""]
		b.sync()
	var compact := size.y < 620   # past oyna
	mini.custom_minimum_size.y = 84 if compact else 110
	_info.custom_minimum_size.y = 62 if compact else 84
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
	on.draw_string(UiTheme.font(px), at + Vector2.ONE, t, al, w, UiTheme.px(px), Color(0, 0, 0, 0.75))
	on.draw_string(UiTheme.font(px), at, t, al, w, UiTheme.px(px), c)

func _draw_top() -> void:
	if S == null: return
	var y := _top.size.y / 2
	# pul tugab, qurilish to'xtasa qizil miltillaydi
	var p := S.players[0]
	var out := p.credits < 1 and p.queues.values().any(func(q: Player.Queue) -> bool: return not q.list.is_empty() and not q.ready)
	var c := RED if out and Time.get_ticks_msec() % 800 < 500 else GOLD
	Icons.put(_top, "coin", Vector2(0, y - 12), 24, c)
	_str(_top, Vector2(29, y + 7), "%d" % _money, 20, c)
	Icons.put(_top, "clock", Vector2(_top.size.x - 58, y - 6), 12, Color("c6bdcd"))
	_str(_top, Vector2(_top.size.x - 43, y + 5), U.fmt_time(S.time), 13, TEXT)
	if speed != 1.0: _str(_top, Vector2(_top.size.x - 52, y + 19), U.fmt_speed(speed), 11, GOLD)

func _draw_bar() -> void:
	var p := S.players[0] if S else null
	if p == null: return
	var c := Color("ff6a4a") if p.low_power else Color("3ccf5a")
	# yetmasa miltillaydi
	Icons.put(_bar, "bolt", Vector2(0, 2), 12, Color(c, 0.4) if p.low_power and Time.get_ticks_msec() % 800 < 400 else c)
	var r := Rect2(16, 4, _bar.size.x - 82, 8)
	var m := maxf(1, maxf(p.power, p.power_used))
	UiTheme.meter(_bar, r, p.power / m, c)
	_bar.draw_rect(Rect2(r.position.x + r.size.x * p.power_used / m - 2, 2, 2, 12), Color("ffe09a"))
	_str(_bar, Vector2(_bar.size.x - 64, 13), "%d/%d" % [p.power, p.power_used], 12, c if p.low_power else TEXT, 64, HORIZONTAL_ALIGNMENT_RIGHT)

func _pic(k: String, owner_id: int, r: Rect2, side := -1) -> void:
	picture(_info, k, owner_id, r, side)

## Kichik rasm (qurilish ikonkasi); atlasda yo'q obyektlar uchun umumiy belgi
static func picture(on: CanvasItem, k: String, owner_id: int, r: Rect2, side := -1) -> void:
	on.draw_rect(r.grow(1), Color("40394a"))
	on.draw_rect(r, Color("121016"))
	var d := DB.def_of(k)
	if d.has("pilot"):
		# robot + mashina: mashina rasmi, burchagida robot
		var team := DB.icon_row(owner_id)
		on.draw_texture_rect_region(Sprites.icons, r, Sprites.icon_rect(Sprites.skin(d.hull, owner_id), team))
		on.draw_texture_rect_region(Sprites.icons, Rect2(r.position, r.size * 0.55), Sprites.icon_rect(Sprites.skin(d.pilot, owner_id), team))
		return
	if k in Sprites.ui.icons: on.draw_texture_rect_region(Sprites.icons, r, Sprites.icon_rect(Sprites.skin(k, owner_id, side), DB.icon_row(owner_id)))
	else:
		# qurib bo'lmaydigan obyekt (ştab, neft, fuqaro binosi): dunyodagi rasmining kichigi
		var t := Sprites.thumb(k, owner_id, Vector2i(r.size), side)
		if t: on.draw_texture(t, (r.get_center() - t.get_size() / 2).round())
		else: Icons.put(on, "building", r.get_center() - Vector2(12, 12), 24, DIM)

## Ikonka va son; keyingi bo'sh joyni qaytaradi
func _chip(at: Vector2, id: String, t: String, c: Color) -> Vector2:
	Icons.put(_info, id, at, 12, c)
	_str(_info, at + Vector2(15, 10), t, 11, TEXT)
	return at + Vector2(19 + UiTheme.font(11).get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(11)).x, 0)

## Tavsif: so'zlar bo'yicha qatorlarga bo'linadi, sig'maganining oxiriga uch nuqta
func _para(at: Vector2, t: String, w: float, lines: int, c: Color) -> void:
	var f := UiTheme.font(11)
	var wide := func(q: String) -> float: return f.get_string_size(q, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(11)).x
	var out: Array[String] = [""]
	for word in t.split(" ", false):
		var next := word if out[-1] == "" else out[-1] + " " + word
		if out[-1] == "" or wide.call(next) <= w: out[-1] = next
		else: out.append(word)
	if out.size() > lines:
		out.resize(lines)
		while wide.call(out[-1] + "...") > w and " " in out[-1]: out[-1] = out[-1].left(out[-1].rfind(" "))
		out[-1] = out[-1].rstrip(".,:;") + "..."
	for i in out.size(): _str(_info, at + Vector2(0, i * 14), out[i], 11, c)

## Hech narsa tanlanmagan: qo'shin, yig'uvchilar (bekori alohida), binolar, daromad
func _draw_summary(W: float) -> void:
	var army := 0
	var miners := 0
	var idle := 0
	var blds := 0
	for e in S.entities:
		if e.owner != 0 or e.dead: continue
		if e.kind == "harvester":
			miners += 1
			if e.order == "idle" and e.hs in ["idle", "wait"]: idle += 1
		elif e.is_unit: army += 1
		elif e.kind != "wall" and not e.def.has("hold"): blds += 1
	var y2 := _info.size.y - 32
	var x2 := floorf(W / 2) + 4
	Icons.put(_info, "infantry", Vector2(8, 8), 24)
	_str(_info, Vector2(40, 27), str(army), 13, TEXT)
	Icons.put(_info, "building", Vector2(x2, 8), 24)
	_str(_info, Vector2(x2 + 32, 27), str(blds), 13, TEXT)
	var r := Rect2(4, y2 - 2, x2 - 12, 28)
	_cells.append([r, "miner"])
	if r.has_point(_info.get_local_mouse_position()): _info.draw_rect(r, Color("2b2631"))
	_pic("harvester", 0, Rect2(6, y2, 32, 24))
	_str(_info, Vector2(44, y2 + 19), str(miners), 13, TEXT if miners else RED)
	if idle:
		Icons.put(_info, "clock", Vector2(66, y2 + 7), 12, Color("ffb070"))
		_str(_info, Vector2(81, y2 + 19), str(idle), 13, Color("ffb070"))
	Icons.put(_info, "coin", Vector2(x2, y2), 24, GOLD)
	_str(_info, Vector2(x2 + 32, y2 + 19), "+%d" % _income() if _income() >= 0 else "...", 13, GOLD)

func _draw_info() -> void:
	if S == null: return
	_cells.clear()
	var tall := _info.size.y > 70
	var W := _info.size.x
	_info.draw_style_box(_info_box, Rect2(Vector2.ZERO, _info.size))
	if _hover != "" or _sel.size() == 1:   # nom qatori alohida plitada
		_info.draw_rect(Rect2(2, 2, W - 4, 15), Color("2b2631"))
		_info.draw_rect(Rect2(2, 2, 3, 15), GOLD if _hover != "" else Color(DB.teams[_sel[0].owner].color))
		_info.draw_rect(Rect2(2, 17, W - 4, 1), Color("0d0b0f"))
	if _hover != "":
		if _hover.begins_with("up:"):
			var up: Dictionary = DB.upgrades[_hover.substr(3)]
			_str(_info, Vector2(9, 15), up.name, 12, TEXT)
			_str(_info, Vector2(W - 56, 15), "$%d" % up.cost, 12, GOLD, 50, HORIZONTAL_ALIGNMENT_RIGHT)
			_para(Vector2(6, 33), up.desc, W - 12, 3 if tall else 2, DIM)
			return
		var d := DB.def_of(_hover)
		_str(_info, Vector2(9, 15), d.name, 12, TEXT)
		_str(_info, Vector2(W - 56, 15), "$%d" % Economy.cost_of(_hover), 12, GOLD, 50, HORIZONTAL_ALIGNMENT_RIGHT)
		var at := Vector2(6, 22)
		at = _chip(at, "heart", str(int(d.hp)), Color("ff6a5a"))
		var pw := int(d.get("power", 0))
		if pw: at = _chip(at, "bolt", "%+d" % pw, Color("3ccf5a") if pw > 0 else Color("ffb070"))
		if d.has("weapon"): at = _chip(at, "amove", str(d.weapon.range).trim_suffix(".0"), Color("ff8a5a"))
		if d.has("speed"): at = _chip(at, "move", str(int(d.speed)), DIM)
		if Combat.role(d) != "":
			var q: Array = ROLE[Combat.role(d)]
			_chip(at, q[1], "", q[2])
		var why := Economy.blocked(S, 0, _hover)
		if d.has("strong"):
			for i in 2:
				Icons.put(_info, "check" if i == 0 else "skull", Vector2(5 + i * W / 2, 44), 12, Color("9cff9c") if i == 0 else Color("ff6a5a"))
				var l: Array = d.strong if i == 0 else d.weak
				for j in l.size(): _pic(l[j], 1, Rect2(20 + i * W / 2 + j * 29, 39, 28, 21))
		else: _para(Vector2(6, 47), d.desc, W - 12, (2 if why != "" else 3) if tall else 1, DIM)
		if why != "" and tall:
			Icons.put(_info, "lock", Vector2(5, 65), 12, Color("ffb070"))
			_str(_info, Vector2(20, 76), why, 11, Color("ffb070"), W - 24)
		return
	if _sel.is_empty() and S.time > 60:
		_draw_summary(W)
		return
	if _sel.is_empty():
		var hints: Array = [["L", "select", ""], ["R", "move", ""], ["A", "amove", ""], ["S", "stop", ""]]
		for i in hints.size():
			var h: Array = hints[i]
			var at := Vector2(16 + i % 2 * W / 2, 10 + i / 2 * (_info.size.y - 38) / 1.0)
			if h[0] in ["L", "R"]: Icons.put(_info, "mouse", at, 24, DIM, h[0] == "R")
			elif h[0] != "":
				_info.draw_rect(Rect2(at + Vector2(2, 2), Vector2(20, 20)), DIM, false, 1)
				_str(_info, at + Vector2(2, 17), h[0], 13, DIM, 20, HORIZONTAL_ALIGNMENT_CENTER)
			Icons.put(_info, h[1], at + Vector2(38, 0), 24, Color("b9cf4c"))
		return
	if _sel.size() > 1:
		var cnt := {}
		var hp := {}
		for e in _sel:
			cnt[e.kind] = cnt.get(e.kind, 0) + 1
			hp[e.kind] = hp.get(e.kind, 0.0) + e.hp / e.max_hp
		var i := 0
		var per := 5
		for k: String in cnt:
			if i >= per * (2 if _info.size.y > 70 else 1): break
			var r := Rect2(4 + i % per * 43, 4 + i / per * 39, 40, 30)
			_pic(k, 0, r)
			_cells.append([r.grow_individual(0, 0, 0, 5), k])
			if _cells[-1][0].has_point(_info.get_local_mouse_position()): _info.draw_rect(r.grow(-0.5), GREEN, false, 1)
			var part: float = clampf(hp[k] / cnt[k], 0, 1)
			_info.draw_rect(Rect2(r.position + Vector2(0, 31), Vector2(40, 3)), Color("0d0b0f"))
			_info.draw_rect(Rect2(r.position + Vector2(0, 31), Vector2(roundf(40 * part), 3)), _hp_color(part))
			_info.draw_string_outline(UiTheme.font(13), r.position + Vector2(0, 28), str(cnt[k]), HORIZONTAL_ALIGNMENT_RIGHT, 38, UiTheme.px(13), 4, Color.BLACK)
			_str(_info, r.position + Vector2(0, 28), str(cnt[k]), 13, GOLD, 38, HORIZONTAL_ALIGNMENT_RIGHT)
			i += 1
		return
	var e := _sel[0]
	# uzun nomlar ham sig'sin: nom butun enida, rasm uning ostida
	_pic(e.kind, e.owner, Rect2(4, 19, 64, 48) if _info.size.y > 70 else Rect2(4, 19, 53, 40), e.side)
	var x := 74.0
	_str(_info, Vector2(9, 14), e.def.name, 11, TEXT)
	var f := clampf(e.hp / e.max_hp, 0, 1)
	UiTheme.meter(_info, Rect2(x, 21, W - x - 7, 7), f, _hp_color(f))
	var chips: Array[Array] = [["heart", "%d/%d" % [ceili(e.hp), e.max_hp], Color("ff6a5a")]]
	if Combat.role(e.def) != "": chips.append([ROLE[Combat.role(e.def)][1], "", ROLE[Combat.role(e.def)][2]])
	if e.kills: chips.append(["skull", str(e.kills), DIM])
	if e.rank(): chips.append(["star", str(e.rank()), GOLD])
	if e.kind == "harvester": chips.append(["ore", str(int(e.cargo)), Color("9fc8e8")])
	if e.kind == "tech" and e.owner == 0: chips.append(["star", "%d/%d" % [S.players[0].upgrades.size(), DB.upgrades.size()], GOLD])
	if e.def.has("ammo"): chips.append(["ammo", "%d/%d" % [e.ammo, e.def.ammo], GOLD])
	if e.def.has("garrison"): chips.append(["infantry", "%d/%d" % [e.garrison.size(), e.gar_cap()], TEXT])
	if e.is_unit and S.relief and not e.is_air() and not e.naval and S.level(e) > 0: chips.append(["high", "+15%", Color("ffe09a")])
	if S.in_cover(e): chips.append(["tree", "-25%", Color("5fbf4a")])
	if e.stance: chips.append(["hold" if e.stance == Ent.HOLD else "cease", "", Color("7db8ff") if e.stance == Ent.HOLD else Color("ff8a5a")])
	if e.patrol: chips.append(["patrol", "", Color("7db8ff")])
	elif not e.queue.is_empty(): chips.append(["queue", str(e.queue.size()), Color("b9cf4c")])
	var at := Vector2(x, 36)
	for q in chips.slice(1) if _info.size.y < 70 else chips:
		if at.x + 34 > W: at = Vector2(x, at.y + 16)
		at = _chip(at, q[0], q[1], q[2])
	# zavod: navbatdagilar, birinchisining ostida jarayon chizig'i
	if e.owner != 0 or e.is_unit or not tall: return
	var qx := x
	for c: String in _cats_of(e.kind):
		var q: Player.Queue = S.players[0].queues[c]
		for j in q.list.size():
			if qx + 34 > W: return
			_pic(q.list[j], 0, Rect2(qx, 52, 32, 24))
			if j == 0:
				_info.draw_rect(Rect2(qx, 77, 32, 3), Color("0d0b0f"))
				_info.draw_rect(Rect2(qx, 77, roundf(32 * (1.0 if q.ready else clampf(q.progress / Economy.cost_of(q.list[0]), 0, 1))), 3), Color("9cff9c"))
			qx += 35

static func _hp_color(f: float) -> Color:
	return Color("3ccf5a") if f > 0.5 else Color("ffc04a") if f > 0.25 else Color("ff6a4a")

func _info_text(sel: Array[Ent]) -> String:
	if sel.is_empty() and S.time > 60: return "Qöşin, binolar, yiğuvçilar va daqiqalik daromad\nYiğuvçini bosing: bekor turganini topiş (N)"
	if sel.is_empty(): return "Çap tugma: tanlaş, ramka\nÖng tugma: buyruq, sudrab kamera\nA yoki Ctrl+öng: hujumkor yuriş\nShift+öng: buyruqni navbatga qöşiş\nS: töxta, D: ştab joylaştiriş, H: baza\nCtrl+1..9: guruh saqlaş"
	if sel.size() > 1:
		var cnt := {}
		for e in sel: cnt[e.def.name] = cnt.get(e.def.name, 0) + 1
		return "Tanlangan: %d\n" % sel.size() + ", ".join(cnt.keys().map(func(k: String) -> String: return "%s ×%d" % [k, cnt[k]])) + "\nRasmni bosing: faqat şu tur qoladi, Shift bilan: şu tur çiqariladi"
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
	if Combat.role(e.def) != "": out += "\n" + ROLE[Combat.role(e.def)][0]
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
		# har tur va holatdan bittasi yetadi: katta guruhda hamma juftlik tekshirilmaydi
		var uniq := {}
		for e: Ent in own: uniq[[e.kind, e.garrison.is_empty(), e.owner]] = e
		var some: Array = uniq.values()
		if some.any(func(v: Ent) -> bool: return some.any(func(u: Ent) -> bool: return Combat.can_board(u, v))): a.append(["board", "board", "Robotlar maşinalarga çiqsin (B)", "B", GOLD])
		elif own.any(func(v: Ent) -> bool: return not v.garrison.is_empty()): a.append(["board", "unboard", "Robotni maşinadan tuşiriş (B)", "B", GOLD])
		if sel.any(func(e: Ent) -> bool: return e.kind == "mcv"): a.append(["deploy", "deploy", "Ştabni joylaştiriş (D)", "D", GOLD])
	elif b:
		if b.kind == "house":
			if not b.garrison.is_empty(): a = [["evac", "evac", "Robotlarni çiqariş", "", GOLD]]
		else:
			if b.kind == "tech" and b.built >= 1:
				for id: String in DB.upgrades:
					var d: Dictionary = DB.upgrades[id]
					a.append(["up:" + id, d.icon, "%s — $%d\n%s" % [d.name, d.cost, d.desc], "", GOLD])
			if b.def.has("produces"): a.append(["primary", "primary", "Asosiy bino: yangi birliklar şu yerdan çiqadi", "", GOLD])
	var key := str(a)
	if key == _act_key:
		_refresh_upgrades()
		return
	_act_key = key
	for c in _acts.get_children(): c.queue_free()
	_act_btn.clear()
	if _hover.begins_with("up:"): _hover = ""
	var per := 6 if a.size() > 7 else maxi(1, a.size())   # ko'p bo'lsa ikki qator
	var w := minf(35, floorf((_acts.size.x - 2 * (per - 1)) / per))
	for q in a:
		var btn := IconButton.new(q[1], q[2], Vector2(w, 32), q[4], q[3])
		btn.toggle_mode = q.size() > 5
		btn.set_pressed_no_signal(q.size() > 5 and q[5])
		btn.pressed.connect(func() -> void: action.emit(q[0]))
		_acts.add_child(btn)
		_act_btn[q[0]] = btn
		if q[0].begins_with("up:"):
			btn.pressed.connect(_set_hover.bind(q[0]))
			btn.mouse_entered.connect(_set_hover.bind(q[0]))
			btn.mouse_exited.connect(func() -> void: if _hover == q[0]: _hover = "")
	_refresh_upgrades()

## Bajarilgani belgi bilan, hozirgisi jarayon chizig'i bilan, qolganlari kutib turadi (xira)
func _refresh_upgrades() -> void:
	var p := S.players[0]
	for k: String in _act_btn:
		if not k.begins_with("up:"): continue
		var id := k.substr(3)
		var b: IconButton = _act_btn[k]
		b.badge = p.upgrades.has(id)
		b.progress = p.research_p / DB.upgrades[id].cost if p.research == id else -1.0
		b.disabled = not b.badge and p.research != "" and p.research != id
		b.queue_redraw()
