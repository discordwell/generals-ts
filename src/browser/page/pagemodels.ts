// The models of our own that come with the page (docs/own-models.md). They lie beside its scripts, and one is fetched when the game first shows the model in whose place it stands.

import type { OwnTread } from '../../formats/ownmodel.ts'
import type { TraitLine } from '../../formats/traitstable.ts'
import type { OwnAddress } from '../cratemodels.ts'

/**
 * What models.json has. Of each of them: the models of the game in whose place it stands, its addresses with a blank between them, the next one for when the one before has it not, whether it is one of our men or a tree, what it presses into the ground, and the pictures
 * that lie beside it, by the names that it has for them and their places in `pictures`, where the addresses are. `men`: where the movements of our men lie. An address that ends in a sum is one of the store (tools/models/store.ts).
 * `traits`: what models/traits.json5 says of it, if that is anything.
 */
export interface PageModels { models: { replaces: string[]; address: string; isMan: boolean; isTree?: boolean; treads: OwnTread[]; pictures: Record<string, number>; traits?: TraitLine[] }[]; men: string | null; pictures: string[] }

/** Where all movements of our men lie, or null. A man out of a pack has them too. */
export let movements: string | null = null
/** Their addresses, by the names of the game's. */
export async function pageModels(): Promise<Map<string, OwnAddress>> {
  const answer = await fetch(new URL('models.json', import.meta.url)).catch(() => null)
  const { models, men, pictures: lying }: PageModels = answer?.ok ? ((await answer.json()) as PageModels) : { models: [], men: null, pictures: [] }
  movements = men
  return new Map(models.flatMap(({ replaces, address, isMan, isTree, treads, pictures, traits }) => {
    const own: OwnAddress = { address, men: isMan ? men : null, treads, pictures: Object.fromEntries(Object.entries(pictures).map(([name, at]) => [name, lying[at]!])), ...(traits && { traits }), ...(isTree && { isTree }) }
    return replaces.map(name => [name, own] as const)
  }))
}
