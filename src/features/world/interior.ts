// Cabin interiors: a dark night-train lounge with facing seats, lamps, luggage racks, rounded windows and a glass roof.
// Every car shares one set of merged geometries (one draw call per material); only the accent-tinted materials differ.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR_ACCENTS, CAR_LENGTH, CAR_WIDTH, CEILING_Y } from './constants';
import { carpetTexture, radialTexture, sheenTexture, wallTexture, washTexture } from './textures';

/** Collects geometry per material, then merges each pile into one mesh. */
export class Batch<K extends string> {
  private piles = new Map<K, BufferGeometry[]>();

  add(key: K, geo: BufferGeometry, x = 0, y = 0, z = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    const pile = this.piles.get(key);
    if (pile) pile.push(g);
    else this.piles.set(key, [g]);
  }

  box(key: K, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    this.add(key, new BoxGeometry(w, h, d), x, y, z);
  }

  merge() {
    return new Map([...this.piles].map(([key, geos]) => [key, mergeGeometries(geos)] as const));
  }
}

type Vec = readonly [number, number, number];
/** A light wash: bright along edge a–b, fading out to edge d–c. */
function wash(a: Vec, b: Vec, c: Vec, d: Vec) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([a, b, c, a, c, d].flat()), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(18), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]), 2));
  return g;
}

function roundedRect<T extends Path>(path: T, cx: number, cy: number, w: number, h: number, r: number) {
  const [x0, x1, y0, y1] = [cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2];
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0).quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r).quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1).quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r).quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}

function rect(x0: number, x1: number, y1: number) {
  const s = new Shape();
  s.moveTo(x0, 0);
  s.lineTo(x1, 0).lineTo(x1, y1).lineTo(x0, y1).lineTo(x0, 0);
  return s;
}

const WALL_X = 1.5;
const WINDOWS_Z = [-3.17, 0, 3.17];
const WINDOW = { w: 2.76, h: 1.32, y: 1.66, r: 0.24 };
const PILLARS_Z = [-4.78, -1.585, 1.585, 4.78];
const SILL_Y = 0.95;
const RACK_Y = 2.44;
const ROOF_X = 0.52; // half width of the glass roof
const WARM = 0xffd6a1;

const extrude = (shape: Shape, depth: number) => new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
/** Stands a z–y drawing up as a side wall whose face is at x = ±|x| and whose thickness runs outwards. */
const onWall = (geo: BufferGeometry, side: number, x = WALL_X) => geo.rotateY((side * Math.PI) / 2).translate(side * x, 0, 0);

type Part =
  | 'wall' | 'ceiling' | 'trim' | 'dark' | 'floor' | 'carpet' | 'wood' | 'fabric' | 'pillow' | 'shell' // lit
  | 'accent' | 'warm' | 'accentWash' | 'warmWash' | 'warmGlow' | 'glass' | 'sheen'; // light sources and glass

/** One lounge seat facing +z (or −z), standing on the floor. */
function addSeat(b: Batch<Part>, x: number, z: number, facing: 1 | -1) {
  const place = (key: Part, geo: BufferGeometry) => b.add(key, facing === 1 ? geo : geo.rotateY(Math.PI), x, 0, z);
  const side = (points: readonly (readonly [number, number])[], width: number, bevel: number) => {
    const s = new Shape();
    points.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v)));
    const geo = new ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
    return geo.translate(0, 0, -width / 2).rotateY(-Math.PI / 2); // the drawing's u → z, the extrusion → x
  };
  place('fabric', side([[0.27, 0.36], [0.27, 0.41], [-0.13, 0.38], [-0.3, 1.06], [-0.34, 1.06], [-0.2, 0.34]], 0.42, 0.045));
  place('shell', side([[-0.24, 0.26], [-0.42, 1.12], [-0.45, 1.12], [-0.31, 0.26]], 0.54, 0.025));
  place('pillow', new RoundedBoxGeometry(0.34, 0.19, 0.08, 2, 0.035).rotateX(-0.25).translate(0, 0.99, -0.235));
  for (const s of [-1, 1]) {
    place('shell', new RoundedBoxGeometry(0.06, 0.34, 0.52, 2, 0.028).translate(s * 0.29, 0.43, -0.03));
    place('fabric', new RoundedBoxGeometry(0.068, 0.035, 0.4, 2, 0.016).translate(s * 0.29, 0.605, 0));
  }
  // The back people walk up to: an upholstered panel with a magazine pocket.
  place('fabric', side([[-0.35, 0.45], [-0.446, 1.03], [-0.456, 1.03], [-0.36, 0.45]], 0.4, 0.012));
  place('trim', new BoxGeometry(0.34, 0.01, 0.012).translate(0, 0.7, -0.418));
  place('dark', new BoxGeometry(0.36, 0.3, 0.34).translate(0, 0.17, -0.04));
  place('accent', new BoxGeometry(0.4, 0.012, 0.38).translate(0, 0.03, -0.04));
}

