class_name GameMenu
extends Control
## Barcha menyu sahifalari: asosiy, tezkor jang, kampaniya, saqlash, statistika, sozlamalar, qo'llanma, pauza, natija

var m: Node                # main.gd
var page := ""
var _arg := ""
var _box := VBoxContainer.new()
var _dim := ColorRect.new()
var _ver := Label.new()
var _camp_diff := "normal"
var _panel := PanelContainer.new()
var _center := CenterContainer.new()
var _confirm := {}         # {text, yes: Callable, back: sahifa}

func _init(main: Node) -> void:
	m = main
	set_anchors_preset(PRESET_FULL_RECT)
	_dim.set_anchors_preset(PRESET_FULL_RECT)
	_dim.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_dim)
	_ver.text = "v" + str(ProjectSettings.get_setting("application/config/version"))
	UiTheme.type(_ver, 12)
	_ver.add_theme_color_override("font_color", Color("c6bdcd"))
	_ver.set_anchors_and_offsets_preset(PRESET_BOTTOM_RIGHT, PRESET_MODE_MINSIZE, 10)
	_ver.grow_horizontal = GROW_DIRECTION_BEGIN
	_ver.grow_vertical = GROW_DIRECTION_BEGIN
	add_child(_ver)
	var c := _center
	c.set_anchors_preset(PRESET_FULL_RECT)
	add_child(c)
	var p := _panel
	p.texture_filter = TEXTURE_FILTER_NEAREST
	p.draw.connect(func() -> void: UiTheme.plate(p, Rect2(Vector2.ZERO, p.size), UiTheme.VISOR, _head()))
	theme = UiTheme.get_theme()
	p.add_theme_stylebox_override("panel", UiTheme.box(UiTheme.PANEL, Color("6e6578"), 18, 18))
	c.add_child(p)
	_box.add_theme_constant_override("separation", 8)
	p.add_child(_box)

func open(p: String, arg := "") -> void:
	page = p
	_arg = arg
	visible = true
	shade()
	for c in _box.get_children():
		_box.remove_child(c)
		c.queue_free()
	_box.custom_minimum_size.x = 0
	# bosh menyu chapda: orqadagi jang ko'rinib tursin
	_center.anchor_right = 0.5 if p == "main" and size.x >= 1100 else 1.0
	_center.offset_right = 0
	call("_" + p + "_page")
	_panel.queue_redraw()

## Sarlavha qatorining balandligi (plita foni uchun)
func _head() -> float:
	var t := _box.get_child(0) if _box.get_child_count() else null
	return t.size.y + 11 if t is Heading else 0.0

## Klaviatura: strelkalar bilan birinchi tugmaga tushiladi, keyin Godot o'zi yuritadi, Enter — bosish
func _input(ev: InputEvent) -> void:
	if not visible or not (ev is InputEventKey and ev.pressed): return
	if not (ev.keycode in [KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_TAB]): return
	var now := get_viewport().gui_get_focus_owner()
	if now and _box.is_ancestor_of(now): return
	for b: Control in _box.find_children("*", "BaseButton", true, false):
		if b.focus_mode == FOCUS_ALL and not (b as BaseButton).disabled and b.is_visible_in_tree():
			b.grab_focus()
			get_viewport().set_input_as_handled()
			return

## Sahifa sarlavhasi: ikki yonida chiziq va romblar
class Heading extends Control:
	var _t: String
	func _init(t: String) -> void:
		_t = t
		custom_minimum_size = Vector2(UiTheme.font(24).get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(24)).x + 120, 32)
	func _draw() -> void:
		var f := UiTheme.font(24)
		var w := f.get_string_size(_t, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(24)).x
		var x := floorf((size.x - w) / 2)
		draw_string(f, Vector2(x + 2, 23), _t, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(24), Color("0d0b0f"))
		draw_string(f, Vector2(x, 21), _t, HORIZONTAL_ALIGNMENT_LEFT, -1, UiTheme.px(24), Color("f1e7da"))
		for i in 2:
			var a := x - 18 if i == 0 else x + w + 18
			var d := -1.0 if i == 0 else 1.0
			var end := 6.0 if i == 0 else size.x - 6
			draw_rect(Rect2(a, 12, end - a, 2).abs(), Color("51485d"))
			draw_rect(Rect2(a, 12, d * minf(46, absf(end - a)), 2).abs(), UiTheme.VISOR.darkened(0.25))
			for q in 4: draw_rect(Rect2(a - q, 10 + q - 0.0, q * 2 + 1, 1), UiTheme.VISOR)
			for q in 3: draw_rect(Rect2(a - 2 + q, 14 + q, (2 - q) * 2 + 1, 1), UiTheme.VISOR)

