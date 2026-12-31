// The crate rust/draw in the worker that draws, on the card of the Direct3D that plays the tapes: d3d8play.ts gives it its turns. docs/rust-draw.md

import { Drawing } from '../rust/drawing.ts'
import type { CrateHere } from './d3d8play.ts'
import { TOLD } from './d3d8tape.ts'

export class CratePlayer implements CrateHere {
  readonly drawing: Drawing
  private readonly begun = new Float32Array(32)
  /** How many of its units are in the picture. */
  visible = 0
  private isNew = true
  private enhance = 0

  constructor(gl: WebGL2RenderingContext, module: WebAssembly.Module) { this.drawing = new Drawing(gl, module) }

  take(what: number, number: number, bytes: Uint8Array): void {
    this.isNew = true
    this.drawing.tell(TOLD[what]!, number, bytes)
  }
  addTexture(number: number, texture: WebGLTexture, isFlat: boolean, filters: Iterable<number>): void { this.drawing.addTexture(number, texture, isFlat, filters) }
  draw(stage: number, view: Float32Array, enhance: number): void {
    let isSame = !this.isNew && enhance === this.enhance
    for (let i = 0; i < 32 && isSame; i++) isSame = this.begun[i] === view[i]
    if (!isSame) {
      this.begun.set(view)
      this.isNew = false
      this.drawing.setEnhance(this.enhance = enhance)
      this.visible = this.drawing.begin(view)
    }
    this.drawing.drawPart(stage)
  }
}
