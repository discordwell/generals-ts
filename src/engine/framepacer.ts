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

import { type Drawable, FilterTypes, G, Matrix3D, type RenderObjClass, type View, W3DModelDraw } from './all.ts'

const fround = Math.fround

/** So many frames of the logic are made up for at most. When it is slower than its own pace, the game slows down, as the original does. */
const MaxCatchUpFrames = 4
/** What goes farther in one frame of the logic was put there and did not move. */
const LEAP = 60

const inverse = new Matrix3D()
const between = new Matrix3D()
const moved = new Matrix3D()

export class FramePacer {
  /** Are there pictures between the frames of the logic? */
  m_between = false
  /** Is the picture that is drawn now one of them? What a picture uses up is left for the next whole one then. */
  m_drawsBetween = false
  /** Seconds since the picture before, for what moves by the picture. */
  private m_updateTime = 0
  /** Frames of the logic that are due, with the part of the next one that has passed. */
  private m_pendingFrames = 1
  /** The part of a frame of the logic that passes from one picture to the next. */
  private m_step = 1
  /** The frame of the logic that the last whole picture showed. */
  m_drawnFrame = 0xffffffff
  /** What moveBetween has moved, and where it was. */
  private readonly m_objects: RenderObjClass[] = []
  private readonly m_places: Matrix3D[] = []

  /** Does each round draw one picture and run one frame of the logic? Films, fast forward and fades count pictures, and so does what scripts do with the camera. */
  isCoupled(): boolean {
    const view = G.TheTacticalView!
    const filter = view.getViewFilterType()
    // Black and white leaves FT_NULL_FILTER behind when it has faded out.
    const isFiltered = filter !== FilterTypes.FT_VIEW_DEFAULT && filter !== FilterTypes.FT_NULL_FILTER
    return !this.m_between || G.TheNetwork !== null || view.getTimeMultiplier() > 1 || view.isTimeFrozen() || !view.isCameraMovementFinished() || G.TheScriptEngine!.isTimeFast() ||
      G.TheDisplay!.isMoviePlaying() || isFiltered || (G.TheWritableGlobalData!.m_TiVOFastMode && G.TheGameLogic!.isInReplayGame())
  }

  /** Before each round: so much time has passed since the last one. */
  update(seconds: number, framesPerSecond: number): void {
    if (this.isCoupled()) {
      this.m_updateTime = 0
      this.m_pendingFrames = 1
      return
    }
    this.m_updateTime = Math.min(seconds, 0.2)
    this.m_step = Math.min(seconds * framesPerSecond, 1)
    this.m_pendingFrames = Math.min(this.m_pendingFrames + seconds * framesPerSecond, MaxCatchUpFrames)
  }

  /** How many frames the logic has to run in this round. */
  takeLogicFrames(): number {
    if (this.m_updateTime === 0) return 1
    // A frame is due with the picture that is nearest to it. Else a part of a frame that is left over stays for ever, and no picture between two frames lies in their middle.
    const due = Math.floor(this.m_pendingFrames + this.m_step / 2)
    this.m_pendingFrames -= due
    return due
  }

  /** How far this picture is on the way from the last frame of the logic that was drawn to the newest one. */
  getLogicFramePhase(): number {
    return Math.max(0, Math.min(this.m_pendingFrames, 1))
  }

  /** By this number is multiplied what moves by the picture at 30 pictures a second. */
  getBaseOverUpdateFpsRatio(): number {
    return this.m_updateTime === 0 ? 1 : fround(this.m_updateTime * 30)
  }

  /** With each whole picture: keeps where the drawable and its models are in it. */
  keepDrawn(draw: Drawable): void {
    draw.m_drawnTransform = (draw.m_drawnTransform ?? new Matrix3D()).set(draw.getTransformMatrix())
    draw.m_drawnFrame = this.m_drawnFrame
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      if (object) (draw.m_drawnModels[i] ??= new Matrix3D()).set(object.Get_Transform())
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
    let leap = 0
    let isMoving = false
    for (let i = 0; i < 12; i++) {
      if (from.Row[i] !== to.Row[i]) isMoving = true
      if (i % 4 === 3) leap = Math.max(leap, Math.abs(to.Row[i]! - from.Row[i]!))
    }
    if (!isMoving || leap > LEAP) return

    const phase = this.getLogicFramePhase()
    for (let i = 0; i < 12; i++) between.Row[i] = from.Row[i]! + (to.Row[i]! - from.Row[i]!) * phase
    from.Get_Orthogonal_Inverse(inverse)
    Matrix3D.Multiply(between, inverse, between)
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      const drawn = draw.m_drawnModels[i]
      if (!object || !drawn) continue
      const count = this.m_objects.push(object)
      const place = (this.m_places[count - 1] ??= new Matrix3D())
      place.set(object.Get_Transform())
      Matrix3D.Multiply(between, drawn, moved)
      object.Set_Transform(moved)
    }
  }

  /** Behind the picture: puts all of them back. The logic may ask where their bones are. */
  moveBack(): void {
    for (let i = 0; i < this.m_objects.length; i++) this.m_objects[i]!.Set_Transform(this.m_places[i]!)
    this.m_objects.length = 0
  }
}
