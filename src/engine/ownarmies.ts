// What each mission needs beside its map so that a second person has an army of his own there (docs/own-armies.md): mostly one point. Ours, and not of the game's files. Not in the C++.

import { Begins, type Partner, toLower } from './all.ts'

interface Place { at: readonly [x: number, y: number]; begins?: Begins }

/** A sign for the name of a map's file, wherever it lies: FNV-1a */
export function signOfMap(map: string): string {
  let sign = 0x811c9dc5
  for (const letter of toLower(map.split(/[\\/]/).at(-1)!)) sign = Math.imul(sign ^ letter.charCodeAt(0), 0x01000193)
  return (sign >>> 0).toString(16).padStart(8, '0')
}

/** By the sign of the map: where each who comes beside the first one begins. `node tools/ownarmies.ts` says the signs, and whether everything has its place. */
const MISSIONS: Readonly<Record<string, readonly Place[]>> = {
  // Zero Hour
  '69ac00c6': [{ at: [450, 550] }], // China 1
  'd213697f': [{ at: [1750, 1200] }], // China 2
  'eb5da8bf': [{ at: [2100, 500] }], // USA 5
}

/** How many can play this mission with an army each: 1 where it has no line yet. */
export const mostArmies = (map: string): number => 1 + (MISSIONS[signOfMap(map)]?.length ?? 0)

/** Those who come beside the first one, as the room has them: who they are, and here where they begin. */
export function partnersOn(map: string, who: readonly Pick<Partner, 'name' | 'color' | 'side'>[]): Partner[] {
  const places = MISSIONS[signOfMap(map)] ?? []
  return who.slice(0, places.length).map((it, i) => ({ ...it, begins: places[i]!.begins ?? Begins.WITH_BASE, x: places[i]!.at[0], y: places[i]!.at[1] }))
}
