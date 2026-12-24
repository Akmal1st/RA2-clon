extends Node
## Ovoz va musiqa. WAV fayllar js/audio.js sintezidan yozib olingan (tools/godot-export.mjs sounds).

const NAMES: Array[String] = ["mg", "shell", "rocket", "arty", "boom", "bigboom", "laser", "flame", "click", "select", "move", "attack", "ready", "place", "alert", "error", "cash", "win", "lose"]
const RENDER_VOL := 0.6   # WAV lar shu balandlikda yozilgan
var _wav := {}
var _last := {}
var _pool: Array[AudioStreamPlayer] = []
var _next := 0
var _music := AudioStreamPlayer.new()

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	for n in NAMES: _wav[n] = load("res://data/sounds/%s.wav" % n)
	for i in 16:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_pool.append(p)
	var m: AudioStreamWAV = load("res://data/sounds/music.wav")
	m.loop_mode = AudioStreamWAV.LOOP_FORWARD
	m.loop_end = int(m.get_length() * m.mix_rate)
	_music.stream = m
	add_child(_music)

func play(n: String) -> void:
	var now := Time.get_ticks_msec()
	if not _wav.has(n) or now - _last.get(n, -1000) < 70: return
	_last[n] = now
	var p := _pool[_next]
	_next = (_next + 1) % _pool.size()
	p.stream = _wav[n]
	p.play()

func set_volume(v: float) -> void:
	AudioServer.set_bus_mute(0, v <= 0.001)
	AudioServer.set_bus_volume_linear(0, v / RENDER_VOL)

func set_music(on: bool) -> void:
	if on and not _music.playing: _music.play()
	elif not on: _music.stop()
