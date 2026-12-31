// The menu's own screens, as HTML: the skill map, the lab locker with Louie's
// closet and the lab partner, the topic picker, and the notes on end cards.

import { louieImage } from './art.ts';
import { ALL_STAGES, stagesOf } from './battle.ts';
import { CASUAL } from './casualStrings.ts';
import { CLOSET, PARTNER_CHOICES, isEarned, missedStages, nextGoal, skillOf, type Item, type Slot } from './closet.ts';
import type { Lang } from './chem.ts';
import { factFor } from './facts.ts';
import { partnerImage } from './partner.ts';
import type { Progress, Save } from './progress.ts';
import { WORLDS, type AnyStageId, type WorldId } from './registry.ts';
import { BUILDS } from './rounds.ts';
import { capital, fill } from './strings.ts';
import { SKILL_NOTES, TEACHER } from './teacherStrings.ts';

export interface Names {
  lang: Lang;
  world(w: WorldId): string;
  stage(id: AnyStageId): string;
}

const btn = (id: string, label: string, kind = '', more = ''): string => `<button type="button" id="${id}" class="btn ${kind}" ${more}>${label}</button>`;

// End cards ---------------------------------------------------------------------------

function goalText(save: Save, names: Names): string {
  const w = CASUAL[names.lang];
  const goal = nextGoal(save);
  if (goal.kind === 'level') return fill(w.toLevel, { n: goal.left, m: goal.level });
  if (goal.kind === 'item') return fill(w.needs[goal.item.need][goal.left === 1 ? 0 : 1]!, { n: goal.left, x: w.items[goal.item.id as keyof typeof w.items] });
  return goal.stage ? fill(w.toWorld, { s: names.stage(goal.stage), x: names.world(goal.world) }) : fill(w.toWorldBoss, { x: names.world(goal.world) });
}

/** What was just earned for Louie, and the next small goal, with the lab partner beside them. */
export function nudgeHtml(progress: Progress, names: Names): string {
  const w = CASUAL[names.lang];
  const { data } = progress;
  const fresh = progress.newItems().map((i) => `<p class="fresh">${fill(w.newItem, { x: w.items[i.id as keyof typeof w.items] })}</p>`).join('');
  return `<div class="nudge">${data.partner.on ? `<img src="${partnerImage(fresh ? 'cheer' : 'stand', data.partner)}" alt="" width="34" height="62">` : ''}<div>${fresh}<p><b>${w.nextUp}</b> ${goalText(data, names)}</p></div></div>`;
}

let lastQuip = '';
export function quipHtml(mood: 'win' | 'miss', lang: Lang, rng: () => number = Math.random): string {
  const w = CASUAL[lang];
  const list = w.quips[mood].filter(([, said]) => said !== lastQuip);
  const [who, said] = list[Math.floor(rng() * list.length)]!;
  lastQuip = said;
  return `<p class="quip ${who === 'g' ? 'who-gremlin' : 'who-zorn'}"><b>${who === 'g' ? w.gremlin : 'Mr. Zorn'}:</b> ${said}</p>`;
}

// The skill map ---------------------------------------------------------------------------

export function skillPage(save: Save, names: Names): string {
  const w = CASUAL[names.lang];
  const solid = ALL_STAGES.filter((s) => skillOf(save, s) === 'solid').length;
  const weak = missedStages(save);
  return `<h2 id="page-h">${w.skills}</h2><p>${w.skillNote} <b>${fill(w.solidCount, { n: solid })}</b></p>
    ${weak.length ? `<div class="weakest"><p>${w.weakest}: ${weak.map((s) => names.stage(s)).join(', ')}.</p>${btn('fix-now', w.fix, 'main')}</div>` : ''}
    <div class="skill-map">${WORLDS.map((world) => `<section><h3>${names.world(world)}</h3><ul>${stagesOf(world).map((s) => {
      const state = skillOf(save, s);
      return `<li><span>${names.stage(s)}</span><span class="state ${state}">${w.state[state]}</span>${btn(`skill-${s}`, w.practice, '', `aria-label="${fill(w.practiceOf, { x: names.stage(s) })}"`)}</li>`;
    }).join('')}</ul></section>`).join('')}</div>`;
}

// The teacher's page -------------------------------------------------------------------------

