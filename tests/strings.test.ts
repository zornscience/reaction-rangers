import { describe, expect, it } from 'vitest';
import { elementFor, type Target } from '../src/chem.ts';
import { FONT_CHARS } from '../src/font.ts';
import { STRINGS, formName, recipe, tooMany } from '../src/strings.ts';

function flat(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]];
  return Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
}
const T = (z: number, a: number, charge = 0): Target => ({ z, a, charge });

describe('strings', () => {
  const en = new Map(flat(STRINGS.en));
  const es = new Map(flat(STRINGS.es));
  it('has the same lines and the same blanks in both languages', () => {
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
  });
  it('follows the Style Kit: no em dashes, ion without an accent, tú', () => {
    const said = [...en.values(), ...es.values()];
    for (const lang of ['en', 'es'] as const)
      for (const k of ['p', 'n', 'e'] as const)
        for (const t of [T(6, 14), T(12, 24, 2), T(16, 32, -2)])
          for (const again of [true, false]) said.push(...tooMany(t, { p: t.z + 1, n: t.a, e: t.z + 3 }, k, lang, again));
    for (const line of said) {
      expect(line).not.toMatch(/—|Zorn Science|\bión\b|\busted\b/i);
       expect(line).not.toMatch(/undefined|NaN/);
    }
  });
  it('can draw every pop-up in the pixel font', () => {
    for (const lang of ['en', 'es'] as const)
      for (const key of ['lockedPop', 'lockedPopN', 'lostE'] as const)
        for (const ch of STRINGS[lang][key]) expect(FONT_CHARS, ch).toContain(ch);
  });
});

describe('names and explanations', () => {
  it('names forms in both languages', () => {
    expect([formName(T(6, 14), 'en'), formName(T(6, 14), 'es')]).toEqual(['Carbon-14', 'Carbono-14']);
    expect([formName(T(11, 23, 1), 'en'), formName(T(11, 23, 1), 'es')]).toEqual(['Sodium ion', 'Ion de sodio']);
    expect([formName(T(17, 35, -1), 'en'), formName(T(17, 35, -1), 'es')]).toEqual(['Chloride ion', 'Ion cloruro']);
    expect(recipe({ p: 1, n: 0, e: 1 }, 'es')).toBe('1 protón, 0 neutrones, 1 electrón');
  });
  it('gives the setup first and works it out on a second miss', () => {
    const have = { p: 16, n: 16, e: 19 };
    expect(tooMany(T(16, 32, -2), have, 'e', 'en', false).join(' ')).toContain('2 more electrons than protons: 16 + 2.');
    expect(tooMany(T(16, 32, -2), have, 'e', 'en', true).join(' ')).toContain('16 + 2 = 18.');
    expect(tooMany(T(12, 24, 2), { p: 12, n: 12, e: 13 }, 'e', 'es', true).join(' ')).toContain('2 electrones menos que protones: 12 − 2 = 10.');
    expect(tooMany(T(11, 23), { p: 12, n: 0, e: 0 }, 'p', 'en', false)[0]).toContain('12 protons make magnesium. Sodium has 11');
    // Play can stop with the rest of the atom unbuilt, so a hint only speaks about the particle that went over.
    expect(tooMany(T(6, 14), { p: 0, n: 9, e: 0 }, 'n', 'en', false)[1]).toBe('Neutrons = mass number − atomic number = 14 − 6.');
    expect(tooMany(T(6, 14), { p: 0, n: 9, e: 0 }, 'n', 'en', true)[1]).toContain('14 − 6 = 8.');
    expect(elementFor(12)!.name.es).toBe('magnesio');
  });
});