## O'yin nomi: 2 baravar kattalashtirilgan piksel harflar (shaders/logo.gdshader)
class Logo extends Control:
	const NAME := "TEMIR VODIY"
	func _init() -> void:
		custom_minimum_size = Vector2(360, 66)
		texture_filter = TEXTURE_FILTER_NEAREST
		var q := ShaderMaterial.new()
		q.shader = load("res://shaders/logo.gdshader")
		q.set_shader_parameter("top", 5.0)
		q.set_shader_parameter("tall", 26.0)
		material = q
	func _draw() -> void:
		var f := UiTheme.font(34)
		var n := UiTheme.px(34)
		var w := f.get_string_size(NAME, HORIZONTAL_ALIGNMENT_LEFT, -1, n).x
		draw_set_transform(Vector2(floorf((size.x - w * 2) / 2), 0), 0, Vector2(2, 2))
		draw_string_outline(f, Vector2(1, 28), NAME, HORIZONTAL_ALIGNMENT_LEFT, -1, n, 4, Color("0d0b0f"))
		draw_string(f, Vector2(0, 29), NAME, HORIZONTAL_ALIGNMENT_LEFT, -1, n, Color("5a2c14"))
		draw_string(f, Vector2(0, 27), NAME, HORIZONTAL_ALIGNMENT_LEFT, -1, n, Color.WHITE)

## Orqada o'yin yoki fon jangi bo'lsa ustini xiralashtiradi, bo'lmasa butunlay yopadi
func shade() -> void:
	_dim.color = Color(0, 0, 0, 0.45) if m.S or m.demo else Color("0f0d11")
	_ver.visible = m.S == null and page == "main"

func close() -> void:
	visible = false

func back() -> void:
	match page:
		"main": if m.S and m.S.over == "": close()
		"pause": close()
		"end": pass
		"briefing": open("campaign")
		"confirm": open(_confirm.back)
		_: open("main" if m.S == null else "pause" if m.S.over == "" else "end")

# ---------- Yordamchilar ----------
func _title(t: String, size := 24, col := Color("f1e7da")) -> void:
	if size == 24 and _box.get_child_count() == 0:
		_box.add_child(Heading.new(t))
		return
	var l := _text(t, col, size)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func _text(t: String, col := Color("c6bdcd"), size := 14, width := 0, parent: Control = _box) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_color_override("font_color", col)
	UiTheme.type(l, size)
	if width:
		l.custom_minimum_size.x = width
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	parent.add_child(l)
	return l

## Tugma yozuvi -> ikonka
const ICON := {"Kampaniya": "flag", "Tezkor jang": "battle", "Yangi jang": "battle", "Oxirgi öyinni davom ettiriş": "play", "Davom etiş": "play", "Boşlaş": "play",
	"Yuklaş": "load", "Saqlaş": "save", "Statistika": "stats", "Sozlamalar": "gear", "Qöllanma": "help", "Çiqiş": "exit", "Orqaga": "back", "Asosiy menyu": "home",
	"Taslim böliş": "surrender", "Öçiriş": "trash", "Statistikani tozalaş": "trash", "Kampaniyani qaytadan boşlaş": "retry", "Qayta öynaş": "retry",
	"Şu xaritada qayta": "retry", "Keyingi missiya": "next", "Ha": "check", "Yöq": "back"}

func _button(t: String, act: Callable, parent: Control = _box, primary := false) -> Button:
	var b := Button.new()
	b.text = t
	b.custom_minimum_size = Vector2(120, 36)
	if ICON.has(t):
		b.icon = Icons.big(ICON[t], Color("9cff9c") if t == "Ha" else Color("f1e7da"))
		b.add_theme_constant_override("h_separation", 10)
		if parent == _box: b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	if primary: b.add_theme_color_override("font_color", Color("ffc04a"))
	b.pressed.connect(func() -> void:
		Snd.play("click")
		act.call())
	parent.add_child(b)
	return b

func _row() -> HBoxContainer:
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 10)
	r.alignment = BoxContainer.ALIGNMENT_CENTER
	_box.add_child(r)
	return r

func _option(items: Array, sel: int) -> OptionButton:
	var o := OptionButton.new()
	for i: String in items: o.add_item(i)
	o.select(sel)
	_box.add_child(o)
	return o

func _scroll(width: float) -> VBoxContainer:
	var s := ScrollContainer.new()
	s.custom_minimum_size = Vector2(width, minf(480, m.get_viewport().get_visible_rect().size.y - 180))
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_box.add_child(s)
	var v := VBoxContainer.new()
	v.size_flags_horizontal = SIZE_EXPAND_FILL
	s.add_child(v)
	return v

func _ask(text: String, yes: Callable) -> void:
	_confirm = {text = text, yes = yes, back = page}
	open("confirm")

func _confirm_page() -> void:
	_text(_confirm.text, Color("f1e7da"), 16, 400)
	var r := _row()
	_button("Yöq", back, r)
	_button("Ha", _confirm.yes, r, true)

