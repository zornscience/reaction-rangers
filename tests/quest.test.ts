import { describe, expect, it } from 'vitest';
import {
  ALL_STAGES, BEAM, BOSS_REPAIRS, Battle, BattleSim, TUNE_UP_AFTER, bossPlan, finalPlan, isRestored, needsTuneUp, restoredWorlds, stagesOf, today, warmupPlan, worldOf,
} from '../src/battle.ts';
import { FONT_CHARS } from '../src/font.ts';
import { ALL_FORMS, Progress, emptySave, parseSave, type Save } from '../src/progress.ts';
import { QUEST } from '../src/questStrings.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import { Attempt } from '../src/run.ts';
import { CODE_BOSSES, CODE_CARDS, SHORT_LENGTH, makeCode, mergeCode, readCode } from '../src/saveCode.ts';
import { PLAYER, seeded, type SimInput } from '../src/sim.ts';
import { SCENES, STORY, bossName, milestones } from '../src/story.ts';

const IDLE: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };
const DAY = 20_000;
/** A save with these worlds restored. */
const withWorlds = (n: number): Save => {
  const save = emptySave();
  for (const w of WORLDS.slice(0, n)) {
    save.bosses[w] = 1;
    for (const s of stagesOf(w)) save.stars[s] = 2;
  }
  return save;
};

describe('which questions come up', () => {
  it('spreads half of a boss over the four stages and puts the rest where the mistakes are', () => {
    const rng = seeded(4);
    let slipped = 0;
    for (let i = 0; i < 200; i++) {
      const plan = bossPlan('harbor', { poly: 6 }, rng);
      expect(plan).toHaveLength(BOSS_REPAIRS);
      expect(new Set(plan)).toEqual(new Set(stagesOf('harbor')));
      slipped += plan.filter((s) => s === 'poly').length;
    }
    expect(slipped / 200).toBeGreaterThan(4.5);
  });
  it('asks two different stages of every world in the final battle', () => {
    const plan = finalPlan({}, seeded(1));
    expect(new Set(plan).size).toBe(18);
    for (const w of WORLDS) expect(plan.filter((s) => worldOf(s) === w)).toHaveLength(2);
  });
  it('warms up with five stages already played, those that need a tune-up first', () => {
    const save = emptySave();
    for (const s of ALL_STAGES.slice(0, 12)) save.played[s] = DAY - 1;
    save.played.isotopes = DAY - TUNE_UP_AFTER;
    save.played.poly = DAY - 60;
    for (let seed = 1; seed < 40; seed++) {
      const plan = warmupPlan(save, seeded(seed), DAY);
      expect(new Set(plan).size).toBe(5);
      expect(plan).toEqual(expect.arrayContaining(['isotopes', 'poly']));
      expect(plan.every((s) => save.played[s] !== undefined)).toBe(true);
    }
    expect([needsTuneUp(save, 'isotopes', DAY), needsTuneUp(save, 'neutral', DAY), needsTuneUp(save, 'burn', DAY)]).toEqual([true, false, false]);
  });
  it('warms up on the chosen world before anything was played, and repeats when little was', () => {
    const save = { ...emptySave(), world: 'spark' as const };
    expect(warmupPlan(save, seeded(2)).every((s) => worldOf(s) === 'spark')).toBe(true);
    save.played.valence = DAY;
    expect(warmupPlan(save, seeded(2), DAY)).toEqual(Array(5).fill('valence'));
  });
});

