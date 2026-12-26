extends RefCounted
## Sinov to'plamlarining umumiy asosi. Har to'plam (suites/*.gd) TESTS lug'atida sinov nomini va darajasini beradi,
## sinov — shu nomli funksiya. Sinovlar bir-biriga bog'liq emas: har biri o'z dunyosini yaratadi va yopadi.

const KERAK := "kerak"      # har o'zgarishdan keyin (npm test): qoidalar, formatlar, etalonlar; tez
const CHUQUR := "chuqur"    # relizdan oldin yoki AI, xarita, yo'l o'zgarsa (npm run test:full): uzoq o'yinlar
const OLCHOV := "o'lchov"   # o'tdi/yiqildi emas, jadval beradi (godot:match, godot:balance)
const ESKI := "eski"        # nokerak: ma'nosini yo'qotgan, faqat nomi bilan chaqirilsa ishlaydi

var fails := 0
var checks := 0

func ok(c: bool, msg: String) -> void:
	checks += 1
	if not c:
		fails += 1
		print("  XATO: ", msg)

func h(a: Variant) -> int:
	var r := 7
	for v: int in a: r = (r * 31 + v + 5) % 2147483647
	return r

func _run(S: Sim, sec: float) -> void:
	for i in int(sec * 30): S.step(U.TICK)

## Tez o'tkazish (0.1 s qadam): ekran va ovoz kerak bo'lmagan uzoq o'yinlar uchun. Eng uzun qadamni qaytaradi (mks)
func _fast(S: Sim, sec: float) -> int:
	var worst := 0
	for i in int(sec * 10):
		var t := Time.get_ticks_usec()
		S.step(0.1)
		worst = maxi(worst, Time.get_ticks_usec() - t)
		S.events.clear(); S.sounds.clear(); S.effects.clear()
	return worst

func _count(S: Sim, kind: String) -> int:
	return S.entities.filter(func(e: Ent) -> bool: return e.kind == kind and e.owner == 0).size()

## Xotirada saqlab ochish (diskdagisi — _reload)
func _copy(S: Sim) -> Sim:
	return Sim.restore(bytes_to_var(var_to_bytes(S.serialize())))

## Bo'sh maydonli sim: faqat shtablar qoladi. Maydonning chap cheti c (katak)
func _arena() -> Array:
	var S := Sim.new(1, 64, 0, "normal", "", "", true, false)   # tekis xarita: jarliklar yo'lni buzmasin
	S.ai.enabled = false
	for e in S.entities: if not e.is_unit and e.kind != "hq": S.mark_bld(e, 0)
	S.entities = S.entities.filter(func(e: Ent) -> bool: return e.kind == "hq")
	S.explored.fill(1)
	return [S, _open_field(S)]

func _open_field(S: Sim) -> Vector2i:
	for y in range(8, S.H - 8):
		for x in range(8, S.W - 20):
			var good := true
			for yy in range(-3, 4):
				for xx in range(-2, 15):
					var i := (y + yy) * S.W + x + xx
					if S.terrain[i] >= 2 or S.bld[i]: good = false
			if good: return Vector2i(x, y)
	return Vector2i.ZERO

## Haqiqiy xarita: raqib o'ylamaydi, birliklar yo'q, hammasi ochiq
func _yard() -> Sim:
	var S := Sim.new(12345, 64)
	S.ai.enabled = false
	S.explored.fill(1)
	S.cover.fill(0)   # o'rmon himoyasi alohida sinaladi
	S.entities = S.entities.filter(func(e: Ent) -> bool: return not e.is_unit)
	return S

## Bino yonidagi bo'sh katakda birlik
func _beside(S: Sim, owner: int, kind: String, e: Ent) -> Ent:
	var c := S.path.nearest_free(e.tx + e.w / 2, e.ty + e.h, e.tx, e.ty, 8)
	return S.create_unit(owner, kind, c.x * 32 + 16, c.y * 32 + 16)

func _lobby(n: int, teams: Array, level := "normal") -> Array:
	var out := []
	for i in n: out.append({faction = i % 2, colony = DB.colonies_of(i % 2)[(i / 2 + 3) % 5], difficulty = level, team = teams[i], color = i, pos = i})
	return out

## Diskka saqlab qayta yuklash: holat aynan bir xil bo'lishi kerak
func _reload(S: Sim, label: String) -> Sim:
	S.compute_visibility()   # yuklashda tuman darhol yangilanadi
	var t0 := Time.get_ticks_msec()
	ok(Store.save_game("1", S, Vector2(5, 6)), label + ": yozilmadi")
	var t1 := Time.get_ticks_msec()
	var d := Store.load_game("1")
	# bo'laklab yozilgan avtosaqlash bir yo'la yozilgani bilan bir xil
	ok(Store.save_game("auto", S, Vector2(5, 6), {}, false) and Store.saving(), label + ": avtosaqlash boshlanmadi")
	var parts := 0
	while Store.saving():
		Store.save_step(0)
		parts += 1
	var d2 := Store.load_game("auto")
	ok(parts >= 2 and var_to_bytes(d2.sim.entities) == var_to_bytes(d.sim.entities) and d2.sim.size() == d.sim.size() and d2.sim.players == d.sim.players, label + ": bo'laklab saqlash farq qiladi")
	Store.remove_game("auto")
	ok(not d.is_empty() and d.cam == Vector2(5, 6), label + ": o'qilmadi")
	var S2 := Sim.restore(d.sim)
	print("saqlash %s: %d obyekt, yozish %d ms, yuklash %d ms, %d KB" % [label, S.entities.size(), t1 - t0, Time.get_ticks_msec() - t1, FileAccess.get_file_as_bytes(Store._path("save_1")).size() / 1024])
	var a := S.serialize()
	var b := S2.serialize()
	for k: String in a: ok(var_to_str(a[k]) == var_to_str(b[k]), label + ": yuklangandan keyin farq: " + k)
	ok(S.bld == S2.bld and S.brg == S2.brg, label + ": band kataklar farq qiladi")
	return S2
