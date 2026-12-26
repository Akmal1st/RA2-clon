class_name Lobby
extends VBoxContainer
## Tezkor jang sahifasi: chapda o'yinchilar (rang, fraksiya, koloniya, qiyinlik, jamoa),
## o'ngda tanlangan o'yinchining koloniya kartalari va xarita sxemasi.
## Qator: {faction, colony ("" — tasodifiy), difficulty, team, color, pos}; 0-qator — odam

signal start(seed_: int, size: int, lobby: Array, theme: String, gen: int, supers: bool)
signal cancel

## Klassik RTS xaritalari hajmida: eng kichigi 74, 2 kishilik odatda 112, 4 kishilik 124, 6-8 kishilik 140-156, eng kattasi 196
const SIZES: Array[int] = [74, 96, 112, 124, 140, 156, 196]
const SIZE_NAMES: Array[String] = ["Mitti", "Kiçik", "Örta", "Keng", "Katta", "Juda katta", "Ulkan"]
const OLD_SIZES: Array[int] = [0, 0, 1, 3, 5]   # 2.5.1 gacha tanlov tartib raqami bilan saqlangan (48..160)
const MAX := 8
const GOLD := Color("ffc04a")
const DIM := Color("978da1")

var rows: Array = []
var size_i := 0
var sel := 0              # koloniyasi tanlanayotgan qator
var time_of := "kun"      # Look.NAMES kaliti yoki "" — tasodifiy
var land := 0             # Look.LANDS raqami yoki -1 — tasodifiy
var supers := true        # superqurol qurish mumkinmi (hamma uchun)
var _time: OptionButton
var moved := false        # joylar qo'lda almashtirilgan
var _list := VBoxContainer.new()
var _cards := GridContainer.new()
var _who := Label.new()
var _desc := Label.new()
var _map := Control.new()
var _seed := LineEdit.new()
var _size := OptionButton.new()
var _add: Button
var _info := Label.new()