function buildCarGeometry() {
  const b = new Batch<Part>();
  const L = CAR_LENGTH;

  // Floor: glossy sides, patterned runner between two light lines.
  b.box('floor', 3.16, 0.5, L, 0, -0.25, 0);
  b.add('carpet', new PlaneGeometry(1.26, L - 0.3).rotateX(-Math.PI / 2), 0, 0.006, 0);

  // Roof: two solid shoulders with a glass strip between them, crossed by slim ribs.
  for (const s of [-1, 1]) {
    const w = CAR_WIDTH / 2 - ROOF_X;
    const under = CEILING_Y - 0.004;
    b.box('ceiling', w, 0.2, L + 0.06, s * (ROOF_X + w / 2), CEILING_Y + 0.1, 0);
    b.box('accent', 0.022, 0.022, L - 0.4, s * (ROOF_X + 0.02), CEILING_Y - 0.012, 0);
    b.add('accentWash', wash([s * ROOF_X, under, -L / 2], [s * ROOF_X, under, L / 2], [s * 1.15, under, L / 2], [s * 1.15, under, -L / 2]));
  }
  for (let z = -4.9; z <= 4.91; z += 1.4) b.box('dark', ROOF_X * 2 + 0.04, 0.07, 0.05, 0, CEILING_Y + 0.05, z);
  b.add('glass', new PlaneGeometry(ROOF_X * 2, L).rotateX(Math.PI / 2), 0, CEILING_Y + 0.12, 0);

  const wall = rect(-L / 2, L / 2, CEILING_Y);
  for (const z of WINDOWS_Z) wall.holes.push(roundedRect(new Path(), z, WINDOW.y, WINDOW.w, WINDOW.h, WINDOW.r));

  for (const s of [-1, 1]) {
    const inner = s * (WALL_X - 0.004);
    b.add('wall', onWall(extrude(wall, 0.1), s));
    for (const z of WINDOWS_Z) {
      const frame = roundedRect(new Shape(), z, WINDOW.y, WINDOW.w + 0.07, WINDOW.h + 0.07, WINDOW.r + 0.035);
      frame.holes.push(roundedRect(new Path(), z, WINDOW.y, WINDOW.w, WINDOW.h, WINDOW.r));
      b.add('trim', onWall(extrude(frame, 0.024), s, WALL_X - 0.025));
    }
    b.add('sheen', new PlaneGeometry(L - 0.4, WINDOW.h + 0.1).rotateY((-s * Math.PI) / 2), s * 1.56, WINDOW.y, 0);

    // Sill ledge with a light line tucked under it, washing down the wall.
    b.box('trim', 0.1, 0.024, L, s * 1.45, SILL_Y, 0);
    b.box('accent', 0.012, 0.018, L, s * 1.412, SILL_Y - 0.022, 0);
    b.add('accentWash', wash([inner, SILL_Y - 0.02, -L / 2], [inner, SILL_Y - 0.02, L / 2], [inner, 0.3, L / 2], [inner, 0.3, -L / 2]));
    // Light line along the runner, spilling onto the floor.
    b.box('accent', 0.022, 0.012, L - 0.3, s * 0.66, 0.008, 0);
    b.add('accentWash', wash([s * 0.67, 0.004, -L / 2], [s * 0.67, 0.004, L / 2], [s * 1.1, 0.004, L / 2], [s * 1.1, 0.004, -L / 2]));
    // Pillar lights between the windows.
    for (const z of PILLARS_Z) {
      b.box('accent', 0.01, 1.02, 0.014, inner, WINDOW.y, z);
      for (const d of [-0.17, 0.17]) b.add('accentWash', wash([inner, 1.1, z], [inner, 2.22, z], [inner, 2.22, z + d], [inner, 1.1, z + d]));
    }

    // Luggage rack: smoked glass shelf, metal rail and a warm reading light below.
    b.box('glass', 0.38, 0.014, L - 0.3, s * 1.3, RACK_Y, 0);
    b.box('trim', 0.03, 0.04, L - 0.3, s * 1.1, RACK_Y + 0.006, 0);
    for (const z of PILLARS_Z) b.box('trim', 0.4, 0.03, 0.03, s * 1.3, RACK_Y - 0.02, z * 0.985);
    b.box('warm', 0.026, 0.012, L - 0.5, s * 1.46, RACK_Y - 0.016, 0);
    b.add('warmWash', wash([s * 1.47, RACK_Y - 0.012, -L / 2 + 0.2], [s * 1.47, RACK_Y - 0.012, L / 2 - 0.2], [s * 1.12, RACK_Y - 0.012, L / 2 - 0.2], [s * 1.12, RACK_Y - 0.012, -L / 2 + 0.2]));
    b.add('warmWash', wash([inner, RACK_Y - 0.02, -L / 2], [inner, RACK_Y - 0.02, L / 2], [inner, CEILING_Y, L / 2], [inner, CEILING_Y, -L / 2]));

    // A pair of facing seats with a lamp-lit table at every window.
    for (const z of WINDOWS_Z) {
      addSeat(b, s * 1.07, z - 0.82, 1);
      addSeat(b, s * 1.07, z + 0.82, -1);
      b.add('wood', new RoundedBoxGeometry(0.42, 0.03, 0.44, 2, 0.013), s * 1.28, 0.72, z);
      b.box('trim', 0.03, 0.05, 0.3, s * 1.48, 0.69, z);
      b.add('trim', new CylinderGeometry(0.035, 0.045, 0.014, 16), s * 1.38, 0.742, z);
      b.add('trim', new CylinderGeometry(0.006, 0.006, 0.11, 8), s * 1.38, 0.8, z);
      b.add('warm', new CylinderGeometry(0.032, 0.058, 0.085, 18), s * 1.38, 0.88, z);
      b.add('warmGlow', new PlaneGeometry(0.85, 0.85), s * 1.38, 0.88, z + 0.06);
      b.add('warmGlow', new PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), s * 1.34, 0.738, z);
    }
  }
  return b.merge();
}

