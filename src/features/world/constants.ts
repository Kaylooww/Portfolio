// World dimensions and camera marks, ported from the owner's three.js prototype (docs/03 §3D world).
import { Vector3 } from 'three';

export const CAR_WIDTH = 3.2; // hull walls at x = ±1.60, interior walls at ±1.50
export const CEILING_Y = 2.9;
export const CAR_LENGTH = 10;
export const CAR_GAP = 1.2;
export const CAR_PITCH = CAR_LENGTH + CAR_GAP;
export const CAR_CENTERS_Z = [0, 1, 2, 3, 4, 5, 6].map((i) => -CAR_PITCH * i);
/** Interior accent per car: cyan, blue, violet, emerald, amber, pink, orange. */
export const CAR_ACCENTS = [0x38bdf8, 0x60a5fa, 0xa78bfa, 0x34d399, 0xfbbf24, 0xf472b6, 0xfb923c];

export const LOCO_CENTER_Z = 10.7;
export const BOARDING_DOOR_LOCAL_X = 1.98; // flush with the Figma shell's flank (skin.ts)
export const BOARDING_DOOR_LOCAL_Z = -1.2;
export const BOARDING_DOOR_WORLD_Z = LOCO_CENTER_Z + BOARDING_DOOR_LOCAL_Z;
export const BOARDING_DOOR_CENTER_Y = 1.12;

export const EYE_HEIGHT_Y = 1.48;
export const CAMERA_OFFSET_Z = 2.85;
export const carCamZ = (car: number) => (CAR_CENTERS_Z[car] ?? 0) + CAMERA_OFFSET_Z;

export const DOOR_CLOSEUP_CAM = new Vector3(6.8, 1.38, BOARDING_DOOR_WORLD_Z);
export const DOOR_CLOSEUP_LOOK = new Vector3(BOARDING_DOOR_LOCAL_X, BOARDING_DOOR_CENTER_Y, BOARDING_DOOR_WORLD_Z);
// The camera that drew the Figma hero train (frame 02), mapped into world units (skin.ts). World adds the
// frame's lens (focal length and where the look point lands) with a view offset, so the framing matches too.
export const FRONT_HERO_CAM = new Vector3(19.6, 8.6, 40.45);
export const FRONT_HERO_LOOK = new Vector3(0, 1.15, 1.31);
export const FIGMA_FRAME = { w: 1440, h: 900, focal: 1299, lookX: 972, lookY: 464 };

export const WHITE = 0xffffff;
export const SPACE = 0x040612;