func _init(last: Dictionary) -> void:
	add_theme_constant_override("separation", 8)
	_load(last)
	var main := HBoxContainer.new()
	main.add_theme_constant_override("separation", 14)
	add_child(main)
	var left := VBoxContainer.new()
	left.custom_minimum_size = Vector2(520, 372)
	main.add_child(left)
	_list.add_theme_constant_override("separation", 4)
	left.add_child(_list)
	var tools := HBoxContainer.new()
	left.add_child(tools)
	_add = _btn("Raqib qöşiş", add, tools)
	_add.icon = Icons.tex("plus")
	_btn("Har kim özi uçun", func() -> void: for i in rows.size(): rows[i].team = i, tools).tooltip_text = "Hamma bir-biriga duşman"
	_btn("Hamma sizga qarşi", func() -> void: for i in rows.size(): rows[i].team = mini(i, 1), tools).tooltip_text = "Barça raqiblar bitta jamoada"
	_btn("İkki jamoa", func() -> void: for i in rows.size(): rows[i].team = i % 2, tools).tooltip_text = "Öyinçilar teng ikkiga bölinadi"
	var sup := CheckBox.new()
	sup.name = "Super"
	sup.text = "Superqurollar"
	sup.tooltip_text = "Orbital zarba stansiyasi va Raketa şaxtasi. Öçirilsa, hamma öyinçi va raqiblar ularni qura olmaydi"
	sup.button_pressed = supers
	sup.toggled.connect(func(on: bool) -> void: Snd.play("click"); supers = on)
	left.add_child(sup)
	var right := VBoxContainer.new()
	right.custom_minimum_size.x = 340
	main.add_child(right)
	_who.add_theme_color_override("font_color", GOLD)
	right.add_child(_who)
	_cards.columns = 3
	right.add_child(_cards)
	_desc.custom_minimum_size = Vector2(340, 50)
	_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	UiTheme.type(_desc, 12)
	_desc.add_theme_color_override("font_color", Color("c6bdcd"))
	right.add_child(_desc)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	right.add_child(row)
	_map.custom_minimum_size = Vector2(196, 104)
	_map.tooltip_text = "Bazalar joylaşuvi: çapdagi qatorni tanlab, joyni bosing"
	_map.draw.connect(_draw_map)
	_map.gui_input.connect(_map_input)
	row.add_child(_map)
	var opts := VBoxContainer.new()
	opts.size_flags_horizontal = SIZE_EXPAND_FILL
	row.add_child(opts)
	for i in SIZES.size(): _size.add_item("%s %d" % [SIZE_NAMES[i], SIZES[i]])
	_size.tooltip_text = "Xarita ölçami"
	_size.item_selected.connect(func(i: int) -> void: size_i = i; _refresh())
	opts.add_child(_size)
	var kinds := _pick(Look.LANDS.map(func(q: Array) -> String: return q[0]) + ["Tasodifiy tur"], land if land >= 0 else Look.LANDS.size(), func(i: int) -> void: land = i if i < Look.LANDS.size() else -1; _grow(), 0, "Xarita turi", opts)
	kinds.name = "Tur"
	for i in Look.LANDS.size(): kinds.set_item_tooltip(i, Look.LANDS[i][1])
	var times: Array = Look.times() + [""]
	var pick := _pick(Look.times().map(func(k: String) -> String: return Look.NAMES[k]) + ["Tasodifiy vaqt"], times.find(time_of), func(i: int) -> void: time_of = times[i], 0, "Kun vaqti yoki fasl: faqat köriniş, qoidalar özgarmaydi", opts)
	pick.name = "Vaqt"
	_time = pick
	_seed.placeholder_text = "Xarita raqami"
	_seed.tooltip_text = "Böş qoldirilsa, xarita tasodifiy böladi"
	opts.add_child(_seed)
	UiTheme.type(_info, 11)
	_info.add_theme_color_override("font_color", DIM)
	opts.add_child(_info)
	var foot := HBoxContainer.new()
	foot.alignment = BoxContainer.ALIGNMENT_CENTER
	foot.add_theme_constant_override("separation", 10)
	add_child(foot)
	for q: Array in [["Orqaga", func() -> void: cancel.emit()], ["Boşlaş", go]]:
		var b := _btn(q[0], q[1], foot)
		b.custom_minimum_size = Vector2(140, 36)
		b.icon = Icons.big(GameMenu.ICON[q[0]])
		b.add_theme_constant_override("h_separation", 10)
	foot.get_child(1).add_theme_color_override("font_color", GOLD)
	_refresh()

## Oxirgi tanlov; eski ko'rinishi ({faction, colony, difficulty, size}) ham o'qiladi
func _load(last: Dictionary) -> void:
	size_i = saved_size(int(last.get("size", SIZES[0])))
	for q: Dictionary in last.get("players", []):
		rows.append({faction = int(q.faction), colony = str(q.colony), difficulty = str(q.difficulty), team = int(q.team), color = int(q.color), pos = int(q.pos)})
	# eski tanlovda Legionning odatdagi rangi qizil edi
	if not last.has("hues") and not rows.any(func(q: Dictionary) -> bool: return q.color == DB.HOME[1]):
		for q in rows: if q.faction == 1 and q.color == 1: q.color = DB.HOME[1]
	time_of = str(last.get("theme", "kun"))
	land = clampi(int(last.get("land", 0)), -1, Look.LANDS.size() - 1)
	if time_of != "" and not time_of in Look.times(): time_of = "kun"
	supers = bool(last.get("supers", true))
	moved = last.get("moved", false) and not rows.is_empty()
	if rows.size() < 2:
		var f := int(last.get("faction", 0))
		var d: String = last.get("difficulty", "normal")
		var c: String = last.get("colony", "")
		rows = [{faction = f, colony = c, difficulty = d, team = 0, color = DB.HOME[f], pos = 0}, {faction = 1 - f, colony = "", difficulty = d, team = 1, color = DB.HOME[1 - f], pos = 1}]
	if rows[0].colony == "": rows[0].colony = DB.colonies_of(rows[0].faction)[0]

func _btn(t: String, act: Callable, to: Control) -> Button:
	var b := Button.new()
	b.text = t
	UiTheme.type(b, 13)
	b.pressed.connect(func() -> void:
		Snd.play("click")
		act.call()
		_refresh())
	to.add_child(b)
	return b

func slots() -> int:
	return Sim.slots_for(rows.size())

