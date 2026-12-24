extends Node
## Voksel modellardan oldindan render qilingan sprite'lar (data/atlas*.png, sprites.json).
## Kalitlar tools/godot-export.mjs bilan bir xil.

const QN := 32
var tex: Array[Texture2D] = []
var models: Dictionary
var fx_tex: Texture2D
var icons: Texture2D
var ui: Dictionary
var _s := {}   # kalit -> [Spr, soya Spr yoki null]

class Spr:
	var t: Texture2D
	var src: Rect2
	var off: Vector2

func _ready() -> void:
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/sprites.json"))
	for i in int(d.pages): tex.append(load("res://data/atlas%d.png" % i))
	models = d.models
	ui = JSON.parse_string(FileAccess.get_file_as_string("res://data/ui.json"))
	fx_tex = load("res://data/fx.png")
	icons = load("res://data/icons.png")
	var rects: Array = d.rects
	for k: String in d.sprites:
		var v: Array = d.sprites[k]
		_s[k] = [_mk(v[0], rects), _mk(v[1], rects)]

func _mk(v: Variant, rects: Array) -> Spr:
	if v == null: return null
	var r: Array = rects[int(v[0])]
	var s := Spr.new()
	s.t = tex[int(r[0])]
	s.src = Rect2(r[1], r[2], r[3], r[4])
	s.off = Vector2(-v[1], -v[2])
	return s

func has(k: String) -> bool:
	return _s.has(k)

func pair(k: String) -> Array:
	return _s[k]

static func qdir(a: float, n: int = QN) -> int:
	return posmod(U.jround(a / TAU * n), n)

func unit_key(e: Ent, time: float) -> String:
	var team := DB.team_id(e.owner)
	var moving := e.moving()
	if e.infantry:
		var pose := posmod(int(floor(e.anim / (PI / 2))), 4) if moving else 0
		if not e.weapon.is_empty() and e.target and e.cool > e.weapon.rate * 0.78: pose = 4
		return "i|%s|%d|%d|%d" % [e.kind, team, qdir(e.dir, 16), pose]
	var f := posmod(int(time * 9) + e.id, 3) if moving and models[e.kind].frames == 3.0 else 0
	var cap: float = e.def.get("capacity", 0)
	var c := U.jround(e.cargo / cap * 4) if cap > 0 else 0
	return "u|%s|%d|%d|%d|%d|%d" % [e.kind, team, qdir(e.dir), f, c, 0 if e.landed else 1]

func icon_rect(kind: String, faction: int) -> Rect2:
	return Rect2(ui.icons.find(kind) * 64, faction * 48, 64, 48)

## Effekt sprite'i (fire, smoke, puff, flash)
func fx_rect(group: String, v: int) -> Rect2:
	var g: Array = ui.fx.groups[group]
	var i := int(g[0]) + posmod(v, int(g[1]))
	var c: float = ui.fx.cell
	return Rect2(i % int(ui.fx.cols) * c, i / int(ui.fx.cols) * c, c, c)
