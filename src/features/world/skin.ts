// The train's outer shell: the Figma hero train's projection model (frame 02) restyled after the owner's concept
// image — silver body, short rounded nose under a wraparound windshield, blue sweep stripe, tinted window band.
// World shows it while the camera is outside; the cabin interiors in train.ts show while it is inside.
import {
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Vector3,
  type Material,
  type MeshPhysicalMaterialParameters,
} from 'three';
import { BOARDING_DOOR_CENTER_Y, BOARDING_DOOR_WORLD_Z, LOCO_CENTER_Z } from './constants';
import { carNumberTexture, hoverGlowTexture } from './textures';

type P3 = [number, number, number];
type Prof = { w: number; yb: number; yt: number; rt: number; rb: number };

// Figma model units: half-width W, height H, nose length Ln, car length L, gap G between cars.
const W = 2.2, H = 4.6, Ln = 7, L = 23, G = 1, N = 7;
/** World units per Figma unit: sized so the shell wraps the cabins (|x| ≤ 1.6, y −0.71…3.14). */
const S = 0.932;
const Y0 = -0.76; // world y of Figma y = 0
export const SKIN_HALF_WIDTH = W * S;
const DW = 1.15 / S; // boarding door width
const DOOR_FZ = L - 2.4 + DW / 2; // boarding door centre (Figma z): at the back of car 01, as in the frame
const Z0 = BOARDING_DOOR_WORLD_Z + DOOR_FZ * S; // world z of Figma z = 0 (the nose)
const DOOR_Z = [DOOR_FZ - DW / 2, DOOR_FZ + DW / 2] as const;
const DOOR_Y = [BOARDING_DOOR_CENTER_Y - 1.075, BOARDING_DOOR_CENTER_Y + 1.075].map((y) => (y - Y0) / S) as [number, number];

const cars = [...Array(N).keys()].map((k) => ({ k, z0: k * (L + G), z1: k * (L + G) + L }));
const zEnd = cars[N - 1]!.z1;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const s0 = sig(-3.36), s1 = sig(4.64);

const inflate = (p: Prof, e: number): Prof => ({ w: p.w + e, yb: p.yb - e, yt: p.yt + e, rt: p.rt + e, rb: p.rb + e });

/** Cross-section at Figma z: the nose and tail taper, rise and round off over Ln. `e` grows it outward. */
function prof(z: number, e = 0): Prof {
  const f = clamp(Math.min(z, zEnd - z) / Ln, 0, 1);
  const yb = 0.35 * (1 - f) ** 3;
  const s = (sig(8 * (f - 0.42)) - s0) / (s1 - s0);
  // Short, full nose (half height, 78% width at the tip) that ends in a rounded bulb, as in the concept.
  const yt = yb + (H - yb) * (0.5 + 0.5 * (0.45 * (1 - (1 - f) ** 2) + 0.55 * s));
  const w = W * (0.78 + 0.22 * (1 - (1 - f) ** 2.2));
  const h = yt - yb;
  return inflate({ w, yb, yt, rt: Math.min(1.25 + (1 - f), 0.62 * w, 0.6 * h), rb: Math.min(0.6, 0.45 * w, 0.35 * h) }, e);
}

