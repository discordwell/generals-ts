// The way out of this engine's own drawing: the crate rust/draw takes over what somebody has put in here (docs/rust-draw.md). Nothing of it is in the C++.
//
// src/browser/rows.ts puts itself in when another worker draws. Without it `Crate.rows` stays null, and all is drawn here.

import type { Drawable, DrawableInfo, RenderObjClass, RTS3DScene } from './all.ts'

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
  /** The crate draws here. */
  turn(stage: (typeof Stage)[keyof typeof Stage]): void
}

export const Crate = {
  rows: null as Rows | null,
  /** Whether the crate draws it in this picture. */
  has: (robj: RenderObjClass): boolean => (robj.Get_User_Data() as DrawableInfo | null)?.m_inCrate ?? false,
}

/** So far beside the picture somebody may stand and still throw a shadow into it, or be in it before the camera has come to where it goes. */
export const BESIDE = 80