/** Drawn after the opaque cabin: glass first, then the light washes on top of it. */
const LATE: Partial<Record<Part, number>> = { glass: 1, sheen: 1, accentWash: 2, warmWash: 2, warmGlow: 2 };

export function buildInterior() {
  const std = (color: number, metalness: number, roughness: number) => new MeshStandardMaterial({ color, metalness, roughness });
  // toneMapped: false keeps the light lines in their true accent colour instead of washing out to pastel.
  const light = (color: number) => new MeshBasicMaterial({ color, toneMapped: false });
  const additive = (color: number, map: MeshBasicMaterial['map'], opacity: number) =>
    new MeshBasicMaterial({ color, map, opacity, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });

  const washMap = washTexture();
  const shared = {
    wall: new MeshStandardMaterial({ color: 0x55617f, metalness: 0.15, roughness: 0.55, map: wallTexture(CAR_LENGTH, CEILING_Y) }),
    ceiling: std(0x3b4663, 0.1, 0.7),
    trim: std(0x8c97ad, 0.85, 0.32),
    dark: std(0x222b42, 0.6, 0.38),
    steel: std(0x4d5972, 0.6, 0.5), // door frames and ribs: brushed, so they don't flare as the camera passes
    floor: std(0x1a2236, 0.35, 0.22),
    wood: std(0x7a4f33, 0.05, 0.42),
    pillow: std(0xb4bccd, 0, 0.9),
    shell: std(0x66718a, 0.3, 0.38),
    warm: light(WARM),
    warmWash: additive(WARM, washMap, 0.34),
    warmGlow: additive(WARM, radialTexture(), 0.5),
    glass: new MeshStandardMaterial({ color: 0x9fb4d6, transparent: true, opacity: 0.1, metalness: 0.2, roughness: 0.08, depthWrite: false, side: DoubleSide }),
    sheen: additive(0xbcd4ff, sheenTexture(), 0.16),
  };
  const runner = carpetTexture();
  const geometry = buildCarGeometry();

  /** Interior of car i, without its bulkheads. */
  const car = (i: number) => {
    const accent = CAR_ACCENTS[i] ?? 0x38bdf8;
    const tint = (base: number, amount: number) => new Color(base).lerp(new Color(accent), amount);
    const own: Partial<Record<Part, Material>> = {
      accent: light(accent),
      accentWash: additive(accent, washMap, 0.42),
      fabric: new MeshStandardMaterial({ color: tint(0x141c34, 0.13), roughness: 0.92 }),
      carpet: new MeshStandardMaterial({ color: tint(0x1f2945, 0.16), roughness: 0.95, map: runner }),
    };
    const group = new Group();
    for (const [part, geo] of geometry) {
      const mesh = new Mesh(geo, own[part] ?? shared[part as keyof typeof shared]);
      mesh.name = part;
      mesh.renderOrder = LATE[part] ?? 0;
      group.add(mesh);
    }
    return group;
  };

  /** The end of the line: a wide rear window instead of another door. */
  const rearWall = () => {
    const wall = rect(-1.55, 1.55, CEILING_Y);
    wall.holes.push(roundedRect(new Path(), 0, 1.66, 2.5, 1.5, 0.42));
    const ring = roundedRect(new Shape(), 0, 1.66, 2.54, 1.54, 0.44);
    ring.holes.push(roundedRect(new Path(), 0, 1.66, 2.5, 1.5, 0.42));
    const g = new Group();
    g.add(new Mesh(extrude(wall, 0.12), shared.dark), new Mesh(extrude(ring, 0.03).translate(0, 0, 0.1), light(CAR_ACCENTS.at(-1)!)));
    return g;
  };

  return { car, rearWall, materials: shared, light };
}