describe('the score of a battle', () => {
  const plan = (): ReturnType<typeof bossPlan> => ['neutral', 'isotopes', 'ions', 'symbols', 'neutral', 'isotopes', 'ions', 'symbols', 'ions', 'ions'];
  it('is won with ten repairs, and a miss brings the same stage back two turns later', () => {
    const b = new Battle('atom', plan());
    b.miss();
    expect([b.hearts, b.stage]).toEqual([2, 'isotopes']);
    b.hit();
    expect(b.stage).toBe('neutral');
    for (let i = 1; i < 10; i++) {
      expect(b.won).toBe(false);
      b.hit();
    }
    expect([b.won, b.repaired, b.stars, b.queue.length]).toEqual([true, 10, 2, 11]);
  });
  it('brings a miss back even at the very end', () => {
    const b = new Battle('atom', plan());
    for (let i = 0; i < 9; i++) b.hit();
    b.miss();
    expect([b.won, b.stage]).toEqual([false, 'ions']);
    b.hit();
    expect(b.won).toBe(true);
  });
  it('is lost with the third heart, and three right in a row bring one back', () => {
    const b = new Battle('atom', plan());
    b.miss();
    expect([b.hit(), b.hit(), b.hit()].map((r) => r.healed)).toEqual([false, false, true]);
    expect(b.hearts).toBe(3);
    b.miss(); b.miss(); b.miss();
    expect([b.lost, b.won, b.stars]).toEqual([true, false, 1]);
  });
  it('ends a warm-up after five questions, and each miss comes back once', () => {
    const b = new Battle('warmup', plan().slice(0, 5));
    b.hit(); b.miss(); b.hit();
    expect(b.stage).toBe('isotopes'); // two turns after the miss
    b.miss(); // it does not come back a second time
    expect([b.won, b.queue.length]).toEqual([false, 6]);
    b.hit(); b.hit();
    expect([b.won, b.lost, b.hearts, b.missedFirst]).toEqual([true, false, null, 1]);
  });
});

describe('the battle arena', () => {
  const run = (sim: BattleSim, seconds: number, input = IDLE): string[] => {
    for (let i = 0; i < seconds * 60; i++) sim.step(input);
    return sim.events.splice(0).map((e) => e.kind);
  };
  it.each([[480, 270], [300, 230]])('reaches every console in %i x %i', (w, h) => {
    for (const n of [2, 3, 4]) {
      for (let i = 0; i < n; i++) {
        const sim = new BattleSim(0, w, h, seeded(1));
        sim.setAnswers(n);
        expect(sim.consoles[0]!).toBeGreaterThanOrEqual(21);
        expect(sim.consoles[n - 1]!).toBeLessThanOrEqual(w - 21);
        expect(sim.choose(i)).toBe(true);
        for (let t = 0; t < 180 && !sim.beam; t++) sim.step(IDLE);
        expect(sim.beam?.console).toBe(i);
        expect(run(sim, BEAM + 0.1)).toEqual(['fire', 'land']);
      }
    }
  });
  it('waits for the first press, and lets him walk and fire by hand', () => {
    const sim = new BattleSim(1, 480, 270, seeded(1));
    sim.setAnswers(4);
    expect([run(sim, 3), sim.ticks]).toEqual([[], 0]);
    run(sim, 0.8, { ...IDLE, dir: -1 });
    const { near } = sim;
    expect(near).toBe(0);
    sim.step({ ...IDLE, jumpPressed: true });
    expect(sim.beam?.console).toBe(near);
  });
  it('a spark stuns for a moment and changes nothing else', () => {
    const sim = new BattleSim(0, 480, 270, seeded(1));
    sim.setAnswers(4);
    sim.started = true;
    sim.sparks.push({ id: 1, x: sim.x + PLAYER.w / 2, y: sim.floorY - PLAYER.h - 6 });
    expect(run(sim, 0.1)).toEqual(['spark']);
    expect(sim.hurt).toBeGreaterThan(0);
    run(sim, 1);
    expect([sim.hurt, sim.aim]).toEqual([0, null]);
  });
});

describe('stars and restored worlds', () => {
  it('gives stars for accuracy only', () => {
    const stars = (missed: number): number => {
      const a = new Attempt({}, [1, 2, 3, 4, 5]);
      for (let i = 0; i < 5; i++) {
        if (i < missed) a.miss();
        a.hit(1);
        if (i < 4) a.next();
      }
      return a.stars;
    };
    expect([0, 1, 2].map(stars)).toEqual([3, 2, 1]);
  });
  it('restores a world with a star on every stage and its machine repaired', () => {
    const save = withWorlds(3);
    expect(restoredWorlds(save)).toEqual(['atom', 'heights', 'harbor']);
    delete save.stars.poly;
    expect(isRestored(save, 'harbor')).toBe(false);
    delete save.bosses.atom;
    expect(restoredWorlds(save)).toEqual(['heights']);
  });
  it('remembers mistakes, and forgets them after right answers', () => {
    const p = new Progress(null);
    p.slip('poly', 3);
    p.forgive('poly', 1);
    expect(p.data.misses.poly).toBe(2);
    p.finish('poly', { ticks: 9, splits: [1, 2, 3, 4, 9], score: 900 }, true, 3);
    p.forgive('poly', 1);
    expect(p.data.misses).toEqual({});
  });
});

