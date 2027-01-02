// No two of a kind are quite alike to look at. Each thing has an outfit, a number that comes out of its own, and by it the crate that draws gives it its traits (src/formats/traits.ts): so it has the same one on every machine, damaged as
// whole, after a saved game was loaded and in a recording, and nothing has to be kept. The logic knows nothing of it. rust/door/src/outfits.rs has the same numbers.

import { mixed, OUTFIT_BITS } from '../formats/traits.ts'
import { KindOfType, type Object, ObjectID, VeterancyLevel } from './all.ts'

export const Outfit = {
  /** In a match that another machine plays the letters say it, since numbers of things say nothing there (src/guest/twins.ts). */
  told: null as ((id: ObjectID) => number | undefined) | null,
}

/** Of a thing, or of nobody: 0. A wreck has that of the one that it was. */
export function outfitOf(thing: Object | null): number {
  if (!thing) return 0
  const own = thing.getID(), told = Outfit.told?.(own)
  if (told !== undefined) return told
  const maker = thing.isKindOf(KindOfType.KINDOF_HULK) ? thing.getProducerID() : ObjectID.INVALID_ID
  return outfitOfNumber(maker === ObjectID.INVALID_ID ? own : maker)
}
/** The rank that whoever sees it may know: its chevrons show it, and by it goes what comes to its look with the rank. */
export const rankSeen = (thing: Object): VeterancyLevel => (thing.getExperienceTracker() === null || thing.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI) ? VeterancyLevel.LEVEL_REGULAR : thing.getVeterancyLevel())
/** Both, as a row for the crate has them: `Unit::outfit` and `Unit::rank` of rust/draw/src/format.rs */
export const looksOf = (thing: Object): number => outfitOf(thing) | (rankSeen(thing) << OUTFIT_BITS)
/** Above them: whoever has this has nothing rare. `Unit::is_plain` */
export const PLAIN = 1 << (OUTFIT_BITS + 2)
/** Those of things that were made one after the other come out as by chance. */
export const outfitOfNumber = (id: number): number => mixed(id) >>> (32 - OUTFIT_BITS)
