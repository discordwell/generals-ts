import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstWords, nextWords, offerWords, playWords, scoreLine, sideWords, titleOf } from '../src/browser/page/outwords.ts'

const main = { code: 'x', isPlaying: true, isMany: true, starts: '', needs: [] }, side = { main, isPlaying: false, starts: '', isHost: false, isNeeded: false, computers: '' } as const
const inSeconds = (seconds: number): string => String(Date.now() + seconds * 1000)

test('whoever is out reads when, what his army has done, and how many others are out', () => {
  const out = { hasLost: true, time: '17:04', score: { destroyed: 1, razed: 3, lost: 1204, earned: 45200 }, others: 23 }
  assert.equal(titleOf(out), 'You lasted 17:04.')
  assert.equal(titleOf({ ...out, time: '' }), 'You are out.')
  assert.equal(scoreLine(out), 'You destroyed 1 unit and 3 buildings, lost 1,204 units and earned $45,200.')
  assert.equal(scoreLine({ ...out, score: null }), '')
  assert.equal(offerWords({ slot: 5, name: 'An army', units: 31 }), 'An army, 31 units')
  assert.deepEqual([playWords(23), playWords(0)], ['Play another one with those who are out (23)', 'Play another one'])
})

test('beside a large match one reads when the own one begins, and when the large one is over', () => {
  assert.equal(sideWords(side), 'Side match. Waiting for one more player.')
  assert.equal(sideWords({ ...side, starts: inSeconds(47.5) }), 'Side match. Starts in 0:48.')
  assert.equal(sideWords({ ...side, starts: inSeconds(-1) }), 'Side match. Starts now.')
  assert.equal(firstWords(side), '')
  assert.equal(firstWords({ ...side, isNeeded: true }), 'The big match has gone back, and you have your army again.')
  const over = { ...side, main: { ...main, isPlaying: false, starts: inSeconds(119.5) } }
  assert.equal(sideWords(over), 'The big match is over.')
  assert.equal(firstWords(over), 'The big match is over. The next one starts in 2:00.')
  assert.equal(nextWords(Date.now() + 64_500), 'The next match starts in 1:05.')
  assert.equal(firstWords({ ...over, main: { ...over.main, starts: '' } }), 'The big match is over. The next one starts soon.')
})
