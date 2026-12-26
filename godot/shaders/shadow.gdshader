shader_type canvas_item;
render_mode unshaded;
// Sprite soyalari: niqob `pages` ning (modulate.g / 4 - 1)-qatlamidan olinadi (bitta kanal), rangini `Look.shadow` beradi (guruhning self_modulate i): bu yerda oq qolsin.
uniform sampler2DArray pages : filter_nearest, repeat_disable;
varying flat int page;

void vertex() {
	page = int(floor(COLOR.g / 4.0));
}

void fragment() {
	COLOR = page > 0 ? vec4(1.0, 1.0, 1.0, texture(pages, vec3(UV, float(page - 1))).r * COLOR.a) : COLOR;
}