/** Point on the rounded-rectangle section at angle `deg` (0 = right, 90 = top). Figma's visible flank is x < 0. */
function pt(z: number, deg: number, p: Prof): P3 {
  const a = (deg * Math.PI) / 180;
  const [cx, cy, r] =
    deg <= 90 ? [p.w - p.rt, p.yt - p.rt, p.rt]
    : deg <= 180 ? [-p.w + p.rt, p.yt - p.rt, p.rt]
    : deg <= 270 ? [-p.w + p.rb, p.yb + p.rb, p.rb]
    : [p.w - p.rb, p.yb + p.rb, p.rb];
  return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
}
/** Point across the roof, s ∈ [−1, 1] from one shoulder to the other. */
function topPt(z: number, s: number, p: Prof): P3 {
  const arc = (Math.PI / 2) * p.rt, flat = 2 * (p.w - p.rt), u = ((s + 1) / 2) * (2 * arc + flat);
  if (u < arc) {
    const a = u / p.rt;
    return [-p.w + p.rt - p.rt * Math.cos(a), p.yt - p.rt + p.rt * Math.sin(a), z];
  }
  if (u < arc + flat) return [-p.w + p.rt + (u - arc), p.yt, z];
  const b = (u - arc - flat) / p.rt;
  return [p.w - p.rt + p.rt * Math.sin(b), p.yt - p.rt + p.rt * Math.cos(b), z];
}
const sideY = (z: number, fr: number, p: Prof): P3 => {
  const lo = p.yb + p.rb, hi = p.yt - p.rt;
  return [-p.w, lo + fr * (hi - lo), z];
};

/** One ring of the hull. Each flat flank carries two extra points at the boarding door's sill and head. */
function ring(z: number, p: Prof): P3[] {
  const out: P3[] = [];
  const lo = p.yb + p.rb, hi = p.yt - p.rt;
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = ((a0 + ((a1 - a0) * i) / 6) * Math.PI) / 180;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]);
    }
  };
  arc(p.w - p.rt, hi, p.rt, 0, 90);
  arc(-p.w + p.rt, hi, p.rt, 90, 180);
  out.push([-p.w, clamp(DOOR_Y[1], lo, hi), z], [-p.w, clamp(DOOR_Y[0], lo, hi), z]); // ring indices 14, 15
  arc(-p.w + p.rb, lo, p.rb, 180, 270);
  arc(p.w - p.rb, lo, p.rb, 270, 360);
  out.push([p.w, clamp(DOOR_Y[0], lo, hi), z], [p.w, clamp(DOOR_Y[1], lo, hi), z]);
  return out;
}
const DOOR_BAND = 14; // the face between ring points 14 and 15 is the door's height on the visible flank

/** Rounded end of the lead/tail car (Figma `tipSecs`), outermost ring first. */
function tipRings(zBase: number, dir: 1 | -1, e: number) {
  const p0 = prof(zBase);
  const h0 = p0.yt - p0.yb;
  return [7, 6, 5, 4, 3, 2, 1].map((j) => {
    const th = (j * Math.PI) / 16, k = Math.cos(th);
    const w = p0.w * k, h = h0 * k, cy = p0.yb + h0 * 0.42;
    const p = inflate({ w, yb: cy - h * 0.42, yt: cy + h * 0.58, rt: Math.min(0.62 * w, 0.6 * h), rb: Math.min(0.45 * w, 0.35 * h) }, e);
    return ring(zBase - dir * 2 * Math.sin(th), p);
  });
}

function stations(k: number) {
  const c = cars[k]!;
  const zs = new Set([c.z0, c.z1]);
  if (k === 0) {
    for (let z = 0; z <= Ln; z += 0.33) zs.add(+z.toFixed(2));
    for (let z = Ln; z <= c.z1; z += 3) zs.add(z);
    zs.add(DOOR_Z[0]).add(DOOR_Z[1]);
  }
  if (k === N - 1) for (let z = zEnd - Ln; z <= zEnd; z += 0.33) zs.add(+z.toFixed(2));
  return [...zs].filter((z) => z >= c.z0 && z <= c.z1).sort((a, b) => a - b);
}

/** Figma → world, minus `dz` (the group's z). `side` −1 mirrors onto the far flank. */
const toWorld = ([x, y, z]: P3, side = 1, dz = 0): P3 => [-x * S * side, Y0 + y * S, Z0 - z * S - dz];

