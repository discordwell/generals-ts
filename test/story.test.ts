// What is said of a match of many to whoever watches (src/warmap/story.ts): it has to be true, and rare.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Fight } from '../src/rust/match/director.ts'
import { Harm, Income, type Person, rowOf, UNTOLD } from '../src/warmap/person.ts'
import { BETWEEN, type Line, type Spot, STAYS, Story } from '../src/warmap/story.ts'

const one = (number: number, more: Partial<Person> = {}): Person => ({ ...UNTOLD, number, colour: 0, army: `Army ${number}`, units: 50, buildings: 10, beaten: 0, ready: 0, value: 0, income: 0, kills: 0, losses: 0, isAlive: true, ...more })
const textOf = (line: Line): string => (line.says ?? []).map(it => (typeof it === 'string' ? it : `[${it.who}]`)).join('')
/** Tells `seconds` of a match, of which `now` says how it stands, and gives every sentence with its second. */
function tell(story: Story, seconds: number, now: (at: number) => { persons: Person[]; fights?: Fight[]; stands?: { x: number; y: number; owner: number; counts: number }[]; strikes?: { by: number; x: number; y: number }[] }, from = 0): [number, string][] {
  const all: [number, string][] = []
  let last = ''
  for (let at = from; at < from + seconds; at++) {
    const text = textOf(story.hear({ at, fights: [], stands: [], ...now(at) }))
    if (text !== '' && text !== last) all.push([at, text])
    last = text
  }
  return all
}

test('who has lost half an army is named once, and who has sent nobody home is not', () => {
  const said = tell(new Story(), 400, at => ({ persons: [one(1, { units: at < 200 ? 60 : 30 }), one(2), one(3, { units: at < 200 ? 60 : 31 })] }))
  assert.deepEqual(said, [[200, '[1] has lost half their army in two minutes']])
})

test('of a great deal that goes on one sentence comes in half a minute, and none a second time', () => {
  let seed = 5
  const chance = (most: number): number => (seed = (seed * 48271) % 2147483647) % most
  const persons = Array.from({ length: 64 }, (_, i) => one(i + 1, { units: 40 + chance(100) }))
  const said = tell(new Story([{ what: 'bridge', x: 500, y: 500 }]), 7200, at => {
    for (const it of persons) if (it.isAlive) Object.assign(it, { units: Math.max(0, it.units + chance(21) - 10), ready: chance(40) === 0 ? 1 : 0, income: chance(20000) })
    if (at % 110 === 109) {
      const alive = persons.filter(it => it.isAlive)
      if (alive.length > 2) Object.assign(alive[chance(alive.length)]!, { isAlive: false, outAt: at, by: null, units: 0 })
    }
    return { persons }
  })
  assert.ok(said.length > 60, `${said.length} sentences`)
  assert.equal(new Set(said.map(([, text]) => text)).size, said.length)
  said.reduce((before, [at]) => (assert.ok(at - before >= BETWEEN), at), -BETWEEN)
})

test('two who stand side by side do not fight as long as neither has hurt the other', () => {
  const places: Spot[] = [{ what: 'bridge', x: 1000, y: 1000 }], fights: Fight[] = [{ x: 1100, y: 1000, between: [44, 7], count: 90 }], persons = [one(7), one(44), one(3)]
  const story = new Story(places)
  assert.deepEqual(tell(story, 60, () => ({ persons, fights })), [])
  story.hit(7, 44, 60)
  assert.deepEqual(tell(story, 20, () => ({ persons, fights }), 60), [[60, '[44] and [7] fight for the bridge']])
})

test('who fights at somebody\'s buildings attacks his base, if it is he who strikes', () => {
  const fights: Fight[] = [{ x: 100, y: 100, between: [1, 2], count: 60 }], stands = [0, 1, 2, 3].map(i => ({ x: 100 + 40 * i, y: 60, owner: 1, counts: 0.5 })), persons = [one(1), one(2), one(3)]
  const story = new Story()
  // Only the guns of the base have hit somebody.
  story.hit(1, 2, 0)
  assert.deepEqual(tell(story, 5, () => ({ persons, fights, stands })), [])
  story.hit(2, 1, 5)
  assert.deepEqual(tell(story, 5, () => ({ persons, fights, stands }), 5), [[5, '[2] attacks the base of [1]']])
})

