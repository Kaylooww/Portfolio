// The hovering seven-car train: cabin interiors from the owner's three.js prototype, outer shell from Figma (skin.ts).
import {
  BoxGeometry,
  DoubleSide,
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
  /** Cabin interiors (cars 01–07 and their gangways), shown while the camera is inside. */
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

  const hullWhite = std(0xf8fafc, 0.26, 0.18);
  const hullSilver = std(0xe2e8f0, 0.42, 0.24);
  const darkTrim = std(0x0f172a, 0.76, 0.26);
  const headlightGlow = glow(0x38bdf8, 0x0284c7, 1.25);
  const doorHighlight = glow(0x0284c7, 0x0284c7, 0.95);
  const windowGlass = new MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.1, side: DoubleSide });
  const floor = std(0x0b1224, 0.72, 0.32);
  const carpet = std(0x131c36, 0.2, 0.85);

  const box = (w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0, parent?: Group, hit = false) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent?.add(m);
    if (hit) clickable.push(m);
    return m;
  };

  // Twin-leaf pocket door in a bulkhead wall; leaves slide from x = ±0.28 (closed) to ±0.86 (open).
  const bulkhead = (z: number, targetCar: number, title: string, accent: string, open: boolean) => {
    const g = new Group();
    g.position.z = z;
    const frame = std(0x0f172a, 0.75, 0.28);
    const pocket = std(0x1e293b, 0.55, 0.35);
    const leafMat = std(0x162036, 0.65, 0.25);
    const viewport = new MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32, roughness: 0.1 });
    const seam = new MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.2, roughness: 0.2 });
    for (const xc of [-1.025, 1.025]) {
      for (const zs of [-0.08, 0.08]) box(0.95, 2.24, 0.06, pocket, xc, 1.12, zs, g);
      box(0.05, 2.24, 0.22, frame, xc > 0 ? 1.475 : -1.475, 1.12, 0, g);
      box(0.04, 2.22, 0.24, frame, xc > 0 ? 0.56 : -0.56, 1.11, 0, g);
    }
    box(3, 0.7, 0.24, pocket, 0, 2.55, 0, g);
    const sign = new Mesh(new PlaneGeometry(1.42, 0.36), new MeshBasicMaterial({ map: overheadSignTexture(targetCar, title, accent) }));
    sign.position.set(0, 2.54, 0.125);
    g.add(sign);
    const leaf = (side: -1 | 1) => {
      const lg = new Group();
      lg.position.set(0.28 * side, 1.09, 0);
      box(0.56, 2.18, 0.08, leafMat, 0, 0, 0, lg);
      box(0.22, 0.78, 0.095, viewport, 0.04 * side, 0.22, 0, lg);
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

  const gangway = (zMid: number) => {
    const g = new Group();
    g.position.z = zMid;
    box(2.2, 0.14, CAR_GAP + 0.34, floor, 0, -0.07, 0, g);
    box(2.2, 0.16, CAR_GAP + 0.34, darkTrim, 0, 2.5, 0, g, true);
    for (const x of [-1.06, 1.06]) box(0.1, 2.5, CAR_GAP + 0.34, darkTrim, x, 1.25, 0, g, true);
    for (const z of [-0.36, 0, 0.36]) {
      box(2.26, 0.12, 0.07, darkTrim, 0, 2.52, z, g);
      for (const x of [-1.1, 1.1]) box(0.08, 2.56, 0.07, darkTrim, x, 1.26, z, g);
    }
    group.add(g);
    cabins.push(g);
  };

  // 1. Locomotive vestibule (z −4.5…+2.0) behind the boarding door; its nose is the Figma shell.
  const loco = new Group();
  loco.position.z = LOCO_CENTER_Z;
  segments.push({ group: loco, index: 0 });
  const vest = new Group(); // hidden with the cabins: it reaches past car 01's shell into the gangway
  loco.add(vest);
  cabins.push(vest);
  box(3.16, 0.5, 6.5, darkTrim, 0, -0.25, -1.25, vest);
  box(0.1, CEILING_Y, 6.5, hullWhite, -1.55, CEILING_Y / 2, -1.25, vest, true);
  box(0.1, CEILING_Y, 2.72, hullWhite, 1.55, CEILING_Y / 2, -3.14, vest, true);
  box(0.1, CEILING_Y, 2.62, hullWhite, 1.55, CEILING_Y / 2, 0.69, vest, true);
  box(0.1, 0.7, 1.16, hullWhite, 1.55, 2.55, BOARDING_DOOR_LOCAL_Z, vest, true);
  box(0.1, 0.04, 1.16, darkTrim, 1.55, 0.02, BOARDING_DOOR_LOCAL_Z, vest, true);
  box(0.04, 2.24, 1.25, darkTrim, 1.47, 1.12, -2.38, vest);
  box(CAR_WIDTH, 0.24, 6.5, hullWhite, 0, CEILING_Y + 0.12, -1.25, vest, true);
  box(3.1, 0.1, 6.5, floor, 0, -0.05, -1.25, vest);
  vest.add(bulkhead(-4.4, 0, labels[0] ?? '', css(CAR_ACCENTS[0] ?? 0x38bdf8), true).group);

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

  // 3. Seven passenger cars with panoramic windows, lounge seats and sliding bulkhead doors.
  CAR_CENTERS_Z.forEach((zc, i) => {
    const accentHex = CAR_ACCENTS[i] ?? 0x38bdf8;
    const accent = new MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.95, roughness: 0.2 });
    const car = new Group();
    car.position.z = zc;
    segments.push({ group: car, index: i + 1 });
    box(3.16, 0.5, CAR_LENGTH, darkTrim, 0, -0.25, 0, car);
    box(3.1, 0.1, CAR_LENGTH, floor, 0, -0.05, 0, car);
    box(1.32, 0.015, CAR_LENGTH - 0.3, carpet, 0, 0.008, 0, car);
    for (const x of [-0.68, 0.68]) box(0.04, 0.02, CAR_LENGTH - 0.4, accent, x, 0.01, 0, car);
    box(CAR_WIDTH, 0.24, CAR_LENGTH + 0.06, hullWhite, 0, CEILING_Y + 0.12, 0, car, true);
    box(0.54, 0.05, CAR_LENGTH - 0.8, accent, 0, CEILING_Y - 0.025, 0, car);
    for (const x of [-1.55, 1.55]) {
      box(0.1, 0.92, CAR_LENGTH, hullWhite, x, 0.46, 0, car, true);
      box(0.1, 0.56, CAR_LENGTH, hullWhite, x, 2.62, 0, car, true);
      box(0.11, 0.08, CAR_LENGTH, accent, x, 0.94, 0, car);
      for (const z of [-4.75, -1.6, 1.6, 4.75]) box(0.1, 1.38, 0.46, hullWhite, x, 1.65, z, car, true);
      const glass = new Mesh(new PlaneGeometry(CAR_LENGTH - 0.5, 1.36), windowGlass);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(x, 1.65, 0);
      car.add(glass);
      clickable.push(glass);
    }
    for (const x of [-1.14, 1.14])
      for (const z of [-2.35, 2.35]) {
        box(0.54, 0.36, 1.35, darkTrim, x, 0.18, z, car);
        box(0.56, 0.04, 1.38, accent, x, 0.37, z, car);
      }
    car.add(bulkhead(4.85, i, labels[i] ?? '', css(accentHex), true).group);
    if (i < CAR_CENTERS_Z.length - 1) {
      const next = CAR_ACCENTS[i + 1] ?? 0x38bdf8;
      const door = bulkhead(-4.85, i + 1, labels[i + 1] ?? '', css(next), false);
      door.worldZ = zc - 4.85;
      car.add(door.group);
      doors.push(door);
    } else {
      box(3.1, CEILING_Y, 0.16, hullWhite, 0, CEILING_Y / 2, -4.9, car, true);
    }
    group.add(car);
    cabins.push(car);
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
