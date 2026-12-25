shader_type canvas_item;
render_mode unshaded;
// Sprite soyalari: rasm `pages` ning (modulate.g / 4 - 1)-qatlamidan olinadi, rangi doim qora (team.gdshader bilan bir xil kelishuv).
uniform sampler2DArray pages : filter_nearest, repeat_disable;
varying flat int page;

void vertex() {
	page = int(floor(COLOR.g / 4.0));
}

void fragment() {
	COLOR = page > 0 ? vec4(0.0, 0.0, 0.0, texture(pages, vec3(UV, float(page - 1))).a * COLOR.a) : COLOR;
}
