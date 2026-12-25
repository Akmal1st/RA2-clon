shader_type canvas_item;
// Sprite'lardagi alfa ma'nosini yechadi (tools/godot-sprites.js): 0..200 — chet, 210 — yonadigan piksel,
// 215..255 — to'liq piksel, jamoa (ko'k) rangi ulushi = (255 - a) / 40.
// Sprite chizilayotgani modulate.r ga qo'shilgan 4 * raqam bilan bildiriladi (oddiy qiymatlar 4 dan kichik):
// 0 — sprite emas (chiziq, yozuv), 1 — ko'kligicha, 2.. — DB.HUES dagi rang.
// modulate.g ga qo'shilgan 4 * sahifa — rasm `pages` ning qaysi qatlamida (0 — oddiy tekstura, masalan tasvir kartochkasi).
uniform sampler2DArray pages : filter_nearest, repeat_disable;
uniform vec3 hue[9];     // ko'kning tusi o'rniga qo'yiladigan yo'nalish
uniform float night = 0.0;   // Look.night va Look.dim
uniform vec3 dim = vec3(1.0);
varying flat int code;
varying flat int page;
varying vec4 tone;

void vertex() {
	code = int(floor(COLOR.r / 4.0));
	COLOR.r -= 4.0 * float(code);
	page = int(floor(COLOR.g / 4.0));
	COLOR.g -= 4.0 * float(page);
	tone = COLOR;
}

void fragment() {
	if (code > 0) {
		vec4 t = page > 0 ? texture(pages, vec3(UV, float(page - 1))) : texture(TEXTURE, UV);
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
		COLOR = vec4(c, a > 200.0 ? 1.0 : a / 200.0) * tone;
	}
}
