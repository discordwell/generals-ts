// Where the page looks: rust/engine/src/eyes.rs. Whoever is far from there, and not chosen, is told of twice a second only, and his twin sleeps: the client leaves him out.

import { Coord3D, Crate, type Drawable, G, Large, ObjectID, type Object as Thing, W3DTankDraw, W3DTankTruckDraw, W3DTruckDraw } from '../engine/all.ts'
import { Bytes } from './words.ts'

/**
 * So far beyond what the camera sees somebody stands who is told of in each frame: as far as the largest thing reaches, or its shadow, and then as far as the camera and he go until the next frame.
 * Between two frames it is enough when EDGE of it are left.
 */
const MARGIN = 300, EDGE = 180

const corners = Array.from({ length: 4 }, () => new Coord3D())

export class Eyes {
  private readonly bytes = new Bytes()
  /** What Rust has been told: x and y of the lower corner, and of the upper one */
  private told = [0, 0, 0, 0]
  private isOn = false
  /** For tests: the same picture has to come when nobody sleeps. */
  isOff = false

  /** By the rules Original all stay awake: thousands play by the others. */
  private look(): number[] | null {
    const view = G.TheTacticalView
    if (this.isOff || !Large.on || !view || G.TheWritableGlobalData!.m_headless) return null
    view.getScreenCornerWorldPointsAtZ(corners[0]!, corners[1]!, corners[2]!, corners[3]!, 0)
    // Who flies is seen nearer to the camera than what is below him.
    const camera = view.get3DCameraPosition(), xs = [camera.x, ...corners.map(({ x }) => x)], ys = [camera.y, ...corners.map(({ y }) => y)]
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    return box.every(Number.isFinite) ? box : null
  }

  /** Whether somebody at a place has to be told of in each frame. For who tells of them himself (src/guest/twins.ts). */
  near(): (x: number, y: number) => boolean {
    const box = this.look()
    return box ? (x, y) => x > box[0]! - MARGIN && y > box[1]! - MARGIN && x < box[2]! + MARGIN && y < box[3]! + MARGIN : () => true
  }
  /** What goes into the room before a frame. `hearsAll`: of each shot, wherever it falls. In a mission its scripts speak of units that nobody sees: there each has a twin. */
  tell(hearsAll: boolean): Uint8Array {
    const bytes = this.bytes.empty(), box = this.look()
    this.isOn = box !== null
    if (!box) return bytes.done()
    this.told = [box[0]! - MARGIN, box[1]! - MARGIN, box[2]! + MARGIN, box[3]! + MARGIN]
    bytes.real(...this.told)
    bytes.int((hearsAll ? 1 : 0) | (G.TheGameLogic!.isInSinglePlayerGame() || (globalThis as { hasAllTwins?: boolean }).hasAllTwins ? 0 : 2)) // tools/play.ts sets it.
    const say = (draw: Drawable | null | undefined): void => {
      const thing = draw?.getObject()
      if (thing) bytes.int(thing.getID())
    }
    G.TheInGameUI!.getAllSelectedDrawables().forEach(say)
    say(G.TheGameClient!.findDrawableByID(G.TheInGameUI!.getMousedOverDrawableID()))
    const followed = G.TheTacticalView!.getCameraLock()
    if (followed !== ObjectID.INVALID_ID) bytes.int(followed)
    return bytes.done()
  }

  /** Whether the camera has gone beyond what was told. */
  get isBeyond(): boolean {
    const box = this.isOn ? this.look() : null, { told } = this
    return box !== null && (box[0]! - EDGE < told[0]! || box[1]! - EDGE < told[1]! || box[2]! + EDGE > told[2]! || box[3]! + EDGE > told[3]!)
  }

  /** For tests: whether somebody at this place could be in the picture. */
  sees(x: number, y: number): boolean {
    const box = this.look()
    return box === null || (x > box[0]! && y > box[1]! && x < box[2]! && y < box[3]!)
  }
}

/** Whether the client passes by this one: nobody sees it. */
export function letSleep(thing: Thing, isAwake: boolean): void {
  const draw = thing.getDrawable()
  if (draw?.isLent()) Crate.lender!.end(draw)
  draw?.setAsleep(!isAwake)
  if (isAwake) return
  // Nobody is there any more to stop its dust, and it would rise where it was seen last.
  for (const module of draw?.getDrawModules() ?? []) {
    if (module instanceof W3DTankDraw) module.stopMoveDebris()
    else if (module instanceof W3DTruckDraw || module instanceof W3DTankTruckDraw) module.enableEmitters(false)
  }
}
