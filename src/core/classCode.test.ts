import { classSeed, makeClassCode, normalizeCode } from './classCode';
import { storyOrder } from './daily';
import { seededRandom } from './shuffle';

describe('class codes', () => {
  it('normalises what pupils type', () => {
    expect(normalizeCode(' ab-c 12 ')).toBe('ABC12');
    expect(normalizeCode('abc')).toBeNull();
    expect(normalizeCode('ABCDEFGHI')).toBeNull();
    expect(normalizeCode('🙂🙂🙂🙂')).toBeNull();
  });

  it('makes readable codes without look-alike characters', () => {
    const code = makeClassCode(seededRandom(3));
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{5}$/);
    expect(makeClassCode(seededRandom(3))).toBe(code);
  });

  it('gives every pupil with the same code the same round order', () => {
    const a = storyOrder(6, classSeed('ABC12'));
    expect(storyOrder(6, classSeed('ABC12'))).toEqual(a);
    expect([...a].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(classSeed('ABC12')).not.toBe(classSeed('ABC13'));
  });
});
