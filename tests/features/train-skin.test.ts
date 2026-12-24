import { Box3, Mesh } from 'three';
import { BOARDING_DOOR_WORLD_Z } from '../../src/features/world/constants';
import { SKIN_HALF_WIDTH } from '../../src/features/world/skin';
import { buildTrain } from '../../src/features/world/train';

// The Figma shell is generated geometry; jsdom can build the buffers (no WebGL needed).
describe('Figma train shell', () => {
  const train = buildTrain(['About Me', 'Education', 'Skills', 'Projects', 'Certifications & Awards', 'Contact Me', 'Peer Reviews']);
  train.group.updateMatrixWorld(true);

  it('has seven car shells and six gangways, every vertex finite', () => {
    expect(train.skin).toHaveLength(13);
    for (const part of train.skin)
      part.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.array.length; i++) expect(Number.isFinite(pos.array[i])).toBe(true);
      });
  });

  it('wraps the cabins and puts the nose well ahead of the boarding door', () => {
    const box = new Box3();
    for (const part of train.skin) box.expandByObject(part);
    expect(box.max.x).toBeGreaterThan(SKIN_HALF_WIDTH); // ink outline sits outside the flank
    expect(box.max.x).toBeLessThan(5.5); // the hover shadow plane is the widest part
    expect(box.max.z).toBeGreaterThan(BOARDING_DOOR_WORLD_Z + 15); // car 01 is ~21 long, door at its back
  });
});