func _diff_names() -> Array:
	return DB.c.DIFFICULTY.values().map(func(d: Dictionary) -> String: return d.name)

static func _date(t: int) -> String:
	var d := Time.get_datetime_dict_from_unix_time(t + Time.get_time_zone_from_system().bias * 60)
	return "%02d.%02d.%d %02d:%02d" % [d.day, d.month, d.year, d.hour, d.minute]

# ---------- Sahifalar ----------
func _main_page() -> void:
	_box.custom_minimum_size.x = 360
	_box.add_child(Logo.new())
	var p := Store.profile()
	_title("%d ğalaba · %d mağlubiyat · eng yaxşi ball %d" % [p.wins, p.losses, p.best_score] if p.games else "Real vaqt strategiyasi", 13, Color("978da1"))
	if not Store.meta("auto").is_empty(): _button("Oxirgi öyinni davom ettiriş", _load.bind("auto"), _box, true)
	_button("Kampaniya", open.bind("campaign"), _box, true)
	_button("Tezkor jang", open.bind("new"))
	_button("Yuklaş", open.bind("load"))
	_button("Statistika", open.bind("stats"))
	_button("Sozlamalar", open.bind("settings"))
	_button("Qöllanma", open.bind("help"))
	_button("Çiqiş", func() -> void: get_tree().quit())

func _new_page() -> void:
	_title("Tezkor jang")
	var l := Lobby.new(m.settings.get("last", {}))
	l.cancel.connect(back)
	l.start.connect(func(n: int, size_: int, list: Array, theme: String, gen: int, supers: bool) -> void:
		m.settings.last = l.memory()
		Store.write("settings", m.settings)
		m.launch(m.make_battle.bind(n, size_, list, theme, gen, supers), m.first_tip))
	_box.add_child(l)

func _campaign_page() -> void:
	_title("Kampaniya")
	var p := Campaign.progress()
	var diff := _option(_diff_names(), DB.c.DIFFICULTY.keys().find(_camp_diff))
	diff.item_selected.connect(func(i: int) -> void: _camp_diff = DB.c.DIFFICULTY.keys()[i])
	diff.tooltip_text = "Yulduzlar: Oson 1, Örta 2, Qiyin 3"
	for ch: Dictionary in Campaign.data.CHAPTERS: if ch.get("tutorial", false): _mission_list(ch, _box, p)
	var cols := _row()
	cols.add_theme_constant_override("separation", 20)
	for ch: Dictionary in Campaign.data.CHAPTERS:
		if ch.get("tutorial", false): continue
		var v := VBoxContainer.new()
		cols.add_child(v)
		_text(ch.name, Color(DB.c.FACTIONS[int(ch.faction)].color), 16, 0, v)
		_mission_list(ch, v, p)
	_button("Orqaga", back)

func _mission_list(ch: Dictionary, parent: Control, p: Dictionary) -> void:
	var i := 0
	for q: Dictionary in Campaign.chapter_missions(ch.id):
		i += 1
		var free := Campaign.unlocked(q.id, p)
		var t: String = "Öquv maşğuloti: " + q.title if ch.get("tutorial", false) else "%d. %s" % [i, q.title]
		var b := _button(t + "\n" + (q.place if free else "Oldingi missiyani bajaring"), open.bind("briefing", q.id), parent)
		b.disabled = not free
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		UiTheme.type(b, 13)
		b.custom_minimum_size = Vector2(272, 48)
		var st := StarRow.new(p.stars.get(q.id, 0))
		b.add_child(st)
		st.set_anchors_preset(PRESET_CENTER_RIGHT)
		st.offset_left = -62; st.offset_right = -8
		st.offset_top = -9; st.offset_bottom = 9

func _briefing_page() -> void:
	var q := Campaign.get_mission(_arg)
	_text("%s · %s" % [DB.c.FACTIONS[int(q.faction)].name, q.place], Color(DB.c.FACTIONS[int(q.faction)].color), 13)
	_title(q.title)
	for t: String in q.briefing: _text(t, Color("ddd3d8"), 14, 560)
	_text("Vazifalar", Color("ffc04a"), 16)
	for o: Dictionary in (q.objectives.slice(0, 1) if q.get("seq", false) else q.objectives.filter(func(x: Dictionary) -> bool: return int(x.get("stage", 0)) == 0 and not x.has("after"))): _text("• Qöşimça: " + o.text if o.get("optional", false) else "• " + o.text, Color("f1e7da"), 14, 560)
	if q.get("seq", false): _text("Keyingi vazifalar birin-ketin oçiladi", Color("978da1"), 13)
	elif q.has("stages") and q.stages.size() > 1: _text("%d bosqiç: keyingi vazifalar yöl-yölakay oçiladi. Qiyinlik: %s" % [q.stages.size(), DB.c.DIFFICULTY[_camp_diff].name], Color("978da1"), 13)
	else: _text("Qiyinlik: " + DB.c.DIFFICULTY[_camp_diff].name, Color("978da1"), 13)
	var r := _row()
	_button("Orqaga", open.bind("campaign"), r)
	if q.get("intro", false): _button("Rolik", func() -> void: m.play_intro(func() -> void:
		m._start_demo()
		open("briefing", q.id)), r)
	_button("Boşlaş", func() -> void: m.start_mission(q.id, _camp_diff), r, true)

