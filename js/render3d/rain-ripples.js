// Shared by fresh water and muddy floodwater. Disturb the reflected light through
// the surface normal. Each strike fits inside its cell, including the fading tail.
export const RAIN_RIPPLES = `
vec2 rainSlope(vec2 world, float time) {
  vec2 p = world * 1.85;
  vec2 cell = floor(p);
  float seed = fract(dot(cell, vec2(0.75487766, 0.56984029)));
  float clock = time * (0.83 + 0.5 * seed) + fract(seed * 41.73);
  float age = fract(clock);
  // One new centre, amplitude and reach per impact. Keep the hash constant during expansion.
  vec3 h = fract(vec3(cell, floor(clock)) * vec3(0.1031, 0.1030, 0.0973));
  h += dot(h, h.yzx + 33.33);
  h = fract((h.xxy + h.yzz) * h.zyx);
  vec2 d = fract(p) - 0.5 - (h.xy - 0.5) * 0.29;
  float r = length(d);
  float front = (0.20 + 0.085 * h.z) * age * (1.55 - 0.55 * age);
  float x = (r - front) / (0.022 + 0.01 * age);
  float echo = x + 2.4;
  float wave = x * exp(-x*x) + (0.14 + 0.25 * h.y) * echo * exp(-echo*echo);
  float envelope = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.08, 0.94, age))
                 * (1.0 - smoothstep(0.30, 0.355, r));
  return d / max(r, 0.01) * wave * envelope * (0.12 + 0.62 * h.z);
}
`;
