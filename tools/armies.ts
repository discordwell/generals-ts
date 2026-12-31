// Two armies or more at once, for whoever measures. Both functions get all of src/engine/all.ts, so that tools/play.ts can send them to the worker of a page as they stand here.

import type { Coord3D, ThingTemplate } from '../src/engine/all.ts'

type EngineType = typeof import('../src/engine/all.ts')

export function middleOfMap(Engine: EngineType): Coord3D {
  const { Coord3D, G, Region3D } = Engine
  const extent = new Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  const [x, y] = [Math.round((extent.lo.x + extent.hi.x) / 2), Math.round((extent.lo.y + extent.hi.y) / 2)]
  return new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
}

/** Units that each player can build, one kind after the other, in a block near the middle of the map that faces it. They attack each other. */
export function placeArmies(Engine: EngineType, count: number, center: { x: number; y: number }): void {
  const { BuildableStatus, CommandSourceType, Coord3D, G, KindOfType, NO_MAX_SHOTS_LIMIT } = Engine
  const place = (x: number, y: number): Coord3D => new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  players.forEach((player, side) => {
    const templates: ThingTemplate[] = []
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
      const isUnit = template.isKindOf(KindOfType.KINDOF_VEHICLE) || template.isKindOf(KindOfType.KINDOF_INFANTRY)
      const isBuilt = template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === player.getSide()
      if (isUnit && isBuilt && template.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT)) templates.push(template)
    }
    const group = G.TheAI!.createGroup()!
    const angle = (side / players.length) * 2 * Math.PI
    const across = Math.ceil(Math.sqrt(count))
    for (let i = 0; i < count; i++) {
      const object = G.TheThingFactory!.newObject(templates[i % templates.length]!, player.getDefaultTeam())
      const [out, aside] = [120 + Math.floor(i / across) * 25, ((i % across) - across / 2) * 25]
      const [x, y] = [Math.fround(center.x + out * Math.cos(angle) - aside * Math.sin(angle)), Math.fround(center.y + out * Math.sin(angle) + aside * Math.cos(angle))]
      object.setPosition(place(x, y))
      object.setOrientation(Math.fround(angle + Math.PI))
      group.add(object)
    }
    group.groupAttackMoveToPosition(place(center.x, center.y), NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
  })
}

