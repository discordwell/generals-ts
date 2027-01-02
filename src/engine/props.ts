// What of a map is only seen: stalls, lamps, benches and whatever else is in nobody's way. The engine calls it props. No saved game and no state of another machine tells of it, so who goes on from one of these has it from the map, and without what has been built over since.

import { type Coord3D, G, KindOfType, ObjectID, RTS, type ThingTemplate } from './all.ts'

/** Objects that are cleared by building, but aren't fences, are fluff. jba. [7/14/2003] */
export const isFluff = (kind: ThingTemplate): boolean => !RTS.GENERALS && kind.isKindOf(KindOfType.KINDOF_CLEARED_BY_BUILD) && kind.getFenceWidth() === 0

export interface Prop { kind: ThingTemplate; pos: Coord3D; angle: number }

/** All of a saved game stands: now its map gets its props, which the original forgets (GameLogic::startNewGame). Nothing but the picture knows of them. */
export function showPropsAfterLoad(props: readonly Prop[]): void {
  // A mission that began with fine details has its fluff as objects. The details may be others today, so the saved game is asked.
  let hasFluff = false
  for (let it = G.TheGameLogic!.getFirstObject(); it && !hasFluff; it = it.getNextObject()) hasFluff = isFluff(it.getTemplate()!)
  for (const { kind, pos, angle } of props) if (!hasFluff || kind.isKindOf(KindOfType.KINDOF_PROP)) G.TheTerrainVisual!.addProp(kind, pos, angle)
  clearUnderBuildings()
}

/** Trees and props go from under each house that somebody has built, as when he began it. What stands by itself has cleared nothing: the map's houses, the first one of each player, and the base that a computer has in a mission from the beginning. */
export function clearUnderBuildings(): void {
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getBuilderID() === ObjectID.INVALID_ID || !it.isKindOf(KindOfType.KINDOF_STRUCTURE)) continue
    G.TheTerrainVisual!.removeTreesAndPropsForConstruction(it.getPosition(), it.getGeometryInfo(), it.getOrientation())
  }
}
