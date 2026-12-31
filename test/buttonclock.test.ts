import assert from 'node:assert/strict'
import { test } from 'node:test'
import { _PushButtonData, type Display, FramePacer, G, GadgetButtonDrawInverseClock, GameWindow, GameWindowManagerDummy, ImageCollection, NameKeyGenerator, W3DGadgetPushButtonImageDraw } from '../src/engine/all.ts'

let clocks = 0
class TestWindow extends GameWindow {
  override winDrawBorder(): void {}
}
G.TheWindowManager = new GameWindowManagerDummy()
G.TheNameKeyGenerator = new NameKeyGenerator()
G.TheMappedImageCollection = new ImageCollection()
G.TheDisplay = { drawRemainingRectClock: () => void clocks++, drawFillRect() {}, drawOpenRect() {} } as unknown as Display

// The original and the reference have no pictures between the frames of the logic, so no comparison sees this.
test('the clock on a button stays in the pictures between two frames of the logic, and goes with the next whole one', () => {
  const pacer = (G.TheFramePacer = new FramePacer())
  const button = new TestWindow()
  button.winSetUserData(new _PushButtonData())
  const draw = (isBetween: boolean): number => {
    clocks = 0
    pacer.m_drawsBetween = isBetween
    W3DGadgetPushButtonImageDraw(button, button.winGetInstanceData()!)
    return clocks
  }
  GadgetButtonDrawInverseClock(button, 40, 0x64000000)
  assert.deepEqual([draw(true), draw(true), draw(false), draw(false)], [1, 1, 1, 0])
})
