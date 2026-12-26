extends Node
## Ovoz va musiqa. WAV fayllar (data/sounds) tools/godot-sounds.py da sintez qilingan, music_*.ogg — tools/godot-music.py da.

# nomi -> [variantlar soni, muhimligi, eng kam oralig'i (ms), bir vaqtda ko'pi bilan nechta]
const COMMON := {
	quake = [1, 2, 120, 2],
	pulse = [1, 1, 150, 2], hit = [3, 0, 60, 4], dirt = [3, 0, 60, 4], boom = [3, 2, 70, 4],
	wreck = [3, 2, 70, 4], bigboom = [2, 3, 90, 3], crumble = [2, 1, 80, 3], nuke = [1, 4, 0, 2], splash = [2, 1, 90, 3], crash = [2, 3, 90, 3],
	botdie = [3, 1, 80, 3], timber = [2, 1, 120, 3], ram = [1, 2, 120, 2], orbital = [1, 4, 0, 2], launch = [1, 4, 0, 2], armed = [1, 4, 70, 1],
	build = [1, 3, 90, 2], wall = [1, 2, 120, 2], deploy = [1, 3, 90, 2], bridge = [1, 3, 90, 2], repair = [1, 2, 120, 2], sell = [1, 3, 90, 2],
	cash = [1, 2, 150, 1], unload = [3, 1, 110, 2], capture = [1, 3, 90, 2], enter = [1, 2, 120, 2], leave = [1, 2, 120, 2], takeoff = [1, 2, 120, 2],
	land = [1, 2, 120, 2], cloak = [1, 2, 120, 2], rank = [1, 2, 120, 2], research = [1, 4, 70, 2], upgrade = [1, 4, 70, 2], ready = [1, 4, 70, 2],
	goal = [1, 4, 70, 2], click = [1, 4, 40, 2],
	talk = [1, 4, 120, 1], tab = [1, 4, 40, 2], queue = [1, 4, 40, 2], cancel = [1, 4, 40, 2], plan = [1, 4, 40, 2], error = [1, 4, 70, 1], aim = [1, 4, 40, 2],
	stop = [1, 4, 120, 1], hold = [1, 4, 120, 1], safety = [1, 4, 120, 1], march = [1, 4, 120, 1], alert = [1, 4, 70, 1], win = [1, 4, 70, 1],
	lose = [1, 4, 70, 1],
}
# Har birlik, bino va qurolning o'z ovozi (godot-sounds.py UNIT, SITE, SHOT): sel_/go_/att_/new_<birlik>, sel_<bino>, shot_<qurolli obyekt>
const UNITS: Array[String] = ["rifle", "rocket", "sniper", "grenad", "shadow", "guard", "engineer", "medic", "scorpion", "scout", "ltank", "htank", "arty",
	"harvester", "mcv", "laser", "flame", "cryo", "rtruck", "aegis", "seismic", "heli", "jet", "bomber", "drone", "gunboat", "destroyer", "cruiser", "sub",
	"scout_rifle", "scout_rocket", "scout_grenad", "scout_sniper", "scout_shadow", "scout_guard", "scout_engineer"]
const SITES: Array[String] = ["hq", "power", "geotherm", "refinery", "barracks", "factory", "airfield", "shipyard", "radar", "superradar", "tech", "depot",
	"workshop", "orbital", "missile", "forcegen", "bazaar", "derrick", "watchtower", "house", "bridge", "wall", "turret", "cannon", "railgun", "vortex",
	"howitzer", "seafort", "ironshield", "flak"]
# qurolli obyektlar: [muhimligi, eng kam oralig'i (ms), bir vaqtda ko'pi bilan nechta]
const SHOTS := {
	rifle = [1, 60, 4], scout = [1, 70, 3], gunboat = [1, 70, 3], turret = [1, 70, 3], aegis = [1, 90, 3], flak = [0, 150, 3], guard = [0, 150, 3],
	drone = [1, 70, 3], scout_rifle = [1, 90, 3], scout_guard = [0, 150, 3], shadow = [1, 70, 2], scout_shadow = [1, 70, 2], sniper = [2, 70, 3],
	scout_sniper = [2, 70, 3], ltank = [1, 60, 4], htank = [2, 70, 3], cannon = [2, 70, 3], seafort = [2, 70, 3], arty = [2, 70, 3], destroyer = [2, 70, 3],
	howitzer = [2, 70, 2], seismic = [2, 120, 2], rocket = [1, 80, 4], scout_rocket = [1, 80, 3], heli = [1, 80, 3], jet = [2, 80, 3], cruiser = [1, 80, 3],
	ironshield = [2, 80, 3], rtruck = [1, 60, 4], grenad = [1, 70, 3], scout_grenad = [1, 70, 3], laser = [1, 70, 3], scorpion = [1, 70, 3],
	railgun = [2, 70, 3], cryo = [0, 250, 2], flame = [0, 200, 3], sub = [1, 80, 2], bomber = [2, 150, 2],
}
static var SOUNDS := _all()

