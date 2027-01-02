// The way out of this engine's own drawing: the crate rust/draw takes over what somebody has put in here (docs/rust-draw.md). Nothing of it is in the C++.
//
// src/browser/rows.ts puts itself in when another worker draws. Without it `Crate.rows` stays null, and all is drawn here.

import type { AABoxClass, BaseHeightMapRenderObjClass, Drawable, HAnimClass, Line3DClass, ParticleSystem, RenderObjClass, RTS3DScene, SegmentedLineClass, SnowManager, ThingTemplate, TPropType, W3DBridge, W3DModelDraw, Vector3, W3DPropBuffer, W3DTreeBuffer } from './all.ts'

/** Where in the picture the crate has its turn. */
export const Stage = {
  /** Before the ground, the roads and what lies on them */
  GROUND: 0,
  /** What nobody sees through, behind the ground and the dark spots below soldiers */
  SOLID: 1,
  /** The volumes of shadows go into the stencil buffer, after those of this engine and before the one pass that darkens. */
  SHADOWS: 2,
  /** What is seen through, before the particles */
  GLASS: 3,
  /** What burns, smokes and shines, behind all else of the world */
  EFFECTS: 4,
  /** Bridges that a map lays like roads, where the engine draws its own: behind the ground and before all that lies on them */
  BRIDGES: 5,
} as const

export interface Rows {
  /** Before the scene is looked through for a picture. */
  begin(scene: RTS3DScene): void
  /**
   * Does the crate draw this object of the scene? It is not hidden, and has a drawable or is what a player remembers. Then nothing here does, neither the object nor its shadow, and it is not looked at again before `write`.
   * It may stand a little beside the picture.
   */
  takes(robj: RenderObjClass, draw: Drawable | null): boolean
  /** How all look that were taken. */
  write(): void
  /**
   * Before somebody is seen for the first time (readahead.ts): whether the crate will draw this model of this kind of thing, some of whose bones the engine will hold itself, or not. It gets it now then, and the engine needs none
   * of the model's pictures.
   */
  learn(robj: RenderObjClass, thing: ThingTemplate, isHeld: boolean): boolean
  /** Whether the crate will draw this model and put the color of its player in by itself. Then one model does for all players, and nobody here has to make one in each color. */
  putsColorIn(robj: RenderObjClass): boolean
  /** These models may be seen soon, all at once and for a moment, and there is time now to fetch what we have of our own for them. Names of anything else are among them. */
  expect(names: Iterable<string>): void
  /** An animation of a model that it has learnt. */
  learnAnimation(robj: RenderObjClass, anim: HAnimClass): void
  /**
   * The crate draws the particles of these systems, as they are now. `box` is around all that is in sight.
   * The answer: how many there are, and how many of those whose number on the screen has a limit.
   */
  particles(systems: readonly ParticleSystem[], box: AABoxClass): { all: number; field: number }
  /** Does the crate draw this snow? */
  snow(manager: SnowManager): boolean
  /** Does the crate draw this laser, stream, rope or tracer? Then it has seen how it looks now. */
  line(line: SegmentedLineClass | Line3DClass): boolean
  /** The crate draws here. */
  turn(stage: (typeof Stage)[keyof typeof Stage]): void
  /** All volumes of shadows are in these bits of the stencil buffer (0: there are none), and the next draw darkens what is inside of them. The better light does it in its own way, and leaves that draw out. */
  darken(color: number, mask: number): void
  /** What is drawn from here on, or until here, is the surface of water. */
  water(isBegin: boolean): void
  /** What is drawn from here on lies on the ground and has the light of the map in the colours of its corners: 1 roads and bridges, 2 the marks of blasts. Or it is 3, a white sign for the player. 0: until here. */
  painted(what: 0 | 1 | 2 | 3): void
  /** These bridges of the map come now. For some there may be ones of our own, and those the crate draws here. */
  bridges(shown: readonly W3DBridge[]): void
  /** What is drawn from here on is this one, and nobody sees it where the crate has drawn ours. Null: until here. */
  instead(bridge: W3DBridge | null): void
  /** The world of this picture is drawn. What comes now lies flat on the screen. */
  done(): void
  /** How somebody looks now who was drawn before, in a word. */
  lookAgain(robj: RenderObjClass, draw: Drawable, isShrouded: boolean): string
  /** The row that he would get now if the client drew him. Another one comes in its place with the next question. */
  rowOf(robj: RenderObjClass, draw: Drawable, isShrouded: boolean): Uint32Array
}

