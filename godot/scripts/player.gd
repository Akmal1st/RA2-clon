class_name Player
extends RefCounted

const CATS: Array[String] = ["building", "defense", "infantry", "vehicle", "air", "naval"]

class Queue:
	var list: Array[String] = []
	var progress := 0.0
	var ready := false
	var retry_t := 0.0
	var warned := false

var owner: int
var faction: int
var colony := ""
var credits := 5000.0
var power := 0
var power_used := 0
var low_power := false
var level := "normal"     # qiyinlik (kompyuter uchun)
var lost := false         # mag'lub bo'lgan
var income_mult := 1.0
var build_mult := 1.0
var queues := {}
var primary := {}         # turkum -> bino id
var counts := {}          # bino turi -> soni (har qadamda yangilanadi)
var upgrades := {}        # tugagan yaxshilashlar: id -> true
var research := ""        # hozir o'tkazilayotgani
var research_p := 0.0     # unga sarflangan pul
var aid_t := 0.0          # yig'uvchisiz va pulsiz o'tgan soniyalar
var aid_used := false     # Shtab zaxira yig'uvchisini yuborgan (bir o'yinda bir marta)
var stats := {units_built = 0, units_lost = 0, units_killed = 0, buildings_built = 0, buildings_lost = 0, buildings_destroyed = 0, harvested = 0.0, captured = 0}

## Yaxshilash koeffitsiyenti (o'tkazilmagan bo'lsa base)
func up(id: String, base := 1.0) -> float:
	return DB.upgrades[id].k if upgrades.has(id) and DB.upgrades.has(id) else base

func _init(p_owner: int, difficulty: String, p_faction: int, p_colony: String) -> void:
	owner = p_owner
	level = difficulty
	faction = p_faction
	colony = p_colony
	for c in CATS: queues[c] = Queue.new()
	if owner > 0:
		var d: Dictionary = DB.c.DIFFICULTY[difficulty]
		credits = d.credits
		income_mult = d.income
		build_mult = d.build
