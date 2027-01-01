// The models of our own that come with the page (docs/own-models.md). They lie beside its scripts, and one is fetched when the game first shows the model in whose place it stands.

import type { OwnTread } from '../../formats/ownmodel.ts'
import type { OwnAddress } from '../cratemodels.ts'

/** What models.json has: for each of them the models of the game in whose place it stands, its addresses with a blank between them, the next one for when the one before has it not, whether it is one of our men, and what it presses into the ground; and the address of the movements that our men have. */
export interface PageModels { models: { replaces: string[]; address: string; isMan: boolean; treads: OwnTread[] }[]; men: string | null }

/** Where all movements of our men lie, or null. A man out of a pack has them too. */
export let movements: string | null = null
/** Their addresses, by the names of the game's. */
export async function pageModels(): Promise<Map<string, OwnAddress>> {
  const answer = await fetch(new URL('models.json', import.meta.url)).catch(() => null)
  const { models, men } = answer?.ok ? ((await answer.json()) as PageModels) : { models: [], men: null }
  movements = men
  return new Map(models.flatMap(({ replaces, address, isMan, treads }) => replaces.map(name => [name, { address, men: isMan ? men : null, treads }] as const)))
}
