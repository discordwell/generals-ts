// The map that is edited, as plain data: what its file says (src/formats/map.ts), with a number for each thing, by which a deed can name it. Nothing in it is changed in place but by doc.ts, which knows the way back.
// What stands in a list has an `id`. It is the editor's own and not in the file: smaller ones come first there, and who comes back by undo has his old one.

import type { Blend, Building, Cliff, Lights, Point, Point3, Script as InFile, Texture } from '../formats/map.ts'

export type { Blank, Blend, Cliff, Lights, Point3, Sentence, Texture } from '../formats/map.ts'
export type Build = Building

/** What a property sheet says under a name: a text of single bytes, a whole number, yes or no, a number with a fraction, a text in all scripts. */
export type Value = string | number | boolean | { readonly real: number } | { readonly text: string }
export type Props = Readonly<Record<string, Value>>

/** Places are in the game's units, ten for a cell, from the lower left corner of what is played on. */
export type Spot = readonly [x: number, y: number]

/** Something that stands on the map: a thing by its name in the game's files, a way point, or one end of a road or a bridge. Of those the second end comes right behind the first. */
export interface Thing { readonly id: number; readonly name: string; readonly x: number; readonly y: number; readonly z: number; readonly angle: number; readonly flags: number; readonly props: Props }

/** What `flags` says of a thing (MapObject.h) */
export const FLAG = { roadFrom: 2, roadTo: 4, roadAngled: 8, bridgeFrom: 16, bridgeTo: 32, roadTight: 64, roadJoin: 128, noDraw: 256 } as const
export const isRoadEnd = ({ flags }: Thing): boolean => (flags & (FLAG.roadFrom | FLAG.roadTo | FLAG.bridgeFrom | FLAG.bridgeTo)) !== 0
export const isWayPoint = ({ props }: Thing): boolean => 'waypointID' in props

/** An area by its corners, or water. `number` is its number in the file. */
export interface Area {
  readonly id: number; readonly name: string; readonly layer: string; readonly number: number; readonly isWater: boolean; readonly isRiver: boolean; readonly riverStart: number
  readonly points: readonly Point3[]
}
/** From one way point to another, by their numbers in `waypointID` */
export interface Link { readonly id: number; readonly from: number; readonly to: number }

export interface Side { readonly id: number; readonly props: Props; readonly builds: readonly Build[] }
export interface Team { readonly id: number; readonly props: Props }

/** `side` is the id of the side whose it is, `group` that of its folder or 0. They stand in the order of `at`, which is the editor's own. */
export interface Folder { readonly id: number; readonly side: number; readonly at: number; readonly name: string; readonly isActive: boolean; readonly isSubroutine: boolean }
export interface Script extends InFile { readonly id: number; readonly side: number; readonly folder: number; readonly at: number }

/** A text that the mission shows, by the name that its sentences call it by. They lie in map.str beside the map. */
export interface Text { readonly id: number; readonly name: string; readonly text: string }

/** The ground. Each list of numbers has one for each corner of a cell, row by row from the south, with the border. */
export interface Ground {
  readonly width: number; readonly height: number; readonly border: number
  /** The upper right corners of what is played on: the first is that with which a game begins */
  readonly sizes: readonly Point[]
  readonly heights: Uint8Array
  readonly tiles: Int16Array; readonly blends: Int16Array; readonly thirds: Int16Array; readonly cliffs: Uint16Array
  /** A bit for each cell where nobody gets on the ground, in rows of whole bytes */
  readonly closed: Uint8Array
  readonly textures: readonly Texture[]
  readonly edgeTextures: readonly Texture[]
  /** Number 0 means none and is in neither list. */
  readonly blendKinds: readonly Blend[]
  readonly cliffKinds: readonly Cliff[]
}

/** The lists of a map */
export interface Lists { things: Thing; areas: Area; links: Link; sides: Side; teams: Team; folders: Folder; scripts: Script; texts: Text }
export interface MapData {
  ground: Ground
  world: Props
  lights: Lights
  readonly things: Map<number, Thing>
  readonly areas: Map<number, Area>
  readonly links: Map<number, Link>
  readonly sides: Map<number, Side>
  readonly teams: Map<number, Team>
  readonly folders: Map<number, Folder>
  readonly scripts: Map<number, Script>
  readonly texts: Map<number, Text>
  /** For mapfile.ts alone: how the file is made, so that it comes out as it went in */
  rest: unknown
}