## Saqlangan tanlov (katak soni, eskisida tartib raqami) -> SIZES dagi joyi
static func saved_size(was: int) -> int:
	return OLD_SIZES[clampi(was, 0, 4)] if was < 10 else maxi(0, SIZES.find(was))

## n o'yinchi sig'adigan eng kichik o'lcham
static func min_size(n: int, kind := 0) -> int:
	if n > 6: return 3
	return 0 if n <= (2 if kind == 3 else 4) else 1   # yarim orol: yon quruqliklarga joy kerak

func add() -> void:
	if rows.size() >= MAX: return
	var used := rows.map(func(q: Dictionary) -> int: return q.color)
	var teams := rows.map(func(q: Dictionary) -> int: return q.team)
	var c := DB.HOME[rows.size() % 2]
	if c in used: c = 0
	while c in used: c += 1
	var t := 0
	while t in teams: t += 1
	rows.append({faction = rows.size() % 2, colony = "", difficulty = rows[-1].difficulty, team = t, color = c, pos = 0})
	moved = false
	_grow()

func remove(i: int) -> void:
	if i == 0 or rows.size() <= 2: return
	rows.remove_at(i)
	sel = 0
	moved = false
	_grow()

func _grow() -> void:
	size_i = maxi(size_i, min_size(rows.size(), land))

## Joylar: ittifoqchilar yonma-yon, qolganlari doira bo'ylab teng oraliqda
func _seat() -> void:
	var n := slots()
	if moved and rows.all(func(q: Dictionary) -> bool: return q.pos < n): return
	moved = false
	var order: Array = range(rows.size())
	order.sort_custom(func(a: int, b: int) -> bool: return a < b if rows[a].team == rows[b].team else rows[a].team == rows[0].team or (rows[b].team != rows[0].team and rows[a].team < rows[b].team))
	for k in order.size(): rows[order[k]].pos = roundi(k * n / float(rows.size())) % n

func _pick(list: Array, at: int, act: Callable, width: float, tip: String, to: Control) -> OptionButton:
	var o := OptionButton.new()
	for s: String in list: o.add_item(s)
	o.select(at)
	o.custom_minimum_size.x = width
	o.clip_text = true
	o.tooltip_text = tip
	UiTheme.type(o, 12)
	o.item_selected.connect(func(i: int) -> void: act.call(i); _refresh())
	to.add_child(o)
	return o

func _refresh() -> void:
	_seat()
	sel = mini(sel, rows.size() - 1)
	for c in _list.get_children() + _cards.get_children():
		c.get_parent().remove_child(c)
		c.queue_free()
	for i in rows.size(): _row(i)
	for i in range(rows.size(), MAX): _free_slot(i)
	_add.disabled = rows.size() >= MAX
	_size.select(size_i)
	for i in SIZES.size(): _size.set_item_disabled(i, i < min_size(rows.size(), land))
	_info.text = ("Temirga boy yarim orol\n" if land == 3 else "") + "%d / %d öyinçi" % [rows.size(), MAX]
	# cho'l va qishning o'zi mavzu: kun vaqti faqat vodiyda tanlanadi
	_time.disabled = land > 0 and Look.LANDS[land][2] != ""
	_time.tooltip_text = "%s xaritasining öz körinişi bor" % Look.LANDS[land][0] if _time.disabled else "Kun vaqti yoki fasl: faqat köriniş, qoidalar özgarmaydi"
	# koloniya kartalari
	var q: Dictionary = rows[sel]
	_who.text = "%s: koloniyani tanlang" % name_of(sel)
	for id: String in ([] if sel == 0 else [""]) + DB.colonies_of(q.faction): _card(id)
	_describe(q.colony)
	_map.queue_redraw()

static func name_of(i: int) -> String:
	return "Siz" if i == 0 else "Raqib %d" % i

