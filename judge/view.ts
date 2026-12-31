/** The camera of a game without a screen: scripts move it, wait for it and freeze the time for it, as in a game that somebody sees. The judge has the same with GENERALS_JUDGE_VIEW. */
import { type Coord2D, Coord3D, G, HeadlessInGameUI, RTS, Snapshot, W3DView, type Xfer, ref } from '../src/engine/all.ts'

class UnseenView extends W3DView {
  override setCameraTransform(): void {}
  /** The way back to the corner of the map is over before a mission begins: while it loads, pictures are drawn. */
  override reset(): void {
    super.reset()
    while (!this.isCameraMovementFinished()) this.updateCameraMovements()
  }
  /** Without a picture the way of a scroll is no number. generals.patch has the same. */
  override scrollBy(delta: Coord2D): void {
    const { x, y } = this.m_pos
    super.scrollBy(delta)
    if (RTS.GENERALS) this.m_pos.set_Real_Real_Real(x, y, this.m_pos.z)
  }
  override update(): void {
    G.TheTerrainRenderObject!.m_needFullUpdate = false
    super.update()
  }
}

/** To be called before the engine begins. */
export function giveView(): void {
  HeadlessInGameUI.prototype.createView = () => new UnseenView()
}

let timeMultiplierCounter = 1

/** W3DDisplay::draw without a picture. */
export function updateView(): void {
  const view = G.TheTacticalView!, scripts = G.TheScriptEngine!
  if (!scripts.isTimeFast() && view.getTimeMultiplier() > 1) {
    if (--timeMultiplierCounter > 1) return
    timeMultiplierCounter = view.getTimeMultiplier()
  }
  const wait = view.isTimeFrozen() && !(scripts.isTimeFrozenDebug() || scripts.isTimeFrozenScript())
  do view.updateView()
  while (wait && !view.isCameraMovementFinished())
}

class ViewState extends Snapshot {
  override crc(): void {}
  override loadPostProcess(): void {}
  override xfer(xfer: Xfer): void {
    const view = G.TheTacticalView!, pos = new Coord3D()
    view.getPosition(pos)
    xfer.xferBool(ref(view.isCameraMovementFinished()))
    xfer.xferBool(ref(view.isTimeFrozen()))
    xfer.xferInt(ref(view.getTimeMultiplier()))
    xfer.xferReal(ref(pos.x))
    xfer.xferReal(ref(pos.y))
    xfer.xferReal(ref(view.getAngle()))
  }
}
/** Where the camera is, for the dump. */
export const viewState = new ViewState()
