// The hovering seven-car train: doors and gangways here, cabins in interior.ts, outer shell from Figma (skin.ts).
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Material,
  type Object3D,
} from 'three';
import {
  BOARDING_DOOR_CENTER_Y,
  BOARDING_DOOR_LOCAL_X,
  BOARDING_DOOR_LOCAL_Z,
  CAR_ACCENTS,
  CAR_CENTERS_Z,
  CAR_GAP,
  CAR_LENGTH,
  CAR_WIDTH,
  CEILING_Y,
  LOCO_CENTER_Z,
} from './constants';
import { Batch, buildInterior } from './interior';
import { buildSkin } from './skin';
import { kcBadgeTexture, overheadSignTexture } from './textures';

export type BulkheadDoor = {
  group: Group;
  targetCar: number;
  left: Group;
  right: Group;
  seam: MeshStandardMaterial;
  worldZ: number;
  open: number;
  targetOpen: number;
};

export type Train = {
  group: Group;
  segments: { group: Group; index: number }[];
  /** Outer shell, shown while the camera is outside. */
  skin: Object3D[];
  /** Cabin interiors (cars 01–07 and their gangways), shown while the camera is near them; userData.z is their place. */
  cabins: Object3D[];
  highlightMats: MeshStandardMaterial[];
  clickable: Mesh[];
  /** Rear bulkhead door of car i leads into car i + 1. */
  doors: BulkheadDoor[];
  boarding: { leaf: Group; badge: Mesh; open: number; targetOpen: number };
};

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;