func _pause_page() -> void:
	_box.custom_minimum_size.x = 320
	_title("Pauza")
	_button("Davom etiş", close, _box, true)
	_button("Saqlaş", open.bind("save"))
	_button("Yuklaş", open.bind("load"))
	_button("Sozlamalar", open.bind("settings"))
	_button("Qöllanma", open.bind("help"))
	_button("Taslim böliş", _ask.bind("Rostdan ham taslim bölasizmi?", func() -> void:
		m.S.over = "loss"
		if not m.S.mission.is_empty(): m.S.mission.failed = "Taslim böldingiz"
		m._end_game()))
	_button("Asosiy menyu", m.quit_to_menu)

func _slot_name(s: String) -> String:
	return "Avtosaqlaş" if s == "auto" else "Slot " + s

func _slot_info(q: Dictionary) -> String:
	return "Böş" if q.is_empty() else "%s\n%s · %s · %s" % [q.title, _date(q.time), DB.c.DIFFICULTY[q.difficulty].name, U.fmt_time(q.game_time)]

func _slots(list: Array, act: String, f: Callable) -> void:
	var g := GridContainer.new()
	g.columns = 4
	g.add_theme_constant_override("h_separation", 14)
	g.add_theme_constant_override("v_separation", 8)
	_box.add_child(g)
	for s: String in list:
		var q := Store.meta(s)
		_text(_slot_name(s), Color("f1e7da"), 14, 0, g)
		_text(_slot_info(q), Color("c6bdcd"), 13, 290, g)
		_button(act, f.bind(s), g).disabled = act == "Yuklaş" and q.is_empty()
		var del := _button("Öçiriş", _ask.bind(_slot_name(s) + " öçirilsinmi?", func() -> void:
			Store.remove_game(s)
			open(_confirm.back)), g)
		del.disabled = q.is_empty()

func _load(s: String) -> void:
	if m.S and m.S.over == "": _ask("Hozirgi öyin yopiladi va saqlanmagan qismi yöqoladi. Yuklansinmi?", _load_now.bind(s))
	else: _load_now(s)

func _load_now(s: String) -> void:
	if not m.load_slot(s): m._warn("Saqlaşni öqib bölmadi")

func _load_page() -> void:
	_title("Saqlangan öyinlar")
	_slots(Store.SLOTS, "Yuklaş", _load)
	_button("Orqaga", back)

func _save_page() -> void:
	_title("Öyinni saqlaş")
	_slots(["1", "2", "3"], "Saqlaş", func(s: String) -> void:
		if Store.meta(s).is_empty(): _save(s)
		else: _ask("%s band. Ustiga yozilsinmi?" % _slot_name(s), _save.bind(s)))
	_button("Orqaga", back)

func _save(s: String) -> void:
	if Store.save_game(s, m.S, m.cam, m.groups): m.notify("Slot %s ga saqlandi" % s)
	else: m._warn("Saqlab bölmadi: diskda joy yoki ruxsat yöq")
	open("save")

func _stat_grid(list: Array) -> void:
	var g := GridContainer.new()
	g.columns = 4
	g.add_theme_constant_override("h_separation", 24)
	g.size_flags_horizontal = SIZE_SHRINK_CENTER
	_box.add_child(g)
	for q: Array in list:
		var v := VBoxContainer.new()
		v.custom_minimum_size.x = 130
		g.add_child(v)
		_text(str(q[1]), Color("ffc04a"), 18, 0, v).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_text(q[0], Color("978da1"), 12, 0, v).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func _stats_page() -> void:
	_title("Statistika")
	var p := Store.profile()
	_stat_grid([["Öyinlar", p.games], ["Ğalabalar", p.wins], ["Mağlubiyatlar", p.losses], ["Eng yaxşi ball", p.best_score],
		["Eng tez ğalaba", U.fmt_time(p.fastest_win) if p.fastest_win else "—"], ["Jami öyin vaqti", U.fmt_time(p.play_time)], ["Topilgan pul", "$%d" % p.harvested], ["Egallangan bino", p.captured],
		["Yöq qilingan birlik", p.units_killed], ["Yöqotilgan birlik", p.units_lost], ["Vayron qilingan bino", p.buildings_destroyed], ["Qurilgan bino", p.buildings_built]])
	_text("Oxirgi öyinlar" if p.games else "Hali öyin öynalmagan", Color("f1e7da"), 16)
	for h: Dictionary in p.history.slice(0, 6):
		_text("%s   %s   %s   %s   %d/%d   ball %d" % [_date(h.date), "Ğalaba" if h.win else "Mağlubiyat", DB.c.DIFFICULTY[h.difficulty].name, U.fmt_time(h.time), h.killed, h.lost, h.score], Color("9cff9c") if h.win else Color("ff8a6a"), 13)
	var r := _row()
	_button("Orqaga", back, r)
	_button("Statistikani tozalaş", _ask.bind("Barça statistika va tarix öçiriladi. Davom etasizmi?", func() -> void:
		Store.remove("profile")
		open("stats")), r)
	_button("Kampaniyani qaytadan boşlaş", _ask.bind("Kampaniyadagi barça yulduzlar va oçilgan missiyalar öçiriladi. Davom etasizmi?", func() -> void:
		Store.remove("campaign")
		open("stats")), r)

