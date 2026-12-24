class_name GameMenu
extends Control
## Barcha menyu sahifalari: asosiy, tezkor jang, kampaniya, saqlash, statistika, sozlamalar, qo'llanma, pauza, natija

var m: Node                # main.gd
var page := ""
var _arg := ""
var _box := VBoxContainer.new()
var _dim := ColorRect.new()
var _camp_diff := "normal"
var _confirm := {}         # {text, yes: Callable, back: sahifa}

func _init(main: Node) -> void:
	m = main
	set_anchors_preset(PRESET_FULL_RECT)
	_dim.set_anchors_preset(PRESET_FULL_RECT)
	_dim.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_dim)
	var c := CenterContainer.new()
	c.set_anchors_preset(PRESET_FULL_RECT)
	add_child(c)
	var p := PanelContainer.new()
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("141a14f5")
	bg.border_color = Color("3a4a34")
	bg.set_border_width_all(2)
	bg.set_content_margin_all(18)
	p.add_theme_stylebox_override("panel", bg)
	c.add_child(p)
	_box.add_theme_constant_override("separation", 8)
	p.add_child(_box)

func open(p: String, arg := "") -> void:
	page = p
	_arg = arg
	visible = true
	_dim.color = Color(0, 0, 0, 0.45) if m.S else Color("0a0f0a")
	for c in _box.get_children():
		_box.remove_child(c)
		c.queue_free()
	call("_" + p + "_page")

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
func _title(t: String, size := 24, col := Color("e6e2c8")) -> void:
	var l := _text(t, col, size)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func _text(t: String, col := Color("b9c0a8"), size := 14, width := 0, parent: Control = _box) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_color_override("font_color", col)
	l.add_theme_font_size_override("font_size", size)
	if width:
		l.custom_minimum_size.x = width
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	parent.add_child(l)
	return l

func _button(t: String, act: Callable, parent: Control = _box, primary := false) -> Button:
	var b := Button.new()
	b.text = t
	b.custom_minimum_size = Vector2(120, 36)
	if primary: b.add_theme_color_override("font_color", Color("f0cd45"))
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
	_text(_confirm.text, Color("e6e2c8"), 16, 400)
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
	_title("TEMIR VODIY", 34)
	var p := Store.profile()
	_title("%d ğalaba · %d mağlubiyat · eng yaxşi ball %d" % [p.wins, p.losses, p.best_score] if p.games else "Real vaqt strategiyasi", 13, Color("8a927f"))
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
	var fac := _option(DB.c.FACTIONS.map(func(f: Dictionary) -> String: return f.name), 0)
	var col := _option([], -1)
	var desc := _text("", Color("8a927f"), 12, 400)
	desc.custom_minimum_size.y = 54
	var describe := func(i: int) -> void: desc.text = DB.c.COLONIES.filter(func(k: Dictionary) -> bool: return k.id == col.get_item_metadata(i))[0].desc
	var fill := func(f: int) -> void:
		col.clear()
		for k: Dictionary in DB.c.COLONIES:
			if int(k.faction) == f:
				col.add_item("%s: %s" % [k.name, DB.def_of(k.element).name])
				col.set_item_metadata(col.item_count - 1, k.id)
		describe.call(0)
	fill.call(0)
	fac.item_selected.connect(fill)
	col.item_selected.connect(describe)
	var diff := _option(_diff_names(), 1)
	var size_ := _option(["Kiçik xarita", "Örta xarita", "Katta xarita"], 1)
	var seed_ := LineEdit.new()
	seed_.placeholder_text = "Xarita raqami (böş: tasodifiy)"
	_box.add_child(seed_)
	var r := _row()
	_button("Orqaga", back, r)
	_button("Boşlaş", func() -> void:
		var n := int(seed_.text) if seed_.text.is_valid_int() else randi_range(1, 999999)
		m.new_game(n, [48, 64, 80][size_.selected], fac.selected, DB.c.DIFFICULTY.keys()[diff.selected], col.get_selected_metadata()), r, true)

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
		b.add_theme_font_size_override("font_size", 13)
		b.custom_minimum_size = Vector2(310, 48)
		var st := StarRow.new(p.stars.get(q.id, 0))
		b.add_child(st)
		st.set_anchors_preset(PRESET_CENTER_RIGHT)
		st.offset_left = -62; st.offset_right = -8
		st.offset_top = -9; st.offset_bottom = 9

