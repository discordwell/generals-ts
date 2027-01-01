/** All kinds of measurements. */
import { arms } from './arms.ts'
import type { Cell, Experiment, World } from './cells.ts'
import { fighting } from './fighting.ts'
import type { Kind } from './kinds.ts'
import { lasting, living } from './living.ts'
import { making } from './making.ts'
import { moving } from './moving.ts'
import { powers } from './powers.ts'

const OF_KINDS: Record<string, Experiment> = { ...fighting, ...arms, ...moving, ...making, ...living, ...powers }
export const ABOUTS = [...Object.keys(OF_KINDS), ...Object.keys(lasting)]

/** The small games of these things, a list for each of the measurements that are wanted, or of all. `isAll`: also of what is no unit and cannot be bought. */
export function experiments(kinds: readonly Kind[], world: World, abouts: readonly string[], isAll = true): Cell[][] {
  for (const about of abouts) if (!ABOUTS.includes(about)) throw new Error(`nothing is called ${about}: ${ABOUTS.join(', ')}`)
  return (abouts.length ? abouts : ABOUTS).map(about => (OF_KINDS[about] ? kinds.flatMap(kind => OF_KINDS[about]!(kind, world)) : isAll ? lasting[about]!(world) : []))
}
