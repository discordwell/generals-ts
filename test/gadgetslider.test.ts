import assert from 'node:assert/strict'
import { test } from 'node:test'
import { _SliderData, G, GadgetGameMessage, GadgetHorizontalSliderSystem, GadgetVerticalSliderSystem, GameWindow, GameWindowManagerDummy, HORIZONTAL_SLIDER_THUMB_POSITION, ref } from '../src/engine/all.ts'

G.TheWindowManager = new GameWindowManagerDummy()
class TestWindow extends GameWindow {
  override winDrawBorder(): void {}
}

// Electronic Arts' text built with a compiler of today puts the thumb at -2147483648 as well, so the comparison with the C++ does not see this.
test('the thumb of a slider with an empty range stands at its start', () => {
  for (const [system, at] of [[GadgetHorizontalSliderSystem, [0, HORIZONTAL_SLIDER_THUMB_POSITION]], [GadgetVerticalSliderSystem, [0, 0]]] as const) {
    const slider = new TestWindow()
    const thumb = new TestWindow()
    const data = new _SliderData()
    data.numTicks = Infinity // what a list box computes when its rows fit
    slider.winSetUserData(data)
    slider.m_child = thumb
    thumb.winSetPosition(3, 5)

    system(slider, GadgetGameMessage.GSM_SET_SLIDER, 0, 0)

    const x = ref(-1)
    const y = ref(-1)
    thumb.winGetPosition(x, y)
    assert.deepEqual([x.value, y.value], at)
  }
})
