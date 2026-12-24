// The 3D world (docs/03 §3D world): one scene, one camera, every move is a camera path, ported from the
// owner's three.js prototype. React drives it through the async methods below and keeps all UI in the DOM.
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  FogExp2,
  MathUtils,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  Timer,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import {
  BOARDING_DOOR_WORLD_Z,
  CAR_ACCENTS,
  CAR_CENTERS_Z,
  CAR_PITCH,
  DOOR_CLOSEUP_CAM,
  DOOR_CLOSEUP_LOOK,
  EYE_HEIGHT_Y,
  FIGMA_FRAME,
  FRONT_HERO_CAM,
  FRONT_HERO_LOOK,
  SPACE,
  WHITE,
  carCamZ,
} from './constants';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildExterior } from './environment';
import { SKIN_HALF_WIDTH } from './skin';
import { buildSpace } from './space';
import { buildTrain } from './train';

type Mode = 'door' | 'sweep' | 'front' | 'boarding' | 'interior' | 'transit' | 'exiting';
type Run = { duration: number; elapsed: number; resolveAt: number; resolve?: () => void };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const bezier = (out: Vector3, a: Vector3, b: Vector3, c: Vector3, t: number) => {
  const u = 1 - t;
  return out.set(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  );
};

const SWEEP_S = 1.45;
const BOARD_S = 2.35;
const TRANSIT_S = 2.1;
const SWAP_AT_S = 1.72; // when the cabin's card content switches to the target car
const EXIT_S = 1.9;
const EXIT_PER_CAR_S = 0.3;
const UI_SELECTOR = 'button, a, input, textarea, select, [data-ui]';

