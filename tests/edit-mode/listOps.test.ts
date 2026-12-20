import { duplicate, move, newId, remove, replace } from '../../src/edit-mode/listOps';

const list = [{ id: 'a', v: 1 }, { id: 'b', v: 2 }, { id: 'c', v: 3 }];

describe('listOps', () => {
  it('moves up and down, and ignores moves past either end', () => {
    expect(move(list, 1, -1).map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(move(list, 1, 1).map((x) => x.id)).toEqual(['a', 'c', 'b']);
    expect(move(list, 0, -1)).toEqual(list);
    expect(move(list, 2, 1)).toEqual(list);
  });

  it('duplicates right after the original with a new id and a deep copy', () => {
    const nested = [{ id: 'p', tags: ['x'] }];
    const out = duplicate(nested, 0, 'proj');
    expect(out).toHaveLength(2);
    expect(out[1]!.id).not.toBe('p');
    expect(out[1]!.id).toMatch(/^proj-/);
    out[1]!.tags.push('y');
    expect(nested[0]!.tags).toEqual(['x']);
  });

  it('removes and replaces without mutating', () => {
    expect(remove(list, 1).map((x) => x.id)).toEqual(['a', 'c']);
    expect(replace(list, 0, { id: 'a', v: 9 })[0]!.v).toBe(9);
    expect(list[0]!.v).toBe(1);
  });

  it('never reuses a taken id', () => {
    for (let i = 0; i < 50; i++) expect(list.some((x) => x.id === newId('x', list))).toBe(false);
  });
});