export function buildTrain(labels: readonly string[]): Train {
  const group = new Group();
  const segments: Train['segments'] = [];
  const cabins: Object3D[] = [];
  const clickable: Mesh[] = [];
  const doors: BulkheadDoor[] = [];

  const std = (color: number, metalness: number, roughness: number) => new MeshStandardMaterial({ color, metalness, roughness });
  const glow = (color: number, emissive: number, emissiveIntensity: number) =>
    new MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness: 0.15 });

  const hullSilver = std(0xe2e8f0, 0.42, 0.24);
  const darkTrim = std(0x0f172a, 0.76, 0.26);
  const headlightGlow = glow(0x38bdf8, 0x0284c7, 1.25);
  const doorHighlight = glow(0x0284c7, 0x0284c7, 0.95);
  const interior = buildInterior();
  const { wall, ceiling, trim, steel, dark, floor } = interior.materials;

  const box = (w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0, parent?: Group, hit = false) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent?.add(m);
    if (hit) clickable.push(m);
    return m;
  };

  // Twin-leaf pocket door in a bulkhead wall; leaves slide from x = ±0.28 (closed) to ±0.86 (open).
  const bulkhead = (z: number, targetCar: number, title: string, open: boolean) => {
    const g = new Group();
    g.position.z = z;
    const accent = CAR_ACCENTS[targetCar] ?? 0x38bdf8;
    const viewport = new MeshPhysicalMaterial({ color: 0x9cc9f5, transparent: true, opacity: 0.2, roughness: 0.1 });
    const seam = new MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.2, roughness: 0.2 });
    const b = new Batch<'pocket' | 'trim' | 'glow'>();
    for (const side of [-1, 1]) {
      for (const zs of [-0.08, 0.08]) b.box('pocket', 0.95, 2.24, 0.06, side * 1.025, 1.12, zs);
      b.box('trim', 0.05, 2.24, 0.22, side * 1.475, 1.12, 0);
      b.box('trim', 0.03, 2.22, 0.24, side * 0.565, 1.11, 0);
      b.box('glow', 0.012, 2.16, 0.012, side * 0.59, 1.08, 0.114); // a light line in the next car's colour frames the way through
      b.box('trim', 0.7, 0.012, 0.012, side * 1.02, 0.95, 0.112);
    }
    b.box('pocket', 3, 0.7, 0.24, 0, 2.55, 0);
    b.box('glow', 1.192, 0.012, 0.012, 0, 2.166, 0.126);
    const looks = { pocket: dark, trim: steel, glow: interior.light(accent) };
    for (const [part, geo] of b.merge()) g.add(new Mesh(geo, looks[part]));
    const sign = new Mesh(new PlaneGeometry(1.42, 0.36), new MeshBasicMaterial({ map: overheadSignTexture(targetCar, title, css(accent)) }));
    sign.position.set(0, 2.54, 0.125);
    g.add(sign);
    const leaf = (side: -1 | 1) => {
      const lg = new Group();
      lg.position.set(0.28 * side, 1.09, 0);
      box(0.56, 2.18, 0.08, dark, 0, 0, 0, lg);
      box(0.26, 0.82, 0.088, trim, 0.04 * side, 0.22, 0, lg);
      box(0.22, 0.78, 0.092, darkTrim, 0.04 * side, 0.22, 0, lg);
      box(0.22, 0.78, 0.098, viewport, 0.04 * side, 0.22, 0, lg);
      box(0.025, 2.14, 0.1, seam, -0.268 * side, 0, 0, lg);
      g.add(lg);
      return lg;
    };
    const left = leaf(-1);
    const right = leaf(1);
    const door: BulkheadDoor = { group: g, targetCar, left, right, seam, worldZ: 0, open: open ? 1 : 0, targetOpen: open ? 1 : 0 };
    if (open) {
      left.position.x = -0.86;
      right.position.x = 0.86;
    }
    return door;
  };

  const enclose = (o: Object3D, z: number) => {
    o.userData.z = z;
    cabins.push(o);
  };

  const gangway = (zMid: number) => {
    const g = new Group();
    g.position.z = zMid;
    const D = CAR_GAP + 0.34;
    const b = new Batch<'floor' | 'dark' | 'trim'>();
    b.box('floor', 2.2, 0.14, D, 0, -0.07, 0);
    b.box('dark', 2.2, 0.16, D, 0, 2.5, 0);
    for (const x of [-1.06, 1.06]) b.box('dark', 0.1, 2.5, D, x, 1.25, 0);
    for (const z of [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]) {
      b.box('trim', 2.1, 0.05, 0.05, 0, 2.41, z);
      for (const x of [-1, 1]) b.box('trim', 0.05, 2.4, 0.05, x, 1.2, z);
    }
    const looks = { floor, dark, trim: steel };
    for (const [part, geo] of b.merge()) g.add(new Mesh(geo, looks[part]));
    group.add(g);
    enclose(g, zMid);
  };

  // 1. Locomotive vestibule (z −4.5…+2.0) behind the boarding door; its nose is the Figma shell.
  const loco = new Group();
  loco.position.z = LOCO_CENTER_Z;
  segments.push({ group: loco, index: 0 });
  const vest = new Group(); // hidden with the cabins: it reaches past car 01's shell into the gangway
  loco.add(vest);
  enclose(vest, LOCO_CENTER_Z);
  const plain = std(wall.color.getHex(), wall.metalness, wall.roughness); // the car walls' finish without their panel map
  box(3.16, 0.5, 6.5, darkTrim, 0, -0.25, -1.25, vest);
  box(0.1, CEILING_Y, 6.5, plain, -1.55, CEILING_Y / 2, -1.25, vest, true);
  box(0.1, CEILING_Y, 2.72, plain, 1.55, CEILING_Y / 2, -3.14, vest, true);
  box(0.1, CEILING_Y, 2.62, plain, 1.55, CEILING_Y / 2, 0.69, vest, true);
  box(0.1, 0.7, 1.16, plain, 1.55, 2.55, BOARDING_DOOR_LOCAL_Z, vest, true);
  box(0.1, 0.04, 1.16, darkTrim, 1.55, 0.02, BOARDING_DOOR_LOCAL_Z, vest, true);
  box(0.04, 2.24, 1.25, darkTrim, 1.47, 1.12, -2.38, vest);
  box(CAR_WIDTH, 0.24, 6.5, ceiling, 0, CEILING_Y + 0.12, -1.25, vest, true);
  box(3.1, 0.1, 6.5, floor, 0, -0.05, -1.25, vest);
  vest.add(bulkhead(-4.4, 0, labels[0] ?? '', true).group);

  // 2. Boarding door in the shell's flank: a dark reveal back to the cabin wall; the leaf slides aft into a pocket.
  const boardingGroup = new Group();
  boardingGroup.position.set(BOARDING_DOOR_LOCAL_X, BOARDING_DOOR_CENTER_Y, BOARDING_DOOR_LOCAL_Z);
  const t = 0.06;
  box(0.46, t, 1.15, darkTrim, -0.17, 2.15 / 2 - t / 2, 0, boardingGroup, true);
  box(0.46, t, 1.15, darkTrim, -0.17, -2.15 / 2 + t / 2, 0, boardingGroup, true);
  for (const z of [-1.15 / 2 + t / 2, 1.15 / 2 - t / 2]) box(0.46, 2.15, t, darkTrim, -0.17, 0, z, boardingGroup, true);
  box(0.015, 0.025, 1.13, doorHighlight, 0.036, 1.03, 0, boardingGroup, true);
  const leaf = new Group();
  leaf.position.x = -0.025;
  box(0.06, 2.04, 1.04, hullSilver, 0, 0, 0, leaf, true);
  box(0.066, 0.62, 0.72, darkTrim, 0, 0.56, 0, leaf, true);
  const badge = new Mesh(new PlaneGeometry(0.62, 0.62), new MeshBasicMaterial({ map: kcBadgeTexture(), transparent: true }));
  badge.rotation.y = Math.PI / 2;
  badge.position.set(0.07, -0.18, 0);
  leaf.add(badge);
  clickable.push(badge);
  boardingGroup.add(leaf);
  loco.add(boardingGroup);
  group.add(loco);
  const skin = buildSkin(loco, group, headlightGlow);
  segments.push(...skin.segments);
  clickable.push(...skin.clickable);
  gangway(5.6);

  // 3. Seven passenger cars, joined by sliding bulkhead doors; the last one ends in a rear window.
  CAR_CENTERS_Z.forEach((zc, i) => {
    const car = interior.car(i);
    car.position.z = zc;
    segments.push({ group: car, index: i + 1 });
    for (const o of car.children) if (o instanceof Mesh && ['wall', 'ceiling', 'sheen'].includes(o.name)) clickable.push(o);
    car.add(bulkhead(4.85, i, labels[i] ?? '', true).group);
    if (i < CAR_CENTERS_Z.length - 1) {
      const door = bulkhead(-4.85, i + 1, labels[i + 1] ?? '', false);
      door.worldZ = zc - 4.85;
      car.add(door.group);
      doors.push(door);
    } else {
      const rear = interior.rearWall();
      rear.position.z = -4.96;
      car.add(rear);
    }
    group.add(car);
    enclose(car, zc);
    if (i < CAR_CENTERS_Z.length - 1) gangway(zc - CAR_LENGTH / 2 - CAR_GAP / 2);
  });

  return {
    group,
    segments,
    skin: skin.parts,
    cabins,
    highlightMats: [headlightGlow, doorHighlight],
    clickable,
    doors,
    boarding: { leaf, badge, open: 0, targetOpen: 0 },
  };
}
