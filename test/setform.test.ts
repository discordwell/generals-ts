// The form beside the text of a balance set (src/browser/page/setform.ts) keeps nothing of its own: text and form are one file. So whatever is done in the form is read out of the text again, and whatever somebody has written beside it is still there.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { compile } from '../src/packs/compile.ts'
import { type Chosen, formOf, type Shown } from '../src/packs/form.ts'
import { type Node, readJson5 } from '../src/packs/json5.ts'
import { filesIn, openPack } from '../src/packs/pack.ts'
import { isEmpty, last, list, nodeAt, put, take, unlist } from '../src/packs/pen.ts'
import { ban, limit, write } from '../src/packs/strokes.ts'
import { useSmallRules } from './smallrules.ts'

before(useSmallRules)

const plain = (node: Node): unknown => (node.is === 'group' ? Object.fromEntries(node.all.map(({ name, value }) => [name, plain(value)])) : node.is === 'list' ? node.all.map(plain) : node.is === 'text' ? node.text : node.is === 'number' ? node.number : node.yes)
const comments = (text: string): string[] => (text.match(/\/\/[^\n]*|\/\*[^]*?\*\//g) ?? []).sort()

function chosenIn(text: string, name = 'Soldier', title?: string): Chosen {
  const compiled = compile(text)
  if (!isEmpty(text)) assert.deepEqual(compiled.mistakes, [], text)
  return formOf(text, compiled, { side: '', kind: 'Object', name, ...(title === undefined ? {} : { title }), isForAll: true }).chosen!
}
const numberOf = (chosen: Chosen, name: string): Shown => chosen.parts.flatMap(({ numbers }) => numbers).find(it => it.path.join('.') === name)!
/** As the page does it when somebody lets go of a slider */
function slide(text: string, name: string, to: number | null): string {
  const chosen = chosenIn(text), number = numberOf(chosen, name), now = to ?? number.own![0]!
  return write(text, chosen.spoken, number, number.unit === '%' ? `"${now * 100}%"` : String(now), to === null)
}

test('what the form does stands in the text, and what stands in the text the form shows, with each comment where it was', () => {
  const texts = [
    '', '// mine', '{\n  name: "x", // one\n  "Soldier": { price: 600, /* why */ primary: { damage: "x2" } }, // two\n  ban: [], limit: {},\n}\n', 'name: "x"\nSoldier: {\n  // price: 500,\n}\n"Hut": { price: 1 } // three',
    '{ "Soldier": { damage: 20 }, /* four */ "Upgrade_Flag": { price: 5 } }', '{\n  "Giant": { like: "Soldier", price: 50 },\n  // five\n  "Soldier": { armor: { all: "50%" } }\n}',
  ]
  for (const begin of texts) {
    let text = begin
    const wishes: [string, number][] = [['price', 700], ['health', 450], ['damage', 33], ['reload', 2], ['speed', 60], ['armor.flame', 0.25]]
    for (const [name, to] of wishes) text = slide(text, name, to)
    for (const [name, to] of wishes) assert.deepEqual(numberOf(chosenIn(text), name).now, [to], `${name} in ${text}`)
    assert.deepEqual([numberOf(chosenIn(text), 'price').own, comments(text)], [[500], comments(begin)])
    for (const [name] of wishes) text = slide(text, name, null)
    for (const [name] of wishes) assert.deepEqual(numberOf(chosenIn(text), name).now, numberOf(chosenIn(text), name).own, `${name} in ${text}`)
    text = limit(ban(text, chosenIn(text).spoken, true), chosenIn(text).spoken, 3)
    assert.deepEqual([chosenIn(text).isBanned, chosenIn(text).most], [true, 3])
    text = ban(text, chosenIn(text).spoken, false)
    text = limit(text, chosenIn(text).spoken, null)
    assert.deepEqual([chosenIn(text).isBanned, chosenIn(text).most, comments(text)], [false, null, comments(begin)])
  }
})

test('a new thing has the same form, with the numbers of whom it is like beside its own', () => {
  const text = '{ "Giant": { like: "Soldier", price: 900 } }', giant = chosenIn(text, '', 'Giant'), price = numberOf(giant, 'price')
  assert.deepEqual([giant.sort, price.now, price.own], ['new', [900], [500]])
  assert.deepEqual(numberOf(chosenIn(write(text, giant.spoken, price, '100', false), '', 'Giant'), 'price').now, [100])
})

test('what another entry says of more than him does not win, and keeps what it says of the others', () => {
  const wide = (isBehind: boolean) => ({ into: ['USA: Raptor'], same: [], wider: [{ path: ['Raptor'], isBehind }], name: 'USA: Raptor', bans: [{ path: ['ban'], name: 'Raptor', rest: ['China: Raptor'] }], limits: [] })
  const price = { path: ['price'], alike: [], over: [] }
  assert.equal(write('{\n  "USA: Raptor": { time: 1 }, // his\n  "Raptor": { price: 5 },\n}', wide(true), price, '7', false), '{\n  // his\n  "Raptor": { price: 5 },\n  "USA: Raptor": { time: 1, price: 7 },\n}')
  assert.equal(write('{ "Raptor": { price: 5 } }', wide(false), price, '3', true), '{ "Raptor": { price: 5 }, "USA: Raptor": { price: 3 } }')
  assert.equal(ban('{ ban: ["Raptor"] }', wide(false), false), '{ ban: ["China: Raptor"] }')
})

test('by chance: after each stroke of the pen the text says what it should and has all of its comments', () => {
  const begins = [
    '{}', '{ a: 1 }', 'name: "x"\n"R": { price: 5 }', '{ name: "x", // one\n "R": { price: 5, /* in */ time: 3 }, /* two\n lines */ "B": { },\n  ban: ["x", "y"], limit: { q: 1 } }',
    '{\n  // c0\n  "R": {\n    // price: 7,\n    // primary: { damage: 3 },\n  },\n  "B": { price: 1, primary: { reload: 2, }, }\n  // c1\n}\n', '"R": { time: 1 }  // c5\n\n/* c6 */\nban: [ "a", // c7\n "b" ]',
    '{"R":{price:5,time:3},"B":{price:1}}', '{\n  "R": {\n    price: 1, // c8\n    time: 2 // c9\n  }, // c10\n}',
  ]
  const paths = [['R', 'price'], ['R', 'time'], ['R', 'primary', 'damage'], ['B', 'price'], ['B', 'primary', 'reload'], ['New One', 'price'], ['limit', 'q'], ['limit', 'Two W']]
  let seed = 7
  const chance = (n: number): number => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n
  for (let round = 0; round < 3000; round++) {
    let text = begins[chance(begins.length)]!
    for (let i = 0; i < 6; i++) {
      const path = paths[chance(paths.length)]!, name = path.at(-1)!, before = comments(text), what = chance(5), at = (text: string, path: readonly string[]): unknown => (node => node && plain(node))(nodeAt(text, path))
      const others = (text: string): unknown[] => paths.filter(other => other !== path).map(other => at(text, other))
      const now = what < 2 ? put(text, path, String(i)) : what === 2 ? take(text, path) : what === 3 ? list(text, ['ban'], name) : last(text, path.slice(0, 1))
      assert.deepEqual([others(now), comments(now)], [others(text), before], `${what} ${path.join('.')} in ${text}`)
      if (what < 3) assert.equal(at(now, path), what === 2 ? null : i)
      if (what === 3) assert.deepEqual([(at(now, ['ban']) as string[]).includes(name), at(unlist(now, ['ban'], name), ['ban'])], [true, (at(now, ['ban']) as string[]).filter(it => it !== name)])
      if (what === 4 && nodeAt(now, path.slice(0, 1))) assert.ok((readJson5(now) as Extract<Node, { is: 'group' }>).all.findLast(({ name }) => path[0] === 'limit' || !['ban', 'limit'].includes(name))!.name === path[0])
      text = now
    }
  }
})

test('the rules of a pack have the same form, and each of its files is written as its author has it', () => {
  const files = new Map([['pack.json5', '{ name: "P", author: "a", version: 1, for: "Zero Hour" }'], ['rules/a.json5', '// first\n{\n  "Soldier": { price: 600 }, // dear\n}\n'], ['rules/b.json5', '"Giant": { like: "Soldier", price: 900 },\n'], ['events/e.json5', '"Hello": { at: 2, say: "Hello" }\n']])
  const { pack, mistakes } = openPack(new Map([...files].map(([path, text]) => [path, new TextEncoder().encode(text)])))
  assert.deepEqual(mistakes, [])
  files.delete('pack.json5')
  assert.deepEqual(filesIn(pack!.set), files)
  const soldier = slide(pack!.set, 'price', 650), giant = chosenIn(soldier, '', 'Giant'), text = write(soldier, giant.spoken, numberOf(giant, 'health'), '1000', false)
  assert.deepEqual([numberOf(chosenIn(text), 'price').now, numberOf(chosenIn(text, '', 'Giant'), 'health').now], [[650], [1000]])
  assert.deepEqual(filesIn(text), new Map([...files, ['rules/a.json5', '// first\n{\n  "Soldier": { price: 650 }, // dear\n}\n'], ['rules/b.json5', '"Giant": { like: "Soldier", price: 900, health: 1000 },\n']]))
})
