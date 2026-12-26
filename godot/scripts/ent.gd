class_name Ent
extends RefCounted
## Birlik yoki bino. Koordinatalar dunyo piksellarida (katak = 32), vaqtlar Sim.time bo'yicha.

var id: int
var is_unit: bool
var kind: String
var owner: int
var def: Dictionary
var x: float
var y: float
var hp: float
var max_hp: float
var armor: String
var sight: float          # katak
var weapon: Dictionary    # bo'sh bo'lsa qurolsiz
var dead := false
const OWNERS := 9          # 0 odam, 2 neytral, 1 va 3..8 kompyuter
var spot: Array[float] = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]   # tepadan o'q uzgani uchun shu vaqtgacha fosh (egalar bo'yicha)
var vis_key := -1         # ko'rish keshi: katak kaliti va ko'rinadigan kataklar (saqlanmaydi)
var vis_list := PackedInt32Array()
var cap_t := 0.0          # Kuzatuv minorasi: egallash vaqti va kim egallayapti
var cap_by := -1
var bonus := 0.0          # yig'uvchi: boy ruda uchun qo'shimcha pul
var tag := ""             # kampaniya vazifasi belgisi
var tdir: float
var cool := 0.0
var target := 0
var scan_t := 0.0
var kills := 0
var hit_t := -99.0
var fired_t := -99.0
var waiting := false      # uzoq yo'li navbatda (Sim.route), hozircha joyida turadi
var mark_t := 0.0         # Soya-android belgisi

# birlik
var radius := 0.0
var speed := 0.0
var mode := 0             # Pathfinder.LAND / WATER / AIR
var infantry := false
var naval := false
var plane := false
var has_turret := false
var lx: float             # oldingi qadamdagi joy (renderda silliqlash uchun)
var ly: float
var nx := 0.0             # oxirgi tugagan qadamdagi joy (keyingi qadam bo'laklab hisoblanayotganda ko'rsatiladi)
var ny := 0.0
var dir: float
var anim := 0.0
var path := PackedVector2Array()
var pi := 0
var order := "idle"       # idle, move, amove, attack, enter, capture
var ox := 0.0
var oy := 0.0
var otarget := 0
var queue: Array[Dictionary] = []   # keyingi buyruqlar: {type, x, y, target, pace}
var patrol := false       # navbat aylanma: bajarilgan nuqta oxiriga qaytadi
var stance := 0           # HUNT, HOLD (joyidan siljimaydi), CEASE (o'zi o't ochmaydi)
var pace := 0.0           # saf tezligi (0: o'z tezligi)
var form := 0             # saf raqami: bir buyruq olganlar oraliqni saqlab yuradi (0: safsiz)
var gap := 0.0            # safdagi oraliq (piksel)
var tight := -1           # yo'lning shu nuqtasigacha tor joy bor: saf siqiladi (-1: yo'q)
var gx := 0.0             # qo'riqlash nuqtasi
var gy := 0.0
var repath_t := 0.0
var tries := 0
var stuck_t := 0.0
var stuck_n := 0
var best_d := INF         # oxirgi nuqtaga eng yaqin kelgan masofa va u yaxshilanmagan vaqt
var best_t := 0.0
var last := Vector2.INF   # tiqilishni aniqlash uchun
var shield := 0.0
var bub_t := -99.0
var ammo := 0
var shots := 0
var ram_t := 0.0
var slow_t := 0.0
var slow_k := 0.0
var frozen_t := 0.0
var cryo_acc := 0.0
var cryo_last := -99.0
var cloaked := false
var rev: Array[bool] = [false, false, false, false, false, false, false, false, false]
var still_t := 0.0
var still_pos := Vector2.INF
# yig'uvchi
var cargo := 0.0
var hs := ""
var htimer := 0.0
var pref_tile := -1
var ore_tile := -1
var ref_id := 0
# samolyot
var home := 0
var pad := -1            # aerodromdagi joyi (Combat.SLOTS)
var landed := false
var going_home := false
var rearm_t := 0.0
# AI belgilari
var wave := false
var retreat := false

# bino
var tx: int
var ty: int
var w: int
var h: int
var built := 1.0
var floors := 1
var seen := false         # o'yinchi ko'rgan
var coast := false
var side := -1            # egallangan binoning asl fraksiyasi: ko'rinishi o'zgarmaydi (-1 — eganiki)
var afloat := false       # suv ustida, ponton ustiga qurilgan
var repairing := false
var rally := Vector2.INF
var charge := 0.0
var garrison: Array[Dictionary] = []   # {kind, owner, hp, kills, cool}
var inc_t := 0.0
var arm_t := 0.0
var tiles := PackedInt32Array()        # ko'prik kataklari

enum {HUNT, HOLD, CEASE}

func moving() -> bool:
	return not path.is_empty()

func is_air() -> bool:
	return is_unit and mode == Pathfinder.AIR

func clear_path() -> void:
	path = PackedVector2Array()

func flag(k: String) -> bool:
	return def.get(k, false)

func alt() -> float:
	return 0.0 if not is_air() else 3.0 if landed else def.get("hover", 40.0)

func rank() -> int:
	return 2 if kills >= 7 else 1 if kills >= 3 else 0

func gar_cap() -> int:
	return int(def.get("garrison", 0)) * floors