describe('saves from before this version', () => {
  const old = {
    xp: 640, forms: ['6-14-0'], found: { harbor: ['Na:Cl'] }, bestStreak: 5, coat: 'sky', goggles: 'cyan', lang: 'es', sound: true, slow: false, world: 'harbor', seen: ['harbor'],
    best: { neutral: { ticks: 4000, splits: [1, 2, 3, 4, 4000], score: 900 }, equal: { ticks: 4000, splits: [1, 2, 3, 4, 4000], score: 790 }, ratio: { ticks: 4000, splits: [1, 2, 3, 4, 4000], score: 700 } },
  };
  it('keep everything, and best runs become stars', () => {
    const save = parseSave(JSON.stringify(old), DAY);
    expect(save).toMatchObject({ ...old, seen: ['atom', 'harbor'] });
    expect(save.stars).toEqual({ neutral: 3, equal: 2, ratio: 1 });
    expect(save.played).toEqual({ neutral: DAY, equal: DAY, ratio: DAY });
    expect(save.scenes).toEqual(['opening']);
  });
  it('load the first version, from before Reaction Ridge', () => {
    const save = parseSave(JSON.stringify({ xp: 120, forms: ['1-1-0'], compounds: ['Na:Cl'], harborSeen: true, best: {}, bestStreak: 2 }));
    expect([save.xp, save.found.harbor, save.seen]).toEqual([120, ['Na:Cl'], ['atom', 'harbor']]);
  });
  it('drop nonsense in the new parts', () => {
    const save = parseSave(JSON.stringify({ stars: { neutral: 9, nope: 2, ions: -1, symbols: 'x' }, bosses: { atom: 2, zzz: 3 }, played: { neutral: 9e9 }, misses: [], scenes: ['two', 'two', 7] }), DAY);
    expect(save).toMatchObject({ stars: { neutral: 3 }, bosses: { atom: 2 }, played: { neutral: DAY }, misses: {}, scenes: ['two'] });
    expect(Object.keys(save.stars)).toEqual(['neutral']);
  });
});

