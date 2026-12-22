import { describe, expect, it } from 'vitest';
import {
  ELEMENTS, STAGES, chargeOnSymbol, chargeText, check, elementFor, isRadioactive, levels, solve, type Counts, type Target,
} from '../src/chem.ts';
import { ALL_FORMS } from '../src/progress.ts';

const T = (z: number, a: number, charge = 0): Target => ({ z, a, charge });
const c = (p: number, n: number, e: number): Counts => ({ p, n, e });

describe('elements', () => {
  it('lists the first twenty in order', () => {
    expect(ELEMENTS.map((e) => e.symbol).join(' ')).toBe('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca');
    ELEMENTS.forEach((e, i) => expect(e.z).toBe(i + 1));
  });
});

describe('counts', () => {
  it('matches the worked examples in the Ions lesson', () => {
    expect(solve(T(12, 24, 2))).toEqual(c(12, 12, 10));
    expect(solve(T(16, 32, -2))).toEqual(c(16, 16, 18));
    expect(solve(T(13, 27, 3))).toEqual(c(13, 14, 10));
  });
  it('writes charges number first, and leaves out the 1 on a symbol', () => {
    expect([1, 2, -1, -3, 0].map(chargeText)).toEqual(['1+', '2+', '1−', '3−', '']);
    expect([1, 2, -1, -3, 0].map(chargeOnSymbol)).toEqual(['+', '2+', '−', '3−', '']);
  });
  it('fills energy levels 2, 8, 8, 2', () => {
    expect(levels(20)).toEqual([2, 8, 8, 2]);
    expect(levels(10)).toEqual([2, 8]);
    expect(levels(0)).toEqual([]);
  });
});

describe('targets', () => {
  // Real nuclides, typed out separately from the stage data: stable ones, then the two radioactive ones.
  const STABLE = 'H-1 H-2 He-3 He-4 Li-6 Li-7 Be-9 B-10 B-11 C-12 C-13 N-14 N-15 O-16 O-17 O-18 F-19 Ne-20 Ne-21 Ne-22 Na-23 Mg-24 Mg-25 Mg-26 Al-27 Si-28 Si-29 Si-30 P-31 S-32 S-33 S-34 S-36 Cl-35 Cl-37 Ar-36 Ar-38 Ar-40 K-39 K-41 Ca-40 Ca-42 Ca-43 Ca-44'.split(' ');
  const ION: Record<string, number> = { Li: 1, Na: 1, K: 1, Be: 2, Mg: 2, Ca: 2, Al: 3, N: -3, P: -3, O: -2, S: -2, F: -1, Cl: -1 };
  it('are all real nuclides, with the right radioactive label', () => {
    for (const t of ALL_FORMS) {
      const id = `${elementFor(t.z)!.symbol}-${t.a}`;
      expect(isRadioactive(t) ? ['H-3', 'C-14'] : STABLE, id).toContain(id);
    }
  });
  it('give each ion its usual charge, and every anion a name', () => {
    for (const t of ALL_FORMS.filter((f) => f.charge !== 0)) {
      const e = elementFor(t.z)!;
      expect(t.charge, e.symbol).toBe(ION[e.symbol]);
      if (t.charge < 0) expect(e.anion, e.symbol).toBeDefined();
    }
  });
  it('uses ions in the ion stage and neutral atoms in the first two', () => {
    const all = (i: number): Target[] => STAGES[i]!.pools.flat() as Target[];
    expect(all(0).concat(all(1)).every((t) => t.charge === 0)).toBe(true);
    expect(all(2).every((t) => t.charge !== 0)).toBe(true);
  });
});

describe('check', () => {
  const mistake = (t: Target, have: Counts): unknown => check(t, have).mistake;
  it('accepts only the exact counts', () => {
    for (const t of ALL_FORMS) {
      const need = solve(t);
      expect(check(t, need)).toEqual({ ok: true, wrong: [] });
      for (const k of ['p', 'n', 'e'] as const) expect(check(t, { ...need, [k]: need[k] + 1 })).toMatchObject({ ok: false, wrong: [k] });
    }
  });
  it('names the mistake a student most likely made', () => {
    expect(mistake(T(11, 23, 1), c(12, 12, 11))).toBe('protonsForCharge');
    expect(mistake(T(9, 19, -1), c(8, 10, 9))).toBe('protonsForCharge');
    expect(mistake(T(6, 12), c(7, 6, 6))).toBe('protons');
    expect(mistake(T(6, 14), c(6, 14, 6))).toBe('neutronsMass');
    expect(mistake(T(6, 14), c(6, 6, 6))).toBe('neutronsAverage');
    expect(mistake(T(6, 12), c(6, 5, 6))).toBe('neutrons');
    expect(mistake(T(12, 24, 2), c(12, 12, 12))).toBe('leftNeutral');
    expect(mistake(T(12, 24, 2), c(12, 12, 14))).toBe('signReversed');
    expect(mistake(T(16, 32, -2), c(16, 16, 14))).toBe('signReversed');
    expect(mistake(T(12, 24, 2), c(12, 12, 11))).toBe('electrons');
    expect(mistake(T(6, 12), c(6, 6, 4))).toBe('electrons');
  });
});
