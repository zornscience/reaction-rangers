// Every world, in menu order: its stages, and the ids of what can be collected
// there. Saves are checked against this list. No drawing and no page, so tests
// can use it. The game class of each world is listed in main.ts.

import { STAGES } from './chem.ts';
import { HEIGHTS_STAGES, TENANTS } from './electrons.ts';
import { ALL_ENERGY, ENERGY_STAGES } from './energy.ts';
import { ALL_EQUATIONS, RIDGE_STAGES } from './equations.ts';
import { ALL_COMPOUNDS, HARBOR_STAGES } from './ionic.ts';
import { ALL_GROWN, FOREST_STAGES } from './molecules.ts';
import { ALL_FINDS, MINE_STAGES } from './moles.ts';
import { ALL_REDOX, REDOX_STAGES } from './redox.ts';
import { ALL_BAY_FINDS, BAY_STAGES } from './solutions.ts';

const ids = (list: readonly { id: string }[]): string[] => list.map((x) => x.id);

export const REGISTRY = {
  atom: { stages: STAGES, finds: [] as string[] }, // its cards are kept as `forms` in the save
  heights: { stages: HEIGHTS_STAGES, finds: ids(TENANTS) },
  harbor: { stages: HARBOR_STAGES, finds: ids(ALL_COMPOUNDS) },
  ridge: { stages: RIDGE_STAGES, finds: ids(ALL_EQUATIONS) },
  forest: { stages: FOREST_STAGES, finds: ids(ALL_GROWN) },
  spark: { stages: REDOX_STAGES, finds: ids(ALL_REDOX) },
  mines: { stages: MINE_STAGES, finds: ids(ALL_FINDS) },
  solutions: { stages: BAY_STAGES, finds: ids(ALL_BAY_FINDS) },
  volcano: { stages: ENERGY_STAGES, finds: ids(ALL_ENERGY) },
} as const;

export type WorldId = keyof typeof REGISTRY;
/** Stage ids are shared by all worlds in the save, so no two worlds may use the same one. */
export type AnyStageId = (typeof REGISTRY)[WorldId]['stages'][number]['id'];
export const WORLDS = Object.keys(REGISTRY) as WorldId[];
