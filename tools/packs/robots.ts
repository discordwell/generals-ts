// Somebody who plays one of the example packs (packs/) to its end, by the orders that a player gives with the mouse: where to build, whom to train, where to go. judge/packplay.ts lets him play without a screen, tools/packpages.ts in a page
// and in a room of two. `robotFor` is sent into the page's worker as text, so it knows nothing but what it is given.

type EngineType = typeof import('../../src/engine/all.ts')
type Player = import('../../src/engine/all.ts').Player
type Thing = import('../../src/engine/all.ts').Object
type Template = import('../../src/engine/all.ts').ThingTemplate
type Place = import('../../src/engine/all.ts').Coord3D
type Order = number
export type Argument = number | boolean | Place | { real: number } | { id: number }
/** Hands an order on, as the mouse would */
export type Send = (player: Player, order: Order, words: Argument[]) => void
export interface Robot { look: (player: Player) => void; did: Record<string, number> }

/** `skill` from 0 to 1: how often he looks, and how well he chooses. */
export function robotFor(Engine: EngineType, pack: string, send: Send, skill = 1, seed = 1): Robot {
  const { Coord3D, G, GameMessage_Type: T, KindOfType, LegalBuildCode, CanMakeType, ObjectStatusTypes, Relationship, GUICommandType } = Engine
  const did: Record<string, number> = {}, done = (what: string): void => { did[what] = (did[what] ?? 0) + 1 }
  let state = seed * 2654435761 >>> 0
  const chance = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const things = (): Thing[] => {
    const all: Thing[] = []
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (!it.isEffectivelyDead()) all.push(it)
    return all
  }
  const isReady = (it: Thing): boolean => !it.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)
  const far = (a: Thing | { x: number; y: number }, b: Thing | { x: number; y: number }): number => {
    const p = 'x' in a ? a : a.getPosition()!, q = 'x' in b ? b : b.getPosition()!
    return Math.hypot(p.x - q.x, p.y - q.y)
  }
  const spot = (x: number, y: number): Place => new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
  const order = (player: Player, who: readonly Thing[], what: Order, ...words: Argument[]): void => {
    if (who.length === 0) return
    send(player, T.MSG_CREATE_SELECTED_GROUP, [true, ...who.map(it => ({ id: it.getID() }))])
    send(player, what, words)
  }
  /** What the buttons of somebody make, and by what name a pack calls it */
  const makes = (it: Thing): { title: string; thing: Template }[] => (G.TheControlBar!.findCommandSet(it.getCommandSetString())?.getFinalOverride().m_command ?? []).flatMap(button => {
    const thing = button && (button.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD || button.getCommandType() === GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT) ? button.getThingTemplate() : null
    return thing ? [{ title: thing.getDisplayName(), thing }] : []
  })
  const canMake = (it: Thing, thing: Template): boolean => G.TheBuildAssistant!.canMakeUnit(it, thing) === CanMakeType.CANMAKE_OK
  /** Why places were refused, by LegalBuildCode */
  const refused: Record<number, number> = {}
  const build = (player: Player, dozer: Thing, thing: Template, places: readonly { x: number; y: number }[]): boolean => {
    for (const { x, y } of places) {
      // To ask paints the ground red, where somebody looks.
      G.TheTerrainVisual?.removeAllBibs()
      const at = spot(x, y), angle = thing.getPlacementViewAngle()
      const why = G.TheBuildAssistant!.isLocationLegalToBuild(at, thing, angle, 0xff & ~0x40, dozer, player)
      if (why !== LegalBuildCode.LBC_OK) {
        refused[why] = (refused[why] ?? 0) + 1
        continue
      }
      order(player, [dozer], T.MSG_DOZER_CONSTRUCT, thing.getTemplateID(), at, { real: angle })
      done(`built ${thing.getDisplayName()}`)
      return true
    }
    return false
  }
  const isIdle = (it: Thing): boolean => it.getAIUpdateInterface()?.isIdle() ?? false
  /** Of a dozer at work the line above says yes too. So whoever has begun something waits until it stands, or nothing is ever finished. */
  const isBuilding = (mine: readonly Thing[]): boolean => mine.some(it => it.isKindOf(KindOfType.KINDOF_STRUCTURE) && !isReady(it))
  const train = (player: Player, factory: Thing, thing: Template): void => {
    const line = factory.getProductionUpdateInterface()
    if (!line || line.firstProduction()) return
    order(player, [factory], T.MSG_QUEUE_UNIT_CREATE, thing.getTemplateID(), line.requestUniqueUnitID())
    done(`trained ${thing.getDisplayName()}`)
  }
  const around = ({ x, y }: { x: number; y: number }, from: number, to: number): { x: number; y: number }[] => Array.from({ length: 160 }, (_, i) => {
    const away = from + (to - from) * i / 160, turn = chance() * 2 * Math.PI
    return { x: x + away * Math.cos(turn), y: y + away * Math.sin(turn) }
  })

  // ---- a tower defence: where a tower sees most of the road, and what one can pay
  const ROAD = [[-36, 38], [-10, 38], [18, 38], [32, 35], [37, 19], [32, 4], [18, 0], [-18, 0], [-32, -4], [-37, -19], [-32, -35], [-18, -38], [10, -38], [36, -38]].map(([x, y]) => ({ x: (x! + 60) * 10, y: (y! + 60) * 10 }))
  const steps = ROAD.slice(1).flatMap((to, i) => Array.from({ length: 8 }, (_, k) => ({ x: ROAD[i]!.x + (to.x - ROAD[i]!.x) * k / 8, y: ROAD[i]!.y + (to.y - ROAD[i]!.y) * k / 8 })))
  const PLAN = ['Hail', 'Needle', 'Hail', 'Well', 'Needle', 'Ember', 'Hail', 'Well', 'Spark', 'Ember', 'Hail', 'Spark', 'Needle', 'Ember', 'Spark']
  let turn = 0
  const towers = (player: Player): void => {
    const mine = things().filter(it => it.getControllingPlayer() === player)
    if (isBuilding(mine)) return
    for (const dozer of mine.filter(it => it.isKindOf(KindOfType.KINDOF_DOZER) && isIdle(it))) {
      const all = makes(dozer), wanted = all.find(({ title }) => title === PLAN[turn % PLAN.length]) ?? all[turn % Math.max(1, all.length)]
      if (!wanted || !canMake(dozer, wanted.thing)) continue // most of all: no money for it yet
      const isWell = wanted.title === 'Well', here = dozer.getPosition()!
      const seen = (p: { x: number; y: number }): number => steps.filter(step => far(step, p) < 200).length * (isWell ? -1 : 1) - far(p, here) / 90
      const places = Array.from({ length: Math.round(60 + 240 * skill) }, () => ({ x: 120 + chance() * 960, y: 120 + chance() * 960 })).filter(p => steps.every(step => far(step, p) > 92)).sort((p, q) => seen(q) - seen(p))
      if (build(player, dozer, wanted.thing, places)) turn++
      else done(`no place for ${wanted.title} ${JSON.stringify(refused)} from ${here.x.toFixed()},${here.y.toFixed()}`)
    }
  }

  // ---- one hill, one hero each
  const hill = (player: Player): void => {
    const all = things(), top = { x: 380, y: 380 }, me = all.find(it => it.getControllingPlayer() === player && it.isKindOf(KindOfType.KINDOF_INFANTRY))
    if (!me) return
    const others = all.filter(it => it.isKindOf(KindOfType.KINDOF_INFANTRY) && player.getRelationship(it.getTeam()) === Relationship.ENEMIES), near = others.filter(it => far(it, me) < 125).sort((a, b) => far(a, top) - far(b, top))[0]
    if (near && (far(near, top) < 70 || chance() < 0.5)) {
      order(player, [me], T.MSG_DO_ATTACK_OBJECT, { id: near.getID() })
      return done('throws')
    }
    if (far(me, top) < 30) return
    order(player, [me], T.MSG_DO_MOVETO, spot(top.x + 30 * (chance() - 0.5), top.y + 30 * (chance() - 0.5)))
    done('runs')
  }

  // ---- a side with wizards: power, a Barracks, gold, fire, and then to the enemy
  const wizards = (player: Player): void => {
    const all = things(), mine = all.filter(it => it.getControllingPlayer() === player), home = mine.find(it => it.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) ?? mine.find(it => it.isKindOf(KindOfType.KINDOF_STRUCTURE)) ?? mine[0]
    if (!home) return
    const has = (kind: Parameters<Thing['isKindOf']>[0]): Thing | undefined => mine.find(it => it.isKindOf(kind)), dozers = mine.filter(it => it.isKindOf(KindOfType.KINDOF_DOZER)), count = (title: string): number => mine.filter(it => it.getTemplate()!.getDisplayName() === title).length
    const isDark = !player.getEnergy()!.hasSufficientPower()
    for (const dozer of isBuilding(mine) ? [] : dozers.filter(isIdle)) {
      const kinds = [...(isDark || !has(KindOfType.KINDOF_FS_POWER) ? [KindOfType.KINDOF_FS_POWER] : []), ...(mine.filter(it => it.isKindOf(KindOfType.KINDOF_FS_BARRACKS)).length < (count('Gold Wizard') < 4 ? 1 : 3) ? [KindOfType.KINDOF_FS_BARRACKS] : [])]
      const wanted = kinds.flatMap(kind => makes(dozer).filter(({ thing }) => thing.isKindOf(kind))).find(({ thing }) => canMake(dozer, thing))
      if (wanted && build(player, dozer, wanted.thing, around(home.getPosition()!, 110, 420))) break
    }
    if (dozers.length === 0) for (const center of mine.filter(it => it.isKindOf(KindOfType.KINDOF_COMMANDCENTER))) { const dozer = makes(center).find(({ thing }) => thing.isKindOf(KindOfType.KINDOF_DOZER)); if (dozer && canMake(center, dozer.thing)) train(player, center, dozer.thing) }
    for (const barracks of mine.filter(it => it.isKindOf(KindOfType.KINDOF_FS_BARRACKS) && isReady(it))) {
      const title = count('Gold Wizard') < 3 ? 'Gold Wizard' : count('White Wizard') < 1 ? 'White Wizard' : count('Fire Wizard') < 6 || count('Gold Wizard') >= 8 ? 'Fire Wizard' : 'Gold Wizard', wanted = makes(barracks).find(it => it.title === title)
      if (wanted && canMake(barracks, wanted.thing)) train(player, barracks, wanted.thing)
    }
    const fire = mine.filter(it => it.getTemplate()!.getDisplayName() === 'Fire Wizard' && isIdle(it)), foes = all.filter(it => it.getControllingPlayer()?.isPlayableSide() && player.getRelationship(it.getTeam()) === Relationship.ENEMIES && it.isKindOf(KindOfType.KINDOF_STRUCTURE))
    // Who is there already goes on. The others wait at home until they are many.
    const there = fire.filter(it => far(it, home) > 700), here = fire.filter(it => far(it, home) <= 700)
    for (const group of [there, here.length < 24 ? [] : here]) {
      const first = group[0], goal = first && foes.sort((a, b) => far(a, first) - far(b, first))[0]?.getPosition()
      if (!goal) continue
      order(player, group, T.MSG_DO_ATTACKMOVETO, spot(goal.x, goal.y))
      done('marches')
    }
  }
  const look = { towers, hill, wizards }[pack]
  if (!look) throw new Error(`nobody knows how to play ${pack}`)
  return { look, did }
}
