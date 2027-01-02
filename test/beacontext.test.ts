import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ControlBar, G, GadgetGameMessage, type GameWindow, GWS_ENTRY_FIELD, keepBeaconText, type Object as Thing, type Ref } from '../src/engine/all.ts'

// The bar is filled anew whenever something is destroyed anywhere, so of a message that somebody typed in a battle the last letters alone were left.
test('what is typed at a beacon stays when the bar is filled anew, and goes with the beacon', () => {
  let text = '', caption = '', focus: unknown = null
  const box = { winGetStyle: () => GWS_ENTRY_FIELD, winHide() {} } as unknown as GameWindow
  const beaconOf = (): Thing => ({ isLocallyControlled: () => true, getDrawable: () => ({ getCaptionText: () => caption }) }) as unknown as Thing
  G.TheNameKeyGenerator = { nameToKey: (name: string) => name } as never
  G.TheWindowManager = {
    winGetWindowFromId: (_: unknown, key: unknown) => String(key).endsWith('EditBeaconText') ? box : null, winGetFocus: () => focus, winSetFocus: (it: unknown) => void (focus = it),
    winSendSystemMsg: (_: unknown, message: number, given: Ref<string>, asked: Ref<string>) => void (message === GadgetGameMessage.GEM_SET_TEXT ? text = given.value : asked.value = text),
  } as never
  const show = (beacon: Thing): void => {
    keepBeaconText()
    focus = null // as the empty bar leaves it
    ControlBar.prototype.populateBeacon.call({ setPortraitByObject() {} } as never, beacon)
  }
  const [one, other] = [beaconOf(), beaconOf()]
  show(one)
  text = 'Attack he'
  show(one)
  assert.equal(text, 'Attack he')
  // It has been sent, and what comes back is what everybody reads.
  text = 'Attack here'
  caption = 'Attack her*'
  show(one)
  assert.equal(text, 'Attack her*')
  text = 'Attack her* now'
  caption = 'Attack her*'
  show(one)
  assert.equal(text, 'Attack her* now')
  text = 'half'
  show(other)
  assert.equal(text, 'Attack her*')
  // He has chosen something else meanwhile.
  text = 'half'
  focus = null
  show(other)
  assert.equal(text, 'Attack her*')
  G.TheWindowManager = null
})
