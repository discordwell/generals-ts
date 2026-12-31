/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 TheSuperHackers
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Written anew after FramePacer.h and FramePacer.cpp of GeneralsX, for a loop that somebody else calls. Showing what moves between two frames of the logic is not in there.
//
// In the original each round of the loop draws one picture and runs one frame of the logic, 30 a second, and what moves on the screen moves by the picture. With m_between the logic keeps
// that pace and everything that counts pictures stays with it. In the rounds between, only the camera scrolls, and what moves is drawn on its way. When a picture takes too long, the logic catches up.
// Each picture shows what moves where it is at its time, also the one in which the logic runs: few screens show a whole number of pictures for each frame of the logic.

import { Coord3D, type Drawable, FilterTypes, G, Matrix3D, type Network, type RenderObjClass, type View, W3DModelDraw } from './all.ts'

const fround = Math.fround

/** So many frames of the logic are made up for at most. When it is slower than its own pace, the game slows down, as the original does. */
const MaxCatchUpFrames = 4
/** What takeLogicFrames gives for a picture between two frames. */
export const BETWEEN = -1
/** What goes farther in one frame of the logic was put there and did not move. */
const LEAP = 60

const inverse = new Matrix3D()
const between = new Matrix3D()

/** What stands `phase` of the way from one place to the other. Two frames of the logic are so near to each other that turns need nothing better. */
function mix(from: Matrix3D, to: Matrix3D, phase: number, result: Matrix3D): Matrix3D {
  for (let i = 0; i < 12; i++) result.Row[i] = from.Row[i]! + (to.Row[i]! - from.Row[i]!) * phase
  return result
}

export class FramePacer {
  /** Are there pictures between the frames of the logic? */
  m_between = false
  /** Is the picture that is drawn now one of them? What a picture uses up is left for the next whole one then. */
  m_drawsBetween = false
  /** Seconds since the picture before, for what moves by the picture. */
  private m_updateTime = 0
  /** Frames of the logic that are due, with the part of the next one that has passed. Below 0 when the last one ran a little early. */
  private m_pendingFrames = 0
  /** The part of a frame of the logic that passes from one picture to the next. */
  private m_step = 1
  /** So many frames of the logic ran behind the last whole picture. */
  private m_ranFrames = 1
  /** How far this picture is on the way from the last whole picture to the frame of the logic that came behind it. */
  private m_phase = 1
  /** Frames of the logic since the last round that was no picture between. Only in a game over a network. */
  private m_sinceWhole = 0
  /** A button or a key has come since the engine has heard the player. */
  m_isPressed = false
  /** The frame of the logic that the last whole picture showed, and the one before it. */
  private m_drawnFrame = 0xffffffff
  private m_drawnBefore = 0xffffffff
  /** The models that are on their way in this picture, where they are shown, and where they belong. */
  private readonly m_objects: RenderObjClass[] = []
  private readonly m_shown: Matrix3D[] = []
  private readonly m_places: Matrix3D[] = []

  /** Does each round draw one picture and run one frame of the logic? Films, fast forward and fades count pictures, and so does what scripts do with the camera. */
  isCoupled(): boolean {
    const view = G.TheTacticalView!
    const filter = view.getViewFilterType()
    // Black and white leaves FT_NULL_FILTER behind when it has faded out.
    const isFiltered = filter !== FilterTypes.FT_VIEW_DEFAULT && filter !== FilterTypes.FT_NULL_FILTER
    return !this.m_between || view.getTimeMultiplier() > 1 || view.isTimeFrozen() || !view.isCameraMovementFinished() ||
      G.TheDisplay!.isMoviePlaying() || isFiltered || (G.TheWritableGlobalData!.m_TiVOFastMode && G.TheGameLogic!.isInReplayGame())
  }

  /** Before each round: so much time has passed since the last one. */
  update(seconds: number, framesPerSecond: number): void {
    if (this.isCoupled()) {
      this.m_updateTime = 0
      this.m_pendingFrames = 0
      return
    }
    this.m_updateTime = Math.min(seconds, 0.2)
    this.m_step = Math.min(seconds * framesPerSecond, 1)
    this.m_pendingFrames = Math.min(this.m_pendingFrames + seconds * framesPerSecond, MaxCatchUpFrames)
  }

  /** How many frames the logic has to run in this round, or BETWEEN. */
  takeLogicFrames(): number {
    if (G.TheNetwork?.isInGame()) return this.takeNetworkFrames(G.TheNetwork)
    if (this.m_updateTime === 0) {
      this.m_ranFrames = this.m_phase = 1
      return 1
    }
    this.m_phase = Math.max(0, Math.min((this.m_ranFrames - 1 + this.m_pendingFrames) / this.m_ranFrames, 1))
    // The next frame runs behind the last picture that does not need it yet. Times are not exact: a tenth of a step decides nothing.
    const slack = this.m_step / 10
    if (this.m_pendingFrames + this.m_step <= 1 + slack) return BETWEEN
    const due = Math.max(1, Math.ceil(this.m_pendingFrames - slack))
    this.m_pendingFrames -= due
    this.m_ranFrames = due
    return due
  }

