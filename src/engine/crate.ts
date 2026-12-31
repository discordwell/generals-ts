// The way out of this engine's own drawing: the crate rust/draw takes over what somebody has put in here (docs/rust-draw.md). Nothing of it is in the C++.
//
// src/browser/rows.ts puts itself in when another worker draws. Without it `Crate.rows` stays null, and all is drawn here.

import type { Drawable, Line3DClass, ParticleSystem, RenderObjClass, RTS3DScene, SegmentedLineClass } from './all.ts'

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
   * The crate draws the particles of these systems, as they are now. `isInSight` is asked for the rows of those whose number on the screen has a limit. The answer: how many there are, and how many of those are in sight. Null
   * for a picture in which it has no part.
   */
  particles(systems: readonly ParticleSystem[], isInSight: (row: number) => boolean): { all: number; field: number } | null
  /** Does the crate draw this laser, stream, rope or tracer? Then it has seen how it looks now. */
  line(line: SegmentedLineClass | Line3DClass): boolean
  /** The crate draws here. */
  turn(stage: (typeof Stage)[keyof typeof Stage]): void
}

export const Crate = {
  rows: null as Rows | null,
  /** Whether the crate draws it in this picture. */
  has: (robj: RenderObjClass): boolean => robj.In_Crate,
}

/** So far beside the picture somebody may stand and still throw a shadow into it, or be in it before the camera has come to where it goes. */
export const BESIDE = 80
