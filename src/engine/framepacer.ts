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
//
// All that is one frame of the logic behind, since the way to the next place is known only when that one has run. In a game over a network each order has a long way already. There what moves is shown on its way beyond the
// last frame too, where it will be if nothing happens to it.
//
// With m_isElsewhere another worker draws the pictures between and moves what is on its way (docs/two-threads.md). Here only the frames are counted then.

import { BRIDGED } from '../net/line.ts'
import { Clock } from './clock.ts'
import { Coord3D, type Drawable, FilterTypes, G, Matrix3D, type Network, ObjectID, type RenderObjClass, type View, W3DModelDraw } from './all.ts'

const fround = Math.fround

/** So many seconds of the game are made up for at most. What a machine is late beyond that nobody sees in a hurry. */
const LONGEST_CATCH_UP = 1
/** What takeLogicFrames gives for a picture between two frames. */
export const BETWEEN = -1
/** What goes farther in one frame of the logic was put there and did not move. */
const LEAP = 60
/** The time of the pictures ends so many frames behind the last one that has come: when the next one is due, and as long as it may be late. Then what moves stands still. */
export const FARTHEST = 1 + BRIDGED
/**
 * What moves is shown where it was so many frames before that time: part of its way it is known already where it goes, for the rest it goes on as before. With 0 all would be seen sooner still, but whatever stops or is pushed
 * would be shown too far and go back again, five times as often and twice as far.
 */