  /**
   * In a game over a network the line says when a frame is due, and this one only shows the way from one frame to the next. Its time runs on by itself and is pulled a little towards the line at each frame, so that what
   * moves does not tremble with the line. 0 is a round for the windows, while the clock of the game stands still.
   */
  private takeNetworkFrames(network: Network): number {
    const due = network.framesDue()
    if (this.m_updateTime === 0) {
      this.m_ranFrames = this.m_phase = 1
      return due
    }
    this.m_phase = Math.max(0, Math.min((this.m_ranFrames - 1 + this.m_pendingFrames) / this.m_ranFrames, 1))
    this.m_sinceWhole += this.m_step
    if (due === 0 && this.m_sinceWhole < 1.5) return BETWEEN
    this.m_sinceWhole = 0
    if (due > 0) {
      const wanted = 1 - this.m_step / 2
      this.m_pendingFrames = wanted + Math.max(-0.3, Math.min((this.m_pendingFrames - wanted) * 0.9, 0.3)) - due
      this.m_ranFrames = due
    }
    return due
  }

  /** Not all frames that takeLogicFrames gave have run. */
  leftOver(frames: number): void {
    this.m_pendingFrames += frames
    this.m_ranFrames = Math.max(1, this.m_ranFrames - frames)
  }

  /** By this number is multiplied what moves by the picture at 30 pictures a second. */
  getBaseOverUpdateFpsRatio(): number {
    return this.m_updateTime === 0 ? 1 : fround(this.m_updateTime * 30)
  }

  /** Before a whole picture that shows this frame of the logic. */
  beginDrawn(frame: number): void {
    this.m_drawnBefore = this.m_drawnFrame
    this.m_drawnFrame = frame
  }

  /** With each whole picture: keeps where the drawable and its models are in it, and shows them on their way there. */
  keepDrawn(draw: Drawable): void {
    const from = draw.m_drawnTransform
    const to = draw.getTransformMatrix()
    const isOnItsWay = this.m_phase < 1 && draw.m_drawnFrame === this.m_drawnBefore && this.isMoving(from, to)
    this.setOffset(draw, isOnItsWay ? from : null, to)
    draw.m_drawnTransform = (from ?? new Matrix3D()).set(to)
    draw.m_drawnFrame = this.m_drawnFrame
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      if (!object) continue
      const drawn = draw.m_drawnModels[i]
      if (isOnItsWay && drawn) mix(drawn, object.Get_Transform(), this.m_phase, this.show(object))
      ;(draw.m_drawnModels[i] = drawn ?? new Matrix3D()).set(object.Get_Transform())
    }
  }

  /**
   * Puts the models of a drawable where they are on their way from the last whole picture to where the logic has it already. The logic takes the models along, but without what the drawable
   * does to them when it is drawn (it pitches and rolls), so the way begins at the places that keepDrawn has kept.
   */
  moveBetween(draw: Drawable, view: View): void {
    const from = draw.m_drawnTransform
    const to = draw.getTransformMatrix()
    if (from === null || draw.m_drawnFrame !== this.m_drawnFrame) return draw.draw(view) // It has just come into sight.
    const isOnItsWay = this.isMoving(from, to)
    this.setOffset(draw, isOnItsWay ? from : null, to)
    if (!isOnItsWay) return

    mix(from, to, this.m_phase, between)
    from.Get_Orthogonal_Inverse(inverse)
    Matrix3D.Multiply(between, inverse, between)
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      const drawn = draw.m_drawnModels[i]
      if (object && drawn) Matrix3D.Multiply(between, drawn, this.show(object))
    }
  }

  private isMoving(from: Matrix3D | null, to: Matrix3D): from is Matrix3D {
    if (from === null) return false
    let isMoving = false
    for (let i = 0; i < 12; i++) {
      if (from.Row[i] !== to.Row[i]) isMoving = true
      if (i % 4 === 3 && Math.abs(to.Row[i]! - from.Row[i]!) > LEAP) return false
    }
    return isMoving
  }

  /** The place for where this model is shown in this picture. */
  private show(object: RenderObjClass): Matrix3D {
    const count = this.m_objects.push(object)
    this.m_places[count - 1] ??= new Matrix3D()
    return (this.m_shown[count - 1] ??= new Matrix3D())
  }

  private setOffset(draw: Drawable, from: Matrix3D | null, to: Matrix3D): void {
    if (from === null) return void draw.m_shownOffset?.zero()
    const left = this.m_phase - 1
    const offset = (draw.m_shownOffset ??= new Coord3D())
    offset.x = fround((to.Row[3]! - from.Row[3]!) * left)
    offset.y = fround((to.Row[7]! - from.Row[7]!) * left)
    offset.z = fround((to.Row[11]! - from.Row[11]!) * left)
  }

  /** What is drawn at the place of an object goes with its model. */
  follow(draw: Drawable, place: Coord3D): void {
    if (this.m_between && draw.m_shownOffset) place.add(draw.m_shownOffset)
  }

  /** Before the picture, when everything knows where it belongs. */
  moveOut(): void {
    for (let i = 0; i < this.m_objects.length; i++) {
      const object = this.m_objects[i]!
      this.m_places[i]!.set(object.Get_Transform())
      object.Set_Transform(this.m_shown[i]!)
    }
  }

  /** Behind the picture. The logic may ask where their bones are. */
  moveBack(): void {
    for (let i = 0; i < this.m_objects.length; i++) this.m_objects[i]!.Set_Transform(this.m_places[i]!)
    this.m_objects.length = 0
  }
}
