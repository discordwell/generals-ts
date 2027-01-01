import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, G, KEY_STATE_AUTOREPEAT, KEY_STATE_DOWN, KEY_STATE_UP, KeyDefType, Keyboard, type KeyboardIO } from '../src/engine/all.ts'

/** What a keyboard says in `milliseconds` in which it is asked so many times, when this key goes down at the first question */
function heard(milliseconds: number, times: number): number[] {
  const { timeGetTime } = Clock, states: number[] = [], events = [{ key: KeyDefType.KEY_ENTER, state: KEY_STATE_DOWN }]
  class Keys extends Keyboard {
    override getCapsState(): boolean { return false }
    override getKey(io: KeyboardIO): void { Object.assign(io, events.shift() ?? { key: KeyDefType.KEY_NONE, state: KEY_STATE_UP }) }
  }
  const keyboard = new Keys()
  let now = 50_000
  Clock.timeGetTime = () => now
  try {
    for (let i = 0; i < times; i++, now += milliseconds / times) {
      keyboard.UPDATE()
      for (const io of keyboard.m_keys) {
        if (io.key === KeyDefType.KEY_NONE) break
        if (io.key === KeyDefType.KEY_ENTER) states.push(io.state)
      }
    }
  } finally {
    Clock.timeGetTime = timeGetTime
  }
  return states
}
const again = (states: number[]): number => states.filter(state => state & KEY_STATE_AUTOREPEAT).length

test('a key that is only struck does not come again, however often the mouse moves and however many pictures there are', () => {
  G.TheLanguageFilter ??= null
  assert.deepEqual([again(heard(150, 3)), again(heard(150, 150)), heard(150, 150).length], [0, 0, 1])
})

test('a key that is held comes again after a third of a second, 30 times a second at any number of pictures', () => {
  for (const rate of [30, 60, 144, 1000]) assert.ok(Math.abs(again(heard(1000, rate)) - 19) <= 2, `${again(heard(1000, rate))} times at ${rate}`)
})