const BEHIND = 0.6
/** The time of the pictures comes nearer to that of the line by this part of what is between them in each frame. When more frames than this lie between them it is set. */
const PULL = 0.4
const LOST = 3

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
  /** Another worker draws them (docs/two-threads.md). Then each picture is a whole one and shows all where the logic has it, and none comes before there is a frame to run. */
  m_isElsewhere = false
  /** The other worker has pictures enough that nobody has seen yet: only the frames go on. */
  m_drawsNothing = false
  /** The processors have not enough time for all: of smoke and debris only what counts is made (src/browser/sparing.ts). */
  m_isSparing = false
  /** So many pictures a second the other worker shows. */
  m_shownFPS = 60
  /** Is the picture that is drawn now one of them? What a picture uses up is left for the next whole one then. */
  m_drawsBetween = false
  /** Seconds since the picture before, for what moves by the picture. */
  private m_updateTime = 0
  /** Frames of the logic that are due, with the part of the next one that has passed. Below 0 when the last one ran a little early. */
  private m_pendingFrames = 0
  private m_isForgiven = false
  /** The part of a frame of the logic that passes from one picture to the next. */
  private m_step = 1
  /** So many frames of the logic ran behind the last whole picture. */
  private m_ranFrames = 1
  /** The same behind the whole picture before that one, in a game over a network. */
  private m_ranBefore = 1
  /** How far this picture is on the way from the last whole picture to the frame of the logic that came behind it. In a game over a network it may be before that way, or beyond it. */
  private m_phase = 1
  // Only in a game over a network, whose line says when a frame of the logic runs.
  /** Frames of the logic that have run since the last whole picture, and time in frames. */
  m_ranSince = 0
  private m_sinceWhole = 0
  /** The time that the picture shows, in frames of the line, when it goes ahead of the last one. */
  private m_time = 0
  m_isAhead = false
  /** The frame of the logic that the last whole picture showed, and the one before it. */
  private m_drawnFrame = 0xffffffff
  private m_drawnBefore = 0xffffffff
  /** Frames of the logic that have run since the engine began, and when the last of them was due, by the clock of the page. */
  m_ran = 0
  m_ranAt = 0
  /** When this round began, and how long a frame of the logic lasts. */
  private m_now = 0
  private m_frameLasts = 1000 / 30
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
    return !(this.m_between || this.m_isElsewhere) || view.getTimeMultiplier() > 1 || view.isTimeFrozen() || !view.isCameraMovementFinished() ||
      G.TheDisplay!.isMoviePlaying() || isFiltered || (G.TheWritableGlobalData!.m_TiVOFastMode && G.TheGameLogic!.isInReplayGame())
  }

  /**
   * Does each round run what is due of the logic first, and then draw it? Also when a script flies the camera: whoever changed the order then would draw the frame in which the flight begins twice, and W3DDisplay.draw takes a
   * frame that it knows for frozen time and goes on until the camera is there.
   */
  isLogicFirst(): boolean { return this.m_isElsewhere && !G.TheNetwork?.isInGame() }

  /**
   * In a game over a network where another worker draws: does a round begin, so many milliseconds behind the last one? For a frame that has run and that nobody has seen, and for one that is due: when several are, they wait for a round
   * (runDue in src/browser/page/worker.ts). Without that whoever was three frames behind ran ten a second from then on, and did nothing between them.
   */
  isRoundDue(since: number): boolean { return this.m_ranSince > 0 || since > 100 || G.TheNetwork!.framesDue() > 0 }

  /** Where another worker draws: does the camera go on by itself between two pictures, as the player moves it? Not while it follows somebody or a script: then it has to keep step with what it looks at. */
  movesCamera(): boolean { return this.m_isElsewhere && !this.isCoupled() && G.TheTacticalView!.getCameraLock() === ObjectID.INVALID_ID && !G.TheInGameUI!.isCameraTrackingDrawable() }
  private m_cameraAt = 0
  /** Seconds since the camera was moved last. 0 but while it is. */
  private m_cameraTime = 0
  /** `move` makes up for the time that has passed for the camera. */
  moveCamera(move: () => void): void {
    const now = Clock.QueryPerformanceCounter(), passed = (now - this.m_cameraAt) / 1000
    this.m_cameraAt = now
    if (!this.movesCamera()) return
    this.m_cameraTime = passed > 0.25 ? 0 : passed
    move()
    this.m_cameraTime = 0
  }
  /** As getBaseOverUpdateFpsRatio, for the camera. */
  getCameraFpsRatio(): number { return this.movesCamera() ? fround(this.m_cameraTime * 30) : this.getBaseOverUpdateFpsRatio() }

  /** What has passed since the last round is no time of the game: a map was loaded, or nobody saw the page. */
  forgive(): void {
    this.m_pendingFrames = 0
    this.m_isForgiven = true
  }

  /** Before each round: so much time has passed since the last one. */
  update(passed: number, framesPerSecond: number): void {
    const seconds = this.m_isForgiven ? Math.min(passed, 1 / framesPerSecond) : passed
    this.m_isForgiven = false
    // The frame that a round of the original shows has run in the round before it.
    this.m_ranAt = this.m_now
    this.m_now = Clock.QueryPerformanceCounter()
    this.m_frameLasts = 1000 / framesPerSecond
    if (this.isCoupled()) {
      this.m_updateTime = 0
      this.m_pendingFrames = 0
      return
    }
    this.m_updateTime = Math.min(seconds, 0.2)
    this.m_step = Math.min(seconds * framesPerSecond, 1)
    this.m_pendingFrames = Math.min(this.m_pendingFrames + seconds * framesPerSecond, LONGEST_CATCH_UP * framesPerSecond)
  }

  /** When another worker draws: milliseconds from the last round until a frame of the logic is due. */
  getWait(framesPerSecond: number): number { return (1 - this.m_pendingFrames) * 1000 / framesPerSecond }

  /** How many frames the logic has to run in this round, or BETWEEN. */
  takeLogicFrames(): number {
    if (G.TheNetwork?.isInGame()) return this.takeNetworkPicture(G.TheNetwork)
    this.m_isAhead = false
    if (this.m_updateTime === 0) {
      this.m_ranFrames = this.m_phase = 1
      return 1
    }
    if (this.m_isElsewhere) {
      const due = Math.max(1, Math.floor(this.m_pendingFrames + 0.05))
      // Rounds without a limit run frames that are not due yet. When the clock counts again it does not wait until their time has come.
      this.m_pendingFrames = Math.max(-1, this.m_pendingFrames - due)
      this.m_ranAt = this.m_now - this.m_pendingFrames * this.m_frameLasts
      this.m_phase = 1
      this.m_ranFrames = due
      return due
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
   * In a game over a network the logic has run what was due, and this only says which picture comes: BETWEEN, or 0 for a whole one, which is the first behind a frame of the logic, or for the windows when none comes. The time
   * of the pictures runs on by itself and is pulled a little towards that of the line, so that what moves does not tremble with the line.
   */
  private takeNetworkPicture(network: Network): number {
    const last = network.getLastFrame()
    if (this.m_isElsewhere) {
      this.m_ranAt = Clock.QueryPerformanceCounter() - (network.getTime() - last) * 1000 / 30
      this.m_ranSince = 0
      this.m_isAhead = false
      this.m_phase = 1
      return 0
    }
    const step = this.m_updateTime * 30
    this.m_isAhead = step > 0
    this.m_sinceWhole += step
    const isWhole = this.m_ranSince > 0 || !this.m_isAhead || this.m_sinceWhole >= 1.5
    if (this.m_ranSince > 0) {
      this.m_ranBefore = this.m_ranFrames
      this.m_ranFrames = this.m_ranSince
    }
    if (isWhole) this.m_ranSince = this.m_sinceWhole = 0
    if (!this.m_isAhead) {
      this.m_phase = 1
      return 0
    }
    const time = this.m_time + step
    const off = Math.min(network.getTime(), last + 1) - time
    this.m_time = Math.abs(off) > LOST ? time + off : Math.min(time + off * Math.min(PULL * step, 1), last + FARTHEST)
    this.m_phase = 1 + (this.m_time - BEHIND - last) / this.m_ranFrames
    return isWhole ? 0 : BETWEEN
  }

  /** Not all frames that takeLogicFrames gave have run. */
  leftOver(frames: number): void {
    this.m_pendingFrames += frames
    this.m_ranAt -= frames * this.m_frameLasts
    this.m_ranFrames = Math.max(1, this.m_ranFrames - frames)
  }

  /** The rules go by a clock of their own, and so many frames of theirs are new. */
  ranByItself(frames: number, at: number): void {
    this.m_pendingFrames = 0
    this.m_ranFrames = frames
    this.m_ranAt = at
  }

  /** So many frames of the logic ran behind the last whole picture. What goes on by one step for each picture takes that many, or it would last longer on a slow graphics card. */
  getRanFrames(): number { return this.m_ranFrames }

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
    if (this.m_isAhead) return this.keepAhead(draw)
    const from = draw.m_drawnTransform
    const to = draw.getTransformMatrix()
    const isOnItsWay = this.m_phase < 1 && draw.m_drawnFrame === this.m_drawnBefore && this.isMoving(from, to)
    this.setOffset(draw, isOnItsWay ? from : null, to)
    draw.m_drawnTransform = (from ?? new Matrix3D()).set(to)
    draw.m_drawnBefore = null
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
    if (this.m_isAhead) return this.showAhead(draw)
    const isOnItsWay = this.isMoving(from, to)
    this.setOffset(draw, isOnItsWay ? from : null, to)
    if (!isOnItsWay) return

    mix(from, to, this.m_phase, between)
    this.showModels(draw, from)
  }

  /** The models stand where they were drawn when the drawable was at `drawnAt`. They go to `between`. */
  private showModels(draw: Drawable, drawnAt: Matrix3D): void {
    drawnAt.Get_Orthogonal_Inverse(inverse)
    Matrix3D.Multiply(between, inverse, between)
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      const drawn = draw.m_drawnModels[i]
      if (object && drawn) Matrix3D.Multiply(between, drawn, this.show(object))
    }
  }

  /** The same as keepDrawn in a game over a network. A frame with an order in it may have come before its time, so the way before the last one is kept too. */
  private keepAhead(draw: Drawable): void {
    const to = draw.m_drawnOlder ?? new Matrix3D()
    const before = draw.m_drawnTransform ?? new Matrix3D()
    const older = draw.m_drawnBefore ?? new Matrix3D()
    to.set(draw.getTransformMatrix())
    if (draw.m_drawnFrame !== this.m_drawnBefore) before.set(to)
    if (draw.m_drawnFrame !== this.m_drawnBefore || draw.m_drawnBefore === null) older.set(before)
    draw.m_drawnTransform = to
    draw.m_drawnBefore = before
    draw.m_drawnOlder = older
    draw.m_drawnFrame = this.m_drawnFrame
    const modules = draw.getDrawModules()
    for (let i = 0; i < modules.length; i++) {
      const module = modules[i]
      const object = module instanceof W3DModelDraw ? module.getRenderObject() : null
      if (object) (draw.m_drawnModels[i] ??= new Matrix3D()).set(object.Get_Transform())
    }
    this.showAhead(draw)
  }

  private showAhead(draw: Drawable): void {
    const { m_drawnTransform: at, m_drawnBefore: before, m_drawnOlder: older } = draw
    const isEarly = this.m_phase < 0
    const from = isEarly ? older : before
    const to = isEarly ? before! : at!
    if (!this.isMoving(from, to) && !(isEarly && this.isMoving(before, at!))) return void draw.m_shownOffset?.zero()
    mix(from!, to, isEarly ? Math.max(0, 1 + this.m_phase * this.m_ranFrames / this.m_ranBefore) : this.m_phase, between)
    const offset = (draw.m_shownOffset ??= new Coord3D())
    offset.x = fround(between.Row[3]! - at!.Row[3]!)
    offset.y = fround(between.Row[7]! - at!.Row[7]!)
    offset.z = fround(between.Row[11]! - at!.Row[11]!)
    this.showModels(draw, at!)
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