/** Build geometry; if the highest vertex's normal points down the winding is inside-out, so reverse it. */
function orient(pos: number[], idx: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  let top = 0;
  for (let i = 1; i < pos.length / 3; i++) if (pos[i * 3 + 1]! > pos[top * 3 + 1]!) top = i;
  if (g.getAttribute('normal').getY(top) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

/** Loft through rings of equal length with end caps fanned to the centre; faces point outward. */
function loft(rings: P3[][], dz: number, skip?: (ring: number, seg: number) => boolean) {
  const m = rings[0]!.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings) for (const q of r) pos.push(...toWorld(q, 1, dz));
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < m; j++) {
      if (skip?.(i, j)) continue;
      const a = i * m + j, b = i * m + ((j + 1) % m);
      idx.push(a, a + m, b, b, a + m, b + m);
    }
  // End caps get their own vertices so they shade flat instead of smearing into the sides.
  for (const [ri, flip] of [[0, true], [rings.length - 1, false]] as const) {
    const r = rings[ri]!;
    const centre = r.reduce((s, q) => s.map((v, n) => v + q[n]! / m) as P3, [0, 0, 0] as P3);
    const ci = pos.length / 3;
    pos.push(...toWorld(centre, 1, dz));
    for (const q of r) pos.push(...toWorld(q, 1, dz));
    for (let j = 0; j < m; j++) {
      const a = ci + 1 + j, b = ci + 1 + ((j + 1) % m);
      idx.push(...(flip ? [ci, b, a] : [ci, a, b]));
    }
  }
  return orient(pos, idx);
}

/** A patch laid over the hull: rows of Figma points, triangulated row to row, with smooth normals so it is lit
 * like the body (DoubleSide flips them on whichever face the camera sees). */
