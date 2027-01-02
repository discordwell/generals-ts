// What a panel of the editor gets to work with, and what it gives back: 'Map' is in edit.ts itself, others stand in PANELS there.

import type { MapDoc } from '../../../editor/doc.ts'
import type { Area, MapData, Thing } from '../../../editor/map.ts'
import type { Played } from '../../../editor/trace.ts'
import type { Files, Said } from '../../../packs/pack.ts'
import type { OnShelf, Shelf } from './shelf.ts'
import type { Beside, Chosen, GameNames, Kind } from './words.ts'

/** A map as it lies in the player's own game. `isHere`: what was made of it has its numbers, since it was opened from there. */
export interface Origin { readonly path: string; readonly bytes: Uint8Array; readonly beside: readonly Beside[]; readonly isHere: boolean }
/** Whose a map is. `origin`: that of the game out of which somebody has made it, also when he has it from a file, and then only what he has changed goes out. `stays`: why it cannot go out at all, or ''. */
export interface Whose { readonly origin: Origin | null; readonly stays: string }
/** What somebody has clicked on for a panel */
export interface Answer { thing: Thing | null; area: Area | null; x: number; y: number }

export interface Desk {
  /** The map, and what is done to it: doc.do(name, changes) is one step of undo. It hears of its own deeds too, and `redraw` is called behind each. */
  readonly doc: MapDoc
  readonly chosen: Chosen
  /** Things of the game by their names, with what stands on their buttons */
  readonly kinds: readonly Kind[]
  /** The armies there are, as America or GLA */
  readonly sides: readonly string[]
  readonly names: GameNames
  /** The first game */
  readonly isGenerals: boolean
  /** What does he click on next on the map? Null when he does something else. `ask(null)` takes the question back. */
  ask(what: 'thing' | 'area' | 'way point' | 'place' | null): Promise<Answer | null>
  /** Shows it on the map as chosen, and the camera goes there. */
  choose(chosen: Chosen): void
  lookAt(x: number, y: number): void
  /** What happened when he tried it last, or null */
  readonly played: Played | null
  /** This map as it lies in the browser, and the place where all his maps lie. Null: this browser keeps nothing. */
  readonly kept: OnShelf
  readonly shelf: Shelf | null
  /** Begins to look at the maps of both games, which takes some seconds the first time: whoseIs() needs them. */
  knowTheirs(): void
  whoseIs(on: OnShelf, map: MapData): Promise<Whose>
  /** Those that are the game's own sounds, each with a sentence */
  theirSounds(files: Files): Promise<Said[]>
  /** Another one of his in the place of this one, with the same tab */
  openMap(id: string): Promise<void>
  /** One line below the map */
  say(words: string, isWrong?: boolean): void
}
/** In a list: what belongs to this army first, of that what it builds, and what has no name for people last */
export const inUse = (army: string) => (a: Kind, b: Kind): number => Number(b.side === army) - Number(a.side === army) || Number(b.isBuilt) - Number(a.isBuilt) || Number(b.title !== '') - Number(a.title !== '') || (a.title || a.name).localeCompare(b.title || b.name)
/** Two places beside the map, and one over its lower edge. `redraw` is called when the map or what is chosen has changed, by whomever. */
export interface Panel { readonly left: HTMLElement; readonly right: HTMLElement; readonly below?: HTMLElement; redraw(): void; end?(): void }
export interface PanelKind { readonly name: string; open(desk: Desk): Panel }
/** The folder of a map of the game, by which it is known */
export const folderOf = (path: string): string => path.split('\\').at(-2) ?? ''
