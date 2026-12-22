import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/chem.ts';
import { question, type Quick } from '../src/quick.ts';
import { REGISTRY, WORLDS, type AnyStageId } from '../src/registry.ts';
import { seeded } from '../src/sim.ts';

const ALL: AnyStageId[] = WORLDS.flatMap((w) => REGISTRY[w].stages.map((s) => s.id as AnyStageId));
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');
/** Many questions of one stage. */
const some = (stage: AnyStageId, lang: 'en' | 'es', n = 250, seed = 5): Quick[] => {
  const rng = seeded(seed);
  return Array.from({ length: n }, () => question(stage, lang, rng));
};

describe('quick questions', () => {
  it('has four stages in each of nine worlds', () => expect(ALL.length).toBe(36));

  it.each(ALL)('%s: one right answer, different choices, and a reason, in both languages', (stage) => {
    for (const lang of ['en', 'es'] as const) {
      for (const q of some(stage, lang)) {
        const at = `${lang} ${q.id}`;
        expect(q.options.length, at).toBeGreaterThanOrEqual(2);
        expect(q.options.length, at).toBeLessThanOrEqual(4);
        expect(new Set(q.options).size, `${at} ${q.options}`).toBe(q.options.length);
        expect(q.right, at).toBeGreaterThanOrEqual(0);
        expect(q.right, at).toBeLessThan(q.options.length);
        for (const i of q.options.keys()) if (i !== q.right) expect(q.why(i).length, at).toBeGreaterThan(0);
        const text = [q.ask, q.show, ...q.options, ...q.options.flatMap((_, i) => (i === q.right ? [] : q.why(i)))].map(plain);
        for (const t of text) expect(t, at).not.toMatch(/undefined|\bNaN\b|\bnull\b|\{|—|\b[Ii]ón\b|\b[Uu]sted/);
        if (lang === 'es') expect(text.join(' '), at).not.toMatch(/\b(the|which|what|with|and)\b/i);
        for (const o of q.options) expect(plain(o).length, `${at}: ${o}`).toBeLessThanOrEqual(34);
      }
    }
  });

  it.each(ALL)('%s: enough different questions for a boss, and the right answer moves', (stage) => {
    const list = some(stage, 'en');
    expect(new Set(list.map((q) => q.id)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(list.map((q) => q.right)).size).toBeGreaterThan(1);
  });

  it('does not repeat a question while the stage has others', () => {
    for (const stage of ALL) {
      const rng = seeded(11);
      const used = new Set<string>();
      for (let i = 0; i < 5; i++) {
        const q = question(stage, 'en', rng, used);
        expect(used.has(q.id), q.id).toBe(false);
        used.add(q.id);
      }
    }
  });

  it('answers atom questions with the numbers of the atom', () => {
    for (const { id } of STAGES) {
      for (const q of some(id, 'en')) {
        const [z, a, c, k] = (/:(\d+)-(\d+)-(-?\d+)-([pne])$/.exec(q.id) ?? []).slice(1);
        if (!k) continue;
        const right = { p: Number(z), n: Number(a) - Number(z), e: Number(z) - Number(c) }[k as 'p' | 'n' | 'e'];
        expect(q.options[q.right], q.id).toBe(String(right));
      }
    }
  });
});