func _row(i: int) -> void:
	var q: Dictionary = rows[i]
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 3)
	r.custom_minimum_size.y = 32
	_list.add_child(r)
	var c := Button.new()
	c.custom_minimum_size = Vector2(28, 28)
	c.tooltip_text = "Rangi: %s (almaştiriş uçun bosing)" % DB.colors[q.color].title
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(DB.colors[q.color].color)
	sb.border_color = Color(DB.colors[q.color].dark)
	sb.set_border_width_all(3)
	for k in ["normal", "hover", "pressed"]: c.add_theme_stylebox_override(k, sb)
	c.pressed.connect(func() -> void: next_color(i); _refresh())
	r.add_child(c)
	var n := Label.new()
	n.text = name_of(i) if i == 0 or q.team != rows[0].team else "İttifoqçi"
	n.custom_minimum_size.x = 62
	UiTheme.type(n, 13)
	n.add_theme_color_override("font_color", GOLD if i == sel else Color("f1e7da"))
	r.add_child(n)
	_pick(["Şimol", "Legion"], q.faction, func(f: int) -> void:
		q.faction = f
		q.colony = "" if i else DB.colonies_of(f)[0]
		# rangi fraksiyaniki bo'lsa va narigisi bo'sh bo'lsa, u ham almashadi
		if q.color == DB.HOME[1 - f] and not rows.any(func(o: Dictionary) -> bool: return o.color == DB.HOME[f]): q.color = DB.HOME[f]
		sel = i, 78, "Fraksiya", r)
	var k := Button.new()
	k.custom_minimum_size = Vector2(138, 0)
	k.clip_text = true
	k.alignment = HORIZONTAL_ALIGNMENT_LEFT
	UiTheme.type(k, 12)
	k.text = "Tasodifiy" if q.colony == "" else colony(q.colony).name
	k.tooltip_text = "Koloniya: bosing va öng tomondan tanlang"
	if i == sel: k.add_theme_color_override("font_color", GOLD)
	k.pressed.connect(func() -> void: sel = i; _refresh())
	r.add_child(k)
	if i:
		var levels: Array = DB.c.DIFFICULTY.keys()
		_pick(DB.c.DIFFICULTY.values().map(func(d: Dictionary) -> String: return d.name), levels.find(q.difficulty), func(d: int) -> void: q.difficulty = levels[d], 76, "Qiyinlik", r)
	else:
		# ko'rinmas o'rinbosar: jamoa ustuni boshqa qatorlar bilan bir chiziqda tursin
		var gap := _pick(DB.c.DIFFICULTY.values().map(func(d: Dictionary) -> String: return d.name), 1, func(_d: int) -> void: pass, 76, "", r)
		gap.modulate.a = 0
		gap.disabled = true
		gap.mouse_filter = MOUSE_FILTER_IGNORE
	_pick(range(1, MAX + 1).map(func(t: int) -> String: return "%d-jamoa" % t), q.team, func(t: int) -> void: q.team = t, 84, "Jamoa: bir xil raqamlilar ittifoqçi", r)
	if i and rows.size() > 2:
		var x := _btn("×", remove.bind(i), r)
		x.custom_minimum_size.x = 28
		x.tooltip_text = "Olib taşlaş"

## Bo'sh joy: bosilsa yangi raqib qo'shiladi
func _free_slot(i: int) -> void:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, 32)
	c.tooltip_text = "Raqib qöşiş"
	c.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	c.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var over := [false]
	c.draw.connect(func() -> void:
		var col := Color("b9cf4c") if over[0] else Color("3b3445")
		c.draw_rect(Rect2(Vector2(0, 2), c.size - Vector2(0, 4)), Color("211d26") if over[0] else Color("17141b"))
		for x in range(0, int(c.size.x), 12):
			for y: float in [2.0, c.size.y - 3]: c.draw_rect(Rect2(x, y, minf(7, c.size.x - x), 1), col)
		for x: float in [0.0, c.size.x - 1]: c.draw_rect(Rect2(x, 2, 1, c.size.y - 4), col)
		Icons.put(c, "plus", Vector2(8, 10), 12, col.lightened(0.2))
		c.draw_string(UiTheme.font(12), Vector2(34, 20), "Böş joy", HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(12), DIM if over[0] else Color("5f5670")))
	c.mouse_entered.connect(func() -> void: over[0] = true; c.queue_redraw())
	c.mouse_exited.connect(func() -> void: over[0] = false; c.queue_redraw())
	c.gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.button_index == 1 and ev.pressed:
			Snd.play("click")
			add()
			_refresh())
	c.name = "Bosh%d" % i
	_list.add_child(c)

