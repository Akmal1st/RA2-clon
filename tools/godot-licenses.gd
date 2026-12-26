extends SceneTree
## Tayyor dasturga qo'shiladigan litsenziyalar matni: Godot va uning tarkibiy qismlari, shriftlar, Kenney.
## godot --headless --path godot -s <shu fayl> -- <chiqish fayli>


func _init() -> void:
	var o := PackedStringArray(["GODOT ENGINE\n============\n", Engine.get_license_text()])
	o.append("\n\nUÇINÇI TOMON QISMLARI (Godot tarkibida)\n=======================================\n")
	for c: Dictionary in Engine.get_copyright_info():
		o.append("\n- %s" % c.name)
		for p: Dictionary in c.parts:
			for s: String in p.copyright: o.append("    (c) " + s)
			o.append("    Litsenziya: " + p.license)
	var all := Engine.get_license_info()
	for n: String in all: o.append("\n\n%s\n%s\n%s" % [n, "-".repeat(n.length()), all[n]])
	for f in ["fonts/JERSEY-OFL.txt", "fonts/TINY5-OFL.txt", "KENNEY-LICENSE.txt", "sounds/LITSENZIYA.txt"]:
		o.append("\n\n%s\n%s\n%s" % [f, "=".repeat(f.length()), FileAccess.get_file_as_string("res://data/" + f)])
	var w := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.WRITE)
	w.store_string("\n".join(o))
	quit()
