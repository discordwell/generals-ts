// A map's file as plain data, for the editor: mapfile.ts reads it and writes it again to the same bytes. Nothing in it is changed in place but by doc.ts, which knows the way back.
// What stands in a list has an `id`. It is the editor's own and not in the file: smaller ones come first there, and who comes back by undo has his old one.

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
  readonly points: readonly (readonly [x: number, y: number, z: number])[]
}
/** From one way point to another, by their numbers in `waypointID` */
export interface Link { readonly id: number; readonly from: number; readonly to: number }

/** A building that a computer has or will build. `rest` is what newer files say besides. */
export interface Build {
  readonly name: string; readonly kind: string; readonly x: number; readonly y: number; readonly z: number; readonly angle: number; readonly isThere: boolean; readonly rebuilds: number
  readonly rest?: { readonly script: string; readonly health: number; readonly whines: boolean; readonly isUnsellable: boolean; readonly isRepairable: boolean }
}
export interface Side { readonly id: number; readonly props: Props; readonly builds: readonly Build[] }
export interface Team { readonly id: number; readonly props: Props }

/** What fills a blank in a sentence. `is` is its kind (Parameter::ParameterType). */
export interface Blank { readonly is: number; readonly int: number; readonly real: number; readonly text: string; readonly at?: readonly [x: number, y: number, z: number] }
/** A sentence by its inner name, as 'NAMED_DESTROYED' */
export interface Sentence { readonly is: string; readonly blanks: readonly Blank[] }
/** `side` is the id of the side whose it is, `group` that of its folder or 0. They stand in the order of `at`, which is the editor's own. */
export interface Folder { readonly id: number; readonly side: number; readonly at: number; readonly name: string; readonly isActive: boolean; readonly isCalled: boolean }
export interface Script {
  readonly id: number; readonly side: number; readonly folder: number; readonly at: number
  readonly name: string; readonly comment: string; readonly ifComment: string; readonly doComment: string
  readonly isActive: boolean; readonly isOnce: boolean; readonly easy: boolean; readonly normal: boolean; readonly hard: boolean; readonly isCalled: boolean
  /** Seconds between two looks, 0 for each frame */
  readonly every: number
  /** One of these lists has to hold, all of it */
  readonly when: readonly (readonly Sentence[])[]
  readonly then: readonly Sentence[]
  readonly otherwise: readonly Sentence[]
}

/** A texture of the ground, and where its tiles begin in the list of all */
export interface Texture { readonly name: string; readonly first: number; readonly tiles: number; readonly wide: number }
/** How a second texture fades in over a cell (TBlendTileInfo) */
export interface Blend { readonly tile: number; readonly horiz: number; readonly vert: number; readonly right: number; readonly left: number; readonly inverted: number; readonly long: number; readonly edge: number }
/** How a texture hangs on a steep cell (TCliffInfo) */
export interface Cliff { readonly tile: number; readonly corners: readonly number[]; readonly flip: number; readonly bent: number }

/** The ground. Each list of numbers has one for each corner of a cell, row by row from the south, with the border. */
export interface Ground {
  readonly width: number; readonly height: number; readonly border: number
  /** The upper right corners of what is played on, from the lower left corner on */
  readonly edges: readonly Spot[]
  readonly heights: Uint8Array
  readonly tiles: Int16Array; readonly blends: Int16Array; readonly thirds: Int16Array; readonly cliffs: Uint16Array
  /** A bit for each cell where nobody gets on the ground, in rows of whole bytes */
  readonly closed: Uint8Array
  readonly textures: readonly Texture[]
  readonly edgeTextures: readonly Texture[]
  /** The first of each of these stands for none and is not in the file. */
  readonly blendKinds: readonly Blend[]
  readonly cliffKinds: readonly Cliff[]
}

/** Nine numbers: what shines from everywhere, what shines from one side, and the way of that light */
export type Light = readonly number[]
/** 1 morning, 2 afternoon, 3 evening, 4 night. For each of these the lights of the ground and of things, three each, as they stand in the file */
export interface Lights { readonly time: number; readonly all: readonly (readonly Light[])[]; readonly shadow: number | null }

/** The lists of a map */
export interface Lists { things: Thing; areas: Area; links: Link; sides: Side; teams: Team; folders: Folder; scripts: Script }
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
  /** For mapfile.ts alone: what of the file nobody here understands or changes, such as the numbers of its words, so that it comes out as it went in. */
  rest: unknown
}
