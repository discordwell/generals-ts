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
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.() // What is put there goes over to the rules, and they may make nobody meanwhile.
  const { BuildableStatus, CommandSourceType, Coord3D, G, KindOfType, NO_MAX_SHOTS_LIMIT } = Engine, logic = G.TheGameLogic!, was = logic.m_isInUpdate
  // Or a flash that is hidden when somebody is born stays to be seen, with the engine in Rust for as long as he lives.
  logic.m_isInUpdate = true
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
  logic.m_isInUpdate = was
}

/** So many of this player who sit in a square around this place, each alone, and earn from now on: a kind that can hack. In a game by ?rust he says `rust.again()` behind it. */
export function placeHackers(Engine: EngineType, count: number, center: { x: number; y: number }): string {
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.() // What is put there goes over to the rules, and they may make nobody meanwhile.
  const { Coord3D, CommandSourceType, G, HackInternetAIUpdateModuleData, Region3D } = Engine, logic = G.TheGameLogic!, was = logic.m_isInUpdate, me = G.ThePlayerList!.getLocalPlayer()!
  let kind = G.TheThingFactory!.firstTemplate()
  const earns = (it: ThingTemplate): boolean => it.isBuildableItem() && it.getBehaviorModuleInfo().m_info.some(info => info.second instanceof HackInternetAIUpdateModuleData)
  while (kind && !earns(kind)) kind = kind.friend_getNextTemplate()
  if (!kind) throw new Error('nobody can hack in these files')
  const extent = new Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  const across = Math.ceil(Math.sqrt(count)), apart = Math.min(14, (extent.hi.x - extent.lo.x - 200) / across, (extent.hi.y - extent.lo.y - 200) / across)
  logic.m_isInUpdate = true
  for (let i = 0; i < count; i++) {
    const it = G.TheThingFactory!.newObject(kind, me.getDefaultTeam())
    const [x, y] = [Math.fround(center.x + (i % across - across / 2) * apart), Math.fround(center.y + (Math.floor(i / across) - across / 2) * apart)]
    it.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    it.getAIUpdateInterface()!.aiHackInternet(CommandSourceType.CMD_FROM_AI)
  }
  logic.m_isInUpdate = was
  return `${count} who sit and earn, ${apart.toFixed(1)} apart`
}

