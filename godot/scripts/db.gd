extends Node
## O'yin balansi: data/config.json (tools/godot-export.mjs js/config.js dan yaratadi, qo'lda o'zgartirilmaydi)
## va uning ustiga data/balance.json (Godot'ning o'z balansi, qo'lda yoziladi; faqat farq qiladigan maydonlar)

var c: Dictionary
var units: Dictionary
var buildings: Dictionary
var teams: Array   # egasi bo'yicha: 0 o'yinchi, 1 AI, 2 neytral

func _init() -> void:
	load_data(true)

## own = false: JS dagi asl balans (sinovda jang kodini JS bilan solishtirish uchun)
func load_data(own: bool) -> void:
	c = JSON.parse_string(FileAccess.get_file_as_string("res://data/config.json"))
	if own: _merge(c, JSON.parse_string(FileAccess.get_file_as_string("res://data/balance.json")))
	units = c.UNITS
	buildings = c.BUILDINGS
	set_factions(0)

static func _merge(a: Dictionary, b: Dictionary) -> void:
	for k: String in b:
		if b[k] is Dictionary and a.get(k) is Dictionary: _merge(a[k], b[k])
		else: a[k] = b[k]

func set_factions(player_faction: int) -> void:
	teams = [c.FACTIONS[player_faction], c.FACTIONS[1 - player_faction], c.NEUTRAL]

func team_id(owner_id: int) -> int:
	return int(teams[owner_id].id)

func colonies_of(faction: int) -> Array:
	return c.COLONIES.filter(func(k: Dictionary) -> bool: return int(k.faction) == faction).map(func(k: Dictionary) -> String: return k.id)

func def_of(kind: String) -> Dictionary:
	return buildings[kind] if buildings.has(kind) else units[kind]
