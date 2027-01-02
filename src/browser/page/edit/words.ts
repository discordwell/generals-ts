// What the page of the editor and the worker that shows its map say to each other, all of it under the one word 'edit'.

import type { OfGame } from '../../../editor/blanks.ts'
import type { CountryName } from '../../../editor/countries.ts'
import type { Deed } from '../../../editor/doc.ts'
import type { MapData, Props } from '../../../editor/map.ts'
import type { Played } from '../../../editor/trace.ts'

export interface Camera { x: number; y: number; angle: number; zoom: number }
/** A file in the folder of a map beside it, as its own rules and texts */
export interface Beside { name: string; bytes: Uint8Array }
/** `size`: how wide and how high what is played on is, in the game's units, or null where the game's list of maps does not say */
/** `isMission`: it stands in a campaign of the game. */
export interface MapEntry { path: string; title: string; isMission: boolean; isOfGame: boolean; players: number; size: readonly [x: number, y: number] | null }
/** A thing of the game, for the list from which one takes them. `sort` is one of the original's (EditorSortingNames). */
/** `room` is how far it reaches around its middle. `isBuilt`: some army has a button that makes it. What the game has for its films alone is often called the same. */
export interface Kind { name: string; title: string; side: string; sort: string; room: number; isBuilt: boolean }
/** `width` is that of a road in the game's units. */
export interface RoadKind { name: string; width: number; isBridge: boolean }
/** What sentences speak of by a name of the game. `soldiers` has for each army the one in whom a new group begins. */
export interface GameNames {
  readonly lists: Readonly<Partial<Record<OfGame, readonly string[]>>>
  /** `isPlayed`: somebody can choose it for a skirmish. */
  readonly armies: readonly { readonly name: string; readonly title: string; readonly side: string; readonly isPlayed: boolean }[]
  readonly soldiers: Readonly<Record<string, string>>
}
export interface Chosen { things: number[]; areas: number[] }

/** What a click on the map does */
export type Tool =
  | { is: 'choose' }
  /** Puts a thing of this kind there. Pulling turns it. */
  | { is: 'put'; name: string; props: Props }
  /** Way points, each with a way from the one before */
  | { is: 'way' }
  /** An area or water by its corners */
  | { is: 'area'; isWater: boolean; level: number }
  /** Works on the ground as long as the button is down. `radius` is in cells, `strength` from 0 to 1. */
  | { is: 'brush'; does: Brush; radius: number; strength: number; texture: string }
  /** A river or a road by the places that it goes through. `width` of a river is in cells. */
  | { is: 'line'; draws: 'river'; width: number }
  | { is: 'line'; draws: 'road'; kind: string; bridge: string }
  /** Trees as long as the button is down */
  | { is: 'wood'; radius: number; strength: number; country: CountryName }
  /** A click is its middle, and pulling turns it. */
  | { is: 'village'; size: number; country: CountryName }
  /** What he clicks on is the answer to a question of a panel, and nothing is done to it. */
  | { is: 'ask'; for: 'thing' | 'area' | 'way point' | 'place' }
export type Brush = 'raise' | 'lower' | 'flatten' | 'soften' | 'ramp' | 'paint'
/** A texture for the ground: `picture` has 32 by 32 points, four bytes each */
export interface Swatch { name: string; title: string; sort: string; picture: Uint8ClampedArray<ArrayBuffer> | null }
export interface Shows { steep: boolean; names: boolean; ways: boolean; areas: boolean }

export type ToStage =
  | { do: 'lists' }
  /** The pictures of these textures */
  | { do: 'swatches'; names: string[] }
  | { do: 'read'; path: string }
  | { do: 'open'; map: MapData; beside: Beside[]; camera: Camera | null }
  | { do: 'deed'; deed: Deed }
  | { do: 'tool'; tool: Tool }
  | { do: 'chosen'; chosen: Chosen }
  | { do: 'shows'; shows: Shows }
  | { do: 'look at'; x: number; y: number }
  /** `x` and `y` are parts of the picture, from 0 to 1. */
  | { do: 'pointer'; what: 'down' | 'move' | 'up' | 'double'; button: number; x: number; y: number; shift: boolean; ctrl: boolean; alt: boolean }
  | { do: 'wheel'; notches: number; x: number; y: number }
  /** Goes on until it is said anew: to the right, up, and against the clock */
  | { do: 'scroll'; x: number; y: number; turn: number }
  /** Leaves what is half done: the way goes on no more, the corners are gone. */
  | { do: 'escape' }
  | { do: 'finish' }
  | { do: 'play'; map: MapData; isFromHere: boolean }
  | { do: 'back' }

export type FromStage =
  | { is: 'lists'; maps: MapEntry[]; kinds: Kind[]; sides: string[]; names: GameNames; grounds: Swatch[]; roads: RoadKind[] }
  | { is: 'swatches'; all: Swatch[] }
  | { is: 'map'; path: string; bytes: Uint8Array; beside: Beside[] }
  | { is: 'open' }
  /** A tool has done it, and the stage shows it already. */
  | { is: 'deed'; deed: Deed }
  | { is: 'chosen'; chosen: Chosen }
  | { is: 'at'; x: number; y: number; height: number }
  | { is: 'answer'; thing: number | null; area: number | null; x: number; y: number }
  | { is: 'playing' }
  /** The game is over, or he has left it. */
  | { is: 'over'; played: Played }
  | { is: 'failed'; why: string }
