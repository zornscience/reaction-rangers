import { describe, expect, it } from 'vitest';
import { assignedCode, assignedPlan, readAssigned } from '../src/assigned.ts';
import { ALL_STAGES } from '../src/battle.ts';
import { shuffle } from '../src/ionic.ts';
import type { AnyStageId } from '../src/registry.ts';
import { BUILDS, QUICK_ROUNDS, challengeCode, mix, readChallenge } from '../src/rounds.ts';
import { seeded } from '../src/sim.ts';
import { SKILL_NOTES, TEACHER } from '../src/teacherStrings.ts';

const some = (n: number, seed: number): AnyStageId[] => {
  const picked = shuffle([...ALL_STAGES], seeded(seed)).slice(0, n);
  return ALL_STAGES.filter((s) => picked.includes(s));
};

describe('practice links', () => {
  it('bring back the same skills, from a code or a link, in any order picked', () => {
    for (let n = 1; n <= ALL_STAGES.length; n++) {
      const set = some(n, n);
      const code = assignedCode([...set].reverse());
      expect(code).toMatch(/^t[0-9a-z]{9}$/);
      expect(readAssigned(code)).toEqual(set);
      expect(readAssigned(` ${code.toUpperCase()} `)).toEqual(set);
      expect(readAssigned(`https://example.org/game/?set=${code}&lang=es`)).toEqual(set);
    }
  });
  it('keep opening the skills they were made with', () => {
    // Links already handed to a class. If this fails, the order of stages changed and the code needs a new version letter.
    expect([assignedCode(['neutral']), assignedCode(['poly', 'molarMass']), assignedCode(ALL_STAGES)]).toMatchInlineSnapshot(`
      [
        "t000000111",
        "t009zm68da",
        "tvkhsvlrp8",
      ]
    `);
  });
  it('refuse nothing picked, a changed character and a friend’s challenge', () => {
    const code = assignedCode(['ions', 'poly', 'energyHill']);
    for (let i = 0; i < code.length; i++) {
      for (const c of '0123456789abcdefghijklmnopqrstuvwxyz') if (c !== code[i]) expect(readAssigned(code.slice(0, i) + c + code.slice(i + 1)), `${i} ${c}`).toBeNull();
      if (code[i + 1] && code[i] !== code[i + 1]) expect(readAssigned(code.slice(0, i) + code[i + 1]! + code[i]! + code.slice(i + 2)), `swap ${i}`).toBeNull();
    }
    for (const bad of ['', 't', assignedCode([]), code.slice(0, -1), `${code}0`, 'tzzzzzzzzz', '?set=']) expect(readAssigned(bad), bad).toBeNull();
    const dare = challengeCode({ seed: 5, rounds: [{ stage: 'ions', kind: 'ask', seed: mix(5, 0) }], right: 1, run: 1 });
    expect([readAssigned(dare), readChallenge(code)]).toEqual([null, null]);
  });
});

describe('the rounds of a practice link', () => {
  it('stay on the picked skills, cover up to eight in one run and never build what has no short build', () => {
    for (let seed = 1; seed < 300; seed++) {
      const set = some(1 + (seed % 12), seed);
      const plan = assignedPlan(set, { [set[0]!]: 5 }, seed);
      expect(plan).toHaveLength(QUICK_ROUNDS);
      const seen = new Set(plan.map((r) => r.stage));
      for (const r of plan) {
        expect(set).toContain(r.stage);
        if (r.kind === 'build') expect(BUILDS.has(r.stage)).toBe(true);
      }
      expect(seen.size, set.join()).toBe(Math.min(set.length, QUICK_ROUNDS));
      if (set.length > 1) for (let i = 1; i < plan.length; i++) expect(plan[i]!.stage).not.toBe(plan[i - 1]!.stage);
    }
  });
  it('mix three builds and five questions when every skill has a build', () => {
    const plan = assignedPlan(['ions', 'poly', 'lewis'], {}, 4);
    expect(plan.map((r) => r.kind)).toEqual(['build', 'ask', 'ask', 'build', 'ask', 'ask', 'build', 'ask']);
    expect(assignedPlan(['energyHill'], {}, 4).every((r) => r.kind === 'ask' && r.stage === 'energyHill')).toBe(true);
  });
  it('get through a long list in as few runs as it takes', () => {
    const dealt = new Map<AnyStageId, number>();
    for (let run = 0; run < 5; run++) for (const r of assignedPlan(ALL_STAGES, {}, run + 1, dealt)) dealt.set(r.stage, (dealt.get(r.stage) ?? 0) + 1);
    expect(dealt.size).toBe(36);
  });
  it('differ from student to student', () => {
    const plans = Array.from({ length: 30 }, (_, i) => JSON.stringify(assignedPlan(['ions', 'poly', 'lewis'], {}, i + 1)));
    expect(new Set(plans).size).toBe(30);
  });
});

describe('the words of the teacher’s page', () => {
  const flat = (v: unknown, path = ''): [string, string][] =>
    typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  const [en, es] = [new Map(flat(TEACHER.en)), new Map(flat(TEACHER.es))];
  it('are the same lines and blanks in both languages, by the Style Kit', () => {
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const line of [...en.values(), ...es.values(), ...flat(SKILL_NOTES).map(([, v]) => v)]) expect(line).not.toMatch(/—|\bión\b|\busted\b|undefined/i);
  });
  it('tell every skill apart', () => {
    for (const lang of ['en', 'es'] as const) expect(new Set(ALL_STAGES.map((s) => SKILL_NOTES[s][lang])).size).toBe(36);
  });
});
