shader_type canvas_item;
render_mode unshaded;
// Sprite soyalari: niqob `pages` ning (modulate.g / 4 - 1)-qatlamidan olinadi (bitta kanal), rangini `Look.shadow` beradi (guruhning self_modulate i): bu yerda oq qolsin.
uniform sampler2DArray pages : filter_nearest, repeat_disable;
varying flat int page;
varying flat int soft;   // piksel ulushiga siljigan (modulate.b + 4): team.gdshader dagi kabi silliqlanadi

void vertex() {
	page = int(floor(COLOR.g / 4.0));
	soft = COLOR.b >= 4.0 ? 1 : 0;
}

void fragment() {
	if (page > 0) {
		float m;
		int z = page - 1;
		if (soft == 1) {
			vec2 at = UV * vec2(textureSize(pages, 0).xy) - 0.5;
			ivec2 i = ivec2(floor(at));
			vec2 f = at - vec2(i);
			m = mix(mix(texelFetch(pages, ivec3(i, z), 0).r, texelFetch(pages, ivec3(i + ivec2(1, 0), z), 0).r, f.x), mix(texelFetch(pages, ivec3(i + ivec2(0, 1), z), 0).r, texelFetch(pages, ivec3(i + ivec2(1, 1), z), 0).r, f.x), f.y);
		} else m = texture(pages, vec3(UV, float(z))).r;
		COLOR = vec4(1.0, 1.0, 1.0, m * COLOR.a);
	}
}