describe('save codes', () => {
  const rich = (): Save => {
    const save = withWorlds(4);
    Object.assign(save, { xp: 5210, bestStreak: 17, coat: 'gold', goggles: 'lime' });
    save.stars.neutral = 3;
    save.bosses.final = 2;
    save.forms = ['6-14-0', '11-23-1'];
    save.found.harbor = REGISTRY.harbor.finds.slice(3, 9);
    save.found.volcano = REGISTRY.volcano.finds.slice(-2);
    return save;
  };
  it('are 28 letters and numbers, and come back the same', () => {
    const code = makeCode(rich());
    expect(code.replace(/-/g, '')).toHaveLength(SHORT_LENGTH);
    expect(readCode(code)).toEqual({ stars: rich().stars, bosses: rich().bosses, xp: 5210, bestStreak: 17, coat: 'gold', goggles: 'lime', cards: [], gold: [] });
  });
  it('can carry every card in the longer code', () => {
    const p = new Progress(null);
    mergeCode(p, readCode(makeCode(rich(), true))!);
    expect(p.data.forms.sort()).toEqual(rich().forms.sort());
    expect(p.data.found).toMatchObject({ harbor: rich().found.harbor, volcano: rich().found.volcano });
  });
  it('say which cards are gold in the longer code, and still read long codes from before that', () => {
    const save = rich();
    const before = makeCode(save, true); // no gold card, so this is the older format
    save.gold = [`harbor/${save.found.harbor![0]}`, 'atom/6-14-0'];
    const code = makeCode(save, true);
    const load = (text: string): string[] => {
      const p = new Progress(null);
      mergeCode(p, readCode(text)!);
      return p.data.gold.sort();
    };
    expect(load(code)).toEqual([...save.gold].sort());
    expect(load(before)).toEqual([]);
    expect(load(makeCode(save))).toEqual([]);
    expect(readCode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0'))).toBeNull();
  });
  it('forgive how they are typed: spaces, small letters, I and L for 1, O for 0', () => {
    const code = makeCode(rich());
    const sloppy = code.replace(/-/g, ' ').toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l');
    expect(readCode(` ${sloppy}\n`)).toEqual(readCode(code));
  });
  it('catch every single wrong letter and every swap of neighbors', () => {
    const code = makeCode(rich()).replace(/-/g, '');
    for (let i = 0; i < code.length; i++) {
      for (const c of '0123456789ABCDEFGHJKMNPQRSTVWXYZ') if (c !== code[i]) expect(readCode(code.slice(0, i) + c + code.slice(i + 1)), `${i}${c}`).toBeNull();
      if (code[i + 1] && code[i] !== code[i + 1]) expect(readCode(code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2))).toBeNull();
    }
    for (const bad of ['', 'hello', code.slice(1), `${code}0`, '0'.repeat(28), 'U'.repeat(28), '<b>']) expect(readCode(bad), bad).toBeNull();
  });
  it('keep the better result of each kind, and never touch times', () => {
    const p = new Progress(null);
    p.finish('neutral', { ticks: 100, splits: [1, 2, 3, 4, 100], score: 700 }, true, 1);
    p.finish('burn', { ticks: 100, splits: [1, 2, 3, 4, 100], score: 900 }, true, 3);
    p.addXp(9000);
    p.data.coat = 'sky';
    mergeCode(p, readCode(makeCode(rich()))!, DAY);
    expect([p.data.stars.neutral, p.data.stars.burn, p.data.xp, p.data.coat, p.data.best.neutral!.ticks]).toEqual([3, 3, 9000, 'sky', 100]);
    expect(p.data.played.isotopes).toBe(DAY);
  });
  it('have a fixed order, so codes already written down keep working', () => {
    // A change here means old codes would be misread: give the new layout a new version number instead.
    expect(ALL_STAGES.join()).toBe('neutral,isotopes,ions,symbols,orbitals,shorthand,valence,trends,equal,ratio,poly,metals,joinSplit,replace,burn,units,lewis,shapes,polarity,covalentNames,loseGain,oxNumbers,upDown,redoxOrNot,molarMass,gramsMoles,particles,moleRatio,molarity,dilution,solubility,phScale,heatFlow,energyHill,fastSlow,shiftSides');
    expect(CODE_BOSSES.join()).toBe('atom,heights,harbor,ridge,forest,spark,mines,solutions,volcano,final');
    const sum = CODE_CARDS.reduce((h, c) => [...`${c.world}/${c.id}`].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, h), 7);
    expect([CODE_CARDS.length, sum]).toMatchInlineSnapshot(`
      [
        777,
        1518610908,
      ]
    `);
    expect(CODE_CARDS.length).toBe(ALL_FORMS.length + WORLDS.reduce((n, w) => n + REGISTRY[w].finds.length, 0));
  });
});

describe('the story', () => {
  it('moves on at two, four, six and nine worlds', () => {
    expect([0, 1, 2, 3, 4, 6, 8, 9].map((n) => milestones(n).length)).toEqual([0, 0, 1, 1, 2, 3, 3, 4]);
  });
  it('has the same scenes in both languages, at most four lines each, with Louie never talking', () => {
    for (const id of [...SCENES, 'atom'] as const) {
      const [en, es] = [STORY.en[id], STORY.es[id]];
      expect(es.lines.map((l) => l[0]), id).toEqual(en.lines.map((l) => l[0]));
      expect(en.lines.length, id).toBeLessThanOrEqual(4);
      expect(en.lines.some((l) => l[0] === 'l'), id).toBe(true);
      for (const [who, said] of en.lines) if (who === 'l') expect(said).toMatch(/^Woof[.!]/);
      for (const [who, said] of es.lines) if (who === 'l') expect(said).toMatch(/^¡?Guau[.!]/);
    }
    expect(bossName('harbor', 'es')).toBe('La Grúa Chueca');
  });
  it('follows the Style Kit in every new line', () => {
    const flat = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(flat));
    for (const line of [...flat(QUEST), ...flat(STORY)]) expect(line).not.toMatch(/—|Zorn Science|\bión\b|\busted\b|undefined/i);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    expect(flat(QUEST.es).map(blanks)).toEqual(flat(QUEST.en).map(blanks));
    for (const lang of ['en', 'es'] as const) for (const [k, v] of Object.entries(QUEST[lang])) if (k.endsWith('Pop')) for (const ch of v as string) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
  });
  it('counts days on the calendar of the device', () => {
    const late = new Date(2027, 0, 5, 23, 50);
    const early = new Date(2027, 0, 6, 0, 10);
    expect(today(early) - today(late)).toBe(1);
  });
});
