// Exterior wind streaks + drifting particles around the train in the white studio (space.ts has the view from inside).
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial } from 'three';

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
