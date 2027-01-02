// What each mission needs beside its map so that a second person, and in some a third, has an army of his own there (docs/own-armies.md): mostly one point. Ours, and not of the game's files. Not in the C++.

import { Begins, EACH_SECOND, type Partner, toLower } from './all.ts'

/** Where he begins and with what, and a store beside it where the map has none near */
interface Place { at: readonly [x: number, y: number]; store?: readonly [x: number, y: number]; hall?: readonly [x: number, y: number]; begins?: Begins; shares?: number }
interface Mission {
  /** For each who comes beside the first one, as many as have a good place there */
  places: readonly Place[]
  /** The map has as many players as there can be: the numbers of those whose places they take, who own nothing and do nothing in it. */
  instead?: readonly number[]
  /** As many robots as it has armies have won it to its end, and each had an army of his own while it lasted: a victory of one beside whom another has only a command center is none. Before that nobody is offered it. */
  isPlayed?: true
}

/** A sign for the name of a map's file, wherever it lies: FNV-1a */
export function signOfMap(map: string): string {
  let sign = 0x811c9dc5
  for (const letter of toLower(map.split(/[\\/]/).at(-1)!)) sign = Math.imul(sign ^ letter.charCodeAt(0), 0x01000193)
  return (sign >>> 0).toString(16).padStart(8, '0')
}

/** By the sign of the map: where each who comes beside the first one begins. */
const MISSIONS: Readonly<Record<string, Mission>> = {
  // Zero Hour: China 1 to 5, USA 5
  '69ac00c6': { places: [{ at: [450, 550], store: [250, 425] }, { at: [450, 850], store: [250, 975] }], isPlayed: true },
  'd213697f': { places: [{ at: [1750, 1300] }, { at: [1650, 2050], store: [1575, 2275] }], isPlayed: true },
  '8bcf11cc': { places: [{ at: [350, 600] }, { at: [900, 150] }], isPlayed: true },
  'a5732865': { places: [{ at: [600, 2800], store: [375, 2725] }, { at: [900, 3250], store: [825, 3025] }], isPlayed: true },
  '131decd2': { places: [{ at: [2750, 3200] }, { at: [3050, 3050], store: [2825, 2975] }], isPlayed: true },
  'eb5da8bf': { places: [{ at: [2100, 500], store: [2025, 275] }], isPlayed: true },
  // The Generals Challenge: against poisons, the nuclear one, superweapons, tanks, the hidden one, lasers, the air force, the last one
  'd5fce437': { places: [{ at: [550, 400], store: [500, 150] }], isPlayed: true },
  '62d29b2f': { places: [{ at: [400, 950] }], isPlayed: true },
  '10c878d4': { places: [{ at: [300, 450], store: [225, 225] }], isPlayed: true },
  'd92086dc': { places: [{ at: [750, 350], store: [675, 575] }], isPlayed: true },
  'a38f99d3': { places: [{ at: [2300, 400], store: [2525, 325] }], isPlayed: true },
  '678014f1': { places: [{ at: [350, 700], store: [275, 475] }], isPlayed: true },
  '9cd0a9d0': { places: [{ at: [600, 400], store: [525, 175] }], isPlayed: true },
  'a89ac66a': { places: [{ at: [500, 200], begins: Begins.WITH_BUILDER }], isPlayed: true },
  // Generals: USA 1, 3, 6, 7, GLA 4, 6, 7, 8, China 1, 2, 3
  'f7f592cf': { places: [{ at: [2500, 850] }], isPlayed: true },
  '3ad580a9': { places: [{ at: [700, 1350], store: [600, 1150] }], isPlayed: true },
  '1add3df5': { places: [{ at: [250, 1700], store: [175, 1475] }], instead: [14], isPlayed: true },
  '1396fd04': { places: [{ at: [2350, 950] }], isPlayed: true },
  '04468431': { places: [{ at: [700, 250], store: [525, 400], hall: [560, 270] }], isPlayed: true },
  '795086b7': { places: [{ at: [600, 250] }] },
  'e753e364': { places: [{ at: [1750, 300] }], isPlayed: true },
  '0735a8d5': { places: [{ at: [650, 250], store: [725, 475] }], isPlayed: true },
  '0a7295e2': { places: [{ at: [550, 1300] }], isPlayed: true },
  'd7deff3b': { places: [{ at: [450, 1300], store: [375, 1525] }], isPlayed: true },
  '485e57e8': { places: [{ at: [700, 2500], store: [475, 2425] }], isPlayed: true },
  // One base for two, and the second has somebody who builds: Zero Hour GLA 2; Generals USA 2, GLA 5, China 5
  '7c329667': { places: [{ at: [2650, 600], begins: Begins.WITH_BUILDER }, { at: [2600, 700], begins: Begins.WITH_BUILDER }], isPlayed: true },
  'a42b4596': { places: [{ at: [600, 850], begins: Begins.WITH_BUILDER }] },
  '8ae5655e': { places: [{ at: [1900, 1100], begins: Begins.WITH_BUILDER }], isPlayed: true },
  '270dd516': { places: [{ at: [2200, 600], begins: Begins.WITH_BUILDER }] },
  // Zero Hour's USA 1, which is full of players, and where nobody has a base at the beginning: USA 2, 4, GLA 1, 3, 4, 5
  '4a99b62b': { places: [{ at: [2600, 400] }], instead: [13], isPlayed: true },
  '2c69bf12': { places: [{ at: [600, 1300], begins: Begins.WITH_NOTHING, shares: EACH_SECOND }], instead: [14], isPlayed: true },
  'be67990c': { places: [{ at: [3100, 1100], begins: Begins.WITH_NOTHING }], isPlayed: true },
  'b1992e4e': { places: [{ at: [400, 1000], begins: Begins.WITH_BUILDER, shares: EACH_SECOND }, { at: [450, 1050], begins: Begins.WITH_BUILDER, shares: EACH_SECOND }], isPlayed: true },
  '05051514': { places: [{ at: [300, 650], begins: Begins.WITH_NOTHING, shares: EACH_SECOND }, { at: [300, 650], begins: Begins.WITH_NOTHING, shares: EACH_SECOND }], isPlayed: true },
  'a0f546cd': { places: [{ at: [1200, 350], begins: Begins.WITH_NOTHING, shares: 300 }, { at: [1200, 350], begins: Begins.WITH_NOTHING, shares: EACH_SECOND }], isPlayed: true },
  '11749f7a': { places: [{ at: [200, 3950], begins: Begins.WITH_NOTHING }, { at: [300, 900], begins: Begins.WITH_BUILDER }], isPlayed: true },
  // Generals: USA 4, 5, GLA 1, 2, China 4, 6, 7
  'c57bc868': { places: [{ at: [300, 1200], begins: Begins.WITH_NOTHING }] },
  '87900662': { places: [{ at: [400, 1050], begins: Begins.WITH_BUILDER }] },
  'd3a7bf0a': { places: [{ at: [0, 2223], begins: Begins.WITH_BUILDER, shares: 200 }], isPlayed: true },
  '395811a3': { places: [{ at: [700, 1700] }], isPlayed: true },
  'bdb81029': { places: [{ at: [250, 400], begins: Begins.WITH_NOTHING }] },
  '7ad8224f': { places: [{ at: [667, 139], begins: Begins.WITH_NOTHING, shares: 100 }] },
  '85f84f1c': { places: [{ at: [450, 800], begins: Begins.WITH_BUILDER, shares: EACH_SECOND }] },
}

