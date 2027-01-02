// The crate rust/draw in the worker that draws, on the card of the Direct3D that plays the tapes: d3d8play.ts gives it its turns. docs/rust-draw.md

import { Stage } from '../engine/crate.ts'
import type { Errand } from '../net/errands.ts'
import { Drawing } from '../rust/drawing.ts'
import { type CrateHere, VIEW_WORDS } from './d3d8play.ts'
import { TELL, TOLD } from './d3d8tape.ts'
import { collectNow } from './garbage.ts'
import { COMPARES, picturesOf } from './larger.ts'
import { type OwnFile, type Beside, OwnModels, type OwnWish, type TreeWish } from './ownmodels.ts'
import { OwnGrounds, OwnPuffs } from './ownpaint.ts'

export class CratePlayer implements CrateHere {
  private readonly gl: WebGL2RenderingContext
  private readonly module: WebAssembly.Module
  /** Null before the engine has said the first word to it, and from when the card is lost until it says it again. */
  drawing: Drawing | null = null
  /** Hears of each texture with which it draws. */
  onBound: ((texture: WebGLTexture | null) => void) | null = null
  beside: Beside | null = null
  isUnseen = false
  private readonly begun = new Float32Array(VIEW_WORDS)
  /** How many of its units are in the picture. */
  visible = 0
  private isNew = true
  private enhance = 0
  private strength = 1
  /** When the better graphics were on last, and when our own ground. 0: what they alone need is no longer on the card. */
  private better = 0
  private grounds = 0
  private isBroken = false
  /** The one before: the next one goes on in its memory. */
  private last: Drawing | null = null
  private readonly broken: (error: unknown) => void
  readonly own: OwnGrounds
  private readonly puffs: OwnPuffs
  private readonly models: OwnModels

  /** `broken` hears why it does nothing any more. */
  constructor(gl: WebGL2RenderingContext, module: WebAssembly.Module, broken: (error: unknown) => void) {
    this.gl = gl
    this.broken = broken
    this.module = module
    this.own = new OwnGrounds(gl)
    this.puffs = new OwnPuffs(gl)
    this.models = new OwnModels(gl)
    this.last = new Drawing(gl, module, this.hear) // Whoever cannot make one says so now.
    this.last.destroy()
  }

  /** How many of our own pictures are still being drawn, and how many of our models are on their way: ownpaint.ts, ownmodels.ts */
  get waiting(): number { return this.own.waiting + this.puffs.waiting + this.models.waiting }
  get errand(): Errand { return this.models.turn.is }
  set errand(is: Errand) { this.models.turn.is = is }

  /** What breaks in it does not end the game: the engine draws by itself then. */
  private with<T>(work: (drawing: Drawing) => T): T | null {
    if (this.gl.isContextLost()) this.drawing = this.last = null
    if (!this.drawing) return null
    try {
      return work(this.drawing)
    } catch (error) {
      const { drawing } = this
      this.drawing = this.last = null // It has stopped in the middle of something.
      if (this.gl.isContextLost()) return null // In the middle of it, and then WebGL answers with nothing. That is no fault of the crate.
      this.isBroken = true
      drawing.destroy()
      this.broken(error)
      return null
    }
  }