static func _all() -> Dictionary:
	var out := COMMON.duplicate()
	for k in UNITS:
		for q: String in ["sel_", "go_", "att_"]: out[q + k] = [1, 4, 90, 1]
		out["new_" + k] = [1, 2, 250, 1]
	for k in SITES: out["sel_" + k] = [1, 4, 90, 1]
	for k: String in SHOTS: out["shot_" + k] = [2] + SHOTS[k]
	return out

## Tanlash, yurish va hujum javobi: bir vaqtda bittasi chalinadi, yangisi eskisini to'xtatadi
static func is_reply(n: String) -> bool:
	return n.begins_with("sel_") or n.begins_with("go_") or n.begins_with("att_")
## Baza ishlari va harakatlar: faqat o'yinchi ko'rib turgan joyda eshitiladi (jang ovozlari esa tumandan ham keladi)
const CALM: Array[String] = ["build", "wall", "deploy", "sell", "bridge", "repair", "capture", "enter", "leave", "takeoff", "land", "timber"]
const RENDER_VOL := 0.6   # WAV lar shu balandlikda yozilgan
const PANS := 5           # chapdan o'ngga stereo yo'laklar
const VOICES := 24
var _wav := {}
var _last := {}
var _var := {}            # nomi -> oxirgi varianti
var _pool: Array[AudioStreamPlayer] = []
var _what: Array[String] = []

# Musiqa: menyu marshi va uch qatlamli o'yin kuylari: sergak (doim), otishma va katta jang (`heat` ga qarab, takt boshida kiradi)
const SONGS := {menu = ["menu"], a = ["a_calm", "a_fight", "a_peak"], b = ["b_calm", "b_fight", "b_peak"]}
const BAR := {a = 4 * 60.0 / 118, b = 7 * 60.0 / 280}   # takt uzunligi (godot-music.py dagi tezliklar)
const MUSIC_VOL := {menu = 0.25, a = 0.18, b = 0.18}
const FADE := 2.5         # kuy almashishi, soniya
var scene := "menu"       # "menu", "game" yoki "" (jimlik: g'alaba va mag'lubiyat ohangi eshitilsin)
var heat := 0.0           # jang shiddati 0..1 (main._heat)
var _hot := 0.0           # silliqlangan shiddat
var _mix: Array = [1.0, 0.0, 0.0]   # qatlamlarning hozirgi balandligi
var _rising: Array = [false, false, false]
var _bar := 0             # joriy takt raqami
var _on := false
var _song := ""
var _songs := {}          # nomi -> [ijrochi, qatlamlar oqimi, balandligi 0..1]
var _since := 0.0         # joriy kuy qancha vaqtdan beri chalyapti
var _next_song := "a"

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	for n: String in SOUNDS:
		_wav[n] = []
		for i in SOUNDS[n][0]: _wav[n].append(load("res://data/sounds/%s%s.wav" % [n, "" if i == 0 else "_%d" % (i + 1)]))
	# jang ovozlari umumiy yo'lakda yig'iladi: ko'p portlash birga kelganda ovoz buzilmaydi
	_bus("Musiqa", "Master")
	_bus("Effekt", "Master")
	_bus("Jang", "Effekt", AudioEffectHardLimiter.new())
	(AudioServer.get_bus_effect(AudioServer.get_bus_index("Jang"), 0) as AudioEffectHardLimiter).ceiling_db = -6
	for i in PANS:
		var pan := AudioEffectPanner.new()
		pan.pan = (i / float(PANS - 1) * 2 - 1) * 0.5
		_bus("Jang%d" % i, "Jang", pan)
	for i in VOICES:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_pool.append(p)
		_what.append("")
	for n: String in SONGS:
		var sync := AudioStreamSynchronized.new()
		sync.stream_count = SONGS[n].size()
		for i in SONGS[n].size():
			var o: AudioStreamOggVorbis = load("res://data/sounds/music_%s.ogg" % SONGS[n][i])
			o.loop = true
			sync.set_sync_stream(i, o)
		var p := AudioStreamPlayer.new()
		p.stream = sync
		p.bus = "Musiqa"
		add_child(p)
		_songs[n] = [p, sync, 0.0]

## Hozir chalinishi kerak bo'lgan kuy. O'yin kuylari ikki aylanishdan keyin, jang bo'lmagan paytda almashadi
func _want() -> String:
	if not _on or scene == "": return ""
	if scene == "menu": return "menu"
	if _song == "a" or _song == "b":
		var len: float = (_songs[_song][1] as AudioStreamSynchronized).get_sync_stream(0).get_length()
		return _song if _since < len * 2 or _hot > 0.15 else _next_song
	return _next_song

