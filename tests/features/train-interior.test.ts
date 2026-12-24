import { Mesh } from 'three';
import { CAR_CENTERS_Z } from '../../src/features/world/constants';
import { buildTrain } from '../../src/features/world/train';

// The interiors are generated geometry too; the camera glides down the middle of them.
describe('cabin interiors', () => {
  const train = buildTrain(['About Me', 'Education', 'Skills', 'Projects', 'Certifications & Awards', 'Contact Me', 'Peer Reviews']);
  const cars = CAR_CENTERS_Z.map((z) => train.cabins.find((o) => o.userData.z === z)!);
  const parts = (car: (typeof cars)[number]) => car.children.filter((o): o is Mesh => o instanceof Mesh);

  it('knows where each of the seven cars stands, with a sliding door between neighbours', () => {
    expect(cars.every(Boolean)).toBe(true);
    expect(train.doors.map((d) => d.targetCar)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(train.cabins.every((o) => Number.isFinite(o.userData.z))).toBe(true);
  });

  it('keeps the furniture out of the aisle, so the camera never passes through it', () => {
    for (const part of parts(cars[0]!)) {
      const pos = part.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))).toBe(true);
        if (['fabric', 'shell', 'pillow', 'wood', 'warm'].includes(part.name)) expect(Math.abs(pos.getX(i))).toBeGreaterThan(0.7);
      }
    }
  });

  it('draws a whole car in a few calls by sharing merged geometry', () => {
    expect(parts(cars[0]!).length).toBeLessThan(25);
    expect(parts(cars[3]!).map((m) => m.geometry)).toEqual(parts(cars[0]!).map((m) => m.geometry));
  });
});
