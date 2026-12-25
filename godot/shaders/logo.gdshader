shader_type canvas_item;
// Menyu nomi: po'lat harf — ustki yarmi yorug', o'rtasida ufq chizig'i, ustidan sekin nur o'tadi
uniform float top = 0.0;
uniform float tall = 60.0;
varying vec2 at;
void vertex() { at = VERTEX; }
void fragment() {
	float k = clamp((at.y - top) / tall, 0.0, 1.0);
	k = floor(k * 14.0) / 14.0;   // piksel zinapoyasi
	vec3 c = k < 0.5 ? mix(vec3(1.0, 0.97, 0.88), vec3(0.72, 0.76, 0.84), k * 2.0) : mix(vec3(0.98, 0.72, 0.30), vec3(0.66, 0.33, 0.14), (k - 0.5) * 2.0);
	float s = mod(at.x + (at.y - top) * 0.6 - TIME * 150.0, 900.0);
	c += vec3(0.35) * step(abs(s - 40.0), 9.0) + vec3(0.18) * step(abs(s - 62.0), 4.0);
	// oq harf gradient oladi, to'q kontur va soya o'z rangida qoladi
	COLOR.rgb = mix(COLOR.rgb, c, step(0.9, COLOR.r));
}
