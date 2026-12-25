shader_type canvas_item;
render_mode unshaded;
// Tayyor yer rasmini ko'rsatadi, suvini jonlantiradi: yorug'lik to'ri, uchqunlar va qirg'oqqa kelayotgan to'lqin.
// Alfa 0.3..0.96 — suv: 0.35 + 0.6 * qirg'oqqacha masofa (32 piksel — chuqur); quruqlik — 1 (terrain.gdshader yozadi).
uniform sampler2D noise : filter_linear, repeat_enable;
uniform vec3 shine;   // Look.water[2]
uniform vec3 foam;
uniform vec2 at;            // bo'lakning butun yerdagi joyi: naqsh bo'laklar chegarasida uzilmasin
uniform bool calm = false;  // past sifat: suv harakatsiz

void fragment() {
	vec4 c = texture(TEXTURE, UV);
	if (calm) c.a = c.a > 0.3 ? 1.0 : c.a;
	else if (c.a > 0.3 && c.a < 0.97) {
		float d = (c.a - 0.35) / 0.6;
		vec2 p = floor(UV / TEXTURE_PIXEL_SIZE) + at, q = vec2(p.x, p.y * 2.0);
		vec2 a = texture(noise, q / 560.0 + vec2(TIME * 0.011, TIME * 0.007)).gb;
		vec2 b = texture(noise, q / 470.0 + 0.4 + vec2(-TIME * 0.009, TIME * 0.012)).gb;
		float net = abs(a.x - b.x);
		// yorug'lik to'ri: sayozda ravshan, chuqurda xira; ikki pog'ona — piksel-art ko'rinishi
		c.rgb = mix(c.rgb, shine, (net < 0.022 ? 1.0 : net < 0.05 ? 0.45 : 0.0) * mix(0.5, 0.2, smoothstep(0.1, 0.9, d)));
		c.rgb *= 0.97 + 0.06 * step(0.5, a.x);
		if (a.y + b.y > 1.74 && net < 0.12) c.rgb = mix(c.rgb, foam, 0.85);
		// qirg'oqqa kelayotgan to'lqin: chuqurdan boshlanib, chetda so'nadi
		float w = fract(d * 2.6 + TIME * 0.16);
		if (d > 0.1 && d < 0.8 && w < 0.075 && a.x > 0.44) c.rgb = mix(c.rgb, foam, 0.65 * (1.0 - d));
		c.a = 1.0;
	}
	COLOR = c;
}
