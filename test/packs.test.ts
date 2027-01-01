// Balance sets without the game: how they are written, and what becomes of a list. judge/balance.ts tries them with the player's own files.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Changes, MOST, PRO_SETS, readChanges, writeChanges } from '../src/engine/all.ts'
import { distance } from '../src/packs/json5.ts'
import { Mistake, type Node, readJson5 } from '../src/packs/json5.ts'
import { DEEDS_FILE, deeds, EVENTS_FILE, eventsWritten, ENDS_FILE, ends, looks, READY_FILE, ready, written } from '../tools/packs.ts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const plain = (node: Node): unknown => node.is === 'group' ? Object.fromEntries(node.all.map(({ name, value }) => [name, plain(value)])) : node.is === 'list' ? node.all.map(plain) : node.is === 'text' ? node.text : node.is === 'number' ? node.number : node.yes

test('a set is read as people write it', () => {
  const same: [string, unknown][] = [
    ['{ a: 1, "b c": \'+25%\', }', { a: 1, 'b c': '+25%' }],
    ['// no brackets around it\nname: "x" // and no comma\n"Battle Drone": { health: -5.5e1, k: [1, .5, +2,], } /* the end */', { name: 'x', 'Battle Drone': { health: -55, k: [1, 0.5, 2] } }],
    ['\uFEFF{Ärger:true,\r\nb:false}\r\n', { Ärger: true, b: false }],
    ['{ a: "say \\"no\\" \\u0041 \\\\" }', { a: 'say "no" A \\' }],
  ]
  for (const [text, value] of same) assert.deepEqual(plain(readJson5(text)), value, text)
})

test('a mistake says its line', () => {
  const wrong: [string, number, RegExp][] = [
    ['', 1, /nothing in it/], ['{\n a: 1 b: 2 }', 2, /comma/], ['{\n\n a: 50% }', 3, /50% has to stand in quotes/], ['{ a: Hacker }', 1, /"Hacker" has to stand in quotes/], ['{ a: "x\n" }', 1, /missing at the end/], ['{\n a: [1, 2 }', 2, /\]/],
    ['{ a: 1,\n a: 2 }', 2, /twice/], ['{ a: 1 } x', 1, /behind the last/], ['{ 5a: 1 }', 1, /name/], ['/* x', 1, /\*\//], [`{a:${'['.repeat(40)}`, 1, /too many brackets/], ['{ a: { b: 1 }', 1, /missing/],
  ]
  for (const [text, line, what] of wrong) assert.throws(() => readJson5(text), (error: unknown) => error instanceof Mistake && error.line === line && what.test(error.message), text)
})

test('any text ends with a set or with a mistake, and soon', () => {
  let seed = 7
  const next = (below: number): number => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) % below
  const pieces = ['{', '}', '[', ']', ':', ',', '"', "'", '\\', '\n', '//', '/*', '*/', 'a', 'ß', '1', '-', '.', 'e9', '%', ' ', '\u2028', '\ud800', '\0', 'true', '\\u', '__proto__']
  for (let i = 0; i < 20000; i++) {
    const text = Array.from({ length: next(40) }, () => pieces[next(pieces.length)]).join('')
    try {
      readJson5(text)
    } catch (error) {
      assert.ok(error instanceof Mistake, `${JSON.stringify(text)}: ${error}`)
    }
  }
  const began = performance.now()
  for (const text of [`{${'a:1,'.repeat(16000)}}`, `{${Array.from({ length: 9000 }, (_, i) => `a${i}:1`).join()}}`, '/'.repeat(MOST.text), ' '.repeat(MOST.text), `"${'\\'.repeat(MOST.text)}`]) try { readJson5(text) } catch { /* as it likes */ }
  assert.ok(performance.now() - began < 2000)
})

