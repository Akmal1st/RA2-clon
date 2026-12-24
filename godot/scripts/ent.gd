class_name Ent
extends RefCounted
## Birlik yoki bino. Koordinatalar dunyo piksellarida (katak = 32).

var id: int
var is_unit: bool
var kind: String
var owner: int
var def: Dictionary
var x: float
var y: float
var hp: float
var dead := false

# birlik
var radius: float
var speed: float
var mode: int            # Pathfinder.LAND / WATER / AIR
var infantry := false
var naval := false
var has_turret := false
var lx: float            # oldingi qadamdagi joy (renderda silliqlash uchun)
var ly: float
var dir: float
var tdir: float
var anim := 0.0
var path := PackedVector2Array()
var pi := 0
var order := "idle"
var stuck_t := 0.0
var stuck_n := 0
var best_d := INF        # oxirgi nuqtaga eng yaqin kelgan masofa va u yaxshilanmagan vaqt
var best_t := 0.0
var last := Vector2.INF  # tiqilishni aniqlash uchun
var cargo := 0.0

# bino
var tx: int
var ty: int
var w: int
var h: int
var built := 1.0
var floors := 1
var tiles := PackedInt32Array()   # ko'prik kataklari

func moving() -> bool:
	return not path.is_empty()

func is_air() -> bool:
	return is_unit and mode == Pathfinder.AIR