func _slider(t: String, key: String, lo: float, hi: float) -> void:
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 12)
	_box.add_child(r)
	_text(t, Color("c6bdcd"), 14, 0, r).custom_minimum_size.x = 150
	var s := HSlider.new()
	s.min_value = lo; s.max_value = hi; s.step = 0.05
	s.value = m.settings[key]
	s.custom_minimum_size = Vector2(230, 24)
	s.size_flags_vertical = SIZE_SHRINK_CENTER
	r.add_child(s)
	var n := _text("%d%%" % roundi(s.value * 100), Color("ffc04a"), 14, 0, r)
	n.custom_minimum_size.x = 46
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	s.value_changed.connect(func(v: float) -> void:
		m.settings[key] = v
		n.text = "%d%%" % roundi(v * 100)
		_apply_settings())
	if key in ["volume", "fx_vol"]: s.drag_ended.connect(func(_c: bool) -> void: Snd.play("build"))   # qanday eshitilishi

func _apply_settings() -> void:
	m.apply_sound()
	Store.write("settings", m.settings)

func _check(t: String, on: bool, act: Callable) -> CheckBox:
	var c := CheckBox.new()
	c.text = t
	c.button_pressed = on
	c.toggled.connect(act)
	_box.add_child(c)
	return c

func _part(t: String) -> void:
	_text(t, Color("ffc04a"), 14)

func _settings_page() -> void:
	_title("Sozlamalar")
	_part("Ovoz")
	_slider("Umumiy balandlik", "volume", 0, 1)
	_slider("Musiqa", "music_vol", 0, 1)
	_slider("Effektlar", "fx_vol", 0, 1)
	_check("Fon musiqasi", m.settings.music, func(on: bool) -> void:
		m.settings.music = on
		_apply_settings())
	_part("Öyin")
	_slider("Kamera tezligi", "scroll", 0.4, 2.5)
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 12)
	_box.add_child(r)
	_text("Öyin tezligi", Color("c6bdcd"), 14, 0, r).custom_minimum_size.x = 150
	var names: Array = m.SPEEDS.map(func(v: float) -> String: return U.fmt_speed(v))
	var o := _option(names, maxi(0, m.SPEEDS.find(m.settings.speed)))
	o.reparent(r)
	o.custom_minimum_size.x = 230
	o.item_selected.connect(func(i: int) -> void:
		m.settings.speed = m.SPEEDS[i]
		_apply_settings())
	var g := HBoxContainer.new()
	g.add_theme_constant_override("separation", 12)
	_box.add_child(g)
	_text("Grafika sifati", Color("c6bdcd"), 14, 0, g).custom_minimum_size.x = 150
	var gq := _option(["Past", "Örta", "Yuqori"], m.settings.gfx)
	gq.reparent(g)
	gq.custom_minimum_size.x = 230
	gq.tooltip_text = "Past: soya, nur va izlar yöq, suv harakatsiz, tutun kam. Örta: suv harakatsiz, tutun kam. Yuqori: hammasi."
	gq.item_selected.connect(func(i: int) -> void: m.set_gfx(i))
	_check("Butun ekran (F11)", m.settings.full, func(on: bool) -> void: m.set_full(on))
	_check("HP çiziği doim körinsin (F4)", m.settings.hp, func(on: bool) -> void: m.show_hp(on)).tooltip_text = "Oçiq bölsa, HP çiziği hamma birlik va binoda turadi, raqibnikida ham. Oçirilsa, faqat tanlangan va şikastlanganlarda."
	_check("FPS hisoblagiçi (F3)", m.settings.fps, func(on: bool) -> void: m.show_fps(on))
	_button("Orqaga", back)