function patch(rows: P3[][], dz: number, side = 1) {
  const pos: number[] = [];
  const idx: number[] = [];
  const m = rows[0]!.length;
  for (const r of rows) for (const q of r) pos.push(...toWorld(q, side, dz));
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j + 1 < m; j++) {
      const a = i * m + j;
      idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const EPS = 0.014 / S; // decals sit this far off the hull

/**
 * Builds the seven car shells. Car 01's shell goes into `lead` (the locomotive segment, which holds the real
 * boarding door); the others get their own groups under `root`, returned as segments for the bob animation.
 */
export function buildSkin(lead: Group, root: Group, headlight: Material) {
  // Clear-coated silver paint; World gives every shell material the same studio reflection, so the glass,
  // stripes and skirt shade and reflect with the body instead of reading as flat stickers.
  const white = new MeshPhysicalMaterial({ color: 0xd4dbe4, roughness: 0.3, metalness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.12, side: DoubleSide });
  const decal = (color: number, extra: MeshPhysicalMaterialParameters = {}) =>
    new MeshPhysicalMaterial({
      color, roughness: 0.3, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, side: DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra,
    });
  const glassy = { roughness: 0.04, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.02 };
  const tint = decal(0x0f1726, glassy);
  const glass = decal(0x070b14, glassy);
  const blue = decal(0x1d5fe0);
  const cyan = decal(0x93c5fd);
  const seam = decal(0x8a96a8, { metalness: 0.5 });
  const skirt = decal(0x3b4656, { roughness: 0.5, clearcoat: 0.2 });
  const glowMap = hoverGlowTexture();
  const under = new MeshBasicMaterial({ map: glowMap, color: 0x38bdf8, transparent: true, opacity: 0.85, depthWrite: false });
  const shadow = new MeshBasicMaterial({ map: glowMap, color: 0x0f172a, transparent: true, opacity: 0.09, depthWrite: false });

  const parts: Group[] = [];
  const segments: { group: Group; index: number }[] = [];
  const clickable: Mesh[] = [];

  for (const c of cars) {
    const isLead = c.k === 0, isTail = c.k === N - 1;
    const zs = stations(c.k);
    const centre = toWorld([0, 0, (c.z0 + c.z1) / 2])[2];
    const dz = isLead ? LOCO_CENTER_Z : centre; // geometry is local to its group
    const g = new Group();
    const add = (geo: BufferGeometry, mat: Material, hit = false) => {
      const mesh = new Mesh(geo, mat);
      g.add(mesh);
      if (hit) clickable.push(mesh);
    };
    const head = (e: number) => (isLead ? tipRings(0, 1, e) : []);
    const hull = (e: number) => [...head(e), ...zs.map((z) => ring(z, prof(z, e))), ...(isTail ? tipRings(zEnd, -1, e).reverse() : [])];

    // Body, with the boarding door cut out of car 01's visible flank.
    const off = head(0).length;
    const doorSkip = (i: number, j: number) => {
      const z = zs[i - off], z2 = zs[i + 1 - off];
      return isLead && j === DOOR_BAND && z !== undefined && z2 !== undefined && z >= DOOR_Z[0] - 1e-6 && z2 <= DOOR_Z[1] + 1e-6;
    };
    add(loft(hull(0), dz, doorSkip), white, true);

    // Blue stripe with a pale line under it, sweeping up the nose to the windshield.
    const sz = zs.filter((z) => Math.min(z, zEnd - z) >= 0.1 * Ln);
    const tap = (z: number) => sstep(0.1 * Ln, 0.6 * Ln, Math.min(z, zEnd - z));
    const band = (cOff: number, half: number, side: number) => {
      const segs: P3[][][] = [[]];
      for (const z of sz) {
        if (isLead && side === 1 && z > DOOR_Z[0] + 1e-6 && z < DOOR_Z[1] - 1e-6) continue;
        if (isLead && side === 1 && Math.abs(z - DOOR_Z[1]) < 1e-6) segs.push([]); // the stripe stops at the door
        const t = tap(z), cc = 0.48 * t + 0.9 * (1 - t) + cOff * t, p = prof(z, EPS);
        segs.at(-1)!.push([sideY(z, cc + half * t ** 0.8, p), sideY(z, cc - half * t ** 0.8, p)]);
      }
      return segs.filter((s) => s.length > 1);
    };
    for (const side of [1, -1]) {
      for (const s of band(0, 0.045, side)) add(patch(s, dz, side), blue);
      for (const s of band(-0.08, 0.012, side)) add(patch(s, dz, side), cyan);
    }

    // Dark skirt along the underside.
    add(patch(sz.map((z) => [200, 230, 260, 280, 310, 340].map((a) => pt(z, a, prof(z, EPS)))), dz), skirt);

    // One tinted window band per flank, broken by the doors; doors are body-coloured panels with seams.
    const quad = (za: number, zb: number, ya: number, yb: number): P3[][] => [
      [[-W - EPS, ya * H, za], [-W - EPS, yb * H, za]],
      [[-W - EPS, ya * H, zb], [-W - EPS, yb * H, zb]],
    ];
    const wa = isLead ? Ln + 0.8 : c.z0 + 0.7;
    const wb = isTail ? zEnd - Ln - 0.6 : c.z1 - 0.7;
    const doors = isLead ? [DOOR_Z[0]] : [c.z0 + 1.1, ...(isTail ? [] : [c.z1 - 1.1 - DW])];
    const cuts = [wa, ...doors.flatMap((d) => [d - 0.15, d + DW + 0.15]), wb].sort((a, b) => a - b);
    for (const side of [1, -1]) {
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const [za, zb] = [Math.max(cuts[i]!, wa), Math.min(cuts[i + 1]!, wb)];
        if (zb - za > 0.3) add(patch(quad(za, zb, 0.52, 0.72), dz, side), tint);
      }
      for (const d of doors) {
        if (isLead && side === 1) continue; // the real boarding door is there
        add(patch(quad(d + 0.22, d + DW - 0.22, 0.56, 0.72), dz, side), tint);
        for (const [za, zb, ya, yb] of [
          [d, d + 0.05, 0.08, 0.8],
          [d + DW - 0.05, d + DW, 0.08, 0.8],
          [d, d + DW, 0.08, 0.09],
          [d, d + DW, 0.79, 0.8],
        ] as const)
          add(patch(quad(za, zb, ya, yb), dz, side), seam);
      }
    }

    // Car number on each shoulder, facing out along the surface normal.
    for (const side of [1, -1]) {
      const z = c.z1 - 4;
      const at = new Vector3(...toWorld(pt(z, 151, prof(z, EPS)), side, dz));
      const out = new Vector3(...toWorld(pt(z, 151, prof(z, 1)), side, dz)).sub(new Vector3(...toWorld(pt(z, 151, prof(z)), side, dz)));
      const plate = new Mesh(new PlaneGeometry(0.62, 0.31), new MeshBasicMaterial({ map: carNumberTexture(c.k + 1), transparent: true, side: DoubleSide }));
      plate.position.copy(at);
      plate.lookAt(at.add(out));
      g.add(plate);
    }

    // Nose (and tail): glossy wraparound windshield (the studio reflection gives it highlights), light strips below.
    const noseZ = isLead ? 0 : isTail ? zEnd : null;
    if (noseZ !== null) {
      const dir = isLead ? 1 : -1;
      const za = noseZ + dir * 0.28 * Ln, zb = noseZ + dir * 1.05 * Ln;
      const canopy = (sa: number, sb: number, t0: number, t1: number, e: number) =>
        [...Array(29).keys()]
          .map((i) => i / 28)
          .filter((t) => t >= t0 && t <= t1)
          .map((t) => {
            const z = za + (zb - za) * t;
            const a = Math.sin(Math.PI * clamp(t * 0.8 + 0.1, 0, 1)) ** 0.25;
            return [...Array(17).keys()].map((j) => topPt(z, a * (sa + ((sb - sa) * j) / 16), prof(z, e)));
          });
      add(patch(canopy(-1, 1, 0, 1, EPS), dz), glass);
      const lamp = (thMax: number, e: number) =>
        [...Array(17).keys()].map((i) => {
          const u = i / 16, z = noseZ + dir * (0.3 + 0.5 * u) * Ln;
          const th = thMax * Math.sin(Math.PI * u) ** 0.6 + 0.4;
          return [0, 1, 2, 3, 4].map((j) => pt(z, 186 - th + (th * j) / 2, prof(z, e)));
        });
      for (const side of [1, -1]) {
        add(patch(lamp(4, EPS), dz, side), glass);
        add(patch(lamp(1.4, EPS * 1.6).slice(2, 15), dz, side), headlight);
      }
    }

    // Anti-gravity glow under the car and a soft shadow far below (Figma "Anti-Gravity Glow", "Hover Shadow").
    for (const [mat, y, wide] of [[under, Y0 - 0.35, 9], [shadow, Y0 - 3.4, 10]] as const) {
      const pane = new Mesh(new PlaneGeometry(wide, (c.z1 - c.z0 + G) * S * 1.1), mat);
      pane.rotation.x = -Math.PI / 2;
      pane.position.set(0, y, centre - dz);
      g.add(pane);
    }

    // Roof equipment pods on the middle cars.
    if (c.k % 2 === 1) {
      const pod = new Mesh(new BoxGeometry(1.5, 0.24, 2.6), white);
      pod.position.set(0, Y0 + H * S + 0.08, centre - dz);
      g.add(pod);
    }

    if (isLead) lead.add(g);
    else {
      const seg = new Group();
      seg.position.z = centre;
      seg.add(g);
      root.add(seg);
      segments.push({ group: seg, index: c.k });
    }
    parts.push(g);

    // Slim white connector to the next car, so the train reads as one body.
    if (!isTail) {
      const gp = { w: 0.92 * W, yb: 0.06 * H, yt: 0.94 * H, rt: 1.15, rb: 0.5 };
      const gw = new Group();
      gw.add(new Mesh(loft([ring(c.z1 - 0.2, gp), ring(c.z1 + G + 0.2, gp)], 0), white));
      root.add(gw);
      parts.push(gw);
    }
  }
  return { parts, segments, clickable };
}