func next_color(i: int) -> void:
	var c: int = rows[i].color
	for k in DB.colors.size():
		c = (c + 1) % DB.colors.size()
		if not rows.any(func(q: Dictionary) -> bool: return q.color == c): break
	rows[i].color = c

static func colony(id: String) -> Dictionary:
	for k: Dictionary in DB.c.COLONIES: if k.id == id: return k
	return {}

func _describe(id: String) -> void:
	if id == "":
		_desc.text = "Koloniya jang boşida tasodifiy tanlanadi."
		return
	var k := colony(id)
	_desc.text = "%s · $%d\n%s" % [DB.def_of(k.element).name, Economy.cost_of(k.element), k.desc]

func _card(id: String) -> void:
	var on: bool = rows[sel].colony == id
	var over := [false]
	var c := Control.new()
	c.custom_minimum_size = Vector2(120, 70)
	c.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	c.draw.connect(func() -> void:
		var box := Rect2(Vector2.ZERO, c.size)
		c.draw_rect(box, Color("383241") if on else Color("211d26") if over[0] else Color("121016"))
		if id == "": c.draw_string(UiTheme.font(30), Vector2(0, 38), "?", HORIZONTAL_ALIGNMENT_CENTER, c.size.x, UiTheme.px(30), DIM)
		else: c.draw_texture_rect_region(Sprites.icons, Rect2((c.size.x - 64) / 2, 2, 64, 48), Sprites.icon_rect(Sprites.skin(colony(id).element, 0, rows[sel].faction), 2 if rows[sel].faction else 0))
		c.draw_string(UiTheme.font(11), Vector2(2, 64), "Tasodifiy" if id == "" else str(colony(id).name), HORIZONTAL_ALIGNMENT_CENTER, c.size.x - 4, UiTheme.px(11), GOLD if on else Color("f1e7da"))
		c.draw_rect(box, GOLD if on else Color("b9cf4c") if over[0] else Color("352f3e"), false, 2 if on else 1))
	c.mouse_entered.connect(func() -> void: over[0] = true; c.queue_redraw(); _describe(id))
	c.mouse_exited.connect(func() -> void: over[0] = false; c.queue_redraw(); _describe(rows[sel].colony))
	c.gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.button_index == 1 and ev.pressed:
			Snd.play("click")
			rows[sel].colony = id
			_refresh())
	_cards.add_child(c)

# ---------- Xarita sxemasi ----------
func spot_at(k: int) -> Vector2:
	var s := MapGen2.seats(slots(), maxi(land, 0))[k]
	return _map.custom_minimum_size / 2 + s * (_map.custom_minimum_size / 2 - Vector2(14, 14))

func _draw_map() -> void:
	var box := Rect2(Vector2.ZERO, _map.custom_minimum_size)
	_map.draw_rect(box, Color("121016"))
	var o := box.size / 2
	if land == 3: _draw_coast(box)
	else: _draw_grid(box, o)
	_map.draw_rect(box, Color("6a6076"), false, 1)
	var font := UiTheme.font(12)
	for k in slots():
		var p := spot_at(k)
		var who := -1
		for i in rows.size(): if rows[i].pos == k: who = i
		if who < 0:
			_map.draw_arc(p, 8, 0, TAU, 20, Color("6a6076"), 1.5)
			continue
		_map.draw_circle(p, 10, Color(DB.colors[rows[who].color].dark))
		_map.draw_circle(p, 8, Color(DB.colors[rows[who].color].color))
		if who == sel: _map.draw_arc(p, 12, 0, TAU, 24, GOLD, 1.5)
		var t := "S" if who == 0 else str(who)
		_map.draw_string_outline(font, p + Vector2(-10, 5), t, HORIZONTAL_ALIGNMENT_CENTER, 20, UiTheme.px(12), 4, Color.BLACK)
		_map.draw_string(font, p + Vector2(-10, 5), t, HORIZONTAL_ALIGNMENT_CENTER, 20, UiTheme.px(12))

