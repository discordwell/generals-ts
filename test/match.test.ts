// The list beside a match of many armies (src/rust/match/list.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DiplomacyFile, G, type GameWindow, type InGameUI } from '../src/engine/all.ts'
import { fewOf, ranks } from '../src/rust/match/list.ts'
import { isListCovered } from '../src/rust/match/match.ts'
import type { Standing } from '../src/rust/match/tally.ts'
import { textOn } from '../src/warmap/lineview.ts'
import { UNTOLD } from '../src/warmap/person.ts'

const one = (number: number, more: Partial<Standing> = {}): Standing => ({ ...UNTOLD, number, colour: 0, army: '', units: 10, buildings: 5, beaten: 0, isAlive: true, isSeen: false, isMine: false, isAttacking: false, ...more })
const numbers = (standings: Standing[], gone: number[], isWatching: boolean): number[] => ranks(standings, gone, isWatching).map(it => it.number)

test('whoever watches sees the strongest at the top and those who are out below, the last of them first', () => {
  const all = [one(1), one(2, { isAlive: false }), one(3, { units: 90 }), one(4, { isAlive: false, units: 500 }), one(5, { beaten: 1 })]
  assert.deepEqual(numbers(all, [4, 2], true), [3, 5, 1, 2, 4])
  assert.deepEqual(ranks(all, [4, 2], true, 1).map(it => it.number), [1, 3, 5, 2, 4], 'whoever the line says that he leads')
})

test('whoever plays sees himself, then who attacks him, and nothing of how strong the others are', () => {
  const all = [one(1, { isMine: true }), one(2, { units: -1, buildings: -1 }), one(3, { units: -1, buildings: -1, isAttacking: true }), one(4, { units: -1, buildings: -1 })]
  assert.deepEqual(numbers(all, [], false), [1, 3, 2, 4])
})

test('a small list has the first one and whom the picture shows', () => {
  const all = [one(1), one(2), one(3, { isSeen: true }), one(4, { isSeen: true, isAlive: false }), one(5, { isAttacking: true })]
  assert.deepEqual(fewOf(all).map(it => it.number), [1, 3, 5])
})

test('the list gives way to the page\'s buttons beside the Escape menu, and to the game\'s own window of the players', () => {
  const before = [G.TheInGameUI, DiplomacyFile.theWindow] as const
  const seen = (isMenu: boolean, window: boolean | null): boolean => {
    G.TheInGameUI = { isQuitMenuVisible: () => isMenu } as InGameUI
    DiplomacyFile.theWindow = window === null ? null : { winIsHidden: () => !window } as GameWindow
    return isListCovered()
  }
  assert.deepEqual([seen(false, null), seen(false, false), seen(true, null), seen(false, true)], [false, false, true, true])
  ;[G.TheInGameUI, DiplomacyFile.theWindow] = before
})

test('a number can be read on its colour', () => {
  assert.equal(textOn(0xffe600), '#000')
  assert.equal(textOn(0x550080), '#fff')
})
