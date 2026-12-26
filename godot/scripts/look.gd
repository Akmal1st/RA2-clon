class_name Look
## Kun vaqti va fasl: faqat ko'rinish (yer ranglari, soya, chiroqlar). Qoidalar, ko'rish masofasi va balans o'zgarmaydi.
## Sim.theme da saqlanadi; yo'q yoki noma'lum bo'lsa — kunduz.
## night — obyektlar qanchalik qorong'ilashadi (jamoa rangi va chiroqlar yorug' qoladi), dim — shu qorong'ilikning tusi;
## pre — daraxt sprite'lari guruhi, rocks — qoyalarniki (tools/godot-sprites.js).
## Soya yo'nalishi va uzunligi: tools/godot-sprites.js dagi SUNS (Sprites.suns).
## Yangi mavzu: shu ro'yxatga yoziladi, boshqa kodga tegilmaydi. Yer ranglari uchtadan: to'q, o'rta, yorug'.

const NAMES := {tong = "Tong", kun = "Kunduz", shom = "Şom", tun = "Tun", kuz = "Kuz", qish = "Qiş", chol = "Çöl"}
## Xarita turlari (tartibi MapGen2.land bilan bir xil, Sim.gen = 3 + raqami): nomi, izohi, o'z mavzusi ("" — kun vaqti tanlanadi)
const LANDS := [["Vodiy", "Köllar, tepaliklar va örmonlar", ""],
	["Çöl", "Suv deyarli yöq: kema qurilmaydi. Quruq özan, yassi tepalar, jar va köpriklar", "chol"],
	["Qişki", "Muzlagan köllar: ustidan yurasiz, lekin qurib bölmaydi. Baland toğlar va qalin arçazor", "qish"],
	["Yarim orol", "Temirga boy yarim orol: boy konlar dengizga çözilgan yarim orolda, unga tor böyin orqali kiriladi. Atrofi dengiz: kemalar foydali. 3 va undan köp öyinçiga katta xarita kerak", ""]]

## Vodiy xaritasida tanlanadigan mavzular
static func times() -> Array:
	return NAMES.keys().filter(func(k: String) -> bool: return k != "chol")

