// Somebody who plays "Two Wolves" (packs/wolves), by the orders that a player gives with the mouse. judge/storyplay.ts lets him play without a screen, tools/wolfpages.ts in the page. Like tools/packs/robots.ts it is sent into
// the page's worker as text, so it knows nothing but what it is given.

import type { Robot, Send } from './robots.ts'

type EngineType = typeof import('../../src/engine/all.ts')
type Player = import('../../src/engine/all.ts').Player
type Thing = import('../../src/engine/all.ts').Object
type Spot = readonly [x: number, y: number]

/** careful: shoots at both bands from the cars, leads them at each other, and goes for what is left. slow looks each two seconds, late wakes the second band 20 seconds after the first. camps: each group goes for the camp beside it. all: everybody for the camp in the west. nothing: looks on. */
export const WOLF_PLAYERS = ['careful', 'slow', 'late', 'camps', 'all', 'nothing'] as const
export type WolfPlayer = (typeof WOLF_PLAYERS)[number]

/** One for each person: he leads what is his, and both see the whole map. */
export function wolfRobot(Engine: EngineType, send: Send, kind: WolfPlayer, seed = 1): Robot {
  const { Coord3D, G, GameMessage_Type: T, KEYNAME, KindOfType } = Engine
  const CAMP: Spot = [240, 765], QUARRY: Spot = [1390, 440], HILL: Spot = [905, 1490]
  const did: Record<string, number> = {}, now = (): number => G.TheGameLogic!.getFrame() / 30
  /** Once, with the second in which it was */
  const once = (what: string): boolean => did[what] === undefined && (did[what] = Math.round(now()), true)
  const late = (n: number): number => ((seed * 7919 + n * 104729) % 97) / 97 * 8 - 2
  const spotOf = (it: Thing): Spot => [it.getPosition()!.x, it.getPosition()!.y], far = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1]), isCar = (it: Thing): boolean => it.isKindOf(KindOfType.KINDOF_VEHICLE)
  const go = (player: Player, who: readonly Thing[], [x, y]: Spot, shoots: boolean): void => {
    if (who.length === 0) return
    send(player, T.MSG_CREATE_SELECTED_GROUP, [true, ...who.map(it => ({ id: it.getID() }))])
    send(player, shoots ? T.MSG_DO_ATTACKMOVETO : T.MSG_DO_MOVETO, [new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))])
  }
  const see = (player: Player): Record<'mine' | 'west' | 'east', Thing[]> => {
    const all: Record<'mine' | 'west' | 'east', Thing[]> = { mine: [], west: [], east: [] }
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
      const owner = it.getControllingPlayer()
      if (!owner || it.isEffectivelyDead() || !(it.isKindOf(KindOfType.KINDOF_INFANTRY) || isCar(it))) continue
      const name = owner === player ? 'mine' : ({ Enemy: 'west', Enemy2: 'east' } as const)[KEYNAME(owner.getPlayerNameKey())]
      if (name) all[name].push(it)
    }
    return all
  }

  // ---- as the story wants it
  const { gap, rate, few } = { careful: { gap: 4, rate: 1, few: 9 }, slow: { gap: 8, rate: 0.25, few: 9 }, late: { gap: 20, rate: 1, few: 16 } }[kind as 'careful'] ?? { gap: 0, rate: 1, few: 0 }
  const bands = (['west', 'east'] as const).map((name, n) => ({
    name, camp: n ? QUARRY : CAMP, waits: (n ? [1330, 850] : [330, 1120]) as Spot, shoots: 45 + late(n) + n * gap, car: 0, at: 0, from: new Map<number, Spot>(),
    way: (n ? [[1330, 620], [1230, 740], [1090, 790], [930, 775], [800, 755]] : [[370, 790], [560, 745], [780, 750], [960, 775], [1120, 790]]) as Spot[],
  }))
  let turn = -1, waited = 0
  const lure = (player: Player): void => {
    const t = now(), { mine, west, east } = see(player), cars = mine.filter(isCar), men = mine.filter(it => !isCar(it)), all = { west, east }
    if (Math.floor(t * 2 * rate) === turn || mine.length === 0) return
    turn = Math.floor(t * 2 * rate)
    if (once('the men go up the hill')) {
      go(player, men, HILL, false)
      for (const band of bands) {
        band.car = cars.find(it => spotOf(it)[0] < 800 === (band.name === 'west'))?.getID() ?? 0
        for (const it of all[band.name]) band.from.set(it.getID(), spotOf(it))
        go(player, cars.filter(it => it.getID() === band.car), band.waits, false)
      }
    }
    /** More than a few have left their places. */
    const isAwake = ({ name, from }: (typeof bands)[number]): boolean => all[name].filter(it => far(spotOf(it), from.get(it.getID()) ?? spotOf(it)) > 30).length > 3
    let between = Infinity
    for (const a of west) for (const b of east) between = Math.min(between, far(spotOf(a), spotOf(b)))
    if (between < 260 && bands.every(isAwake) && once('the bands see each other')) go(player, cars, [1000, 1230], false)
    if (did['the bands see each other'] === undefined) for (const band of bands) for (const car of cars.filter(it => it.getID() === band.car)) {
      if (!isAwake(band)) {
        if (t > band.shoots && once(`shoots at the ${band.name}`)) go(player, [car], band.camp, true)
        continue
      }
      const close = Math.min(...all[band.name].map(it => far(spotOf(it), spotOf(car))))
      if (once(`the ${band.name} comes`)) go(player, [car], band.way[0]!, false)
      else if (close < 210 && band.at < band.way.length - 1 && far(spotOf(car), band.way[band.at]!) < 60) go(player, [car], band.way[++band.at]!, false)
    }
    if (did['the bands see each other'] === undefined && t < 150) return
    if (did['all go for who is left'] === undefined && west.length + east.length > few && west.length > 2 && east.length > 2) return
    once('all go for who is left')
    // Whoever comes up is waited for. Whoever stays away is looked for, all together.
    const who = men.length > 0 ? men : mine, middle: Spot = [who.reduce((sum, it) => sum + spotOf(it)[0], 0) / who.length, who.reduce((sum, it) => sum + spotOf(it)[1], 0) / who.length], foe = [...west, ...east].map(spotOf).sort((a, b) => far(a, HILL) - far(b, HILL))[0]
    if (!foe) return
    if (far(foe, middle) < 400 && waited < 40) {
      if (waited++ === 0) go(player, mine, middle, true)
    } else if (Math.floor(t) % 5 === 0) go(player, mine, foe, true)
  }

  // ---- as somebody does who has read nothing
  const attack = (player: Player): void => {
    const { mine, west, east } = see(player), t = Math.floor(now())
    if (once('all attack')) for (const half of [0, 1]) go(player, mine.filter(it => (spotOf(it)[0] < 800 ? 0 : 1) === half), kind === 'all' || half === 0 ? CAMP : QUARRY, true)
    const foe = (west.length === 0 ? east : east.length === 0 ? west : [])[0]
    if (foe && t > 40 && t % 8 === 0) go(player, mine, spotOf(foe), true)
  }
  return { look: player => { if (now() >= 1 && kind !== 'nothing') (kind === 'camps' || kind === 'all' ? attack : lure)(player) }, did }
}
