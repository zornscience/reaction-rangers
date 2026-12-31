import { describe, expect, it } from 'vitest';
import { ALL_STAGES } from '../src/battle.ts';
import { ATOMS } from '../src/electrons.ts';
import { GUIDES, MASSES, TABLE, guideHtml, recallOf, symbolsIn, tableHtml } from '../src/guide.ts';
import { compoundName, type HarborStage } from '../src/ionic.ts';
import { ATOMIC_MASS } from '../src/moles.ts';
import { question } from '../src/quick.ts';
import { REGISTRY } from '../src/registry.ts';
import { seeded } from '../src/sim.ts';

const LANGS = ['en', 'es'] as const;
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');
const pools = new Map(Object.values(REGISTRY).flatMap((w) => (w.stages as readonly { id: string; pools: unknown }[]).map((s) => [s.id, s.pools] as const)));

describe('the help', () => {
  it('is written for every stage, with the same steps in both languages', () => {
    expect(Object.keys(GUIDES).sort()).toEqual([...ALL_STAGES].sort());
    for (const id of ALL_STAGES) {
      const { steps, example } = GUIDES[id];
      expect(steps.en.length, id).toBe(steps.es.length);
      expect(steps.en.length, id).toBeGreaterThanOrEqual(3);
      expect(example.en, id).not.toBe('');
      for (const lang of LANGS) expect(guideHtml(id, ['Na', 'Cl'], lang), id).not.toMatch(/undefined|NaN|null|—|\bión\b|\[object/);
    }
  });

  it('never works out something the stage asks for', () => {
    for (const id of ALL_STAGES) {
      const { about } = GUIDES[id].example;
      if (id === 'gramsMoles' || id === 'particles') {
        expect(JSON.stringify(pools.get(id))).not.toContain(`"formula":"${about}"`);
        continue;
      }
      expect(JSON.stringify(pools.get(id)), id).not.toContain(about);
    }
    // Atom City and Ion Harbor keep their targets as numbers and ions, so these are put into words first.
    for (const id of ['neutral', 'isotopes', 'ions', 'symbols'] as const) {
      const targets = (pools.get(id) as { z: number; a: number; charge: number }[][]).flat().map((t) => `${t.z}-${t.a}-${t.charge}`);
      expect(targets).not.toContain(GUIDES[id].example.about);
    }
    for (const stage of REGISTRY.harbor.stages as readonly HarborStage[]) {
      const { en } = GUIDES[stage.id].example;
      for (const c of stage.pools.flat()) expect(en.toLowerCase()).not.toContain(`${compoundName(c, 'en').toLowerCase()}:`);
    }
  });

  it('does not answer a quick question with its example', () => {
    for (const id of ['shorthand', 'covalentNames', 'burn', 'units', 'molarMass'] as const) {
      const rng = seeded(7);
      for (let i = 0; i < 400; i++) {
        const { show, id: name } = question(id, 'en', rng, new Set());
        expect(name + plain(show)).not.toContain(GUIDES[id].example.about);
      }
    }
  });

  it('has a table that agrees with the rest of the game', () => {
    for (const a of ATOMS) expect(TABLE).toContain(a);
    expect(new Set(TABLE.map((a) => a.z)).size).toBe(TABLE.length);
    expect(new Set(TABLE.map((a) => `${a.period}/${a.group}`)).size).toBe(TABLE.length);
    for (const a of TABLE) expect(MASSES[a.symbol], a.symbol).toBeGreaterThan(a.z * 0.99);
    for (const [s, m] of Object.entries(ATOMIC_MASS)) expect(MASSES[s], s).toBeCloseTo(m, 2);
  });

  it('lights up only the elements asked for, and shows masses only where they are the topic', () => {
    expect(symbolsIn('2Fe<sub>2</sub>O<sub>3</sub>')).toEqual(['Fe', 'O']);
    expect(symbolsIn('Carbon tetrachloride, Group 14')).toEqual([]);
    const html = tableHtml('plain', ['Na'], 'en');
    expect(html.match(/ on"/g)).toHaveLength(1);
    expect(html).toContain('sodium: atomic number 11, group 1, period 3');
    for (const id of ALL_STAGES) expect(guideHtml(id, [], 'en').includes('ptab mass'), id).toBe(id === 'molarMass');
    // The number of valence electrons is what this stage asks for.
    expect(guideHtml('valence', ['P'], 'en')).not.toContain('ptab valence');
  });

  it('hides what a question asks for from memory, and only that', () => {
    const parts = {
      strength: { en: 'Strong acids', es: 'Ácidos fuertes', kept: 'class="ph"' },
      fill: { en: 'class="fill"', es: 'class="fill"', kept: 'ptab' },
      angle: { en: '109.5°', es: '109.5°', kept: '<h3>' },
    };
    const seen = new Set<string>();
    const rng = seeded(11);
    for (const id of ALL_STAGES) {
      for (let i = 0; i < 300; i++) {
        const q = question(id, 'en', rng, new Set());
        const recall = recallOf(q.id);
        const asked = /^(Acid or base|Strong or weak|Which sublevel fills after|How many electrons fit|What is the bond angle)/.test(plain(q.ask));
        expect(recall !== null, q.id).toBe(asked);
        if (!recall) continue;
        seen.add(recall);
        for (const lang of LANGS) {
          const all = guideHtml(id, [], lang);
          const less = guideHtml(id, [], lang, recall);
          expect(all).toContain(parts[recall][lang]);
          expect(less).not.toContain(parts[recall][lang]);
          expect(less).toContain(parts[recall].kept);
          expect(less).toContain(lang === 'es' ? 'de memoria' : 'from memory');
        }
      }
    }
    expect([...seen].sort()).toEqual(['angle', 'fill', 'strength']);
  });
});