test('what is no longer so is taken away before its time', () => {
  const story = new Story(), line = (at: number, ready: number): string => textOf(story.hear({ at, persons: [one(1, { ready }), one(2), one(3)], fights: [], stands: [] }))
  assert.equal(line(0, 3), 'Three superweapons are ready')
  assert.equal(line(1, 3), 'Three superweapons are ready')
  assert.equal(line(2, 2), '')
  assert.equal(line(STAYS + 1, 3), '')
})

test('who leads is not another one each second when two are equally strong', () => {
  const story = new Story(), leaders = new Set<number | null>()
  for (let at = 0; at < 100; at++) leaders.add(story.hear({ at, persons: [one(1), one(2, { units: 50 + (at % 2 ? 1 : -1) })], fights: [], stands: [] }).leader)
  assert.equal(leaders.size, 1)
  let line = null as Line | null
  for (let at = 100; at < 111; at++) line = story.hear({ at, persons: [one(1, { units: 9 }), one(2)], fights: [], stands: [] })
  assert.equal(line!.leader, 2)
})

test('the line says who was out last, and to whom', () => {
  const persons = [one(1), one(2, { isAlive: false, outAt: 100, by: 1 }), one(3, { isAlive: false, outAt: 130, by: null }), one(4, { isAlive: false, outAt: null })]
  const { left, of, fallen } = new Story().hear({ at: 172, persons, fights: [], stands: [] })
  assert.deepEqual({ left, of, fallen }, { left: 1, of: 4, fallen: { who: 3, by: null, ago: 42 } })
})

test('he has beaten somebody who was there at the end, and not who had struck most an hour before', () => {
  const harm = new Harm()
  const count = (at: number, first: number, second: number): void => {
    harm.pass(at)
    harm.count(1, 3, first)
    harm.count(2, 3, second)
  }
  count(0, 0, 0)
  count(60, 100, 0)
  assert.equal(harm.victorOver(3, [1, 2]), 1)
  count(900, 100, 20)
  assert.equal(harm.victorOver(3, [1, 2]), 2)
  assert.equal(harm.victorOver(3, [1]), null, 'what was long ago counts no more: he has given up')
})

test('an income is that of the last minute, and unknown before somebody has looked for a while', () => {
  const income = new Income(), all = Array.from({ length: 200 }, (_, at) => income.of(1, at, at < 100 ? 0 : (at - 100) * 50))
  assert.equal(all[10], -1)
  assert.equal(all[99], 0)
  assert.equal(all[199], 3000)
})

test('the words of a player are in the same order in Rust', () => {
  const body = /pub fn words\(&self\)[^]*?\[\n([^]*?)\n {8}\]/.exec(readFileSync(new URL('../rust/warmap/src/lib.rs', import.meta.url), 'utf8'))![1]!
  const names = body.split('\n').map(line => line.trim().replace(/^self\.(\w+).*$/, '$1').replace(/^(at|by|oil|markets|zones|hackers)\b.*$/, '$1'))
  const row = rowOf(names.map((_, i) => i + 2))
  const at = (name: string): number => names.indexOf(name) + 2
  const { units, buildings, ready, value, earned, kills, losses, outAt, by, sources } = row
  assert.deepEqual({ units, buildings, ready, value, earned, kills, losses, outAt, by, sources }, {
    units: at('units'), buildings: at('buildings'), ready: at('ready'), value: at('value'), earned: at('earned'), kills: at('kills'), losses: at('losses'), outAt: at('at') - 1, by: at('by') - 1,
    sources: { oil: at('oil'), markets: at('markets'), zones: at('zones'), hackers: at('hackers') },
  })
  assert.equal(rowOf(names.map(name => Number(name === 'fall'))).isAlive, true)
})
