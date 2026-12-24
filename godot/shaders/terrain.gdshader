shader_type canvas_item;
render_mode unshaded, blend_disabled;
// render.js dagi buildTerrain: piksel-art yer. Bir marta SubViewport ga chiziladi (terrain_view.gd).
uniform sampler2D tiles : filter_nearest;   // R: yer turi, G: ko'rinadigan balandlik, B: atrofi tekis
uniform sampler2D noise_a : filter_nearest; // R big(64), G mid(16), B small(4), A warp(8)
uniform sampler2D noise_b : filter_nearest; // R warp2(32)
uniform vec2 origin;      // TOX, TOY
uniform ivec2 img_size;
uniform ivec2 map_size;
const float T = 32.0;
const float FACE = 18.0;
const int BAY[16] = {0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5};
const int RAMPS[60] = {
	0x1d3013, 0x28431a, 0x355a20, 0x447026, 0x56862e, 0x6d9c3a, // 0 grass
	0x3d3d1d, 0x535226, 0x6a6730, 0x827c3b, 0x9a9147, 0xb0a55a, // 1 dry
	0x33251a, 0x463324, 0x5b432e, 0x715439, 0x876644, 0x9c7a55, // 2 dirt
	0x7a6644, 0x927b52, 0xa99060, 0xbea46f, 0xcfb67f, 0xdec793, // 3 sand
	0x35322c, 0x47433b, 0x5a554b, 0x6d675b, 0x80796b, 0x958d7d, // 4 gravel
	0x14230e, 0x1c3113, 0x253f17, 0x2f4d1c, 0x3b5d22, 0x4a6e2a, // 5 forest
	0x0b0907, 0x120e0a, 0x19130d, 0x211911, 0x2a2016, 0x33271b, // 6 chasm
	0x0a1a2b, 0x0d2235, 0x112b41, 0x15344d, 0x1a3e59, 0x204a67, // 7 deep
	0x174566, 0x1d5479, 0x24638b, 0x2f749b, 0x3e86aa, 0x5199b8, // 8 shallow
	0x2a221a, 0x3a3024, 0x4b3f30, 0x5d4f3c, 0x716149, 0x86755a  // 9 cliff
};
vec3 hex(int h) { return vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)); }
vec3 rampc(int r, float v) { return hex(RAMPS[r * 6 + clamp(int(floor(v * 6.0)), 0, 5)]); }
vec4 na(int k) { k &= 65535; return texelFetch(noise_a, ivec2(k & 255, k >> 8), 0); }
float nb(int k) { k &= 65535; return texelFetch(noise_b, ivec2(k & 255, k >> 8), 0).r; }
int nk(ivec2 p) { return (p.y & 255) * 256 + (p.x & 255); }
vec3 tile(vec2 w) { return texelFetch(tiles, clamp(ivec2(floor(w / T)), ivec2(0), map_size - 1), 0).rgb; }
vec2 warp(int k, float a, float b) {
	return vec2((na(k).a - 0.5) * a + (nb(k) - 0.5) * b, (na(k + 97).a - 0.5) * a + (nb(k + 4111) - 0.5) * b);
}
float he_at(vec2 w, ivec2 p) { return tile(w + warp(nk(p), 20.0, 26.0)).g; }
int type_at(vec2 w, vec2 wp) {
	int t = int(tile(w + wp).r + 0.5);
	return t == 5 ? int(tile(w).r + 0.5) : t;
}
float hash(int x, int y, int s) {
	uint h = uint(x) * 374761393u + uint(y) * 668265263u + uint(s) * 2246822519u;
	h = (h ^ (h >> 13u)) * 1274126177u;
	return float(h ^ (h >> 16u)) / 4294967296.0;
}
void fragment() {
	ivec2 p = ivec2(floor(UV * vec2(img_size)));
	vec2 s = vec2(p) + origin;
	vec2 w = vec2(s.y + s.x / 2.0, s.y - s.x / 2.0);
	COLOR = vec4(0.0);
	int k = nk(p);
	vec2 wp = warp(k, 18.0, 25.2);
	int t = (w.x < 0.0 || w.y < 0.0 || w.x >= float(map_size.x) * T || w.y >= float(map_size.y) * T) ? 5 : type_at(w, wp);
	if (t != 5) {
		vec4 n = na(k);
		float bay = float(BAY[(p.y & 3) * 4 + (p.x & 3)]) / 16.0 - 0.5;
		bool is_w = t == 2;
		vec3 col;
		if (is_w) {
			bool near = false;
			for (int i = 1; i <= 2; i++) {
				float d = 6.0 * float(i);
				near = near || type_at(w + vec2(d, 0), wp) != 2 || type_at(w - vec2(d, 0), wp) != 2 || type_at(w + vec2(0, d), wp) != 2 || type_at(w - vec2(0, d), wp) != 2;
			}
			bool foam = type_at(w + vec2(3, 0), wp) != 2 || type_at(w - vec2(3, 0), wp) != 2 || type_at(w + vec2(0, 3), wp) != 2 || type_at(w - vec2(0, 3), wp) != 2;
			if (foam && n.b > 0.35) col = hex(0xcde4ea);
			else {
				col = rampc(near ? 8 : 7, n.g * 0.6 + n.r * 0.4 + bay * 0.35 - (near ? 0.0 : 0.1));
				if (n.b > 0.93 && (p.x + p.y * 3) % 11 == 0) col = hex(0x2f749b);
			}
		} else {
			int r = 0;
			if (t == 6) r = 6;
			else if (t == 1) r = 3;
			else if (t == 3) r = 4;
			else if (t == 4) r = 5;
			else { float b = n.r * 0.7 + n.g * 0.3; r = b > 0.72 ? 1 : (b < 0.14 ? 2 : 0); }
			col = rampc(r, n.g * 0.45 + n.b * 0.35 + n.r * 0.2 + bay * 0.3);
			if (type_at(w + vec2(4, 0), wp) == 2 || type_at(w - vec2(4, 0), wp) == 2 || type_at(w + vec2(0, 4), wp) == 2 || type_at(w - vec2(0, 4), wp) == 2) col = hex(0x5e4f36);
			else if ((t == 0 || t == 4) && type_at(w + vec2(0, 3), wp) == 1) col = hex(0x15240e);
			float h = hash(p.x, p.y, 3);
			if (h < 0.006 && (t == 0 || t == 4)) col = hex(RAMPS[r * 6 + 5]);
			else if (h > 0.996 && (t == 1 || t == 3)) col = hex(0x47433b);
		}
		vec3 ti = tile(w);
		if (ti.b > 0.5) {
			if (!is_w && ti.g != 0.0) col = floor(min(vec3(255.0), col * (ti.g >= 1.0 ? 1.0 + 0.1 * ti.g : 0.8)));
		} else {
			// jarlik devori: ekranda yuqoridagi baland yer shu nuqtani yopadimi
			float h0 = he_at(w, p);
			float face = 0.0;
			for (float q = 2.0; q <= FACE + 2.0; q += 2.0) {
				if (he_at(w - vec2(q), p - ivec2(0, int(q))) - h0 >= 0.75) { face = q; break; }
			}
			if (face > 0.0 && !is_w) {
				float v = na(k + p.x * 31).b * 0.5 + float((p.x * 7) % 5) / 10.0 + bay * 0.3 - face / (FACE * 2.2);
				col = face <= 2.0 ? hex(0xc9b98c) : rampc(9, v);
				if (face > FACE - 2.0) col = floor(col * 0.7);
			} else if (face > 0.0) {
				col = floor(col * vec3(0.55, 0.55, 0.6));
			} else if (!is_w) {
				float f = h0 >= 1.0 ? 1.0 + 0.1 * floor(h0) : (h0 < 0.0 ? 0.8 : (h0 > 0.0 ? 1.05 : 1.0));
				col = floor(min(vec3(255.0), col * f));
				if (h0 - he_at(w + vec2(4.0), p + ivec2(0, 4)) >= 0.75) col = hex(0xc9b98c);
				else if (h0 - he_at(w - vec2(3.0), p - ivec2(0, 3)) >= 0.75) col = hex(0x1b150e);
			}
		}
		COLOR = vec4(col / 255.0, 1.0);
	}
}