func _briefing_page() -> void:
	var q := Campaign.get_mission(_arg)
	_text("%s · %s" % [DB.c.FACTIONS[int(q.faction)].name, q.place], Color(DB.c.FACTIONS[int(q.faction)].color), 13)
	_title(q.title)
	for t: String in q.briefing: _text(t, Color("d5d3bd"), 14, 560)
	_text("Vazifalar", Color("f0cd45"), 16)
	for o: Dictionary in (q.objectives.slice(0, 1) if q.get("seq", false) else q.objectives): _text("• " + o.text, Color("e6e2c8"), 14, 560)
	if q.get("seq", false): _text("Keyingi vazifalar birin-ketin oçiladi", Color("8a927f"), 13)
	else: _text("Qiyinlik: " + DB.c.DIFFICULTY[_camp_diff].name, Color("8a927f"), 13)
	var r := _row()
	_button("Orqaga", open.bind("campaign"), r)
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
		_text(_slot_name(s), Color("e6e2c8"), 14, 0, g)
		_text(_slot_info(q), Color("b9c0a8"), 13, 290, g)
		_button(act, f.bind(s), g).disabled = act == "Yuklaş" and q.is_empty()
		var del := _button("Öçiriş", _ask.bind(_slot_name(s) + " öçirilsinmi?", func() -> void:
			Store.remove_game(s)
			open(_confirm.back)), g)
		del.disabled = q.is_empty()

func _load(s: String) -> void:
	if not m.load_slot(s): m._warn("Saqlaşni öqib bölmadi")

func _load_page() -> void:
	_title("Saqlangan öyinlar")
	_slots(Store.SLOTS, "Yuklaş", _load)
	_button("Orqaga", back)

func _save_page() -> void:
	_title("Öyinni saqlaş")
	_slots(["1", "2", "3"], "Saqlaş", func(s: String) -> void:
		if Store.save_game(s, m.S, m.cam): m.notify("Slot %s ga saqlandi" % s)
		else: m._warn("Saqlab bölmadi: diskda joy yoki ruxsat yöq")
		open("save"))
	_button("Orqaga", back)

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
		_text(str(q[1]), Color("f0cd45"), 18, 0, v).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_text(q[0], Color("8a927f"), 12, 0, v).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func _stats_page() -> void:
	_title("Statistika")
	var p := Store.profile()
	_stat_grid([["Öyinlar", p.games], ["Ğalabalar", p.wins], ["Mağlubiyatlar", p.losses], ["Eng yaxşi ball", p.best_score],
		["Eng tez ğalaba", U.fmt_time(p.fastest_win) if p.fastest_win else "—"], ["Jami öyin vaqti", U.fmt_time(p.play_time)], ["Yiğilgan ruda", "$%d" % p.harvested], ["Egallangan bino", p.captured],
		["Yöq qilingan birlik", p.units_killed], ["Yöqotilgan birlik", p.units_lost], ["Vayron qilingan bino", p.buildings_destroyed], ["Qurilgan bino", p.buildings_built]])
	_text("Oxirgi öyinlar" if p.games else "Hali öyin öynalmagan", Color("e6e2c8"), 16)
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
	_text(t)
	var s := HSlider.new()
	s.min_value = lo; s.max_value = hi; s.step = 0.05
	s.value = m.settings[key]
	s.custom_minimum_size = Vector2(320, 24)
	s.value_changed.connect(func(v: float) -> void:
		m.settings[key] = v
		_apply_settings())
	_box.add_child(s)

func _apply_settings() -> void:
	Snd.set_volume(m.settings.volume)
	Snd.set_music(m.settings.music)
	Store.write("settings", m.settings)

func _settings_page() -> void:
	_title("Sozlamalar")
	_slider("Ovoz balandligi", "volume", 0, 1)
	_slider("Kamera tezligi", "scroll", 0.4, 2.5)
	var c := CheckBox.new()
	c.text = "Fon musiqasi"
	c.button_pressed = m.settings.music
	c.toggled.connect(func(on: bool) -> void:
		m.settings.music = on
		_apply_settings())
	_box.add_child(c)
	_button("Orqaga", back)