  take(what: number, number: number, bytes: Uint8Array): void {
    if (what === TELL.AHEAD) return this.models.expect(JSON.parse(new TextDecoder().decode(bytes)) as OwnFile[])
    this.isNew = true
    if (what === TELL.OWN) return this.models.want(number, JSON.parse(new TextDecoder().decode(bytes)) as OwnWish)
    if (what === TELL.OWN_TREES) return this.models.wantTrees(JSON.parse(new TextDecoder().decode(bytes)) as (TreeWish | null)[])
    const name = TOLD[what]! as Exclude<(typeof TOLD)[number], 'set_own' | 'expect_own' | 'set_own_tree'>
    if (name !== TOLD[TELL.RESTART]) {
      return void this.with(drawing => {
        drawing.tell(name, number, bytes)
        if (what === TELL.GROUND) this.lookForGrounds(drawing, this.enhance) // While the map loads there is time to draw them.
      })
    }
    this.models.restart()
    this.with(drawing => drawing.destroy())
    collectNow() // The loading screen can wait for some milliseconds, and the next game has the room that the last one's models took.
    this.drawing = this.isBroken || this.gl.isContextLost() ? null : this.last = new Drawing(this.gl, this.module, this.hear, this.last)
  }
  private readonly hear = (texture: WebGLTexture | null): void => this.onBound?.(texture)
  addTexture(number: number, texture: WebGLTexture, layers: number, filters: Iterable<number>): void { this.with(drawing => drawing.addTexture(number, texture, layers, filters)) }
  setRelief(number: number, relief: Uint8Array): void { this.with(drawing => drawing.tell('set_relief', number, relief)) }
  drawGround(part: number, turn: Float32Array, numbers: Float32Array, phase: number, enhance: number, strength: number): void {
    this.with(drawing => {
      drawing.setEnhance(enhance, strength)
      this.lookForGrounds(drawing, enhance)
      drawing.drawGround(part, turn, numbers, phase)
    })
  }
  private lookForGrounds(drawing: Drawing, enhance: number): void {
    if (picturesOf(enhance) < 2) return
    this.grounds = performance.now()
    this.own.look(drawing, enhance)
  }
  pressTracks(view: Float32Array, enhance: number, strength: number): void {
    if (picturesOf(enhance) >= 2) this.with(drawing => {
      drawing.setEnhance(enhance, strength)
      drawing.pressTracks(view)
    })
  }
  layOnRoads(view: Float32Array, enhance: number): void { if (picturesOf(enhance) >= 2) this.with(drawing => drawing.layOnRoads(view)) }
  drawTracks(view: Float32Array, enhance: number): boolean { return picturesOf(enhance) >= 2 && this.with(drawing => drawing.drawTracks(view)) === true }
  shows(model: number, enhance: number, strength: number): boolean {
    return this.with(drawing => {
      drawing.setEnhance(enhance, strength)
      return drawing.shows(model)
    }) === true
  }
  swapTexture(from: WebGLTexture, to: WebGLTexture): void { this.with(drawing => drawing.swapTexture(from, to)) }
  draw(stage: number, view: Float32Array, enhance: number, strength: number, kept: number): void {
    this.with(drawing => {
      if (this.models.look(drawing, this.beside, number => drawing.isThere(number), (enhance >> 4 & 15) >= 1, !this.isUnseen)) this.isNew = true
      if (drawing.showOurs()) this.isNew = true
      let isSame = !this.isNew && enhance === this.enhance && strength === this.strength
      for (let i = 0; i < VIEW_WORDS && isSame; i++) isSame = this.begun[i] === view[i]
      if (!isSame) {
        this.begun.set(view)
        this.isNew = false
        drawing.setEnhance(this.enhance = enhance, this.strength = strength)
        this.visible = drawing.begin(view)
      }
      if (stage === Stage.EFFECTS && picturesOf(enhance) >= 1) this.puffs.look(drawing)
      drawing.drawPart(stage, kept)
      if (stage === Stage.EFFECTS && !this.isUnseen) drawing.prepareMore()
    })
  }
  skip(view: Float32Array, enhance: number, strength: number): void {
    this.with(drawing => {
      this.models.look(drawing, this.beside, number => drawing.isThere(number), (enhance >> 4 & 15) >= 1)
      drawing.setEnhance(enhance, strength)
      this.lookForGrounds(drawing, enhance)
      if (picturesOf(enhance) >= 1) this.puffs.look(drawing)
      this.isNew = true // None of it is drawn, so the next picture begins anew.
      drawing.begin(view)
    })
  }
  prepare(enhance: number): number { return this.with(drawing => drawing.prepare(enhance)) ?? 0 }
  open(width: number, height: number, enhance: number, strength: number): WebGLFramebuffer | null {
    return this.with(drawing => {
      drawing.setEnhance(enhance, strength)
      const now = performance.now()
      if (enhance > 0) this.better = now
      else if (this.better > 0 && now - this.better > COMPARES) {
        this.better = 0
        drawing.giveBack()
        this.models.giveBack()
        this.puffs.giveBack(drawing)
      }
      // A card that is too slow for them may still have all else.
      if (this.grounds > 0 && picturesOf(enhance) < 2 && now - this.grounds > COMPARES) {
        this.grounds = 0
        this.own.giveBack(drawing)
      }
      return drawing.openWorld(width, height)
    })
  }
  darken(view: Float32Array, color: number, mask: number): WebGLFramebuffer | null { return this.with(drawing => drawing.darkenWorld(view, color, mask)) }
  air(enhance: number, isSign: boolean): readonly number[] | null { return picturesOf(enhance) >= 2 ? this.with(drawing => drawing.air(isSign)) : null }
  beginWater(): void { this.with(drawing => drawing.beginWater()) }
  endWater(view: Float32Array): void { this.with(drawing => drawing.endWater(view)) }
  close(picture: WebGLFramebuffer): void { this.with(drawing => drawing.closeWorld(picture)) }
}
