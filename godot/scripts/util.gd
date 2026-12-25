class_name U
## Umumiy yordamchilar. Hash va tasodifiy sonlar natijasi o'zgarmasin: xaritalar shunga bog'liq

const TILE := 32
const TICK := 1.0 / 30.0

## Tezlik yozuvi: 1×, 1,5×
static func fmt_speed(v: float) -> String:
	return ("%.1f" % v).trim_suffix(".0").replace(".", ",") + "×"

const M32 := 0xffffffff

enum Ter { GRASS, SAND, WATER, ROCK, TREE, EDGE, CHASM }

## mulberry32
class Rng:
	var a: int
	func _init(s: int) -> void:
		a = s & M32
	func next() -> float:
		a = (a + 0x6d2b79f5) & M32
		var t := ((a ^ (a >> 15)) * (1 | a)) & M32
		t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M32)) & M32) ^ t
		return (t ^ (t >> 14)) / 4294967296.0

static func hash2(x: int, y: int, s: int = 0) -> float:
	var h := (x * 374761393 + y * 668265263 + s * 2246822519) & M32
	h = ((h ^ (h >> 13)) * 1274126177) & M32
	return (h ^ (h >> 16)) / 4294967296.0

static func jround(v: float) -> int:
	return int(floor(v + 0.5))   # JS Math.round

static func hyp(x: float, y: float) -> float:
	return sqrt(x * x + y * y)

static func ang_diff(a: float, b: float) -> float:
	return wrapf(b - a, -PI, PI)

static func turn(a: float, target: float, step: float) -> float:
	var d := ang_diff(a, target)
	return target if absf(d) <= step else a + signf(d) * step

static func to_screen(wx: float, wy: float, z: float = 0.0) -> Vector2:
	return Vector2(wx - wy, (wx + wy) / 2.0 - z)

static func to_world(s: Vector2) -> Vector2:
	return Vector2(s.y + s.x / 2.0, s.y - s.x / 2.0)

static func fmt_time(sec: float) -> String:
	var s := int(sec)
	return "%d:%02d" % [s / 60, s % 60] if s < 3600 else "%d:%02d:%02d" % [s / 3600, s / 60 % 60, s % 60]
