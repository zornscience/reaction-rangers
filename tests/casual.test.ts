import { describe, expect, it } from 'vitest';
import { ALL_STAGES, Battle, classPlan, stagesOf, worldOf } from '../src/battle.ts';
import { CASUAL } from '../src/casualStrings.ts';
import { CLOSET, isEarned, missedStages, nextGoal, skillOf, tally } from '../src/closet.ts';
import { ALL_FACTS, factFor } from '../src/facts.ts';
import { ALL_FORMS, Progress, emptySave, parseSave, type Save } from '../src/progress.ts';
import { formId } from '../src/chem.ts';
import { question } from '../src/quick.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import {
  BUILDS, DAILY_ROUNDS, QUICK_ROUNDS, challengeCode, challengeSeed, dailyPlan, fixPlan, poolFor, quickPlan, readChallenge, retry, shareText, skillPlan, stillToCome,
} from '../src/rounds.ts';
import { seeded } from '../src/sim.ts';

const DAY = 20_818;
const played = (...stages: Save['topics']): Save => {
  const save = emptySave();
  for (const w of stages) for (const s of stagesOf(w)) save.played[s] = DAY;
  return save;
};
const flat = (v: unknown, path = ''): [string, string][] =>
  typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));

describe('Quick Play', () => {
  it('mixes short builds and questions, and only from what was played', () => {
    const save = played('atom', 'harbor');
    for (let seed = 1; seed < 60; seed++) {
      const plan = quickPlan(save, [], seed);
      expect(plan).toHaveLength(QUICK_ROUNDS);
      expect(plan.filter((r) => r.kind === 'build')).toHaveLength(3);
      for (const r of plan) {
        expect(['atom', 'harbor']).toContain(worldOf(r.stage));
        if (r.kind === 'build') expect(BUILDS.has(r.stage)).toBe(true);
      }
      for (let i = 1; i < plan.length; i++) if (plan[i]!.kind === 'ask') expect(plan[i]!.stage).not.toBe(plan[i - 1]!.stage);
    }
  });
  it('keeps to the topics picked, and starts a new player on the world of the menu', () => {
    expect(quickPlan(played('atom'), ['forest'], 3).every((r) => worldOf(r.stage) === 'forest')).toBe(true);
    expect(poolFor(emptySave(), [])).toEqual(stagesOf('atom').slice(0, 2));
    expect(poolFor({ ...emptySave(), world: 'spark' }, [])).toEqual(stagesOf('spark').slice(0, 2));
  });
  it('fixes at least three rounds, and practices one skill with four', () => {
    expect(fixPlan(['ions'], 5).map((r) => r.stage)).toEqual(['ions', 'ions', 'ions']);
    expect(fixPlan(['ions', 'poly', 'ions', 'burn', 'units'], 5)).toHaveLength(4);
    expect(skillPlan('poly', 1).map((r) => r.kind)).toEqual(['ask', 'build', 'ask', 'ask']);
    expect(skillPlan('gramsMoles', 1).every((r) => r.kind === 'ask' && r.stage === 'gramsMoles')).toBe(true);
    const back = retry(quickPlan(played('atom'), [], 1)[0]!);
    expect([back.kind, back.again]).toEqual(['ask', true]);
  });
  it('never brings a question back that the next round is about to ask', () => {
    for (let seed = 1; seed < 80; seed++) {
      const asks = quickPlan(played('atom'), [], seed).filter((r) => r.kind === 'ask');
      const avoid = stillToCome(asks.slice(1), 'en', new Set([question(asks[0]!.stage, 'en', seeded(asks[0]!.seed)).id]));
      const back = question(retry(asks[0]!).stage, 'en', seeded(retry(asks[0]!).seed), avoid);
      const next = question(asks[1]!.stage, 'en', seeded(asks[1]!.seed), new Set([question(asks[0]!.stage, 'en', seeded(asks[0]!.seed)).id]));
      expect(back.id).not.toBe(next.id);
    }
  });
});

describe('the Daily Reaction', () => {
  it('is the same for everybody on one day, from five worlds, and changes the next day', () => {
    const seen = new Set<string>();
    for (let day = DAY; day < DAY + 90; day++) {
      const plan = dailyPlan(day);
      expect(plan).toEqual(dailyPlan(day));
      expect(plan).toHaveLength(DAILY_ROUNDS);
      expect(new Set(plan.map((r) => worldOf(r.stage))).size).toBe(5);
      for (const r of plan) if (r.kind === 'build') expect(BUILDS.has(r.stage)).toBe(true);
      seen.add(JSON.stringify(plan));
    }
    expect(seen.size).toBe(90);
  });
  it('asks the same questions in English and in Spanish', () => {
    for (const stage of ALL_STAGES) {
      for (let seed = 1; seed < 80; seed++) {
        const [en, es] = [question(stage, 'en', seeded(seed)), question(stage, 'es', seeded(seed))];
        expect([es.id, es.right, es.options.length], `${stage} ${seed}`).toEqual([en.id, en.right, en.options.length]);
      }
    }
  });
  it('shares a result that gives nothing away', () => {
    expect(shareText('Reaction Rangers', 'Dec 31', 'ggygg')).toBe('Reaction Rangers, Dec 31: 🟩🟩🟨🟩🟩');
  });
});

