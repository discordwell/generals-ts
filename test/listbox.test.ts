import assert from 'node:assert/strict'
import { test } from 'node:test'
import { _ListboxData, G, GadgetListBoxInput, GameWindow, GameWindowManagerDummy, GameWindowMessage, KEY_STATE_DOWN, KeyDefType } from '../src/engine/all.ts'

G.TheWindowManager = new GameWindowManagerDummy()
class TestWindow extends GameWindow {
  override winDrawBorder(): void {}
}

test('the arrow keys choose nothing in an empty list', () => {
  const list = new TestWindow()
  const data = new _ListboxData()
  data.selectPos = -1
  list.winSetUserData(data)
  for (const key of [KeyDefType.KEY_DOWN, KeyDefType.KEY_UP]) {
    GadgetListBoxInput(list, GameWindowMessage.GWM_CHAR, key, KEY_STATE_DOWN)
    assert.equal(data.selectPos, -1)
  }
})
