// Not in the C++, where eight play: a slider beside the rows of a window that has one for each player, when more play than there are rows. The mouse wheel does the same.

import { G, GWS_MOUSE_TRACK, GWS_VERT_SLIDER, type GameWindow, GadgetSliderSetPosition, WIN_STATUS_ACTIVE, WIN_STATUS_ENABLED, WIN_STATUS_IMAGE, WinInstanceData, _SliderData, ref } from './all.ts'

/** Of a window of 800 by 600 */
const WIDTH = 21, GAP = 5

export class RowSlider {
  /** The player in the first row */
  first = 0
  private readonly last: number
  private readonly slider: GameWindow
  private readonly show: () => void

  /** `owner` hears of it: its callback gives GSM_SLIDER_TRACK to `track`. `top` and `bottom` are the last windows of the first and of the last row, both in `parent`. `show` writes the rows anew. */
  constructor(owner: GameWindow, parent: GameWindow, top: GameWindow, bottom: GameWindow, rows: number, players: number, show: () => void) {
    const [x, y, endX, endY, width, height] = [ref(0), ref(0), ref(0), ref(0), ref(0), ref(0)]
    top.winGetPosition(x, y)
    top.winGetSize(width, height)
    bottom.winGetPosition(endX, endY)
    const data = new _SliderData(), look = new WinInstanceData(), scale = G.TheDisplay!.getWidth() / 800
    look.init()
    look.m_style = GWS_VERT_SLIDER | GWS_MOUSE_TRACK
    this.last = data.maxVal = players - rows
    this.show = show
    this.slider = G.TheWindowManager!.gogoGadgetSlider(
      parent, WIN_STATUS_ACTIVE | WIN_STATUS_ENABLED | WIN_STATUS_IMAGE, Math.round(x.value + width.value + GAP * scale), y.value, Math.round(WIDTH * scale), endY.value + height.value - y.value, look, data, null, true,
    )!
    this.slider.winSetOwner(owner)
    GadgetSliderSetPosition(this.slider, this.last)
  }

  /** The player drags it. Its largest number is at the top. */
  track(slider: unknown, position: number): boolean {
    if (slider !== this.slider) return false
    this.first = this.last - position
    this.show()
    return true
  }
  /** So many rows on: by the wheel, or to somebody whom one wants to see. */
  by(rows: number): void {
    this.first = Math.min(this.last, Math.max(0, this.first + rows))
    GadgetSliderSetPosition(this.slider, this.last - this.first)
    this.show()
  }
}