const HELP: Array[Array] = [
	["Maqsad", "Duşmanning barça binolarini va köçma ştabini yöq qiling. Kampaniyada vazifalar çap yuqori burçakda körinadi."],
	["Tezkor jang", "8 tagaça öyinçi: siz va 7 tagaça kompyuter raqib. Har biriga rang, fraksiya, koloniya, qiyinlik va jamoa tanlanadi; bir xil raqamli jamoalar ittifoqçi: bir-biriga hujum qilmaydi va körganini bölişadi. Xarita sxemasida joyni bosib, tanlangan öyinçini köçiriş mumkin. Bazangiz yöq qilinsa, ittifoqçingiz tirik bölsa ham, mağlub bölasiz."],
	["Yangi koloniyalar", "Gumbaz maşinasi yaqinidagi birliklarga zararni kamaytiradi. Geotermal stansiya köp energiya va doimiy pul beradi. Seysmik tank guruhni sekinlaştiradi. Çayon-robot zirhli texnikaga qarşi, nişonini hammaga zaif qiladi."],
	["Iqtisod", "Elektr stansiyasi, keyin Ruda zavodi quring. Yiğuvçi temir rangli rudani yiğib pulga aylantiradi. Energiya yetmasa, quriliş sekinlaşadi va minoralar sust otadi. Yiğuvçi ham, yangisiga pul ham qolmasa, Ştab 30 soniyadan keyin bitta zaxira yiğuvçi yuboradi: bir öyinda bir marta, raqibga ham şunday."],
	["Siçqonça", "Çap tugma yoki ramka: tanlaş (Shift: qöşiş, ikki marta bosiş: bir turdagilar). Öng tugma: yuriş, hujum, ruda yiğiş, yiğiliş nuqtasi. Radarda: çap tugma kamerani suradi, öng tugma buyruq beradi. Binoning özini öng tugma bilan bosiş yiğiliş nuqtasini olib taşlaydi. Öng tugmani bosib suriş: tezkor kamera. Örta tugma: xaritani uşlab siljitiş."],
	["Klaviatura", "A yoki Ctrl+öng tugma: hujumkor yuriş. S: töxtaş. D: ştabni joylaştiriş. Z: patrul. X: joyida tur. C: öt oçma. F: qat'iy saf (birliklar bir xil oraliqda va teng tezlikda yuradi). H: bazaga ötiş. Probel: tanlanganga ötiş. M: katta radar. V: oxirgi voqea joyi. N: bekor turgan yiğuvçi. B: robotni maşinaga çiqariş yoki tuşiriş. Ctrl+A: butun qöşin. Q W E R T: quriş bölimlari (paneldagi tartibda). Ctrl+1..9: guruh saqlaş, Shift+1..9: guruhga qöşiş, 1..9: tanlaş. G: ta'mirlaş, Y: sotiş rejimi. Delete ikki marta: tanlangan binoni sotiş. P: pauza. + va -: öyin tezligi (0,5× dan 3× gaça). F3: FPS hisoblagiçi (soniyadagi kadrlar va eng uzun kadr). F4: HP çiziği hamma obyektda. F11: butun ekran. Esc: menyu. Menyuda: strelkalar va Enter."],
	["Buyruqlar navbati", "Shift+öng tugma buyruqni navbatga qöşadi: birlik ularni ketma-ket bajaradi. Patrulda Shift bilan bir neça nuqta qöyiş mumkin."],
	["Quriş", "Ikonkani bosing (Shift: 5 ta), öng tugma: bekor qiliş. Bino tayyor bölgaç, uni yana bosib yoki oçiq bölimda Q (mudofaada W) ni bosib xaritaga joylang. Zavod tanlansa, uning bölimi özi oçiladi va navbati pastda körinadi."],
	["Panel oynasi", "Bir neça birlik tanlansa, pastda har turning rasmi, soni va HP çiziği çiqadi: bosilsa faqat şu tur qoladi, Shift bilan bosilsa şu tur çiqariladi. Heç narsa tanlanmasa, qöşin, binolar, yiğuvçilar soni va daqiqalik daromad körinadi; yiğuvçi bosilsa, bekor turgani topiladi."],
	["Xarita ustidagi belgilar", "Saqlangan guruhlar pastda qator bölib turadi: raqami, soni va HP çiziği bilan. Bosilsa guruh tanlanadi, ikki marta bosilsa kamera ham boradi, urilayotgan guruh qizil miltillaydi. Ekrandan taşqarida hujum bölsa, çetda öşa tomonni körsatuvçi qizil strelka çiqadi. Hujum xabarini bosiş ham öşa joyga olib boradi."],
	["Devor", "Navbatsiz va arzon: $25. Ikonkani bosib, xaritada sudrab çiziq torting: hamma kataklar birdan quriladi, narxi yonida körinadi. Shift bilan sudralsa, törtburçak halqa böladi. Rejim yoniq qoladi, öng tugma yoki Esc tugatadi. Oğir qurollar (töp, raketa) devorni buzadi, öq va olov buzmaydi."],
	["Suvga quriş", "Kema zavodi faqat suvga quriladi va yonida oçiq suv talab qiladi. Elektr stansiyasi, pulemyot, töp va relsli minoralar, zenit va raketa minoralari suvga ham quriladi: ostida ponton paydo böladi. Quruqlikdagi qöşin ularga yaqin kela olmaydi, lekin ponton quriliş maydonini kengaytirmaydi. Dengiz qal'asi qirğoqda yoki suvda turadi."],
	["Minoralar", "Hamma minora 360° otadi. Yerga qarşi: pulemyot (piyodalarga), töp (texnikaga), relsli töp, Qum girdobi, gaubitsa va Dengiz qal'asi; ular havodagilarga ota olmaydi. Havoga qarşi: Temir qalqon (samolyotlarga, 9 katak) va Zenit (dron va vertolyotlarga, 6 katak); ular yerga ota olmaydi. Şuning uçun ikkala turdan ham quring. Ikonka burçagidagi tank belgisi yerga, samolyot belgisi havoga qarşi ekanini bildiradi."],
	["Xarita turlari", "Vodiy: köllar, tepaliklar va örmonlar. Çöl: suv faqat vohalarda, şuning uçun kema deyarli qurilmaydi; quruq özan, yassi tepalar va jarlar köp. Qişki: muzlagan köllar ustidan hamma yuradi, lekin muzga bino qurib bölmaydi va u yerda pana joy yöq. Temirga boy yarim orol: boy oltinrang konlar dengizga çözilgan yarim orolda zich joylaşgan, unga quruqlikdan tor böyin orqali kiriladi. Kim uni egallasa, daromadi köp böladi, lekin kemalar uni uç tomondan ötga tutadi."],
	["Kun vaqti", "Vodiy xaritasida tong, kunduz, şom, tun, kuz yoki qiş tanlanadi, tasodifiysi ham bor. Bu faqat köriniş: köriş masofasi, tezlik va zarar hamma vaqtda bir xil. Kampaniyada har missiyaning öz vaqti bor."],
	["Joy taktikasi", "Tepalikdan pastdagi nişonga 1 katak uzoqroq otiladi va zarar 15% köp. Pastdan tepalik usti körinmaydi: razvedka yoki havo birligi kerak. Lekin tepadan otgan birlik 2 soniya özini foş qiladi. Örmon yonidagi piyoda 25% kam zarar oladi (olovdan himoya yöq). Texnika yondan +15%, orqadan +30% zarar oladi. Tanlangan birlik yonidagi sariq uçburçak: tepalikda, yaşil nuqta: örmon himoyasida."],
	["Daraxt va binolarni buziş", "Har bir daraxt va har bir neytral bino buziladi. Birliklarni tanlab, A ni bosing va daraxt yoki binoni bosing (yoki Ctrl+öng tugma); Shift bilan bir neçtasini navbatga qöyiş mumkin. Portlaşlar, olov va superqurol yaqindagi daraxtlarni özi yiqitadi, olov ularga ikki baravar kuçli. Katakdagi hamma daraxt yiqilsa, u yerdan yuriş va u yerga quriş mumkin, lekin örmon himoyasi yöqoladi."],
	["Xarita uçun kuraş", "Neft minorasini Şar-muhandis egallaydi: har 10 soniyada $50. Muhandis egallagan har qanday bino atrofida öz binolaringizni quriş mumkin. Buzilsa, qayta tiklanmaydi. Kuzatuv minorasi yonida jangovar birlik 4 soniya tursa, sizga ötadi va uzoqni körsatadi. Bazadan uzoqdagi oltinrang ruda boy: undan 1,5 baravar köp pul tuşadi."],
	["Yaxşilaşlar", "Tadqiqot markazini tanlang: panelda 6 ta yaxşilaş çiqadi (ruda, zirh, korpus, öq-dori, motor, özini tiklaş). Bir vaqtda bittasi ötkaziladi, pul asta-sekin ketadi. Yana bossangiz bekor böladi va pul qaytadi. Markaz buzilsa iş töxtab turadi, tayyor yaxşilaşlar esa qoladi."],
	["Otiş masofasi", "Birlik yoki minorani tanlasangiz, atrofida otiş doirasi çiqadi, minorani joylaştirayotganda ham (duşmannikini ham bosib körsa böladi). Uzuq içki doira: undan yaqinga ota olmaydi. Havorang: faqat havoga otadi yoki kuç maydoni. Yaşil: ta'mirlaş doirasi. Tepalikdan pastga yana 1 katak uzoqroq otiladi."],
	["Robot + maşina", "Robotni tanlab, Razvedka maşinasini öng tugma bilan bosing: robot içiga çiqadi va maşina yangi turga aylanadi. Robot va maşinalarni birga tanlab B bosilsa, özlari taqsimlanadi; yana B robotni tuşiradi. Android: qöş pulemyot. Kentavr-raketa: raketa. Minomyot-android: minomyot. Snayper: uzoqdan otiş. Soya-android: körinmaslik. Gorilla-mex: qalin zirh va minigun. Şar-muhandis: atrofdagi texnikani ta'mirlaydi. Maşina yöq qilinsa, robot yarim HP bilan omon qoladi."],
	["Garnizon va muhandis", "Tanlangan birlik nişonning içiga kira olsa (robot binoga yoki maşinaga, muhandis duşman binosiga, yiğuvçi zavodga), siçqonça kursori idişga tuşayotgan yaşil strelkaga aylanadi: öng tugmani bosing. Belgi xira bölsa, içida joy yöq. Piyodani fuqaro binosiga kiritiş mumkin. Şar-muhandis duşman binosini egallaydi, öz binosini ta'mirlaydi, buzilgan köprik yonida 20 soniya tursa uni tiklaydi."],
	["Havo", "Aerodrom mini-xaritani yoqadi, samolyot va vertolyotlarni işlab çiqaradi, Tadqiqot markazi va oğir texnikaga yöl oçadi. Samolyotlar faqat buyruq bilan hujum qiladi, öq-dorisi tugasa Aerodromga qaytadi (har birida 4 ta joy). Ularga faqat havoga otadigan qurollar ura oladi."],
	["Ta'mir va sotiş", "G yoki kalit tugmasini bosing: siçqonça kursori kalitga aylanadi, keyin şikastlangan binoni bosing. Y yoki yorliq tugmasi bilan bosilgan bino darhol sotiladi. Kursor xira bölsa, bu yerda amal bajarilmaydi. Rejim yoniq qoladi: öng tugma, Esc yoki şu tugmaning özi tugatadi. Ta'mirlaş ustaxonasi yonidagi birliklar tez, Texnika zavodi yonidagi texnika sekinroq tiklanadi (biroz pul sarflanadi)."],
	["Veteranlik", "3 ta yöq qiliş: veteran (+25% zarar, 10% himoya). 7 ta: elita (+50% zarar, 20% himoya, özini tiklaydi)."]]

