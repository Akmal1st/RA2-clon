extends Node
## Oynasiz sinovlarni yurgizuvchi. Sinovlar tests/suites/*.gd da, umumiy asosi tests/suite.gd.
## godot --headless --path godot res://tests/tests.tscn -- <nom>...
## nom: to'plam (jang — hamma KERAK sinovi), sinov (jang.minoralar yoki minoralar), parametrli (koloniya=arctic, match=3:x-wall), royxat

const SUITES: Array[String] = ["xarita", "harakat", "iqtisod", "jang", "saqlash", "kampaniya", "raqib", "korinish"]

var fails := 0

func _ready() -> void:
	Store.dir = "res://tests/output/store_%d" % OS.get_process_id()   # o'yinchining haqiqiy saqlashlariga tegilmaydi
	var asked := OS.get_cmdline_user_args()
	if asked.is_empty(): asked = PackedStringArray(SUITES)
	if asked[0] == "royxat": return _list()
	for name_ in asked: _pick(name_)
	print("NATIJA: ", "hammasi o'tdi" if fails == 0 else "%d ta xato" % fails)
	get_tree().quit(1 if fails else 0)

func _pick(name_: String) -> void:
	var id := name_.get_slice("=", 0)
	var arg := name_.substr(id.length() + 1)
	var found := false
	for s in SUITES:
		var tests: Dictionary = load("res://tests/suites/%s.gd" % s).TESTS
		for t: String in tests:
			if id == s and tests[t] == "kerak" or id == t or id == s + "." + t:
				found = true
				_one(s, t, arg)
	if not found:
		fails += 1
		print("  XATO: bunday sinov yo'q: ", name_)

## Har sinov yangi obyektda, o'z urug'i va bo'sh saqlash papkasi bilan: tartibi natijaga ta'sir qilmaydi
func _one(s: String, t: String, arg: String) -> void:
	var q: RefCounted = load("res://tests/suites/%s.gd" % s).new()
	seed(7)
	var t0 := Time.get_ticks_msec()
	if arg == "": q.call(t)
	else: q.call(t, arg)
	_clean_store()
	# birorta ham tekshiruv bo'lmasa, sinov yarmida uzilgan
	if q.checks == 0 and q.TESTS[t] != q.OLCHOV: q.ok(false, "birorta tekshiruv bajarilmadi")
	fails += q.fails
	print("SINOV %s.%s%s: %s, %d tekshiruv, %.1f s" % [s, t, "=" + arg if arg else "", "o'tdi" if q.fails == 0 else "XATO", q.checks, (Time.get_ticks_msec() - t0) / 1000.0])

func _list() -> void:
	for s in SUITES:
		var q: GDScript = load("res://tests/suites/%s.gd" % s)
		for t: String in q.TESTS: print("ROYXAT %s %s.%s" % [q.TESTS[t], s, t])
	get_tree().quit()

func _clean_store() -> void:
	if not DirAccess.dir_exists_absolute(Store.dir): return
	for f in DirAccess.get_files_at(Store.dir): DirAccess.remove_absolute(Store.dir.path_join(f))
	DirAccess.remove_absolute(Store.dir)
