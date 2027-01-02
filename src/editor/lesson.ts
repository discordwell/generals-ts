// The five minutes in which somebody learns the editor by making a small mission: each step is done when the map shows it, in whatever way he did it. docs/five-minutes.md has the same steps.

import { FLAG, type MapData } from './map.ts'
import { membersOf, nameOf, playerOf } from './people.ts'

export interface Step {
  readonly says: string
  /** What to press, when it is not plain */
  readonly how: string
  isDone(map: MapData, hasPlayed: boolean): boolean
}
const has = <T>(all: ReadonlyMap<number, T>, is: (one: T) => boolean): boolean => [...all.values()].some(is)
const does = (map: MapData, name: string): boolean => has(map.scripts, ({ then }) => then.some(one => one.name === name))
const ambush = (map: MapData): string | undefined => [...map.scripts.values()].find(({ name }) => /^Ambush \d+$/.test(name))?.name
export const OWN = 5, RIDERS = 10

export const LESSON: readonly Step[] = [
  { says: 'Draw a river.', how: 'On the left Ground, then River. Click on three or four places across the map, and press Enter.', isDone: map => has(map.areas, ({ isWater }) => isWater) },
  { says: 'Draw a road across it.', how: 'Road, a few clicks from one side to the other, Enter. Its bridge comes by itself.', isDone: map => has(map.things, ({ flags }) => (flags & FLAG.roadFrom) !== 0) },
  { says: 'Put a village beside the road.', how: 'Village, and a click where its middle shall be.', isDone: map => membersOf(map, 'teamPlyrCivilian').length >= 3 },
  { says: `Place ${OWN} of your own.`, how: 'Things. At "Whose" choose You, find a car or a tank in the list, and click five times on your side of the river.', isDone: map => { const player = playerOf(map); return player !== null && membersOf(map, `team${nameOf(player)}`).length >= OWN } },
  { says: 'Let somebody wait for them.', how: 'At the top What happens, then Ambush. Click where they hide, and then on the road where you have to come by.', isDone: map => ambush(map) !== undefined },
  { says: `Make it ${RIDERS} instead of 6.`, how: 'On the right, further down at the group, write another number.', isDone: map => membersOf(map, ambush(map) ?? '').length >= RIDERS },
  { says: 'Say when it is won.', how: '"Won: somebody gets there", and a click into the village.', isDone: map => does(map, 'VICTORY') },
  { says: 'Say when it is lost.', how: 'That stands on the right under "Still missing", with a button that puts it in.', isDone: map => does(map, 'DEFEAT') },
  { says: 'Play it.', how: 'Play, or F5. F5 again brings you back, and below the map stands what happened and when.', isDone: (_, hasPlayed) => hasPlayed },
]
/** The first that is not done yet, or as many as there are. What was done once stays done, also when he takes it away again. */
export function at(map: MapData, hasPlayed: boolean, before = 0): number {
  let step = before
  while (step < LESSON.length && LESSON[step]!.isDone(map, hasPlayed)) step++
  return step
}
