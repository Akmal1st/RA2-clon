class_name PortraitCard
extends Control
## Obyektning 256x256 tasviri (data/portraits/<tur>.png, tools/godot-sprites.js yasaydi): panel yonida ochiladigan kartochka.
## Tasvirda ham jamoa rangi alfada yashiringan, uni team.gdshader yechadi.

const PIC := 256
const PAD := 6
const HEAD := 24
const DELAY := 0.15          # sichqoncha tugmalar ustidan o'tib ketayotganda miltillamasin

static var _tex := {}
var kind := ""
var _want := ""
var _since := 0.0
var _title := ""
var _pic := TextureRect.new()

## Tasvir; bunday tur bo'lmasa null
static func picture(k: String) -> Texture2D:
	if not _tex.has(k):
		var path := "res://data/portraits/%s.png" % k
		_tex[k] = load(path) if ResourceLoader.exists(path) else null
	return _tex[k]

func _init() -> void:
	top_level = true
	visible = false
	mouse_filter = MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	size = Vector2(PIC + PAD * 2, PIC + PAD * 2 + HEAD)

func _ready() -> void:
	# kun vaqti xiralashtirmasin: panelga tegishli alohida nusxa
	var mat: ShaderMaterial = DB.team_mat.duplicate()
	mat.set_shader_parameter("night", 0.0)
	_pic.material = mat
	_pic.mouse_filter = MOUSE_FILTER_IGNORE
	_pic.position = Vector2(PAD, PAD + HEAD)
	add_child(_pic)

## Har kadrda chaqiriladi: k — ko'rsatiladigan tur ("" — yopish), at — kartochkaning o'ng chegarasi va o'rtasi
func point(k: String, owner_id: int, at: Vector2, side := -1) -> void:
	var name_ := k
	if k != "": k = Sprites.skin(k, owner_id, side)
	if k != "" and picture(k) == null: k = ""
	if k != _want:
		_want = k
		_since = Time.get_ticks_msec() / 1000.0
	if k == "":
		visible = false
		kind = ""
		return
	if not visible and Time.get_ticks_msec() / 1000.0 - _since < DELAY: return
	var room := get_viewport_rect().size.y - size.y - 4
	position = Vector2(at.x - size.x - 6, clampf(at.y - size.y / 2, 4, maxf(4, room))).round()
	_pic.self_modulate = Color(4.0 * DB.tint(owner_id) + 1.0, 1, 1)
	if kind != k:
		kind = k
		_title = DB.def_of(name_).name
		_pic.texture = picture(k)
		queue_redraw()
	visible = true

func _draw() -> void:
	draw_style_box(UiTheme.box(Color("1b1820"), Color("5a5064"), 3, 3), Rect2(Vector2.ZERO, size))
	draw_string(UiTheme.font(12), Vector2(PAD + 4, 21), _title, HORIZONTAL_ALIGNMENT_CENTER, PIC - 8, UiTheme.px(12), Color("ffe09a"))
	# pog'onali yorug'lik: qora metall fonda yo'qolmasin
	var r := Rect2(PAD, PAD + HEAD, PIC, PIC)
	draw_rect(r, Color("3a3644"))
	for i in 5: draw_rect(r.grow(-12.0 - i * 14), Color(0.75, 0.72, 0.9, 0.055))
	draw_rect(r.grow(-0.5), Color("0d0b0f"), false, 1)
