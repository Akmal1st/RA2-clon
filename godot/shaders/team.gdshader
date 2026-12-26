shader_type canvas_item;
// Sprite'lardagi alfa ma'nosini yechadi (tools/godot-sprites.js): 0..200 — chet, 210 — yonadigan piksel,
// 215..255 — to'liq piksel, jamoa (ko'k) rangi ulushi = (255 - a) / 40.
// Sprite chizilayotgani modulate.r ga qo'shilgan 4 * raqam bilan bildiriladi (oddiy qiymatlar 4 dan kichik):
// 0 — sprite emas (chiziq, yozuv), 1 — ko'kligicha, 2.. — DB.HUES dagi rang.
// modulate.b ga qo'shilgan 4 — sprite piksel ulushiga siljigan: to'rt qo'shni piksel yechilgan holida aralashtiriladi (harakat silliq).
// modulate.g ga qo'shilgan 4 * sahifa — rasm `pages` ning qaysi qatlamida (0 — oddiy tekstura, masalan tasvir kartochkasi).
uniform sampler2DArray pages : filter_nearest, repeat_disable;
uniform vec3 hue[9];     // ko'kning tusi o'rniga qo'yiladigan yo'nalish
uniform float night = 0.0;   // Look.night va Look.dim
uniform vec3 dim = vec3(1.0);
varying flat int code;
varying flat int page;
varying vec4 tone;
varying flat int soft;

void vertex() {
	code = int(floor(COLOR.r / 4.0));
	COLOR.r -= 4.0 * float(code);
	page = int(floor(COLOR.g / 4.0));
	COLOR.g -= 4.0 * float(page);
	soft = COLOR.b >= 4.0 ? 1 : 0;
	COLOR.b -= 4.0 * float(soft);
	tone = COLOR;
}

vec4 decode(vec4 t) {
	float a = floor(t.a * 255.0 + 0.5);
	bool lit = a > 205.0 && a < 213.0;
	float w = a >= 215.0 ? (255.0 - a) / 40.0 : 0.0;
	vec3 c = t.rgb;
	if (code > 1 && w > 0.0) {
		float lo = min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b));
		c = mix(c, min(vec3(1.0), lo + (hi - lo) * hue[code]), w);
	}
	if (night > 0.0) {
		vec3 far = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.6) * dim;
		c = mix(c, lit ? min(vec3(1.0), c * 1.1) : mix(far, c * (1.0 - 0.14 * night), w), night);
	}
	return vec4(c, a > 200.0 ? 1.0 : a / 200.0);
}

void fragment() {
	if (code > 0 && soft == 1) {
		ivec2 size = textureSize(pages, 0).xy;
		vec2 at = UV * vec2(size) - 0.5;
		ivec2 i = ivec2(floor(at));
		vec2 f = at - vec2(i);
		int z = page - 1;
		vec4 a = decode(texelFetch(pages, ivec3(i, z), 0)), b = decode(texelFetch(pages, ivec3(i + ivec2(1, 0), z), 0));
		vec4 c = decode(texelFetch(pages, ivec3(i + ivec2(0, 1), z), 0)), d = decode(texelFetch(pages, ivec3(i + ivec2(1, 1), z), 0));
		vec4 k = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y) * vec4(a.a, b.a, c.a, d.a);
		float sum = k.x + k.y + k.z + k.w;
		COLOR = vec4((a.rgb * k.x + b.rgb * k.y + c.rgb * k.z + d.rgb * k.w) / max(sum, 0.001), sum) * tone;
	} else if (code > 0) {
		COLOR = decode(page > 0 ? texture(pages, vec3(UV, float(page - 1))) : texture(TEXTURE, UV)) * tone;
	}
}
