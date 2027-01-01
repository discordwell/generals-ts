import assert from 'node:assert/strict'
import { test } from 'node:test'
import { StepDown } from '../src/browser/stepdown.ts'

/** So many seconds of pictures, as `card` says for what is on: how long one takes the card, and how long it is to the next. What was on in each of them. */
function play(steps: StepDown, seconds: number, card: (enhance: number) => { took: number; gap: number }): number[] {
  const seen: number[] = []
  let gap = 1000 / 60
  for (let now = 0; now < 1000 * seconds; now += gap) {
    const { enhance } = steps.next(now), { took } = card(enhance)
    gap = card(enhance).gap
    seen.push(enhance)
    steps.took(took, gap, 1000 / 60, now + gap)
  }
  return seen
}

// Measured on an M4 Max: 36 pictures a second with the first step of the light, and its clock said 4.6 ms, so it stayed there for ever.
test('a step with which pictures come late goes, also when the clock of the card says that there is time', () => {
  const seen = play(new StepDown(0x321, 0xff), 240, enhance => enhance & 15 ? { took: 4.6, gap: 28 } : { took: 5.4, gap: 1000 / 60 })
  assert.equal(seen[0], 0x321)
  const without = seen.indexOf(0x320)
  assert.ok(without > 0 && without < 5 * 36, `it goes within five seconds, not at picture ${without}`)
  assert.ok(seen.slice(without).every(enhance => enhance === 0x320), 'and stays away')
})

test('when pictures come late whatever is on, all comes back, and is left alone for long', () => {
  const seen = play(new StepDown(0x324, 0xff), 300, () => ({ took: 4.6, gap: 28 }))
  const last = seen.findLastIndex(enhance => enhance !== 0x324)
  assert.ok(last > 0 && last < 20 * 36, `it is asked once, until picture ${last}`)
})

test('our own ground goes when a card is too slow for it, and the round shapes stay; it comes back where there is room', () => {
  // For a picture of an old laptop: our own ground takes it twice as long as the game's.
  const slow = (enhance: number): { took: number; gap: number } => enhance >> 8 > 1 ? { took: 26, gap: 100 / 3 } : { took: 9, gap: 1000 / 60 }
  const seen = play(new StepDown(0x324, 0xff0), 300, slow), without = seen.indexOf(0x120)
  assert.ok(without > 0 && without < 60, `it goes within two seconds, not at picture ${without}`)
  assert.ok(seen.slice(without).every(enhance => enhance === 0x120), 'and stays away while there is no room')
  // On a card of which nobody knew that it can.
  const quick = play(new StepDown(0x324, 0x110), 120, () => ({ took: 2, gap: 1000 / 60 }))
  assert.equal(quick[0], 0x110)
  assert.ok(quick.includes(0x320), 'it comes by and by')
})
