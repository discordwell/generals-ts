// What a panel of the editor gets to work with, and what it gives back: 'Map' is in edit.ts itself, others stand in PANELS there.

import type { MapDoc } from '../../../editor/doc.ts'
import type { Area, MapData, Thing } from '../../../editor/map.ts'
import type { Played } from '../../../editor/trace.ts'
import type { OnShelf, Shelf } from './shelf.ts'
import type { Beside, Chosen, GameNames, Kind } from './words.ts'

/** A map as it lies in the player's own game. `isHere`: what was made of it has its numbers, since it was opened from there. */
export interface Origin { readonly path: string; readonly bytes: Uint8Array; readonly beside: readonly Beside[]; readonly isHere: boolean }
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
  /** The map of the game out of which somebody has made this one, also when he has it from a file. Null: it is his own. */
  originOf(on: OnShelf, map: MapData): Promise<Origin | null>
  /** Another one of his in the place of this one, with the same tab */
  openMap(id: string): Promise<void>
  /** One line below the map */
  say(words: string, isWrong?: boolean): void
}
/** Two places beside the map, and one over its lower edge. `redraw` is called when the map or what is chosen has changed, by whomever. */
export interface Panel { readonly left: HTMLElement; readonly right: HTMLElement; readonly below?: HTMLElement; redraw(): void; end?(): void }
export interface PanelKind { readonly name: string; open(desk: Desk): Panel }
/** The folder of a map of the game, by which it is known */
export const folderOf = (path: string): string => path.split('\\').at(-2) ?? ''