describe('challenge codes', () => {
  const make = (seed: number) => ({ seed, rounds: quickPlan(played('atom', 'ridge', 'forest'), [], seed), right: 6, run: 4 });
  it('bring back the same rounds and the score, from a code or a link', () => {
    const rng = seeded(8);
    for (let i = 0; i < 50; i++) {
      const dare = make(challengeSeed(rng));
      const code = challengeCode(dare);
      expect(readChallenge(code)).toEqual(dare);
      expect(readChallenge(`https://example.org/game/?c=${code}`)).toEqual(dare);
      expect(readChallenge(` ${code.toUpperCase()} `)).toEqual(dare);
    }
  });
  it('hold only the rounds and the score', () => {
    expect(challengeCode(make(12345))).toMatch(/^q[0-9a-z]{24}$/);
  });
  it('refuse a code with a wrong character, and anything else', () => {
    const code = challengeCode(make(777));
    let caught = 0;
    for (let i = 1; i < code.length; i++) if (!readChallenge(code.slice(0, i) + (code[i] === 'a' ? 'b' : 'a') + code.slice(i + 1))) caught += 1;
    expect(caught).toBeGreaterThanOrEqual(code.length - 3);
    for (const bad of ['', 'q', 'hello', '3ANA-NANA-NANA', '<script>', 'q'.repeat(30), `${code}0`]) expect(readChallenge(bad), bad).toBeNull();
  });
});

describe('the class battle', () => {
  it('keeps to the topics, never runs out of hearts and brings misses back', () => {
    const plan = classPlan(['atom', 'harbor'], seeded(3));
    expect(plan.every((s) => ['atom', 'harbor'].includes(worldOf(s)))).toBe(true);
    const b = new Battle('class', plan);
    for (let i = 0; i < 6; i++) b.miss();
    expect([b.lost, b.hearts]).toEqual([false, null]);
    for (let i = 0; i < b.needed; i++) b.hit();
    expect(b.won).toBe(true);
  });
});

describe('skills, the closet and the next goal', () => {
  it('goes from new to shaky to solid, and back after mistakes or a long time', () => {
    const save = emptySave();
    expect(skillOf(save, 'ions', DAY)).toBe('new');
    save.played.ions = DAY;
    expect(skillOf(save, 'ions', DAY)).toBe('shaky');
    save.rights.ions = 4;
    expect(skillOf(save, 'ions', DAY)).toBe('solid');
    expect(skillOf(save, 'ions', DAY + 30)).toBe('shaky');
    save.misses.ions = 3;
    expect(skillOf(save, 'ions', DAY)).toBe('shaky');
    save.misses.poly = 5;
    expect(missedStages(save)).toEqual(['poly', 'ions']);
  });
  it('announces an item once, and only what was earned can be worn', () => {
    const p = new Progress(null);
    p.data.rights.neutral = 10;
    expect(p.newItems().map((i) => i.id)).toEqual(['red']);
    expect(p.newItems()).toEqual([]);
    p.dress('bandana', 'red');
    expect(parseSave(JSON.stringify(p.data)).wear).toEqual({ bandana: 'red' });
    expect(parseSave(JSON.stringify({ ...p.data, rights: {} })).wear).toEqual({});
    p.dress('bandana', 'red');
    expect(p.data.wear).toEqual({});
  });
  it('drops what makes no sense from a save', () => {
    const save = parseSave(JSON.stringify({ rights: { ions: -3, nope: 4 }, topics: ['atom', 'x'], daily: { day: 9e9, marks: 'zz' }, partner: { skin: 99, hair: 2, on: 'x' }, quicks: 'a' }));
    expect([save.rights, save.topics, save.daily, save.quicks]).toEqual([{}, ['atom'], { day: 0, marks: '' }, 0]);
    expect([save.partner.skin, save.partner.hair]).toEqual([emptySave().partner.skin, 2]);
  });
  it('always has a next goal that is not done yet', () => {
    const save = emptySave();
    expect(nextGoal(save)).toBeTruthy();
    for (const w of WORLDS) {
      save.bosses[w] = 3;
      for (const s of stagesOf(w)) [save.stars[s], save.rights[s]] = [3, 50];
    }
    Object.assign(save, { quicks: 99, dailies: 99, xp: 40_000 });
    save.gold = ALL_FORMS.map((t) => `atom/${formId(t)}`);
    expect(CLOSET.every((i) => isEarned(save, i))).toBe(true);
    expect(nextGoal(save).kind).toBe('level');
    expect(tally(save, 'bosses')).toBe(9);
  });
});

describe('words and facts', () => {
  const [en, es] = [new Map(flat(CASUAL.en)), new Map(flat(CASUAL.es))];
  it('has the same lines and blanks in both languages', () => {
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
  });
  it('follows the Style Kit', () => {
    const facts = ALL_FACTS.flat();
    for (const line of [...en.values(), ...es.values(), ...facts]) expect(line).not.toMatch(/—|\bión\b|\busted\b|undefined/i);
    for (const [e, s] of ALL_FACTS) {
      expect(e).not.toBe(s);
      expect(Math.max(e.length, s.length), e).toBeLessThanOrEqual(150);
    }
  });
  it('has a fact for every card of the worlds that collect substances', () => {
    for (const w of ['heights', 'harbor', 'forest'] as const) for (const id of REGISTRY[w].finds) for (const lang of ['en', 'es'] as const) expect(factFor(w, id, lang), `${w}/${id}`).toBeTruthy();
    for (const t of ALL_FORMS) expect(factFor('atom', formId(t), 'en'), formId(t)).toBeTruthy();
    for (const w of ['ridge', 'mines', 'solutions'] as const) for (const id of REGISTRY[w].finds) expect(factFor(w, id, 'es'), `${w}/${id}`).toBeTruthy();
  });
});