/** All 36 skills as switches, with the link below them. The page fills in the link as skills are picked. */
export function teachPage(picked: readonly AnyStageId[], names: Names): string {
  const w = TEACHER[names.lang];
  const skill = (s: AnyStageId): string =>
    `<li><button type="button" class="btn" id="teach-${s}" aria-pressed="${picked.includes(s)}"><b>${names.stage(s)}</b><span>${SKILL_NOTES[s][names.lang]}${BUILDS.has(s) ? '' : ` <i>(${w.askOnly})</i>`}</span></button></li>`;
  return `<h2 id="page-h">${w.title}</h2><p>${w.intro}</p><p>${w.privacy}</p><p class="how">${w.askNote}</p>
    <div class="skill-map teach">${WORLDS.map((world) => `<section><div class="teach-head"><h3>${names.world(world)}</h3>${btn(`all-${world}`, w.all, '', `aria-label="${fill(w.allOf, { x: names.world(world) })}"`)}</div><ul>${stagesOf(world).map(skill).join('')}</ul></section>`).join('')}</div>
    <section class="teach-link" aria-label="${w.linkLabel}"><p id="teach-count" aria-live="polite"></p><p class="code share" id="share" hidden></p>
      <div class="row">${btn('copy', '', 'main')}${btn('try-link', w.tryIt)}${btn('clear', w.clear)}</div></section>`;
}

// The closet and the partner -------------------------------------------------------------------

const SLOTS: readonly Slot[] = ['bandana', 'goggles', 'trail'];

export function closetHtml(save: Save, lang: Lang): string {
  const w = CASUAL[lang];
  const one = (i: Item): string => {
    const open = isEarned(save, i);
    const name = capital(w.items[i.id as keyof typeof w.items]);
    return `<button type="button" class="swatch" id="wear-${i.id}" ${open ? '' : 'disabled'} aria-pressed="${save.wear[i.slot] === i.id}"><i style="background:linear-gradient(135deg, ${i.colors[1]} 0 25%, ${i.colors[0]} 25% 70%, ${i.colors[2]} 70%)"></i><span>${name}${open ? '' : `<small>${fill(w.earn[i.need], { n: i.n })}</small>`}</span></button>`;
  };
  return `<section class="closet" aria-labelledby="closet-h"><h2 id="closet-h">${w.closet}</h2><p>${w.closetNote}</p>
    <img class="model" src="${louieImage('bark')}" alt="" width="192" height="120">
    ${SLOTS.map((slot) => `<fieldset><legend>${w.slots[slot]}</legend><div class="swatches">${CLOSET.filter((i) => i.slot === slot).map(one).join('')}</div></fieldset>`).join('')}</section>`;
}

export const PARTNER_PARTS = ['skin', 'hair', 'shade', 'top'] as const;

export function partnerHtml(save: Save, lang: Lang): string {
  const w = CASUAL[lang];
  const { partner } = save;
  return `<section class="partner" aria-labelledby="partner-h"><h2 id="partner-h">${w.partner}</h2><p>${w.partnerNote}</p>
    <div class="fitting"><img class="model" src="${partnerImage('stand', partner)}" alt="" width="102" height="186" ${partner.on ? '' : 'style="opacity:.35"'}>
      <div class="parts">${PARTNER_PARTS.map((k) => btn(`partner-${k}`, `${w.parts[k]} ${partner[k] + 1}/${PARTNER_CHOICES[k]}`, '', `aria-label="${fill(w.change, { x: w.parts[k] })}, ${partner[k] + 1}/${PARTNER_CHOICES[k]}"`)).join('')}${btn('partner-on', partner.on ? w.partnerOn : w.partnerOff, 'quiet', `aria-pressed="${partner.on}"`)}</div></div></section>`;
}

// Facts ---------------------------------------------------------------------------------------------

export const factHtml = (text: string, lang: Lang): string => `<p class="fact"><b>${CASUAL[lang].facts}:</b> ${text}</p>`;

/** The facts of every gold card of one world. */
export function factList(save: Save, world: WorldId, lang: Lang): string {
  const w = CASUAL[lang];
  const list = [...new Set(save.gold.filter((g) => g.startsWith(`${world}/`)).map((g) => factFor(world, g.slice(world.length + 1), lang)))].filter((f): f is string => !!f);
  if (!list.length) return '';
  return `<details class="true-facts"><summary>${w.facts} (${list.length})</summary><p>${w.factsNote}</p><ul>${list.map((f) => `<li>${f}</li>`).join('')}</ul></details>`;
}

// Picking topics --------------------------------------------------------------------------------------

/** Nine worlds to switch on and off. None means a mix. */
export const picksHtml = (picked: readonly WorldId[], names: Names): string =>
  `<div class="picks">${WORLDS.map((w) => btn(`pick-${w}`, names.world(w), '', `aria-pressed="${picked.includes(w)}"`)).join('')}</div>`;

