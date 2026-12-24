extends Node
## O'yin balansi: data/config.json (tools/godot-export.mjs js/config.js dan yaratadi, qo'lda o'zgartirilmaydi)

var c: Dictionary
var units: Dictionary
var buildings: Dictionary
var teams: Array   # egasi bo'yicha: 0 o'yinchi, 1 AI, 2 neytral

func _init() -> void:
	c = JSON.parse_string(FileAccess.get_file_as_string("res://data/config.json"))
	units = c.UNITS
	buildings = c.BUILDINGS
	set_factions(0)

func set_factions(player_faction: int) -> void:
	teams = [c.FACTIONS[player_faction], c.FACTIONS[1 - player_faction], c.NEUTRAL]

func team_id(owner_id: int) -> int:
	return int(teams[owner_id].id)

func colonies_of(faction: int) -> Array:
	return c.COLONIES.filter(func(k: Dictionary) -> bool: return int(k.faction) == faction).map(func(k: Dictionary) -> String: return k.id)

func def_of(kind: String) -> Dictionary:
	return buildings[kind] if buildings.has(kind) else units[kind]