export class World {
  car = 0;
  onTrainClick?: () => void;
  onDoorClick?: (car: number) => void;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 450);
  private timer = new Timer();
  private train;
  private exterior;
  private space;
  /** Accent light of the nearest cars. Three are enough: nobody sees further, and each one costs every pixel. */
  private lights = [0, 1, 2].map(() => new PointLight(0xffffff, 0, 18, 1));
  private ambient = new AmbientLight(0xffffff, 0.88 * Math.PI);
  private sun = new DirectionalLight(0xffffff, 0.95 * Math.PI);
  private rim = new DirectionalLight(0x38bdf8, 0.45 * Math.PI);
  private bg = new Color(WHITE);
  private fog = new FogExp2(WHITE, 0.011);
  private mode: Mode = 'door';
  private run: Run | null = null;
  private transit = { from: 0, to: 0, startZ: 0, endZ: 0 };
  private exitFrom = 0;
  private camZ = carCamZ(0);
  private trainY = 0.85;
  private pointer = new Vector2();
  private raycaster = new Raycaster();
  private hoverTrain = false;
  private hoverDoor: number | null = null;
  private badgePulse = 0;
  /** 0 = plain lens, 1 = the Figma frame's lens (front view); blended through the sweep, boarding and exit. */
  private lens = 0;
  private v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(), e: new Vector3(), f: new Vector3(), g: new Vector3(), h: new Vector3(), i: new Vector3() };

  constructor(private canvas: HTMLCanvasElement, labels: readonly string[]) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.scene.background = this.bg;
    this.scene.fog = this.fog;

    // Studio lighting. three ≥ r155 lights are physical, so the prototype's r128 values are scaled by π.
    this.sun.position.set(22, 36, 30);
    this.rim.position.set(-22, 14, -20);
    this.scene.add(this.ambient, this.sun, this.rim, ...this.lights);

    this.exterior = buildExterior();
    this.space = buildSpace(this.renderer, window.innerWidth < 768);
    this.train = buildTrain(labels);
    // A soft studio reflection: full strength on the outer shell, a hint on the cabins' metal, floor and glass.
    const pmrem = new PMREMGenerator(this.renderer);
    const studio = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const reflect = (parts: Object3D[], strength: number) => {
      for (const part of parts)
        part.traverse((o) => {
          if (!(o instanceof Mesh && o.material instanceof MeshStandardMaterial)) return;
          o.material.envMap = studio;
          o.material.envMapIntensity = strength;
        });
    };
    reflect(this.train.cabins, 0.4);
    reflect(this.train.skin, 1);
    pmrem.dispose();
    this.train.boarding.badge.visible = false; // appears when the loader's logo docks onto it
    this.scene.add(this.exterior.group, this.space.group, this.train.group);

    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('click', this.onClick);
    this.renderer.setAnimationLoop(this.tick);
  }

  // ── Public moves ──────────────────────────────────────────────────────────────────────────────

  /** Screen position and pixel size of the KC badge on the boarding door (the loader logo docks onto it). */
  badgeScreen() {
    const { a, b } = this.v;
    this.camera.updateMatrixWorld();
    this.train.boarding.badge.getWorldPosition(a);
    b.copy(a).setY(a.y + 0.31).project(this.camera);
    a.setY(a.y - 0.31).project(this.camera);
    const h = this.canvas.clientHeight;
    const w = this.canvas.clientWidth;
    return { x: ((a.x + b.x) / 4 + 0.5) * w, y: (-(a.y + b.y) / 4 + 0.5) * h, size: Math.abs(a.y - b.y) * 0.5 * h };
  }

  /** True while the camera is inside the train. */
  get inside() {
    return this.mode === 'interior' || this.mode === 'transit';
  }

  showBadge() {
    this.train.boarding.badge.visible = true;
  }

  /** The logo has docked: pulse the badge, then swing round the nose to the front three-quarter view. */
  sweepToFront() {
    this.showBadge();
    this.badgePulse = 1;
    return this.start('sweep', SWEEP_S);
  }

  board() {
    this.train.boarding.targetOpen = 1;
    this.setPointerCursor(false);
    return this.start('boarding', BOARD_S);
  }

  /** Resolves when the camera is through the doors and the card should show the target car. */
  goToCar(to: number) {
    if (this.mode === 'transit') this.finishTransit();
    if (to === this.car || to < 0 || to >= CAR_CENTERS_Z.length) return Promise.resolve();
    this.transit = { from: this.car, to, startZ: this.camZ, endZ: carCamZ(to) };
    this.hoverDoor = null;
    return this.start('transit', TRANSIT_S, SWAP_AT_S);
  }

  /** Step outside: back out through the boarding door and settle on the front view of the train. */
  exit() {
    if (this.mode === 'transit') this.finishTransit();
    this.exitFrom = this.camZ;
    for (let d = 0; d < this.car; d++) this.door(d).targetOpen = 1; // clear the aisle back to the locomotive
    this.train.boarding.targetOpen = 1;
    this.hoverDoor = null;
    return this.start('exiting', EXIT_S + EXIT_PER_CAR_S * this.car);
  }

  /** Cut without animation: `null` = outside at the front view, a number = inside that car. */
  jumpTo(car: number | null) {
    this.run?.resolve?.();
    this.run = null;
    this.showBadge();
    if (car === null) {
      this.mode = 'front';
      this.setSpace(0);
      this.placeCamera(this.heroCam(), this.heroLook());
      return;
    }
    this.car = car;
    this.camZ = carCamZ(car);
    this.mode = 'interior';
    this.train.doors.forEach((d) => (d.targetOpen = 0));
    this.setSpace(1);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('click', this.onClick);
    this.setPointerCursor(false);
    this.scene.traverse((o: Object3D) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((mat: Material & { map?: Texture | null }) => {
        mat.map?.dispose();
        mat.dispose();
      });
    });
    this.space.dispose();
    this.renderer.dispose();
  }

  // ── Internals ─────────────────────────────────────────────────────────────────────────────────

  private start(mode: Mode, duration: number, resolveAt = duration) {
    this.run?.resolve?.();
    this.mode = mode;
    return new Promise<void>((resolve) => (this.run = { duration, elapsed: 0, resolveAt, resolve }));
  }

  private door(i: number) {
    return this.train.doors[i] ?? { targetOpen: 0 };
  }

  private finishTransit() {
    this.camZ = this.transit.endZ;
    this.car = this.transit.to;
    this.train.doors.forEach((d) => (d.targetOpen = 0));
    this.run?.resolve?.();
    this.run = null;
    this.mode = 'interior';
  }

  /** 0 = white studio outside, 1 = deep space inside. */
  private setSpace(t: number) {
    this.bg.lerpColors(new Color(WHITE), new Color(SPACE), t);
    this.fog.color.copy(this.bg);
    this.fog.density = 0.011 * (1 - t) + 0.0038 * t;
    this.lights.forEach((l) => (l.intensity = (0.2 + t * 1.1) * Math.PI));
    // Studio light dims inside so the cabin reads dark, lit by its own accent strips.
    this.ambient.intensity = MathUtils.lerp(0.88, 0.22, t) * Math.PI;
    this.sun.intensity = MathUtils.lerp(0.95, 0.16, t) * Math.PI;
    this.rim.intensity = MathUtils.lerp(0.45, 0.2, t) * Math.PI;
    this.space.setFade(MathUtils.smoothstep(t, 0.45, 0.95));
    const inside = t > 0.45;
    this.space.group.visible = inside;
    this.exterior.group.visible = !inside;
  }

  /** Hands the accent lights to the three cars around z; each light serves every third car, so none jumps while in view. */
  private lightCars(z: number) {
    const at = MathUtils.clamp(Math.round(-z / CAR_PITCH), 0, CAR_CENTERS_Z.length - 1);
    for (const car of [at - 1, at, at + 1]) {
      const zc = CAR_CENTERS_Z[car];
      if (zc === undefined) continue;
      const light = this.lights[car % 3]!;
      light.position.set(0, 1.9, zc);
      light.color.set(CAR_ACCENTS[car] ?? 0x38bdf8).lerp(PALE, 0.4); // tinted, not coloured, so fabric and wood keep their own hue
    }
  }

  private heroCam() {
    const { x, y, z } = FRONT_HERO_CAM;
    return this.v.c.set(x + this.pointer.x * 1.6, y + this.trainY * 0.4 + this.pointer.y * 0.9, z);
  }
  private heroLook() {
    return this.v.d.copy(FRONT_HERO_LOOK).setY(FRONT_HERO_LOOK.y + this.trainY * 0.5);
  }
  private doorCam() {
    return this.v.e.copy(DOOR_CLOSEUP_CAM).setY(DOOR_CLOSEUP_CAM.y + this.trainY);
  }
  private doorLook() {
    return this.v.f.copy(DOOR_CLOSEUP_LOOK).setY(DOOR_CLOSEUP_LOOK.y + this.trainY);
  }
  private aisleLook(z: number, sway = 0) {
    return this.v.g.set(this.pointer.x * 0.75 * sway, EYE_HEIGHT_Y - 0.05 + this.trainY + this.pointer.y * 0.34 * sway, z - 10.5);
  }
  private placeCamera(pos: Vector3, look: Vector3) {
    this.camera.position.copy(pos);
    this.camera.lookAt(look);
  }

  private tick = (now: number) => {
    this.timer.update(now);
    const realDt = Math.min(this.timer.getDelta(), 0.5);
    const dt = Math.min(realDt, 0.05); // scenery steps are capped so a slow frame doesn't teleport stars
    const t = this.timer.getElapsed();
    const inside = this.mode === 'interior' || this.mode === 'transit';
    const amp = inside ? 0.035 : 0.12;
    const roll = inside ? 0.005 : 0.015;
    const tr = this.train;

    // Anti-gravity cruise: the whole train bobs, each car lags a little behind the one ahead.
    this.trainY = Math.sin(t * 2.1) * amp + 0.85;
    tr.group.position.y = this.trainY;
    tr.group.rotation.z = Math.sin(t * 1.45) * roll;
    tr.group.rotation.x = Math.cos(t * 1.7) * roll * 0.45;
    for (const s of tr.segments) {
      const phase = t * 2.35 - s.index * 0.55;
      s.group.position.y = Math.sin(phase) * amp * 0.3;
      s.group.rotation.z = Math.cos(phase * 0.8) * roll * 0.5;
    }
    const glowTarget = this.hoverTrain && this.mode === 'front' ? 2.15 : 1.15;
    for (const m of tr.highlightMats) m.emissiveIntensity += (glowTarget - m.emissiveIntensity) * 0.14;
    if (this.badgePulse > 0) {
      this.badgePulse = Math.max(0, this.badgePulse - dt * 2.2);
      tr.boarding.badge.scale.setScalar(1 + Math.sin(this.badgePulse * Math.PI) * 0.18);
    }

    // Scenery rushing past: wind outside; space.ts streams the view from the cabin.
    if (this.exterior.group.visible) {
      for (const s of this.exterior.wind.children) if ((s.position.z -= s.userData.speed * dt) < -85) s.position.z = 55;
      const p = this.exterior.particles.geometry.attributes.position!;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i) - 18 * dt;
        p.setZ(i, z < -75 ? 45 : z);
      }
      p.needsUpdate = true;
    }

    this.stepCamera(realDt, t); // camera moves run on real time so they stay in step with the DOM UI
    this.applyLens();
    this.stepDoors(dt);
    // Outside: the Figma shell. Once the camera is through the hull: the cabins (they'd poke through the shell).
    const outside = Math.abs(this.camera.position.x) > SKIN_HALF_WIDTH - 0.05;
    for (const o of tr.skin) o.visible = outside;
    // Standing in a car, the closed doors hide everything beyond the next one, so skip drawing it.
    const reach = this.mode === 'interior' ? CAR_PITCH * 1.7 : Infinity;
    const { z } = this.camera.position;
    for (const o of tr.cabins) o.visible = !outside && Math.abs(o.userData.z - z) < reach;
    this.lightCars(z);
    if (this.space.group.visible) this.space.update(this.camera, dt, this.renderer.domElement.height);
    this.renderer.render(this.scene, this.camera);
  };

  private stepCamera(dt: number, t: number) {
    const run = this.run;
    let raw = 1;
    if (run) {
      run.elapsed += dt;
      raw = Math.min(run.elapsed / run.duration, 1);
      if (run.elapsed >= run.resolveAt && run.resolve) {
        run.resolve();
        run.resolve = undefined;
      }
    }
    const k = ease(raw);
    const eye = EYE_HEIGHT_Y + this.trainY;
    const { a, b, h } = this.v;

    switch (this.mode) {
      case 'door':
        this.lens = 0;
        this.placeCamera(this.doorCam(), this.doorLook());
        break;
      case 'sweep': {
        const from = this.doorCam();
        const to = this.heroCam();
        a.set(
          MathUtils.lerp(from.x, to.x, k) + Math.sin(k * Math.PI) * 3.4,
          MathUtils.lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * 0.6,
          MathUtils.lerp(from.z, to.z, k),
        );
        this.placeCamera(a, b.lerpVectors(this.doorLook(), this.heroLook(), k));
        this.lens = k;
        if (raw >= 1) this.finish('front');
        break;
      }
      case 'front':
        this.lens = 1;
        this.camera.position.lerp(this.heroCam(), 0.08);
        this.camera.lookAt(this.heroLook());
        break;
      case 'boarding': {
        // In through the open door (the curve crosses the hull inside the doorway), then aft down the aisle.
        const u = Math.min(k / 0.62, 1);
        const doorway = h.set(0, eye, BOARDING_DOOR_WORLD_Z);
        if (k < 0.62) bezier(a, this.heroCam(), b.set(6, eye, BOARDING_DOOR_WORLD_Z - 1.5), doorway, u);
        else a.set(0, eye, MathUtils.lerp(BOARDING_DOOR_WORLD_Z, carCamZ(0), (k - 0.62) / 0.38));
        const look = k < 0.62 ? this.v.i.lerpVectors(this.heroLook(), this.aisleLook(carCamZ(0)), u) : this.aisleLook(a.z);
        this.placeCamera(a, look);
        this.lens = 1 - u;
        this.setSpace(MathUtils.clamp((u - 0.5) / 0.45, 0, 1));
        if (k > 0.75) this.train.boarding.targetOpen = 0;
        if (raw >= 1) {
          this.car = 0;
          this.camZ = carCamZ(0);
          this.finish('interior');
        }
        break;
      }
      case 'transit': {
        const tr = this.transit;
        this.lens = 0;
        const s = run?.elapsed ?? TRANSIT_S;
        const backward = tr.endZ > tr.startZ;
        // Open each door on the path in turn (0.12 s apart); close it again once the camera is through.
        for (let d = Math.min(tr.from, tr.to), n = 0; d < Math.max(tr.from, tr.to); d++, n++) {
          const door = this.train.doors[d];
          if (!door) continue;
          const passed = backward ? this.camZ > door.worldZ + 1.25 : this.camZ < door.worldZ - 1.25;
          if (passed) door.targetOpen = 0;
          else if (s >= 0.36 + n * 0.12) door.targetOpen = 1;
        }
        const glide = ease(MathUtils.clamp((s - 0.78) / (1.75 - 0.78), 0, 1));
        this.camZ = tr.startZ + (tr.endZ - tr.startZ) * glide;
        this.placeCamera(a.set(Math.sin(t * 1.5) * 0.02 + this.pointer.x * 0.22, eye + Math.cos(t * 2) * 0.012 + this.pointer.y * 0.14, this.camZ), this.aisleLook(this.camZ, 0.73));
        if (s >= SWAP_AT_S) this.car = tr.to;
        if (raw >= 1) this.finishTransit();
        break;
      }
      case 'interior':
        this.lens = 0;
        this.placeCamera(
          a.set(Math.sin(t * 1.4) * 0.025 + this.pointer.x * 0.3, eye + Math.cos(t * 2.1) * 0.015 + this.pointer.y * 0.18, this.camZ),
          this.aisleLook(this.camZ, 1),
        );
        break;
      case 'exiting': {
        // Back up the aisle to the doorway, then out through the door and round to the front view.
        const u = MathUtils.clamp((k - 0.4) / 0.6, 0, 1);
        if (k < 0.4) {
          a.set(0, eye, MathUtils.lerp(this.exitFrom, BOARDING_DOOR_WORLD_Z, k / 0.4));
          this.placeCamera(a, this.aisleLook(a.z));
        } else {
          bezier(a, h.set(0, eye, BOARDING_DOOR_WORLD_Z), b.set(6, eye, BOARDING_DOOR_WORLD_Z - 1.5), this.heroCam(), u);
          this.placeCamera(a, this.v.i.lerpVectors(this.aisleLook(BOARDING_DOOR_WORLD_Z), this.heroLook(), u));
        }
        this.lens = u;
        this.setSpace(1 - u);
        if (k > 0.7) {
          this.train.boarding.targetOpen = 0;
          this.train.doors.forEach((d) => (d.targetOpen = 0));
        }
        if (raw >= 1) {
          this.car = 0;
          this.camZ = carCamZ(0);
          this.finish('front');
        }
        break;
      }
    }
  }

  /**
   * The Figma frame was drawn with a longer lens whose look point sits right of centre. Reproduce it with a view
   * offset (zoom + shift, no rotation) scaled to the canvas; on portrait screens the train sits low, under the CTA.
   */
  private applyLens() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.lens <= 0) {
      if (this.camera.view?.enabled) this.camera.clearViewOffset();
      return;
    }
    const m = Math.min(w / FIGMA_FRAME.w, h / FIGMA_FRAME.h);
    const f = h / 2 / Math.tan(MathUtils.degToRad(this.camera.fov) / 2);
    const zoom = MathUtils.lerp(1, (FIGMA_FRAME.focal * m) / f, this.lens);
    const tx = w / 2 + (FIGMA_FRAME.lookX - FIGMA_FRAME.w / 2) * m * this.lens;
    const ty = w / h >= 1.2 ? h / 2 + (FIGMA_FRAME.lookY - FIGMA_FRAME.h / 2) * m * this.lens : MathUtils.lerp(h / 2, h * 0.72, this.lens);
    this.camera.setViewOffset(w, h, w / 2 - tx / zoom, h / 2 - ty / zoom, w / zoom, h / zoom);
  }

  private finish(mode: Mode) {
    this.run?.resolve?.();
    this.run = null;
    this.mode = mode;
  }

  private stepDoors(dt: number) {
    const bd = this.train.boarding;
    bd.open += (bd.targetOpen - bd.open) * Math.min(1, dt * 8.5);
    bd.leaf.position.z = -bd.open * 1.06;
    for (const d of this.train.doors) {
      const target = this.mode === 'interior' && this.hoverDoor === d.targetCar ? Math.max(d.targetOpen, 0.14) : d.targetOpen;
      d.open += (target - d.open) * Math.min(1, dt * 9.5);
      const x = 0.28 + d.open * 0.58;
      d.left.position.x = -x;
      d.right.position.x = x;
      d.seam.color.lerpColors(CYAN, EMERALD, d.open);
      d.seam.emissive.copy(d.seam.color);
      d.seam.emissiveIntensity = 1.15 + d.open * 0.95;
    }
  }

  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep the 16:10 horizontal field of view on narrow screens so the train still fits (capped at 80°).
    const hfov = 2 * Math.atan(Math.tan(MathUtils.degToRad(23)) * 1.6);
    this.camera.fov = aspect < 1.6 ? Math.min(80, MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / aspect))) : 46;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 768 ? 1.5 : 2));
    this.renderer.setSize(w, h, false);
  };

  private onPointerMove = (e: PointerEvent) => {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    const overUi = e.target instanceof Element && !!e.target.closest(UI_SELECTOR);
    if (this.mode === 'front') {
      this.hoverTrain = !overUi && this.hits(this.train.clickable);
      this.setPointerCursor(this.hoverTrain);
    } else if (this.mode === 'interior') {
      const door = this.train.doors[this.car];
      this.hoverDoor = !overUi && door && this.hits([...door.left.children, ...door.right.children]) ? door.targetCar : null;
      this.setPointerCursor(this.hoverDoor !== null);
    }
  };

  private onClick = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest(UI_SELECTOR)) return;
    if (this.mode === 'front' && this.hoverTrain) this.onTrainClick?.();
    else if (this.mode === 'interior' && this.hoverDoor !== null) this.onDoorClick?.(this.hoverDoor);
  };

  private hits(objects: Object3D[]) {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObjects(objects, false).length > 0;
  }

  private setPointerCursor(on: boolean) {
    this.canvas.ownerDocument.body.style.cursor = on ? 'pointer' : '';
  }
}

const PALE = new Color(0xf1f5ff);
const CYAN = new Color(0x38bdf8);
const EMERALD = new Color(0x34d399);