const HELP: Array[Array] = [
	["Maqsad", "Duşmanning barça binolarini va köçma ştabini yöq qiling. Kampaniyada vazifalar çap yuqori burçakda körinadi."],
	["Iqtisod", "Elektr stansiyasi, keyin Ruda zavodi quring. Yiğuvçi temir rangli rudani yiğib pulga aylantiradi. Energiya yetmasa, quriliş sekinlaşadi va minoralar sust otadi."],
	["Siçqonça", "Çap tugma yoki ramka: tanlaş (Shift: qöşiş, ikki marta bosiş: bir turdagilar). Öng tugma: yuriş, hujum, ruda yiğiş, yiğiliş nuqtasi. Öng tugmani bosib suriş: tezkor kamera. Örta tugma: xaritani uşlab siljitiş."],
	["Klaviatura", "A yoki Ctrl+öng tugma: hujumkor yuriş. S: töxtaş. D: ştabni joylaştiriş. Z: patrul. X: joyida tur. C: öt oçma. F: teng tezlikdagi saf. H: bazaga ötiş. Probel: tanlanganga ötiş. M: katta radar. Q T W E R: quriş bölimlari. Ctrl+1..9: guruh saqlaş, 1..9: tanlaş. Delete: binoni sotiş. P: pauza. Esc: menyu."],
	["Buyruqlar navbati", "Shift+öng tugma buyruqni navbatga qöşadi: birlik ularni ketma-ket bajaradi. Patrulda Shift bilan bir neça nuqta qöyiş mumkin. Telefonda buning uçun «Navbat» tugmasini yoqing."],
	["Quriş", "Ikonkani bosing (Shift: 5 ta), öng tugma: bekor qiliş. Bino tayyor bölgaç, uni yana bosib xaritaga joylang. Devor sudrab çizib quriladi."],
	["Telefonda", "Bosiş: tanlaş yoki buyruq. Bir barmoq bilan suriş: kamera, uzoq bosib suriş: ramka. Ikonkani uzoq bosiş: bekor qiliş. Mini-xaritani bosiş: katta radar."],
	["Joy taktikasi", "Tepalikdan pastdagi nişonga 1 katak uzoqroq otiladi va zarar 15% köp. Pastdan tepalik usti körinmaydi: razvedka yoki havo birligi kerak. Lekin tepadan otgan birlik 2 soniya özini foş qiladi. Örmon yonidagi piyoda 25% kam zarar oladi (olovdan himoya yöq). Texnika yondan +15%, orqadan +30% zarar oladi. Tanlangan birlik yonidagi sariq uçburçak: tepalikda, yaşil nuqta: örmon himoyasida."],
	["Xarita uçun kuraş", "Neft minorasini Şar-muhandis egallaydi: har 10 soniyada $50. Buzilmaydi, HP tugasa yana neytral böladi. Kuzatuv minorasi yonida jangovar birlik 4 soniya tursa, sizga ötadi va uzoqni körsatadi. Bazadan uzoqdagi oltinrang ruda boy: undan 1,5 baravar köp pul tuşadi."],
	["Garnizon va muhandis", "Piyodani fuqaro binosiga kiritiş mumkin. Şar-muhandis duşman binosini egallaydi, öz binosini ta'mirlaydi, buzilgan köprik yonida 20 soniya tursa uni tiklaydi."],
	["Havo", "Samolyotlar faqat buyruq bilan hujum qiladi, öq-dorisi tugasa Aerodromga qaytadi (har birida 4 ta joy). Ularga faqat havoga otadigan qurollar ura oladi."],
	["Ta'mir", "Ta'mirlaş ustaxonasi yonidagi birliklar tez, Texnika zavodi yonidagi texnika sekinroq tiklanadi (biroz pul sarflanadi)."],
	["Veteranlik", "3 ta yöq qiliş: veteran (+25% zarar, 10% himoya). 7 ta: elita (+50% zarar, 20% himoya, özini tiklaydi)."]]

func _help_page() -> void:
	_title("Qöllanma")
	var v := _scroll(640)
	for q in HELP:
		_text(q[0], Color("f0cd45"), 15, 0, v)
		_text(q[1], Color("d5d3bd"), 13, 610, v)
	for k: Dictionary in DB.c.COLONIES: _text("%s: %s" % [k.name, k.desc], Color("b9c0a8"), 13, 610, v)
	_button("Orqaga", back)

func _end_page() -> void:
	var S: Sim = m.S
	var win := S.over == "win"
	var id: String = S.mission.get("id", "")
	_title("ĞALABA!" if win else "MAĞLUBIYAT", 32, Color("9cff9c") if win else Color("ff8a6a"))
	if id != "":
		_title("%s: %s" % [Campaign.get_mission(id).title, "missiya bajarildi" if win else S.mission.failed], 14)
		if win:
			var st := StarRow.new(Campaign.stars_for(id, S.difficulty))
			st.size_flags_horizontal = SIZE_SHRINK_CENTER
			_box.add_child(st)
	else: _title(DB.teams[1].name + " tor-mor etildi" if win else "Bazangiz vayron qilindi", 14)
	var s := S.players[0].stats
	_stat_grid([["Ball", S.score()], ["Vaqt", U.fmt_time(S.time)], ["Tayyorlangan birlik", s.units_built], ["Yöq qilingan duşman", s.units_killed],
		["Yöqotişlar", s.units_lost], ["Vayron qilingan bino", s.buildings_destroyed], ["Yiğilgan ruda", "$%d" % s.harvested], ["Qurilgan bino", s.buildings_built]])
	var r := _row()
	_button("Asosiy menyu", m.quit_to_menu, r)
	if id == "":
		_button("Tezkor jang", open.bind("new"), r, true)
		return
	_button("Kampaniya", open.bind("campaign"), r)
	var nx := Campaign.next(id) if win else {}
	_button("Qayta öynaş", func() -> void: m.start_mission(id, S.difficulty), r, nx.is_empty())
	if not nx.is_empty(): _button("Keyingi missiya", open.bind("briefing", nx.id), r, true)
