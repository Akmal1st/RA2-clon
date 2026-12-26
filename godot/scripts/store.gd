class_name Store
## Doimiy xotira (user://): sozlamalar, statistika, kampaniya progressi, saqlangan o'yinlar

const SLOTS: Array[String] = ["auto", "1", "2", "3"]
static var dir := "user://"      # sinovlar boshqa papkadan foydalanadi

static func _path(n: String) -> String:
	return dir.path_join(n + ".dat")

static func has(n: String) -> bool:
	flush()
	return FileAccess.file_exists(_path(n))

# Fonda yozilayotgan saqlash: siqish va diskka yozish kadrni to'xtatmasin
static var _job := -1

# Avtosaqlash: obyektlar bir necha kadrda baytlarga o'raladi, shu orada o'yin qadami boshlanmaydi (holat bir butun bo'lsin)
static var _snap := {}
const PART := 12   # bir bo'lakdagi obyektlar

static func saving() -> bool:
	return not _snap.is_empty()

## Navbatdagi bo'laklarni shu vaqtgacha (mks) o'raydi, tugagach yozishni fonga beradi
static func save_step(until: int) -> void:
	while saving():
		var S: Sim = _snap.sim
		if _snap.at < _snap.ents.size():
			_snap.parts.append(var_to_bytes(Sim.pack_ents(_snap.ents.slice(_snap.at, _snap.at + PART))))
			_snap.at += PART
		else:
			var base := var_to_bytes({cam = _snap.cam, groups = _snap.groups, sim = S.serialize_base()})
			var parts: Array = _snap.parts
			var slot: String = _snap.slot
			var info: Dictionary = _snap.meta
			_snap = {}
			_job = WorkerThreadPool.add_task(func() -> void:
				var all: Dictionary = bytes_to_var(base)
				all.sim.entities = []
				for p: PackedByteArray in parts: all.sim.entities.append_array(bytes_to_var(p))
				if not write("save_" + slot, all) or not write("meta_" + slot, info): push_warning("Avtosaqlash ishlamadi"))
		if Time.get_ticks_usec() >= until: return

static func flush() -> void:
	save_step(1 << 62)
	if _job >= 0: WorkerThreadPool.wait_for_task_completion(_job)
	_job = -1

## Fayl yo'q yoki buzilgan bo'lsa null
static func read(n: String) -> Variant:
	flush()
	if not has(n): return null
	var f := FileAccess.open_compressed(_path(n), FileAccess.READ, FileAccess.COMPRESSION_ZSTD)
	return f.get_var() if f else null

## Avval vaqtinchalik faylga yoziladi: yozish uzilsa, eski nusxa buzilmaydi
static func write(n: String, v: Variant) -> bool:
	return _put(n, func(f: FileAccess) -> void: f.store_var(v))

static func _put(n: String, fill: Callable) -> bool:
	DirAccess.make_dir_recursive_absolute(dir)
	var tmp := _path(n) + ".tmp"
	var f := FileAccess.open_compressed(tmp, FileAccess.WRITE, FileAccess.COMPRESSION_ZSTD)
	if f == null: return false
	fill.call(f)
	var good := f.get_error() == OK
	f.close()
	return good and DirAccess.rename_absolute(tmp, _path(n)) == OK

static func remove(n: String) -> void:
	flush()
	if has(n): DirAccess.remove_absolute(_path(n))

# ---------- Saqlangan o'yinlar (meta alohida: ro'yxat tez ochiladi) ----------
static func save_game(slot: String, S: Sim, cam: Vector2, groups := {}, wait := true) -> bool:
	flush()
	var meta := {time = int(Time.get_unix_time_from_system()), game_time = S.time, difficulty = S.difficulty, title = Campaign.get_mission(S.mission.id).title if not S.mission.is_empty() else "Tezkor jang"}
	if wait: return write("save_" + slot, {cam = cam, groups = groups, sim = S.serialize()}) and write("meta_" + slot, meta)
	S.finish()
	_snap = {slot = slot, sim = S, cam = cam, groups = groups.duplicate(true), meta = meta, ents = S.entities.duplicate(), at = 0, parts = []}
	return true

static func load_game(slot: String) -> Dictionary:
	var d: Variant = read("save_" + slot)
	return d if d is Dictionary and d.has("sim") and d.sim is Dictionary and d.sim.get("v", 0) == Sim.SAVE_V else {}

static func meta(slot: String) -> Dictionary:
	var m: Variant = read("meta_" + slot)
	return m if m is Dictionary and has("save_" + slot) else {}

static func remove_game(slot: String) -> void:
	remove("save_" + slot)
	remove("meta_" + slot)

# ---------- Sozlamalar va statistika ----------
static func settings() -> Dictionary:
	var s := {volume = 0.6, music_vol = 1.0, fx_vol = 1.0, full = false, scroll = 1.0, music = true, march = true, speed = 1.0, fps = true, gfx = 2, hp = false}
	var d: Variant = read("settings")
	if d is Dictionary: s.merge(d, true)
	return s

static func profile() -> Dictionary:
	var p := {games = 0, wins = 0, losses = 0, play_time = 0, best_score = 0, fastest_win = 0, units_built = 0, units_lost = 0, units_killed = 0,
		buildings_built = 0, buildings_lost = 0, buildings_destroyed = 0, harvested = 0, captured = 0, history = []}
	var d: Variant = read("profile")
	if d is Dictionary: p.merge(d, true)
	return p

static func record_result(S: Sim) -> void:
	var p := profile()
	var win := S.over == "win"
	var st := S.players[0].stats
	p.games += 1
	p.wins += 1 if win else 0
	p.losses += 0 if win else 1
	p.play_time += int(S.time)
	for k: String in st: p[k] += int(st[k])
	p.best_score = maxi(p.best_score, S.score())
	if win and (p.fastest_win == 0 or S.time < p.fastest_win): p.fastest_win = int(S.time)
	p.history.push_front({date = int(Time.get_unix_time_from_system()), win = win, difficulty = S.difficulty, time = int(S.time), killed = st.units_killed, lost = st.units_lost, score = S.score()})
	p.history = p.history.slice(0, 50)
	write("profile", p)