/** Missions of a pack (docs/campaigns.md): their maps say themselves where the second one stands. So near to that point is his what stands there. */
const OF_PACK = new Map<string, Mission>(), NEAR_SECOND = 200
export function setOwnPlace(map: string, at: readonly [x: number, y: number] | null): void {
  if (at) OF_PACK.set(signOfMap(map), { places: [{ at, begins: Begins.WITH_NOTHING, shares: NEAR_SECOND }], isPlayed: true })
  else OF_PACK.delete(signOfMap(map))
}
const missionOf = (map: string): Mission | undefined => OF_PACK.get(signOfMap(map)) ?? MISSIONS[signOfMap(map)]

/** How many can play this mission with an army each: 1 where it has no line, or where nobody has tried it. */
export function mostArmies(map: string): number {
  const mission = missionOf(map)
  return mission?.isPlayed ? 1 + mission.places.length : 1
}

/** Those who come beside the first one, as the room has them: who they are, and here where they begin. */
export function partnersOn(map: string, who: readonly Pick<Partner, 'name' | 'color' | 'side'>[]): Partner[] {
  const mission = missionOf(map), places = mission?.places ?? []
  return who.slice(0, places.length).map((it, i) => ({ ...it, begins: places[i]!.begins ?? Begins.WITH_BASE, x: places[i]!.at[0], y: places[i]!.at[1], store: places[i]!.store ?? null, hall: places[i]!.hall ?? null, instead: mission!.instead?.[i] ?? -1, shares: places[i]!.shares ?? 0 }))
}