const ALL := {
	tong = {
		grass = ["9db68c", "aac299", "b9cea8"], sand = ["c6bdb4", "d2cac1", "ddd6ce"], forest = ["83a48b", "8fae96", "9bb8a2"], rock = ["b0b8ae", "bbc3b9", "c7cec5"],
		water = ["86b4bc", "a5ced2", "d6ecea"], chasm = "5c586a", left = "958fa4", right = "6f697c", ramp = "d8d2cc", ink = "2d2c38", lip = "8fbf6a", rim = "e2efc4", foam = "ffffff",
		cliff_shade = Vector3(0.66, 0.66, 0.8), slab = 0.42, drip = 1.0, grid = 0.0, flowers = 1.0, tufts = 0.8,
		shadow = Color(0.2, 0.17, 0.36, 0.36), night = 0.35, dim = Vector3(1.0, 0.93, 0.95), glow = 0.42, wood = ["c09a72", "9c7a5a", "6a5248"], dirt = Color(0.3, 0.25, 0.32, 0.2), track = Color(0.24, 0.2, 0.28), pre = "t", rocks = ""},
	kun = {
		grass = ["4a8a34", "5b9e3c", "72b348"], sand = ["a08a74", "b09a82", "c0ab92"], forest = ["2f6e38", "397c3c", "458a42"], rock = ["76805e", "848e68", "929c74"],
		water = ["24568e", "3a78b0", "7ab4dc"], chasm = "14122e", left = "8a88a0", right = "5e5c7c", ramp = "c4bcb0", ink = "1a1838", lip = "b4d83c", rim = "dcf468", foam = "ffffff",
		cliff_shade = Vector3(0.42, 0.44, 0.75), slab = 0.42, drip = 1.0, grid = 0.0, flowers = 1.0, tufts = 1.0,
		shadow = Color(0.04, 0.05, 0.22, 0.5), night = 0.0, dim = Vector3.ONE, glow = 0.3, wood = ["c98a4c", "a56c3a", "6e4630"], dirt = Color(0.2, 0.15, 0.2, 0.2), track = Color(0.1, 0.08, 0.16), pre = "", rocks = ""},
	shom = {
		grass = ["5a4a26", "68562c", "786433"], sand = ["6c4a4e", "7a5558", "886162"], forest = ["483820", "534125", "5e4a2b"], rock = ["5c4145", "684a4e", "745458"],
		water = ["2f3566", "434a80", "7478b0"], chasm = "1a0912", left = "7d6f92", right = "574b70", ramp = "a898ae", ink = "220d18", lip = "c09a34", rim = "e0bc50", foam = "c8b4d8",
		cliff_shade = Vector3(0.5, 0.42, 0.58), slab = 0.42, drip = 1.0, grid = 0.0, flowers = 0.0, tufts = 0.8,
		shadow = Color(0.1, 0.02, 0.12, 0.48), night = 0.7, dim = Vector3(0.86, 0.66, 0.68), glow = 0.65, wood = ["a87448", "885838", "54342c"], dirt = Color(0.1, 0.03, 0.08, 0.25), track = Color(0.09, 0.03, 0.06), pre = "s", rocks = ""},
	tun = {
		grass = ["2f3a42", "35424a", "3d4b52"], sand = ["4b4a54", "54535d", "5e5d67"], forest = ["26313a", "2b3740", "303d46"], rock = ["40434c", "484b54", "50535c"],
		water = ["16283e", "20384f", "39566e"], chasm = "08080e", left = "6c6c7c", right = "474756", ramp = "77767e", ink = "0e0f18", lip = "5d7a6c", rim = "86a594", foam = "7f9cb4",
		cliff_shade = Vector3(0.5, 0.5, 0.58), slab = 0.42, drip = 1.0, grid = 0.0, flowers = 0.0, tufts = 0.6,
		shadow = Color(0.0, 0.0, 0.05, 0.42), night = 1.0, dim = Vector3(0.52, 0.56, 0.7), glow = 0.75, wood = ["7d6250", "644c40", "3c2f30"], dirt = Color(0.02, 0.02, 0.05, 0.25), track = Color(0.02, 0.02, 0.05), pre = "", rocks = ""},
	kuz = {
		grass = ["a47a36", "b28840", "c0974e"], sand = ["ab8478", "b99286", "c6a195"], forest = ["9a6236", "a66d3c", "b27843"], rock = ["a58674", "b19381", "bda08e"],
		water = ["3f5fa8", "6484c6", "a9c2ea"], chasm = "40184a", left = "a898bc", right = "7d6c9c", ramp = "d2c4cc", ink = "33184a", lip = "e88a3c", rim = "ffd870", foam = "ffffff",
		cliff_shade = Vector3(0.6, 0.48, 0.7), slab = 0.42, drip = 1.0, grid = 0.0, flowers = 0.0, tufts = 0.8,
		shadow = Color(0.2, 0.08, 0.32, 0.44), night = 0.0, dim = Vector3.ONE, glow = 0.3, wood = ["b97a48", "965c38", "5e3630"], dirt = Color(0.26, 0.12, 0.2, 0.2), track = Color(0.24, 0.1, 0.16), pre = "k", rocks = ""},
	qish = {
		grass = ["c3d0dd", "d0dbe5", "dee7ee"], sand = ["a9a4a6", "b7b2b3", "c5c0c0"], forest = ["afc0cd", "bac9d4", "c5d2dc"], rock = ["b3bac6", "bec4cf", "c9ced8"],
		water = ["6fa9d2", "93c4e2", "cfe6f2"], chasm = "4c5078", left = "a2a3bc", right = "76789a", ramp = "c9c7ce", ink = "23264e", lip = "f6faff", rim = "ffffff", foam = "ffffff",
		cliff_shade = Vector3(0.68, 0.72, 0.88), slab = 0.6, drip = 1.0, grid = 0.0, flowers = 0.0, tufts = 0.25,
		shadow = Color(0.16, 0.2, 0.46, 0.36), night = 0.0, dim = Vector3.ONE, glow = 0.25, wood = ["b98a5c", "96694a", "5c4038"], dirt = Color(0.3, 0.32, 0.45, 0.2), track = Color(0.36, 0.42, 0.58), pre = "w", rocks = "w"},
	chol = {   # quyoshi kunduzniki: SUNS da alohida yozuvi yo'q
		grass = ["cf9c58", "d9aa66", "e5bb7a"], sand = ["b08460", "bf946e", "d0a884"], forest = ["a78f50", "b39b5a", "bfa866"], rock = ["b0805a", "bd8f68", "ca9f78"],
		water = ["1c7688", "319ea6", "86d8cc"], chasm = "38141e", left = "cf9068", right = "9c5e4a", ramp = "d8b48c", ink = "3c1c26", lip = "e6c07c", rim = "ffe4a4", foam = "ffffff",
		cliff_shade = Vector3(0.6, 0.48, 0.62), slab = 0.5, drip = 0.0, grid = 0.0, flowers = 0.0, tufts = 0.35,
		shadow = Color(0.2, 0.06, 0.2, 0.46), night = 0.0, dim = Vector3.ONE, glow = 0.25, wood = ["b98c5a", "8f6844", "5a4034"], dirt = Color(0.32, 0.16, 0.12, 0.2), track = Color(0.42, 0.24, 0.16), pre = "d", rocks = "d"},
}

static func of(id: String) -> Dictionary:
	return ALL.get(id, ALL.kun)

## Radar uchun yer turlarining ranglari (U.Ter tartibida)
static func map_colors(id: String) -> Array[Color]:
	var q := of(id)
	var out: Array[Color] = []
	for c: String in [q.grass[1], q.sand[1], q.water[0], q.rock[1], q.forest[0], "0b0a14", q.chasm]: out.append(Color(c))
	return out