## Yarim orol sxemasi: shimoldagi quruqlik, yonlari (3+ o'yinchi) va dengizdagi boy konlar
func _draw_coast(box: Rect2) -> void:
	var c := box.size
	var ground := Color("3d5a34")
	_map.draw_rect(box, Color("1e4a6c"))
	_map.draw_rect(Rect2(0, 0, c.x, c.y * 0.36), ground)
	if slots() > 2: for x: float in [0.0, 0.8]: _map.draw_rect(Rect2(c.x * x, 0, c.x * 0.2, c.y), ground)
	var p := PackedVector2Array()
	for q: Array in [[0.44, 0.34], [0.44, 0.5], [0.36, 0.6], [0.36, 0.8], [0.44, 0.9], [0.56, 0.9], [0.64, 0.8], [0.64, 0.6], [0.56, 0.5], [0.56, 0.34]]: p.append(Vector2(q[0], q[1]) * c)
	_map.draw_colored_polygon(p, ground)
	for q: Array in [[0.5, 0.5], [0.43, 0.66], [0.57, 0.66], [0.5, 0.8]]: _map.draw_rect(Rect2((Vector2(q[0], q[1]) * c).round() - Vector2(3, 2), Vector2(6, 4)), GOLD)

## Xarita rombi va kataklari
func _draw_grid(box: Rect2, o: Vector2) -> void:
	_map.draw_colored_polygon(PackedVector2Array([Vector2(o.x, 2), Vector2(box.size.x - 2, o.y), Vector2(o.x, box.size.y - 2), Vector2(2, o.y)]), Color(["2a3a2a", "5a4428", "46566a", "24465e"][maxi(land, 0)]))
	for i in range(1, 6):
		var f := i / 6.0
		_map.draw_line(Vector2(o.x, 2).lerp(Vector2(2, o.y), f), Vector2(box.size.x - 2, o.y).lerp(Vector2(o.x, box.size.y - 2), f), Color(["354a34", "6e5634", "5a6c82", "35607c"][maxi(land, 0)]))
		_map.draw_line(Vector2(o.x, 2).lerp(Vector2(box.size.x - 2, o.y), f), Vector2(2, o.y).lerp(Vector2(o.x, box.size.y - 2), f), Color(["354a34", "6e5634", "5a6c82", "35607c"][maxi(land, 0)]))

func _map_input(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton and ev.button_index == 1 and ev.pressed): return
	for k in slots(): if ev.position.distance_to(spot_at(k)) < 13: place(sel, k)

## Tanlangan o'yinchini k-joyga ko'chirish; band bo'lsa o'rin almashadi
func place(i: int, k: int) -> void:
	for q: Dictionary in rows: if q.pos == k: q.pos = rows[i].pos
	rows[i].pos = k
	moved = true
	Snd.play("click")
	_refresh()

# ---------- Boshlash ----------
func same_team() -> bool:
	return rows.all(func(q: Dictionary) -> bool: return q.team == rows[0].team)

func go() -> void:
	if same_team():
		_who.text = "Kamida bitta raqib boşqa jamoada bölişi kerak"
		_who.add_theme_color_override("font_color", Color("ff7a5a"))
		get_tree().create_timer(2.5).timeout.connect(func() -> void:
			if not is_instance_valid(_who): return
			_who.add_theme_color_override("font_color", GOLD)
			_who.text = "%s: koloniyani tanlang" % name_of(sel))
		return
	var list := rows.map(func(q: Dictionary) -> Dictionary:
		var o := q.duplicate()
		if o.colony == "": o.colony = DB.colonies_of(o.faction).pick_random()
		return o)
	var l := land if land >= 0 else int(range(Look.LANDS.size()).filter(func(k: int) -> bool: return size_i >= min_size(rows.size(), k)).pick_random())
	var time := time_of if time_of != "" else str(Look.times().pick_random())
	if Look.LANDS[l][2] != "": time = Look.LANDS[l][2]
	start.emit(int(_seed.text) if _seed.text.is_valid_int() else randi_range(1, 999999), SIZES[size_i], list, time, 3 + l, supers)

func memory() -> Dictionary:
	return {size = SIZES[size_i], theme = time_of, land = land, players = rows.duplicate(true), moved = moved, supers = supers, hues = 2}
