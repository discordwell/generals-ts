// What the page "Are you ready?" says of a computer, a line and a copy of the game: who is good enough, and what the others can do.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboutBattle, aboutGraphics, aboutLine, aboutRules, type Battle, isWeak } from '../src/browser/page/verdicts.ts'

const battle = (more: Partial<Battle> = {}): Battle => ({ files: '1 2', ran: 30, wanted: 30, middle: 5, late: 9, pictures: 60, ...more })

test('a battle at full speed, and one that is too slow', () => {
  assert.deepEqual(aboutBattle(battle({ ran: 29.5 })), [true, 'Full speed.'])
  assert.match(aboutBattle(battle({ ran: 18 })).join(), /^false,60 % of full speed\. Close/)
  assert.match(aboutBattle(null).join(), /^false,The game does not run here\. .*another browser/)
  assert.match(aboutBattle(null, true).join(), /^false,The game does not run with these files\.$/, 'the first line says what to do about them')
})

test('a card, a weak one, and a computer that draws without one', () => {
  assert.equal(aboutGraphics('ANGLE (Intel, Intel(R) UHD Graphics 620)', battle({ pictures: 41.6 })).join(), 'true,Good: 42 pictures a second.')
  assert.match(aboutGraphics('ANGLE (Intel, Intel(R) UHD Graphics 620)', battle({ pictures: 12 })).join(), /^false,Weak: 12 pictures a second\. Make/)
  for (const card of [null, 'ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11)', 'ANGLE (Google, SwiftShader driver)']) assert.match(aboutGraphics(card, battle()).join(), /^false,None\./)
  assert.ok(isWeak('ANGLE (Intel, Intel(R) UHD Graphics 620)', battle({ pictures: 12 })))
  assert.ok(!isWeak('ANGLE (Google, SwiftShader driver)', battle({ pictures: 12 })), 'Graphics: Original would not help')
})

test('a line: one late answer is nothing, several are unsteady', () => {
  const line = (...trips: number[]) => ({ trips, speed: 20_000 })
  assert.deepEqual(aboutLine(line(40, 41, 900, 42, 40)), [true, 'Good: 41 ms.'])
  assert.match(aboutLine(line(40, 41, 900, 42, 700)).join(), /^false,Unsteady/)
  assert.match(aboutLine(line(400, 410, 390)).join(), /^false,Slow: 400 ms/)
  assert.match(aboutLine({ trips: [40, 40, 40], speed: 300 }).join(), /^false,Slow/)
  assert.equal(aboutLine(null)[0], false)
})

test('the rules of the host, a mod, and an old version', () => {
  assert.deepEqual(aboutRules('1-2', '1-2', ['!Hotkeys.big']), [true, 'Yes.'])
  assert.equal(aboutRules('1-2', '3-2', ['!Mod.big'])[1], 'No. You use a mod: !Mod.big.')
  assert.match(aboutRules('1-2', '3-2', [])[1], /old version/)
})
