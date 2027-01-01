// What each mission needs beside its map so that a second person has an army of his own there (docs/own-armies.md): mostly one point. Ours, and not of the game's files. Not in the C++.

import { Begins, type Partner, toLower } from './all.ts'

/** Where he begins and with what, and a store beside it where the map has none near */
interface Place { at: readonly [x: number, y: number]; store?: readonly [x: number, y: number]; begins?: Begins }
interface Mission {
  /** For each who comes beside the first one */
  places: readonly Place[]
  /** Two robots have won it to its end, each with an army of his own. Before that nobody is offered it. */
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
  '69ac00c6': { places: [{ at: [450, 550], store: [250, 425] }], isPlayed: true },
  'd213697f': { places: [{ at: [1750, 1300] }], isPlayed: true },
  '8bcf11cc': { places: [{ at: [350, 600] }], isPlayed: true },
  'a5732865': { places: [{ at: [600, 2800], store: [375, 2725] }], isPlayed: true },
  '131decd2': { places: [{ at: [2750, 3200] }] },
  'eb5da8bf': { places: [{ at: [2100, 500], store: [2025, 275] }], isPlayed: true },
  // The Generals Challenge: against poisons, the nuclear one, superweapons, tanks, the hidden one, lasers, the air force, the last one
  'd5fce437': { places: [{ at: [550, 400], store: [500, 150] }] },
  '62d29b2f': { places: [{ at: [400, 950] }], isPlayed: true },
  '10c878d4': { places: [{ at: [300, 450], store: [225, 225] }], isPlayed: true },
  'd92086dc': { places: [{ at: [750, 350], store: [675, 575] }], isPlayed: true },
  'a38f99d3': { places: [{ at: [2300, 400], store: [2525, 325] }], isPlayed: true },
  '678014f1': { places: [{ at: [350, 700], store: [275, 475] }], isPlayed: true },
  '9cd0a9d0': { places: [{ at: [600, 400], store: [525, 175] }], isPlayed: true },
  'a89ac66a': { places: [{ at: [550, 150], store: [800, 175] }] },
  // Generals: USA 1, 3, 6, 7, GLA 4, 6, 7, 8, China 1, 2, 3
  'f7f592cf': { places: [{ at: [2500, 850] }] },
  '3ad580a9': { places: [{ at: [700, 1350] }] },
  '1add3df5': { places: [{ at: [250, 1700], store: [175, 1475] }] },
  '1396fd04': { places: [{ at: [2350, 950] }] },
  '04468431': { places: [{ at: [700, 250], store: [525, 400] }] },
  '795086b7': { places: [{ at: [600, 250] }] },
  'e753e364': { places: [{ at: [1750, 300] }] },
  '0735a8d5': { places: [{ at: [650, 250], store: [725, 475] }] },
  '0a7295e2': { places: [{ at: [550, 1300] }] },
  'd7deff3b': { places: [{ at: [450, 1300], store: [375, 1525] }] },
  '485e57e8': { places: [{ at: [700, 2500], store: [475, 2425] }] },
}

/** How many can play this mission with an army each: 1 where it has no line, or where nobody has tried it. */
export function mostArmies(map: string): number {
  const mission = MISSIONS[signOfMap(map)]
  return mission?.isPlayed ? 1 + mission.places.length : 1
}

/** Those who come beside the first one, as the room has them: who they are, and here where they begin. */
export function partnersOn(map: string, who: readonly Pick<Partner, 'name' | 'color' | 'side'>[]): Partner[] {
  const places = MISSIONS[signOfMap(map)]?.places ?? []
  return who.slice(0, places.length).map((it, i) => ({ ...it, begins: places[i]!.begins ?? Begins.WITH_BASE, x: places[i]!.at[0], y: places[i]!.at[1], store: places[i]!.store ?? null }))
}