/** So many soldiers whose models are among these, half of them of each of two players, in two blocks that face each other across the middle. They stand. */
export function placeMen(Engine: EngineType, count: number, center: { x: number; y: number }, models: readonly string[]): number {
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.() // What is put there goes over to the rules, and they may make nobody meanwhile.
  const { Coord3D, G, KindOfType } = Engine, logic = G.TheGameLogic!, was = logic.m_isInUpdate
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver()).slice(0, 2)
  const kinds: ThingTemplate[] = []
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    const draw = template.getDrawModuleInfo().getNthData(0) as { m_conditionStates?: { m_modelName: string }[] } | null
    if (template.isKindOf(KindOfType.KINDOF_INFANTRY) && template.isBuildableItem() && models.includes(draw?.m_conditionStates?.[0]?.m_modelName.toLowerCase() ?? '')) kinds.push(template)
  }
  const APART = 11, wide = Math.ceil(Math.sqrt(count))
  // Or a flash that is hidden when somebody is born stays to be seen.
  logic.m_isInUpdate = true
  const ids = kinds.length === 0 ? [] : players.map((player, side) => Array.from({ length: count / 2 }, (_, i) => {
    const man = G.TheThingFactory!.newObject(kinds[i % kinds.length]!, player.getDefaultTeam()), x = Math.fround(center.x + (side ? 1 : -1) * (APART * (1 + Math.floor(i / wide)))), y = Math.fround(center.y + APART * ((i % wide) - wide / 2))
    man.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    man.setOrientation(side ? Math.fround(Math.PI) : 0)
    return man.getID()
  }))
  logic.m_isInUpdate = was
  Object.assign(globalThis, { men: { ids, center } })
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  G.TheTacticalView!.lookAt(new Coord3D(center.x, center.y, 0))
  return kinds.length
}
/** What the soldiers of placeMen do from now on: all run along the front, or attack each other. */
export function orderMen(Engine: EngineType, what: string): void {
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.() // What is put there goes over to the rules, and they may make nobody meanwhile.
  const { CommandSourceType, Coord3D, G, NO_MAX_SHOTS_LIMIT } = Engine, { ids, center } = (globalThis as unknown as { men: { ids: number[][]; center: { x: number; y: number } } }).men
  for (const side of ids) {
    const group = G.TheAI!.createGroup()!
    for (const id of side) { const man = G.TheGameLogic!.findObjectByID(id); if (man) group.add(man) }
    if (what === 'fight') group.groupAttackMoveToPosition(new Coord3D(center.x, center.y, 0), NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
    else group.groupMoveToPosition(new Coord3D(center.x, Math.fround(center.y + 400), 0), false, CommandSourceType.CMD_FROM_AI)
  }
}
/** A promise of the sums over all of the logic, each 500 frames, `count` of them. */
export function sumsOf(Engine: EngineType, count: number): Promise<string> {
  const logic = Engine.G.TheGameLogic!, rust = (globalThis as unknown as { rust?: { isCalled: boolean; UPDATE(): void; exports: { play_sum(): number } } }).rust, runs: { UPDATE(): void } = rust ?? logic, { UPDATE } = runs, sums: string[] = []
  if (rust) rust.isCalled = true
  return new Promise(resolve => {
    runs.UPDATE = function () {
      UPDATE.call(runs)
      const frame = logic.getFrame()
      if (frame % 500 !== 0 || sums.at(-1)?.startsWith(`${frame} `)) return
      sums.push(`${frame} ${((rust ? rust.exports.play_sum() : logic.getCRC(Engine.CRC_RECALC)) >>> 0).toString(16)}`)
      if (sums.length < count) return
      runs.UPDATE = UPDATE
      resolve(sums.join('\n'))
    }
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

/** The camera to where the most trees are in the picture, from its usual height or from as high as it goes. How many there are */
export function lookAtWood(Engine: EngineType, isHigh: boolean): number {
  const { Coord3D, G, ICoord2D } = Engine, view = G.TheTacticalView!, { m_trees, m_numTrees } = G.TheTerrainRenderObject!.m_treeBuffer!, CELL = 100
  const places = m_trees.slice(0, m_numTrees).filter(({ treeType }) => treeType >= 0).map(({ location: { X, Y, Z } }) => new Coord3D(X, Y, Z)), cells = new Map<string, number>()
  if (places.length === 0) return 0
  const look = (x: number, y: number): void => {
    view.lookAt(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    view.setZoom(isHigh ? 100 : 1)
  }
  const at = new ICoord2D(), seen = (): number => places.filter(place => view.worldToScreen(place, at) && at.x > 0 && at.y > 0 && at.x < view.getWidth() && at.y < view.getHeight()).length
  // How many stand around each cell, as far as a picture reaches, and then which of the best ones shows the most
  const around = (x: number, y: number): number => {
    let sum = 0
    for (let j = y - 3; j <= y + 3; j++) for (let i = x - 3; i <= x + 3; i++) sum += cells.get(`${i} ${j}`) ?? 0
    return sum
  }
  for (const { x, y } of places) {
    const cell = `${Math.floor(x / CELL)} ${Math.floor(y / CELL)}`
    cells.set(cell, (cells.get(cell) ?? 0) + 1)
  }
  const best = [...cells.keys()].map(key => key.split(' ').map(Number) as [number, number]).map(([x, y]) => ({ x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, count: around(x, y) })).sort((a, b) => b.count - a.count).slice(0, 40)
  const counted = best.map(({ x, y }) => {
    look(x, y)
    return { x, y, count: seen() }
  }).sort((a, b) => b.count - a.count)[0]!
  look(counted.x, counted.y)
  return counted.count
}
