shader_type canvas_item;
render_mode unshaded;
// Tayyor silliq tumanni ekranga chiqaradi: eski holatdan (prev) yangisiga (cur) asta o'tadi (k: 0..1).
uniform sampler2D cur : filter_linear, repeat_disable;
uniform sampler2D prev : filter_linear, repeat_disable;
uniform float k = 1.0;

void fragment() {
	COLOR = vec4(0.0, 0.0, 0.0, mix(texture(prev, UV).r, texture(cur, UV).r, k));
}
