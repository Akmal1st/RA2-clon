extends "res://tests/suite.gd"
## Eski versiya fayllari, hozirgi formatning to'liqligi, buzilgan fayl

const TESTS := {
	eski_fayllar = KERAK,
	toliq_holat = KERAK,
	buzilgan_fayl = KERAK,
}

## Eski versiyalarda yozilgan haqiqiy fayllar (tests/saves) o'sha holatda ochiladi va davom etadi.
## izlar.json ni yangilamang: farq chiqsa, eski saqlash buzilgan
func eski_fayllar() -> void:
	var marks: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/saves/izlar.json"))
	var keep := Store.dir
	var n := 0
	for file: String in marks:
		var z: Dictionary = marks[file]
		Store.dir = ProjectSettings.globalize_path("res://tests/output/saves/")
		DirAccess.make_dir_recursive_absolute(Store.dir)
		DirAccess.copy_absolute(ProjectSettings.globalize_path("res://tests/saves/" + file), Store._path("save_1"))
		var d := Store.load_game("1")
		ok(not d.is_empty(), file + ": ochilmadi")
		if d.is_empty(): continue
		var S := Sim.restore(d.sim)
		ok(S.entities.size() == int(z.n) and str(S.entities.map(func(e: Ent) -> Array: return [e.id, e.kind, e.owner, e.x, e.y, e.hp])).md5_text() == z.ents, file + ": obyektlar farq qiladi")
		ok(str([S.terrain, S.height, S.ore, S.bld]).md5_text() == z.land, file + ": yer, ruda yoki binolar o'rni farq qiladi")
		for i in S.players.size(): ok(is_equal_approx(S.players[i].credits, z.credits[i]), file + ": pul farq qiladi")
		# o'sha paytda bo'lmagan maydonlar standart qiymat oladi
		if not d.sim.has("gen"): ok(S.gen == 1, file + ": eski xarita generatori")
		if not d.sim.has("theme"): ok(S.theme == "kun", file + ": eski saqlash — kunduz")
		if not d.sim.has("lobby"): ok(S.sides == [0, 1] and S.entities.all(func(e: Ent) -> bool: return e.rev.size() == Ent.OWNERS and e.spot.size() == Ent.OWNERS), file + ": ikki tomon")
		if not d.sim.players[0].has("upgrades"): ok(S.players[0].upgrades.is_empty() and S.players[0].research == "", file + ": yaxshilashsiz")
		for k in 300: S.step(0.1)
		ok(S.time > 200 and Store.save_game("1", S, Vector2.ZERO) and not Store.load_game("1").is_empty(), file + ": davom etmadi")
		S.close()
		n += 1
	Store.dir = keep
	ok(n >= 10, "eski saqlashlar soni: %d" % n)

## Qizigan o'yin (4 tomon, jang, navbatlar) saqlab ochilganda aynan o'zi va bir xil davom etadi
func toliq_holat() -> void:
	var S := Sim.new(7, 64, 0, "normal", "", "", true, true, 5, _lobby(4, [0, 0, 1, 1]))
	S.theme = "qish"
	_fast(S, 200)
	var S2 := _reload(S, "4 tomon")
	ok(S2.sides == S.sides and S2.bots.size() == S.bots.size() and not S2.is_enemy(0, 1) and S2.gen == 5 and S2.theme == "qish", "ishtirokchilar, xarita turi va mavzu")
	ok(S2.terrain == S.terrain and S2.height == S.height and S2.ice == S.ice, "yer")
	_fast(S2, 20)
	ok(S2.time > S.time + 19, "davom etmadi")
	S2.close()
	S.close()

## Buzilgan yoki yo'q fayl o'yinni yiqitmaydi
func buzilgan_fayl() -> void:
	# Buzilgan fayl o'yinni yiqitmaydi
	DirAccess.make_dir_recursive_absolute(Store.dir)
	var f := FileAccess.open(Store._path("save_2"), FileAccess.WRITE)
	f.store_string("buzilgan")
	f.close()
	ok(Store.load_game("2").is_empty() and Store.load_game("3").is_empty(), "buzilgan saqlash")
