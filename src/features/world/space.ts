// Deep space seen from the cabin: a baked nebula sky, streaming stars, light trails and one world per car.
// Everything moves in the shaders, so a frame costs a few uniform updates. Coordinates are relative to the camera.
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type IUniform,
  type ShaderMaterialParameters,
  type WebGLRenderer,
} from 'three';
import { CAR_PITCH, carCamZ } from './constants';

const NOISE = /* glsl */ `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}`;

const SKY_BAKE = /* glsl */ `
varying vec2 vUv;
${NOISE}
void main() {
  float lon = (vUv.x - 0.5) * 6.2831853, lat = (vUv.y - 0.5) * 3.14159265;
  vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat));
  vec3 q = d * 2.1 + vec3(3.1, 0.4, 7.7);
  float warp = fbm(q);
  float cloud = fbm(q * 1.5 + warp * 2.2);
  float fine = fbm(q * 4.2 + cloud * 1.6);
  float band = exp(-pow(dot(d, normalize(vec3(-0.42, 0.88, 0.05))) * 2.3, 2.0)); // the galaxy's plane, tilted across both windows
  float gas = smoothstep(0.4, 0.88, cloud * 0.72 + fine * 0.36) * (0.28 + band);
  vec3 col = mix(vec3(0.004, 0.007, 0.022), vec3(0.012, 0.018, 0.055), band);
  vec3 tint = mix(vec3(0.05, 0.16, 0.42), vec3(0.26, 0.09, 0.46), smoothstep(0.38, 0.62, warp));
  tint = mix(tint, vec3(0.62, 0.16, 0.34), smoothstep(0.56, 0.72, fbm(q * 0.9 + 11.0)) * 0.8);
  col += tint * gas * 0.62;
  col += vec3(0.75, 0.62, 0.72) * pow(band, 3.0) * pow(gas, 2.6) * 0.3; // unresolved starlight in the core
  col *= 1.0 - 0.8 * band * smoothstep(0.46, 0.68, fbm(q * 3.0 - warp)); // dust lanes
  gl_FragColor = vec4(sqrt(max(col, 0.0)) + (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0, 1.0); // square root + grain: no banding in 8 bits
}`;

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uFade; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 c = texture2D(uMap, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5)).rgb;
  gl_FragColor = vec4(c * c, uFade);
  #include <colorspace_fragment>
}`;

// Round, soft, gently twinkling points. uRange > 0 streams them past the camera; 0 pins them to the sky.
const STAR_VERT = /* glsl */ `
uniform float uTravel, uCamZ, uRange, uTime, uPixels;
attribute float aSize; attribute vec3 aColor; varying vec3 vColor; varying float vAlpha;
void main() {
  vec3 p = position;
  float far = 1.0;
  if (uRange > 0.0) {
    p.z = mod(p.z - uTravel - uCamZ, uRange) - uRange * 0.72;
    far = smoothstep(uRange * 0.72, uRange * 0.5, -p.z);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = aSize * uPixels / -mv.z;
  gl_PointSize = clamp(px, 1.6, 0.012 * uPixels);
  vColor = aColor;
  vAlpha = far * min(px / 1.6, 1.0) * (0.78 + 0.22 * sin(uTime * (0.6 + aSize) + position.x * 7.0 + position.y * 3.0));
}`;
const STAR_FRAG = /* glsl */ `
uniform float uFade; varying vec3 vColor; varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(1.0 - r, 0.0), 1.5);
  gl_FragColor = vec4(mix(vColor, vec3(1.0), a * 0.6), min(a * 1.7, 1.0) * vAlpha * uFade);
  #include <colorspace_fragment>
}`;

// Light trails: ribbons that always face the aisle, bright at the head and fading along the tail.
const TRAIL_VERT = /* glsl */ `
uniform float uTravel, uCamZ, uRange;
attribute vec4 aRibbon; attribute vec3 aColor; varying vec3 vColor; varying float vAlpha;
void main() {
  float side = aRibbon.x, along = aRibbon.y, len = aRibbon.z, speed = aRibbon.w;
  float z = mod(position.z - uTravel * speed - uCamZ, uRange) - uRange * 0.72;
  vec2 across = normalize(vec2(-position.y, position.x)) * side * 0.028;
  vColor = aColor;
  vAlpha = pow(1.0 - along, 1.6) * smoothstep(uRange * 0.72, uRange * 0.45, -z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy + across, z + along * len, 1.0);
}`;
const TRAIL_FRAG = /* glsl */ `
uniform float uFade; varying vec3 vColor; varying float vAlpha;
void main() { gl_FragColor = vec4(vColor, vAlpha * uFade);
  #include <colorspace_fragment>
}`;

const WORLD_VERT = /* glsl */ `
varying vec3 vObj, vNormalW, vView, vLocal;
void main() {
  vObj = position;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vView = cameraPosition - w.xyz;
  vLocal = mat3(modelMatrix) * position;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PLANET_FRAG = /* glsl */ `
uniform vec3 uA, uB, uC, uAir, uSun; uniform float uGas, uSeed, uClouds, uTime, uFade;
varying vec3 vObj, vNormalW, vView;
${NOISE}
void main() {
  vec3 p = normalize(vObj), n = normalize(vNormalW), v = normalize(vView);
  float t;
  if (uGas > 0.5) { // cloud belts by latitude, stirred along their edges
    float lat = p.y + (fbm(p * vec3(2.2, 5.0, 2.2) + uSeed) - 0.5) * 0.17;
    t = noise(vec3(lat * 6.5, uSeed, 0.0)) * 0.55 + noise(vec3(lat * 21.0, uSeed, 3.0)) * 0.25 + fbm(vec3(p.x * 5.0, lat * 22.0, p.z * 5.0) + uSeed) * 0.24;
  } else {
    vec3 q = p * 2.6 + uSeed;
    t = fbm(q + fbm(q * 1.4) * 1.5);
  }
  vec3 col = mix(uA, uB, smoothstep(0.3, 0.52, t));
  col = mix(col, uC, smoothstep(0.54, 0.74, t));
  if (uClouds > 0.0) col = mix(col, vec3(0.86, 0.92, 1.0), uClouds * smoothstep(0.5, 0.72, fbm(p * 3.4 + vec3(uTime * 0.012, 0.0, uSeed))));
  float day = smoothstep(-0.16, 0.7, dot(n, uSun));
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  col = col * (0.025 + 1.05 * day) + uAir * rim * (0.12 + day);
  gl_FragColor = vec4(col, uFade);
  #include <colorspace_fragment>
}`;
const AIR_FRAG = /* glsl */ `
uniform vec3 uAir, uSun; uniform float uFade; varying vec3 vNormalW, vView;
void main() {
  vec3 n = normalize(vNormalW);
  float edge = pow(clamp(-dot(n, normalize(vView)) * 2.4, 0.0, 1.0), 2.4);
  gl_FragColor = vec4(uAir, edge * (0.08 + 0.75 * smoothstep(-0.35, 0.7, dot(n, uSun))) * uFade);
  #include <colorspace_fragment>
}`;
const RING_FRAG = /* glsl */ `
uniform vec3 uA, uB, uSun; uniform float uInner, uOuter, uRadius, uSeed, uFade; varying vec3 vObj, vLocal;
${NOISE}
void main() {
  float r = (length(vObj.xy) - uInner) / (uOuter - uInner);
  float bands = noise(vec3(r * 26.0, uSeed, 0.0)) * 0.55 + noise(vec3(r * 90.0, uSeed, 4.0)) * 0.45;
  float a = smoothstep(0.0, 0.06, r) * smoothstep(1.0, 0.82, r) * (0.25 + bands * 0.75) * (1.0 - 0.85 * smoothstep(0.03, 0.0, abs(r - 0.62)));
  vec3 at = vLocal / uRadius;
  float along = dot(at, uSun);
  float shade = along < 0.0 && length(at - uSun * along) < 1.0 ? 0.12 : 1.0; // the planet's own shadow
  gl_FragColor = vec4(mix(uA, uB, bands) * shade, a * 0.8 * uFade);
  #include <colorspace_fragment>
}`;
const SUN_FRAG = /* glsl */ `
uniform vec3 uA; uniform float uFade; varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float core = smoothstep(0.075, 0.055, r);
  float halo = pow(max(1.0 - r, 0.0), 3.6);
  vec3 col = mix(uA, vec3(1.0, 0.8, 0.5), clamp(core + pow(halo, 3.0), 0.0, 1.0));
  gl_FragColor = vec4(mix(col, vec3(1.0, 0.97, 0.9), core), clamp(core + halo * 1.15, 0.0, 1.0) * uFade);
  #include <colorspace_fragment>
}`;
const UV_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

type WorldSpec = {
  /** Three surface tones, dark to light, then the colour of the air. */
  tones: readonly [number, number, number];
  air: number;
  radius: number;
  y: number;
  gas?: boolean;
  clouds?: number;
  ring?: readonly [tilt: number, roll: number];
  /** A small moon: offset from the planet in planet radii, and its size. */
  moon?: readonly [x: number, y: number, size: number];
};
/** What passes the window in each car, on alternating sides (left first). Tones follow the car's accent. */
const WORLDS: readonly WorldSpec[] = [
  { tones: [0x14306b, 0x3f7fc4, 0xc9e6ff], air: 0x5cc8ff, radius: 12.5, y: 9.5, gas: true, ring: [1.28, 0.36] }, // About Me: ringed blue giant
  { tones: [0x0b2f66, 0x2a6f8f, 0x6f8f5a], air: 0x74b6ff, radius: 14, y: 6, clouds: 0.9, moon: [-1.75, 0.75, 0.2] }, // Education: ocean world
  { tones: [0x2b1a5e, 0x7352c4, 0xe3c8ff], air: 0xb08cff, radius: 15, y: 7, gas: true, moon: [1.5, -0.35, 0.13] }, // Skills: violet storms
  { tones: [0x0a2b33, 0x1f6d66, 0xa9d8b4], air: 0x52d9b0, radius: 13, y: 8, clouds: 0.45, moon: [-1.6, -0.5, 0.24] }, // Projects: emerald world
  { tones: [0x6b4020, 0xc98f46, 0xffe6b0], air: 0xffcf70, radius: 12, y: 9, gas: true, ring: [1.2, -0.42] }, // Certifications: golden giant
  { tones: [0x3a1840, 0x9a4a78, 0xf0c3d2], air: 0xf49ac6, radius: 14, y: 7, clouds: 0.3, moon: [-1.55, 0.55, 0.17] }, // Contact: rose world
  { tones: [0x3a1408, 0xa8441c, 0xffb56b], air: 0xff9a4d, radius: 13, y: 8, moon: [1.6, 0.5, 0.2] }, // Reviews: ember world, sunset in the rear window
];
const WORLD_X = 44;
const WORLD_Z = -86; // straight out of the near window when the camera stands in that car
const WORLD_STEP = 62; // how far the view moves per car, so each world sweeps past while walking through the train

export function buildSpace(renderer: WebGLRenderer, small: boolean) {
  const group = new Group();
  group.visible = false;

  const common = {
    uFade: { value: 1 },
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uCamZ: { value: 0 },
    uPixels: { value: 1 },
    uSun: { value: new Vector3(0.62, 0.42, 0.5).normalize() },
  } satisfies Record<string, IUniform>;
  const shader = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform> = {}, opts: ShaderMaterialParameters = {}) =>
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...common, ...uniforms }, transparent: true, depthWrite: false, toneMapped: false, ...opts });
  const tone = (hex: number) => ({ value: new Color(hex) });
  /** Drawn after the opaque cabin (so only window pixels are shaded) and before its glass. */
  const layer = <T extends Mesh | Points>(o: T, order: number) => {
    o.renderOrder = order;
    o.frustumCulled = false;
    return o;
  };

  // Sky: the costly nebula noise runs once, into a texture.
  const width = small ? 1024 : 2048;
  const sky = new WebGLRenderTarget(width, width / 2, { depthBuffer: false, wrapS: RepeatWrapping });
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: SKY_BAKE, toneMapped: false }));
  const bake = new Scene();
  bake.add(quad);
  renderer.setRenderTarget(sky);
  renderer.render(bake, new OrthographicCamera(-1, 1, 1, -1, -1, 1));
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  const dome = layer(new Mesh(new SphereGeometry(400, 48, 24), shader(SKY_VERT, SKY_FRAG, { uMap: { value: sky.texture } }, { side: BackSide })), -10);

  const palette = [0xffffff, 0xdbeafe, 0xbae6fd, 0xc7d2fe, 0xfde9c8, 0xffd7c2].map((c) => new Color(c));
  const stars = (count: number, range: number, place: () => readonly [number, number, number], size: () => number) => {
    const [pos, col, sizes] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
    for (let i = 0; i < count; i++) {
      pos.set(place(), i * 3);
      col.set(palette[i % palette.length]!.toArray(), i * 3);
      sizes[i] = size();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new BufferAttribute(col, 3));
    geo.setAttribute('aSize', new BufferAttribute(sizes, 1));
    return layer(new Points(geo, shader(STAR_VERT, STAR_FRAG, { uRange: { value: range } }, { blending: AdditiveBlending })), -9);
  };
  /** Off the train's axis, so nothing flies through the cabin. */
  const offAxis = (min: number, max: number) => {
    const a = Math.random() * Math.PI * 2;
    const r = min + Math.random() * (max - min);
    return [Math.cos(a) * r, Math.sin(a) * r * 0.7 + Math.sign(Math.sin(a)) * min * 0.3] as const;
  };
  const density = small ? 0.5 : 1;
  const farStars = stars(3200 * density, 0, () => new Vector3().randomDirection().multiplyScalar(360).toArray(), () => 0.55 + Math.random() ** 6 * 3);
  const nearStars = stars(1300 * density, 320, () => [...offAxis(14, 120), Math.random() * 320], () => 0.1 + Math.random() ** 3 * 0.36);

  const count = Math.round(170 * density);
  const RANGE = 230;
  const trail = { pos: [] as number[], ribbon: [] as number[], col: [] as number[] };
  const trailTones = [0x7dd3fc, 0xe0f2fe, 0xa5b4fc].map((c) => new Color(c));
  for (let i = 0; i < count; i++) {
    const at = [...offAxis(6, 46), Math.random() * RANGE];
    const [len, speed, c] = [6 + Math.random() * 16, 1.7 + Math.random() * 1.7, trailTones[i % trailTones.length]!];
    for (const [s, along] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const) {
      trail.pos.push(...at);
      trail.ribbon.push(s, along, len, speed);
      trail.col.push(c.r, c.g, c.b);
    }
  }
  const trailGeo = new BufferGeometry();
  trailGeo.setAttribute('position', new BufferAttribute(new Float32Array(trail.pos), 3));
  trailGeo.setAttribute('aRibbon', new BufferAttribute(new Float32Array(trail.ribbon), 4));
  trailGeo.setAttribute('aColor', new BufferAttribute(new Float32Array(trail.col), 3));
  const trails = layer(new Mesh(trailGeo, shader(TRAIL_VERT, TRAIL_FRAG, { uRange: { value: RANGE } }, { blending: AdditiveBlending, side: DoubleSide })), -5);

  // The worlds: unit spheres scaled up, so rings and shadows can work in planet radii.
  const ball = new SphereGeometry(1, 64, 40);
  const [INNER, OUTER] = [1.42, 2.35];
  const ringGeo = new RingGeometry(INNER, OUTER, 128);
  const worlds = new Group();
  const spinning: Mesh[] = [];
  const planet = (w: Pick<WorldSpec, 'tones' | 'air' | 'gas' | 'clouds'>, seed: number) => {
    const [a, b, c] = w.tones;
    const uniforms = { uA: tone(a), uB: tone(b), uC: tone(c), uAir: tone(w.air), uGas: { value: w.gas ? 1 : 0 }, uClouds: { value: w.clouds ?? 0 }, uSeed: { value: seed } };
    const m = layer(new Mesh(ball, shader(WORLD_VERT, PLANET_FRAG, uniforms, { depthWrite: true })), -7);
    spinning.push(m);
    return m;
  };
  WORLDS.forEach((w, i) => {
    const g = new Group();
    const side = i % 2 ? 1 : -1;
    g.position.set(side * WORLD_X, w.y, WORLD_Z - i * WORLD_STEP);
    const body = planet(w, i * 3.7 + 1.3);
    const lean = new Group();
    lean.rotation.z = side * 0.3;
    lean.add(body);
    lean.scale.setScalar(w.radius);
    const air = layer(new Mesh(ball, shader(WORLD_VERT, AIR_FRAG, { uAir: tone(w.air) }, { side: BackSide, blending: AdditiveBlending })), -8);
    air.scale.setScalar(1.13);
    lean.add(air);
    g.add(lean);
    if (w.ring) {
      const uniforms = { uA: tone(w.tones[1]), uB: tone(w.tones[2]), uInner: { value: INNER }, uOuter: { value: OUTER }, uRadius: { value: w.radius }, uSeed: { value: i + 0.5 } };
      const ring = layer(new Mesh(ringGeo, shader(WORLD_VERT, RING_FRAG, uniforms, { side: DoubleSide })), -6);
      ring.scale.setScalar(w.radius);
      ring.rotation.set(w.ring[0], w.ring[1], 0);
      g.add(ring);
    }
    if (w.moon) {
      const moon = planet({ tones: [0x3b4152, 0x7d8596, 0xc9ced9], air: 0x3a4460 }, i + 20);
      moon.position.set(w.moon[0] * w.radius, w.moon[1] * w.radius, 6);
      moon.scale.setScalar(w.moon[2] * w.radius);
      g.add(moon);
    }
    worlds.add(g);
  });
  // A low sun straight behind the train, framed by the last car's rear window.
  const sun = layer(new Mesh(new PlaneGeometry(90, 90), shader(UV_VERT, SUN_FRAG, { uA: tone(0xff8a3d) }, { blending: AdditiveBlending })), -7);
  sun.position.set(-7, 5, WORLD_Z - 20 - (WORLDS.length - 1) * WORLD_STEP);
  worlds.add(sun);

  group.add(dome, farStars, nearStars, trails, worlds);

  return {
    group,
    /** 0 = hidden, 1 = fully there (cross-fades with the white studio at the boarding door). */
    setFade(v: number) {
      common.uFade.value = v;
    },
    update(camera: Camera, dt: number, pixelHeight: number) {
      common.uTime.value += dt;
      common.uTravel.value = (common.uTravel.value + 30 * dt) % (320 * 230 * 10); // stays precise on long visits
      common.uCamZ.value = camera.position.z;
      common.uPixels.value = pixelHeight;
      group.position.copy(camera.position);
      const t = common.uTime.value;
      const passed = (carCamZ(0) - camera.position.z) / CAR_PITCH;
      worlds.position.z = passed * WORLD_STEP + Math.sin(t * 0.05) * 3;
      for (const g of worlds.children) g.visible = g.position.z + worlds.position.z < 10 && g.position.z + worlds.position.z > -300;
      dome.rotation.y = passed * 0.24 + t * 0.0015;
      farStars.rotation.y = dome.rotation.y;
      for (const m of spinning) m.rotation.y = t * 0.025;
    },
    dispose() {
      sky.dispose();
    },
  };
}