const CHANGES: Changes = {
  name: 'Ä * | set: 100%; "x"', version: '1.2', text: '{ a: "b|c" } // 50%\n', all: [
    { does: '=', kind: 'Weapon', name: 'Gun', module: '', field: 'DelayBetweenShots', value: 'Min:100 Max:200' }, { does: '+', kind: 'Object', name: 'Mage', like: 'Hacker' }, { does: '#', thing: 'Mage', class: 'AutoHealBehavior', tag: 'Pack_heals' },
    { does: '>', kind: 'Armor', thing: 'Mage', old: 'Skin', new: 'Skin_1b' }, { does: "'", label: 'PACK:Mage', text: 'Mägus 🧙' }, { does: '-', kind: 'Upgrade', name: 'Up' }, { does: '<', most: 2, things: ['A', 'B'] },
    { does: '^', kind: 'Object', name: 'Mage', what: 'model', file: 'men/mage ä.glb' },
  ], pack: { address: 'some-body/wizard.wars', version: '1.2', sum: '0123456789abcdef'.repeat(4) },
}

test('a list stands in the settings of a game, and comes out of them as it was', () => {
  const list = writeChanges(CHANGES)
  assert.match(list, /^B1\*[\x20-\x7e]*$/)
  assert.doesNotMatch(list, /[:;]/, 'these mean something in the settings')
  assert.deepEqual(readChanges(list), CHANGES)
})

test('a list that is none is refused', () => {
  const list = writeChanges(CHANGES)
  for (const wrong of ['', 'B1', 'B2*a*1', 'B1*a*1|', 'B1*a*1|=*Object*x', 'B1*a*1|+*Wings*a*b', "B1*a*1|'*a*%G0", "B1*a*1|'*a*%ff%ff", "B1*a*1|'*a*%2", "B1*a*1|'*a*b:c", "B1*a*1|'*a*b;c", 'B1*a*1|<*-1*a', 'B1*a*1|<*2', 'B1*a*1|constructor*a', `B1*a*1|@*a*1*${'0'.repeat(64)}`, `B1*a*1|@*a/b*1*${'0'.repeat(63)}`, `B1*a*1|@*a/../b*1*${'0'.repeat(64)}`, 'B1*a*1|^*Wings*a*model*b.glb', `B1*${'a'.repeat(61)}*1`, `B1*a*1${'|-*Object*a'.repeat(MOST.changes + 2)}`, `${list}|x`]) {
    assert.equal(readChanges(wrong), null, wrong.slice(0, 60))
  }
  for (let at = 0; at < list.length; at++) readChanges(list.slice(0, at)) // and none of them throws
})

test('a wrong name is known again', () => {
  assert.deepEqual([distance('raptr', 'raptor', 3), distance('hacker', 'hacker', 3), distance('abc', 'xyz', 2), distance('a', 'abcdef', 3)], [1, 0, 2, 3])
})

test('docs/balance.md has the words of the code, the engine in Rust their ends, and the page the ready sets of rules/', () => {
  assert.equal(readFileSync(join(import.meta.dirname, '../docs/balance.md'), 'utf8'), written(), 'run node tools/packs.ts')
  assert.equal(readFileSync(join(import.meta.dirname, '../docs/pack-brand.md'), 'utf8'), looks(), 'run node tools/packs.ts')
  assert.equal(readFileSync(READY_FILE, 'utf8'), ready(), 'run node tools/packs.ts')
  // rustfmt may have put a line another way.
  const words = (text: string): string => text.replace(/[\s,]+/g, '')
  assert.equal(words(readFileSync(ENDS_FILE, 'utf8')), words(ends()), 'run node tools/packs.ts')
  assert.equal(words(readFileSync(DEEDS_FILE, 'utf8')), words(deeds()), 'run node tools/packs.ts')
  assert.equal(readFileSync(EVENTS_FILE, 'utf8'), eventsWritten(), 'run node tools/packs.ts')
})

test('the ready sets forbid what they have forbidden since recordings hold their names', () => {
  assert.deepEqual(PRO_SETS, [
    ['None', ''], ['Usual', 'noSuperweapons,silos1,oneCannon,noAuroras,noDemoBikes,noDemolitions,noNukeMigs'],
    ['Free for all', 'noSuperweapons,silos1,oneCannon,noAuroras,noDemoBikes,noDemolitions,noNukeMigs,noStealthComanches,combatChinooks2,carpetBombing3'],
    ['Teams', 'noSuperweapons,silos1,noAuroras,noDemoBikes,noNukeMigs,noStealthComanches,combatChinooks2,carpetBombing3'],
  ])
})
