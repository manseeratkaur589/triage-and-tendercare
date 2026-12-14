// Glowing Fresnel hologram shader: bright silhouette edges, faint interior,
// and a slow scan band travelling up the body.
export const hologramVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vY;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    vY = world.y;
    gl_Position = projectionMatrix * mv;
  }
`;

export const hologramFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uPower;
  uniform float uBoost;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vY;
  void main() {
    float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
    float rim = 1.0 - facing;
    float fresnel = rim * rim * mix(1.0, rim, clamp(uPower - 2.0, 0.0, 1.0));
    float lines = 0.5 + 0.5 * sin(vY * 70.0 - uTime * 3.0);
    float band = smoothstep(0.12, 0.0, abs(fract(vY * 0.28 - uTime * 0.12) - 0.5));
    float a = clamp(fresnel * 0.95 + 0.05 + lines * 0.04 + band * 0.25, 0.0, 1.0) * uBoost;
    gl_FragColor = vec4(uColor * (0.55 + fresnel * 1.1 + band * 0.6), a);
  }
`;
