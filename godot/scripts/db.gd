extends Node
## O'yin balansi: data/config.json (asosiy raqamlar)
## va uning ustiga data/balance.json (Godot'ning o'z balansi, qo'lda yoziladi; faqat farq qiladigan maydonlar)

var c: Dictionary
var units: Dictionary
var buildings: Dictionary
var upgrades: Dictionary   # faqat balance.json da
var teams: Array   # egasi bo'yicha: 0 o'yinchi, 1 AI, 2 neytral, 3.. qo'shimcha kompyuterlar
var colors: Array[Dictionary] = []   # 8 ta o'yinchi rangi: 0 va 1 — fraksiyalarniki

## O'yinchi ranglari: [nomi, ko'k tus o'rniga qo'yiladigan yo'nalish]. Atlasda faqat ko'k jamoa bor, qolganini team.gdshader shu bilan bo'yaydi
const HUES: Array[Array] = [["Kök", Vector3(0, 0.45, 1)], ["Qizil", Vector3(1, 0.1, 0.05)], ["Yaşil", Vector3(0.12, 0.8, 0.2)], ["Sariq", Vector3(1.15, 0.86, 0.02)],
	["Binafşa", Vector3(0.66, 0.2, 1)], ["Töq sariq", Vector3(1.15, 0.48, 0)], ["Moviy", Vector3(0, 0.95, 0.95)], ["Puşti", Vector3(1.1, 0.4, 0.8)]]

## Fraksiyaning odatdagi rangi (HUES raqami): Shimol — ko'k, Legion — sariq
const HOME: Array[int] = [0, 3]

## Ko'k rangni i-raqamli o'yinchi rangiga o'tkazish (shader'dagi formula)
func recolor(c: Color, i: int) -> Color:
	if i <= 0: return c
	var lo := minf(c.r, minf(c.g, c.b))
	var d: Vector3 = HUES[i][1] * (maxf(c.r, maxf(c.g, c.b)) - lo)
	return Color(minf(1, lo + d.x), minf(1, lo + d.y), minf(1, lo + d.z), c.a)

func _make_colors() -> void:
	colors.clear()
	for i in HUES.size():
		var q: Dictionary = c.FACTIONS[i].duplicate() if i < 2 else {id = 0, name = HUES[i][0]}
		q.merge({tint = i, title = HUES[i][0]}, true)
		for k: Array in [["color", "3f86e8"], ["dark", "1b3f80"], ["light", "9cc6ff"], ["mini", "55a2ff"]]: q[k[0]] = "#" + recolor(Color(k[1]), i).to_html(false)
		colors.append(q)

var team_mat: ShaderMaterial     # sprite'larni yechadigan material (sprite chiziladigan hamma qatlamga)

func _make_mat() -> void:
	team_mat = ShaderMaterial.new()
	team_mat.shader = load("res://shaders/team.gdshader")
	team_mat.set_shader_parameter("hue", PackedVector3Array([Vector3.ZERO] + HUES.map(func(q: Array) -> Vector3: return q[1])))

## ega -> rang raqami (-1: neytral); looks — ega -> fraksiyasi (0 — Shimol, 1 — Legion: obyektlari boshqa ko'rinishda, Sprites.skin)
var styles: Array = [0, 1, -1]
func set_teams(list: Array, looks: Array = []) -> void:
	styles = looks if looks else list
	teams = list.map(func(i: int) -> Dictionary: return c.NEUTRAL if i < 0 else colors[i])

## Sprite chizishda modulate.r ga 4 * shu raqam qo'shiladi (team.gdshader): 1 — ko'k yoki neytral, 2.. — qolgan ranglar
func tint(owner_id: int) -> int:
	return int(teams[owner_id].get("tint", 0)) + 1

## Atlasdagi sprite guruhi: 0 — o'yinchilar, 2 — neytral
func team_id(owner_id: int) -> int:
	return 2 if int(teams[owner_id].id) == 2 else 0

## icons.png qatori: qizil jamoada 1, sariqda 2, qolganlarida 0
func icon_row(owner_id: int) -> int:
	return {2: 1, 4: 2}.get(tint(owner_id), 0)

func _init() -> void:
	load_data(true)

## own = false: JS dagi asl balans (sinovda jang kodini JS bilan solishtirish uchun)
func load_data(own: bool) -> void:
	c = JSON.parse_string(FileAccess.get_file_as_string("res://data/config.json"))
	if own: _merge(c, JSON.parse_string(FileAccess.get_file_as_string("res://data/balance.json")))
	units = c.UNITS
	buildings = c.BUILDINGS
	upgrades = c.get("UPGRADES", {})
	# Robot boshqaradigan mashinalar: "scout_rifle" = Razvedka mashinasi + Android. Narxi ikkalasining yig'indisi
	for k: String in c.get("CREWS", {}):
		var hull := k.get_slice("_", 0)
		var pilot := k.get_slice("_", 1)
		var d: Dictionary = units[hull].duplicate(true)
		for f: String in ["crew", "strong", "weak", "weapon"]: d.erase(f)
		for f: String in c.CREWS[k]: if c.CREWS[k][f] != null: d[f] = c.CREWS[k][f]
		d.cost = units[hull].cost + units[pilot].cost
		d.hull = hull
		d.pilot = pilot
		units[k] = d
	# faqat Godot'dagi koloniyalar va ularning binolari
	c.COLONIES.append_array(c.get("NEW_COLONIES", []))
	c.BUILD_ORDER.append_array(c.get("NEW_BUILDINGS", []))
	c.BUILD_ORDER = c.BUILD_ORDER.filter(func(k: String) -> bool: return buildings[k].get("buildable", true))
	_make_colors()
	_make_mat()
	set_factions(0)

static func _merge(a: Dictionary, b: Dictionary) -> void:
	for k: String in b:
		if b[k] is Dictionary and a.get(k) is Dictionary: _merge(a[k], b[k])
		else: a[k] = b[k]

func set_factions(player_faction: int) -> void:
	set_teams([HOME[player_faction], HOME[1 - player_faction], -1], [player_faction, 1 - player_faction, -1])

func colonies_of(faction: int) -> Array:
	return c.COLONIES.filter(func(k: Dictionary) -> bool: return int(k.faction) == faction).map(func(k: Dictionary) -> String: return k.id)

func def_of(kind: String) -> Dictionary:
	return buildings[kind] if buildings.has(kind) else units[kind]
