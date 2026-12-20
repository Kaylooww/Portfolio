// Exterior wind streaks + drifting particles (white studio) and the deep-space backdrop seen from the cabin.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from 'three';
import { softGlowTexture } from './textures';

function streaks(count: number, mats: MeshBasicMaterial[], thick: number, place: (s: Mesh) => void, speed: () => number) {
  const g = new Group();
  for (let i = 0; i < count; i++) {
    const s = new Mesh(new BoxGeometry(thick, thick, 4.5 + Math.random() * 11), mats[i % mats.length]);
    place(s);
    s.userData.speed = speed();
    g.add(s);
  }
  return g;
}

export function buildExterior() {
  const wind = streaks(
    64,
    [
      new MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.34 }),
      new MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.26 }),
    ],
    0.035,
    // Camera side (+x) starts past the door close-up camera (x 6.8) so no streak smears across the intro shot.
    (s) => s.position.set(Math.random() > 0.5 ? 8 + Math.random() * 11 : -(2.6 + Math.random() * 16), -0.6 + Math.random() * 6, (Math.random() - 0.5) * 150 - 25),
    () => 34 + Math.random() * 28,
  );

  const count = 130;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 52;
    pos[i * 3 + 1] = (Math.random() - 0.2) * 14;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 110 - 15;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const particles = new Points(geo, new PointsMaterial({ color: 0x0284c7, size: 0.22, transparent: true, opacity: 0.48 }));

  const group = new Group();
  group.add(wind, particles);
  return { group, wind, particles };
}

export function buildSpace() {
  const group = new Group();
  group.visible = false;

  const starCount = 3000;
  const pos = new Float32Array(starCount * 3);
  const col = new Float32Array(starCount * 3);
  const palette = [0xffffff, 0xbae6fd, 0xc7d2fe, 0x38bdf8, 0xfde68a].map((c) => new Color(c));
  for (let i = 0; i < starCount; i++) {
    let x = (Math.random() - 0.5) * 280;
    const y = (Math.random() - 0.5) * 190;
    if (Math.abs(x) < 10 && Math.abs(y) < 9) x += x >= 0 ? 15 : -15; // keep stars out of the cabin itself
    pos.set([x, y, (Math.random() - 0.5) * 320 - 30], i * 3);
    const c = palette[i % palette.length]!;
    col.set([c.r, c.g, c.b], i * 3);
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(pos, 3));
  starGeo.setAttribute('color', new BufferAttribute(col, 3));
  const stars = new Points(starGeo, new PointsMaterial({ size: 0.72, vertexColors: true, transparent: true, opacity: 0.95 }));

  const warp = streaks(
    130,
    [
      new MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45 }),
      new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 }),
      new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 }),
    ],
    0.055,
    (s) => s.position.set((Math.random() > 0.5 ? 1 : -1) * (4.8 + Math.random() * 44), (Math.random() - 0.35) * 28, (Math.random() - 0.5) * 180 - 25),
    () => 65 + Math.random() * 65,
  );

  const glowTex = softGlowTexture();
  const glowSprite = (color: number, scale: number, opacity: number) => {
    const s = new Sprite(new SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: AdditiveBlending }));
    s.scale.set(scale, scale, 1);
    return s;
  };

  // Ringed exoplanet drifts past; its atmosphere glow and ring travel with it.
  const planet = new Group();
  planet.position.set(-48, 11, -30);
  planet.add(new Mesh(new SphereGeometry(10.5, 36, 36), new MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x312e81, emissiveIntensity: 0.72, roughness: 0.45 })));
  planet.add(glowSprite(0x38bdf8, 32, 0.45));
  const ring = new Mesh(new RingGeometry(13.5, 20.5, 56), new MeshBasicMaterial({ color: 0x38bdf8, side: DoubleSide, transparent: true, opacity: 0.36 }));
  ring.rotation.set(Math.PI / 2.6, 0.28, 0);
  planet.add(ring);

  const nebulae = new Group();
  for (const n of [
    { pos: [-56, 18, -45], scale: 62, color: 0x7c3aed },
    { pos: [52, 14, -32], scale: 54, color: 0x0284c7 },
    { pos: [-35, -18, -72], scale: 66, color: 0x6366f1 },
  ] as const) {
    const s = glowSprite(n.color, n.scale, 0.36);
    s.position.set(n.pos[0], n.pos[1], n.pos[2]);
    nebulae.add(s);
  }

  group.add(stars, warp, planet, nebulae);
  return { group, stars, warp, planet };
}
