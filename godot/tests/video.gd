extends Node
## "Oxirgi zavod" roligini yozib olish: scripts/cutscene.gd dagi sahnalar, musiqasiz (uni tools/godot-video.sh qo'shadi).
## -- <birinchi sahna> <oxirgisi>: faqat shu qismi

func _ready() -> void:
	Store.dir = "user://video_test"
	Snd.scene = ""
	Snd.set_music(false)
	var c := Cutscene.new()
	c.hint.visible = false
	var a := OS.get_cmdline_user_args()
	if a.size() == 2:
		c.first = int(a[0])
		c.last = int(a[1])
	c.done.connect(get_tree().quit)
	add_child(c)
