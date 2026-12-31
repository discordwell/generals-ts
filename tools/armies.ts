// Two armies or more at once, for whoever measures. Each function gets all of src/engine/all.ts, so that tools/play.ts can send it to the worker of a page as it stands here.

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

/** Puts the camera to where it shows the most units of two enemies at once. It stays where it is until another place is much better. False if nobody has an enemy near him. */
export function lookAtFight(Engine: EngineType): boolean {
  const { Coord3D, G, ICoord2D, KindOfType, Region3D, Relationship } = Engine
  const CELL = 40
  const view = G.TheTacticalView!, extent = new Region3D(), here = new Coord3D()
  G.TheTerrainLogic!.getExtent(extent)
  view.getPosition(here)
  here.z = G.TheTerrainLogic!.getGroundHeight(here.x, here.y)
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  const enemies = players.map(player => players.flatMap((other, index) => (player.getRelationship(other.getDefaultTeam()) === Relationship.ENEMIES ? [index] : [])))
  const across = Math.ceil((extent.hi.x - extent.lo.x) / CELL), down = Math.ceil((extent.hi.y - extent.lo.y) / CELL)
  const units = players.map(() => new Uint16Array(across * down)), taken = new Set<number>()
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    const side = players.indexOf(object.getControllingPlayer()!)
    if (side < 0 || object.isEffectivelyDead() || !(object.isKindOf(KindOfType.KINDOF_VEHICLE) || object.isKindOf(KindOfType.KINDOF_INFANTRY))) continue
    const at = object.getPosition()!, x = Math.floor((at.x - extent.lo.x) / CELL), y = Math.floor((at.y - extent.lo.y) / CELL)
    if (x < 0 || y < 0 || x >= across || y >= down) continue
    units[side]![y * across + x]!++
    taken.add(y * across + x)
  }

  // What the picture shows of the ground, beside the place that the camera looks at, and the cells in it.
  const [width, height] = [view.getWidth(), view.getHeight()]
  const corners = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => {
    const corner = new Coord3D()
    view.screenToWorldAtZ(new ICoord2D(view.m_originX + x!, view.m_originY + y!), corner, here.z)
    return [corner.x - here.x, corner.y - here.y] as const
  })
  const isShown = (x: number, y: number): boolean => {
    const sides = corners.map(([fromX, fromY], index) => {
      const [toX, toY] = corners[(index + 1) % 4]!
      return (toX - fromX) * (y - fromY) - (toY - fromY) * (x - fromX) > 0
    })
    return sides.every(side => side === sides[0])
  }
  const shown: [number, number][] = []
  for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) if (isShown(x * CELL, y * CELL)) shown.push([x, y])

  /** The smaller number of two enemies. Where it is the same, all count. */
  const worth = (x: number, y: number): number => {
    const counts = units.map(cells => shown.reduce((sum, [i, j]) => sum + (x + i >= 0 && x + i < across && y + j >= 0 && y + j < down ? cells[(y + j) * across + x + i]! : 0), 0))
    const facing = Math.max(...counts.map((count, side) => Math.min(count, enemies[side]!.reduce((sum, enemy) => sum + counts[enemy]!, 0))))
    return facing && facing + counts.reduce((sum, count) => sum + count, 0) / 10000
  }
  let most = 1.3 * worth(Math.floor((here.x - extent.lo.x) / CELL), Math.floor((here.y - extent.lo.y) / CELL)), best = here
  for (const at of taken) {
    const [x, y] = [at % across, Math.floor(at / across)], value = worth(x, y)
    if (value <= most) continue
    most = value
    best = new Coord3D(Math.fround(extent.lo.x + (x + 0.5) * CELL), Math.fround(extent.lo.y + (y + 0.5) * CELL), 0)
  }
  if (best !== here) {
    best.z = G.TheTerrainLogic!.getGroundHeight(best.x, best.y)
    view.lookAt(best)
  }
  return most > 0
}

/** How many units each player has in the picture. */
export function unitsInSight(Engine: EngineType): number[] {
  const { G, ICoord2D, KindOfType } = Engine
  const point = new ICoord2D(), counts = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, () => 0)
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    const isUnit = object.isKindOf(KindOfType.KINDOF_VEHICLE) || object.isKindOf(KindOfType.KINDOF_INFANTRY)
    if (isUnit && !object.isEffectivelyDead() && G.TheTacticalView!.worldToScreen(object.getPosition(), point)) counts[object.getControllingPlayer()!.getPlayerIndex()]!++
  }
  return counts.filter((_, index) => G.ThePlayerList!.getNthPlayer(index)!.isPlayableSide())
}