func _process(dt: float) -> void:
	_hot = move_toward(_hot, heat if scene == "game" else 0.0, dt / (1.5 if heat > _hot else 9.0))   # tez kuchayadi, sekin tinadi
	var want := _want()
	_since += dt
	if want != _song:
		_song = want
		_since = 0.0
		if want == "a" or want == "b": _next_song = "b" if want == "a" else "a"
	for n: String in _songs:
		var q: Array = _songs[n]
		var p: AudioStreamPlayer = q[0]
		if n != _song and not p.playing: continue
		q[2] = move_toward(q[2], 1.0 if n == _song else 0.0, dt / FADE)
		if n == _song and not p.playing: p.play()
		elif q[2] <= 0 and n != _song:
			p.stop()
			continue
		p.volume_linear = q[2] * MUSIC_VOL[n]
		if SONGS[n].size() > 1:
			if n == _song: _blend(layers(_hot), int(p.get_playback_position() / BAR[n]), dt)
			for i in _mix.size(): q[1].set_sync_stream_volume(i, linear_to_db(maxf(0.0001, _mix[i])))

## Shiddatga qarab qatlamlar balandligi: 0.2 da otishma, 0.6 dan katta jang qatlami
static func layers(hot: float) -> Array:
	return [1.0 - 0.35 * smoothstep(0.2, 0.9, hot), 1.35 * smoothstep(0.1, 0.45, hot), 1.45 * smoothstep(0.55, 0.85, hot)]

## Kuchayish faqat takt boshida boshlanadi (zarblar kuyga to'g'ri kirsin), tinish esa asta-sekin
func _blend(want: Array, bar: int, dt: float) -> void:
	var fresh := bar != _bar
	_bar = bar
	for i in want.size():
		if want[i] < _mix[i]: _mix[i] = move_toward(_mix[i], want[i], dt / 5)
		elif fresh or _rising[i]:
			_mix[i] = move_toward(_mix[i], want[i], dt / 0.25)
			_rising[i] = _mix[i] < want[i]

func _bus(n: String, to: String, fx: AudioEffect = null) -> void:
	var i := AudioServer.bus_count
	AudioServer.add_bus(i)
	AudioServer.set_bus_name(i, n)
	AudioServer.set_bus_send(i, to)
	if fx: AudioServer.add_bus_effect(i, fx)

## Ekrandagi joyga qarab [stereo o'rni -1..1, balandligi 0..1]: chetga yaqinlashgani sari pasayadi, `far` pikseldan narida eshitilmaydi
static func place_of(p: Vector2, screen: Rect2, far := 260.0) -> Array:
	var h := screen.size / 2
	var d := p - screen.get_center()
	var out := (Vector2(maxf(0, absf(d.x) - h.x), maxf(0, absf(d.y) - h.y))).length()
	var inside := minf(1, (d / h).length() / 1.42)
	return [clampf(d.x / h.x, -1, 1), maxf(0, (1 - 0.3 * inside * inside) * (1 - out / far))]

## Interfeys ovozi (pan berilmasa) yoki xaritadagi ovoz: har safar boshqa variant va ozgina boshqa balandlikda
func play(n: String, pan := INF, vol := 1.0) -> void:
	if not _wav.has(n) or vol < 0.02: return
	var s: Array = SOUNDS[n]
	var now := Time.get_ticks_msec()
	if now - _last.get(n, -1000) < s[2]: return
	var i := _voice(n, s)
	if i < 0: return
	_last[n] = now
	var v: int = _var.get(n, -1)
	v = (v + 1 + (randi() % maxi(1, s[0] - 1) if s[0] > 2 else 0)) % s[0]
	_var[n] = v
	var p := _pool[i]
	_what[i] = n
	p.stream = _wav[n][v]
	p.bus = "Effekt" if pan == INF else "Jang%d" % roundi((pan + 1) / 2 * (PANS - 1))
	p.pitch_scale = 1.0 if pan == INF else randf_range(0.94, 1.06)
	p.volume_linear = vol
	p.play()

## Bo'sh ijrochi; bo'lmasa — muhimligi pastroq ovozniki. Topilmasa -1
func _voice(n: String, s: Array) -> int:
	if is_reply(n): for i in _pool.size(): if _pool[i].playing and is_reply(_what[i]): return i
	var free := -1
	var same := 0
	var low := -1
	for i in _pool.size():
		if not _pool[i].playing:
			free = i
			continue
		if _what[i] == n: same += 1
		if SOUNDS[_what[i]][1] < s[1] and (low < 0 or SOUNDS[_what[i]][1] < SOUNDS[_what[low]][1]): low = i
	if same >= s[3]:
		# shu ovozning eng eskisi o'rniga: uning asosiy qismi allaqachon eshitilgan
		var old := -1
		for i in _pool.size():
			if _what[i] == n and _pool[i].playing and (old < 0 or _pool[i].get_playback_position() > _pool[old].get_playback_position()): old = i
		return old if _pool[old].get_playback_position() > 0.25 else -1
	return free if free >= 0 else low

func set_volume(v: float) -> void:
	AudioServer.set_bus_mute(0, v <= 0.001)
	AudioServer.set_bus_volume_linear(0, v / RENDER_VOL)

## Musiqa va effektlar ulushi (umumiy balandlik ustiga), 0..1
func set_parts(music: float, effects: float) -> void:
	AudioServer.set_bus_volume_linear(AudioServer.get_bus_index("Musiqa"), music)
	AudioServer.set_bus_volume_linear(AudioServer.get_bus_index("Effekt"), effects)

func set_music(on: bool) -> void:
	_on = on