func _help_page() -> void:
	_title("Qöllanma")
	var v := _scroll(640)
	for q in HELP:
		_text(q[0], Color("ffc04a"), 15, 0, v)
		_text(q[1], Color("ddd3d8"), 13, 610, v)
	for k: Dictionary in DB.c.COLONIES: _text("%s: %s" % [k.name, k.desc], Color("c6bdcd"), 13, 610, v)
	_button("Orqaga", back)

func _end_page() -> void:
	var S: Sim = m.S
	var win := S.over == "win"
	var id: String = S.mission.get("id", "")
	_title("ĞALABA!" if win else "MAĞLUBIYAT", 32, Color("9cff9c") if win else Color("ff8a6a"))
	if id != "":
		_title("%s: %s" % [Campaign.get_mission(id).title, "missiya bajarildi" if win else S.mission.failed], 14)
		if win:
			var st := StarRow.new(Campaign.stars_for(id, S.difficulty), 24)
			st.size_flags_horizontal = SIZE_SHRINK_CENTER
			_box.add_child(st)
			for t in Campaign.outro(S): _text(t, Color("ddd3d8"), 14, 520)
	else: _title(("Barça raqiblar" if S.sides.size() > 2 else str(DB.c.FACTIONS[S.players[1].faction].name)) + " tor-mor etildi" if win else "Bazangiz vayron qilindi", 14)
	var s := S.players[0].stats
	_stat_grid([["Ball", S.score()], ["Vaqt", U.fmt_time(S.time)], ["Tayyorlangan birlik", s.units_built], ["Yöq qilingan duşman", s.units_killed],
		["Yöqotişlar", s.units_lost], ["Vayron qilingan bino", s.buildings_destroyed], ["Topilgan pul", "$%d" % s.harvested], ["Qurilgan bino", s.buildings_built]])
	var r := _row()
	_button("Asosiy menyu", m.quit_to_menu, r)
	if id == "":
		_button("Yangi jang", open.bind("new"), r)
		_button("Şu xaritada qayta", func() -> void: 
			if S.lobby.is_empty(): m.new_game(S.seed_, S.size, S.faction, S.difficulty, S.players[0].colony)
			else: m.launch(m.make_battle.bind(S.seed_, S.size, S.lobby, S.theme, S.gen, S.supers), m.first_tip), r, true)
		return
	_button("Kampaniya", open.bind("campaign"), r)
	var nx := Campaign.next(id) if win else {}
	_button("Qayta öynaş", func() -> void: m.start_mission(id, S.difficulty), r, nx.is_empty())
	if not nx.is_empty(): _button("Keyingi missiya", open.bind("briefing", nx.id), r, true)