/** With ?rust: the engine in Rust draws by itself whom the client has nothing new to say of (src/rust/lent.ts). */
export interface Lender {
  /** Somebody was drawn, and this is his row, with the meshes that are hidden behind the first 32. `isMan`: one of our own men stands in his place. */
  offer(robj: RenderObjClass, draw: Drawable, row: Uint32Array, others: Uint32Array, isMan: boolean, isShrouded: boolean): void
  /** Behind the last of them */
  settle(): void
  /** Before anything is done for somebody who is lent: whether nothing has to be. `isDue`: all of him is looked at. If not, the client has him back from now on. */
  goesOn(draw: Drawable, isDue: boolean): boolean
  end(draw: Drawable): void
  /** The model of somebody who is lent goes to where it was seen last, with its turrets: somebody asks for a place on it. */
  bring(draw: Drawable): void
  /** The crate has forgotten all models, or draws no more. */
  endAll(): void
  /** The rows of all of them for a picture of this moment, in the order of their numbers, and behind them the controls. */
  draw(time: number): { units: number; controls: number; words: Uint32Array } | null
}

/** What of the ground is drawn */
export const GroundPart = {
  /** Each cell with its two pictures */
  CELLS: 0,
  /** The third pictures, where three kinds of ground meet */
  THIRDS: 1,
  /** All of it once more, with nothing but what is thrown on it: the shroud */
  BARE: 2,
  TREES: 3,
  /** The dark spots below them */
  TREE_SPOTS: 4,
} as const
export type GroundPart = (typeof GroundPart)[keyof typeof GroundPart]

export interface GroundRows {
  /** Another map, or its heights or its light have changed. */
  tell(terrain: BaseHeightMapRenderObjClass): void
  /** It has been drawn once, behind the loading screen, and all of the map was there: what else is made of it does not wait for the next pictures. */
  madeNow(): void
  /** A draw like any other, with the states and textures that are set. `thrown`: so many of them, behind its own ones, lie over all of it. */
  draw(part: GroundPart, thrown: number): void
  /** A blast of this radius leaves its mark there. */
  burn(place: Vector3, radius: number): void
}

export interface TreeRows {
  /** Which kinds there are, where they stand and how, as far as it has changed. */
  tell(trees: W3DTreeBuffer): void
  /** Draws like any others, with the states and textures that are set. `sways`: how those of each way to sway stand, in three numbers for each, in the last picture and in this one. */
  draw(sways: Float32Array): void
  drawSpots(): void
}

/** Small things of the map that the logic does not know: with several players, and wherever not all details are on, those are benches, lamps, stalls, planters and a hundred more. */
export interface PropRows {
  /** Whether the crate draws those of this kind: there is a model of our own for it. */
  has(type: TPropType): boolean
  /** Where they stand, as far as something has changed (`m_version`). */
  tell(props: W3DPropBuffer): void
}

/** What vehicles press into the ground with "Graphics: Upscaled". The original's tracks are recorded as ever, and the card says which of both it shows. */
export interface TrackRows {
  /** `whose` vehicle stands at another place, and somebody sees it. `picture`: that of its tread, by its rules. */
  leave(whose: W3DModelDraw, picture: string): void
  /** It goes on somewhere else, unseen or through the air. */
  lift(whose: W3DModelDraw): void
  /** What is drawn from here on, or until here, are the tracks of the original. */
  turn(isBegin: boolean): void
}

export const Crate = {
  /** It forgets all that it knows. The next game has other models, and lets the textures of this one go. */
  renew: null as (() => void) | null,
  rows: null as Rows | null,
  ground: null as GroundRows | null,
  trees: null as TreeRows | null,
  props: null as PropRows | null,
  tracks: null as TrackRows | null,
  lender: null as Lender | null,
  /** Whether the crate draws it in this picture. */
  has: (robj: RenderObjClass): boolean => Crate.rows !== null && robj.In_Crate,
}

/** So far beside the picture somebody may stand and still throw a shadow into it, or be in it before the camera has come to where it goes. */
export const BESIDE = 80
