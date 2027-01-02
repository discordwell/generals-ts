// Packs and sets of somebody who means ill, made by chance from a fixed seed: each is read or refused with a word, soon, and leaves nothing behind. The cases that were found this way stand as tests of their own beside what they are about.

import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { before, test } from 'node:test'
import { applyChanges, type EventLine, G, isEventWord, readChanges, writeChanges } from '../src/engine/all.ts'
import { pictureSize } from '../src/formats/picturesize.ts'
import { traitsIn } from '../src/formats/traits.ts'
import { byTable } from '../src/formats/traitstable.ts'
import { Dice } from '../judge/dice.ts'
import { eventsBy, NUMBERS, STRANGE } from '../judge/spoils.ts'
import { NO_BRAND, readBrand } from '../src/packs/brand.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'
import { noEvents } from '../src/packs/deeds.ts'
import { differences } from '../src/packs/differences.ts'
import { Mistake, readJson5 } from '../src/packs/json5.ts'
import { type Files, openPack, packFile, sumOf, unpackFile, whereIs } from '../src/packs/pack.ts'
import { useSmallRules } from './smallrules.ts'

before(useSmallRules)

const utf8 = new TextEncoder()
const SHARES = ['"+25%"', '"-100%"', '"x0"', '"x1000"', '"x99999999999999999999"', `"x${'9'.repeat(400)}"`, `"${'9'.repeat(400)}%"`, '"150%"', '"$5"', '"3 s"', '"5"', '"%"', '[0, 1, 2, 3]', '[3, 2, 1, 0]', '[]', '{}', '[[]]', 'null']
const NAMES = ['Soldier', 'Archer', 'Hut', 'Guard', 'Flag', 'Market', 'Mage', 'sold', 'Soldier ', 'USA: Soldier', ':', 'Bar', 'Gun']
const FIELDS = ['price', 'time', 'sight', 'power', 'worth', 'experience', 'health', 'speed', 'turn', 'damage', 'reload', 'pause', 'shots', 'range', 'minRange', 'scatter', 'shell', 'atOnce', 'needs', 'recharge', 'rank']
const GROUPS: Record<string, string[]> = { primary: ['damage', 'reload', 'range'], armor: ['flame', 'all', 'small arms'], earns: ['cash', 'every', 'capture'], heals: ['amount', 'every', 'range', 'wait'], hides: ['after'], detects: ['range', 'every'], lives: ['for'], spawns: ['count'] }
const TOP = ['name', 'version', 'by', 'about', 'for', 'ban', 'limit', 'pro', 'brand']

const quoted = (text: string): string => JSON.stringify(text)
/** Half of them know what they do, and only try how far it goes. */
let isWild = true
const nameBy = (dice: Dice): string => quoted(!isWild ? `${dice.one(NAMES.slice(0, 2))}${' '.repeat(dice.below(9))}` : dice.chance(0.9) ? dice.one(NAMES) : dice.one(STRANGE))
const numberBy = (dice: Dice): string => (!isWild ? dice.one(['1', '2.5', '33.34', '50', '"+25%"', '"-50%"', '"x2"', '"x0"']) : dice.chance(0.6) ? String(Number(dice.between(0, 300).toPrecision(1 + dice.below(4)))) : dice.one(dice.chance(0.5) ? NUMBERS : SHARES))
const listBy = (dice: Dice): string => `[${Array.from({ length: dice.below(4) }, () => nameBy(dice)).join()}]`
function wordsBy(dice: Dice): string {
  const field = dice.one(isWild ? FIELDS : ['price', 'time', 'sight', 'damage', 'reload', 'range', 'scatter', 'needs', 'atOnce']), group = dice.one(Object.keys(GROUPS).slice(0, isWild ? 99 : -1))
  if (dice.chance(0.3)) return `${group}: { ${[...new Set(dice.some(GROUPS[group]!, 1 + dice.below(3)))].map(name => `${quoted(name)}: ${numberBy(dice)}`).join()} }`
  return `${!isWild || dice.chance(0.97) ? field : quoted(dice.one(STRANGE))}: ${field === 'needs' ? listBy(dice) : numberBy(dice)}`
}
function entryBy(dice: Dice): string {
  const words = Array.from({ length: 1 + dice.below(3) }, () => wordsBy(dice))
  if (dice.chance(0.3)) words.push(`like: ${dice.chance(0.8) ? nameBy(dice) : listBy(dice)}`, `at: ${dice.chance(0.8) ? '"Hut"' : nameBy(dice)}`)
  for (const word of ['name', 'about', 'picture', 'shoots', 'size'].filter(() => dice.chance(0.1))) words.push(`${word}: ${word === 'size' ? numberBy(dice) : nameBy(dice)}`)
  return `${nameBy(dice)}: { ${words.join(', ')} }`
}
/** As an author might write it who tries everything */
function setBy(dice: Dice): string {
  isWild = dice.chance(0.5)
  return Array.from({ length: 1 + dice.below(4) }, () => partBy(dice)).join('\n')
}
function partBy(dice: Dice): string {
  const top = dice.one(TOP)
  return dice.chance(isWild ? 0.75 : 0.97) ? entryBy(dice) : `${top}: ${top === 'ban' ? listBy(dice) : top === 'limit' ? `{ ${nameBy(dice)}: ${numberBy(dice)} }` : dice.chance(0.5) ? quoted(dice.one(STRANGE)) : numberBy(dice)}`
}
/** Some letters of it are gone, twice there, or others */
function broken(dice: Dice, text: string, count = 1 + dice.below(4)): string {
  for (let i = 0; i < count; i++) {
    const at = dice.below(text.length + 1), length = dice.below(12), other = dice.one([text.slice(at, at + length).repeat(2), '', dice.one(STRANGE), dice.one(NUMBERS), text.slice(dice.below(text.length)).slice(0, 20)])
    text = text.slice(0, at) + other + text.slice(at + length)
  }
  return text
}
/** All names and numbers that the small game has, to see that nothing stays */
const game = (): string => JSON.stringify([...G.TheThingFactory!.m_templateHashMap].map(([name, it]) => [name, it.m_buildCost, it.m_displayName, it.getBehaviorModuleInfo().m_info.length]).concat(G.TheWeaponStore!.m_weaponTemplateVector.map(it => [it.getName(), it.m_primaryDamage, it.m_clipSize])))
const spent = (act: () => void): number => {
  const began = performance.now()
  act()
  return performance.now() - began
}

test('a set by chance is played by everybody, or its writer hears why not', () => {
  const as = game()
  let played = 0
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 6000); seed++) {
    const dice = new Dice(seed), text = dice.chance(0.7) ? setBy(dice) : broken(dice, setBy(dice)), where = `seed ${seed}: ${text}`
    const { list, mistakes } = compile(text)
    assert.equal(mistakes.some(({ text, line }) => text === '' || line < 1), false, where)
    if (list !== '') {
      played++
      assert.equal(whyNot(list), null, where)
      assert.ok(differences(list).every(({ title, what }) => title !== '' && what.length > 0), where)
    }
    assert.equal(game(), as, where)
  }
  assert.ok(played > 200, `only ${played} could be played`)
})

test('a list that somebody has changed on its way is refused, or can be played', () => {
  const as = game(), lists = Array.from({ length: 400 }, (_, i) => compile(setBy(new Dice(10_000 + i))).list).filter(list => list !== '')
  let taken = 0
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 4000); seed++) {
    const dice = new Dice(seed), list = broken(dice, dice.one(lists)), where = `seed ${seed}: ${list}`
    if (whyNot(list) === null) {
      taken++
      differences(list)
      applyChanges(list)
      applyChanges('')
    }
    assert.equal(game(), as, where)
  }
  assert.ok(taken > 100, `only ${taken} were taken`)
})

// ---- events

const linesIn = (list: string): EventLine[] => (readChanges(list)?.all ?? []).filter((change): change is EventLine => isEventWord(change.does))
/** Words and lines of it are others, gone, or there twice, as somebody makes it by hand who knows what stands in such a list */
function changedBy(dice: Dice, list: string): string {
  const lines = linesIn(list).map(({ does, words }) => [does, ...words] as string[]), all = lines.flat()
  for (let i = 1 + dice.below(3); i > 0; i--) {
    const at = dice.below(lines.length), line = lines[at]!, word = 1 + dice.below(Math.max(1, line.length - 1))
    dice.one([
      () => void (line[word] = dice.one(all)), () => void (line[word] = dice.one(all)), () => void (line[word] = dice.one(['', '0', '-1', '+5', '100001', '9999999999', 'Pack.x', 'Pack.x.<me>', '<me>', 'player<enemy>', 'PackArmy', '<This Team>', 'way:x', 'PACK:x y=<player>', 'x'.repeat(130), ...STRANGE])),
      () => void lines.splice(at, 1), () => void lines.splice(at, 0, [...dice.one(lines)]), () => void line.push(dice.one(all)), () => void lines.splice(at, 1, dice.one(lines), line),
    ])()
    if (lines.length === 0) return 'B1*x*1'
  }
  return writeChanges({ name: 'x', version: '1', text: '', all: lines.map(([does, ...words]) => ({ does, words })) as never })
}

test('events by chance are played by everybody, or their writer hears why not', () => {
  const as = game()
  let played = 0
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 3000); seed++) {
    const dice = new Dice(seed), text = dice.chance(0.8) ? eventsBy(dice) : broken(dice, eventsBy(dice)), where = `seed ${seed}: ${text}`, { list, mistakes } = compile(text)
    assert.equal(mistakes.some(({ text, line }) => text === '' || line < 1), false, where)
    if (list !== '') {
      played++
      assert.equal(whyNot(list), null, where)
      assert.ok(differences(list).every(({ title, what }) => title !== '' && what.length > 0 && !/undefined|NaN/.test(what.join())), where)
    }
    assert.equal(game(), as, where)
  }
  assert.ok(played > 200, `only ${played} could be played`)
})

/** Lists with `yes` or `no` before them: the engine in Rust looks at the same ones (rust/rules/tests/rules.rs). WRITE=150 node --test test/spoil.test.ts makes so many anew, and two of five are taken. */
const LISTS = join(import.meta.dirname, '../rust/rules/tests/eventlists.txt')
test('both engines take the same lists of events from a stranger', () => {
  const isTaken = (list: string): boolean => readChanges(list) !== null && noEvents(linesIn(list)) === null
  if (process.env.WRITE) {
    const count = Number(process.env.WRITE), good = Array.from({ length: 1500 }, (_, i) => compile(eventsBy(new Dice(50_000 + i))).list).filter(list => list !== '' && list.length < 1400), rows: string[] = []
    for (let seed = 1, taken = 0, refused = 0; taken + refused < count; seed++) {
      const dice = new Dice(seed), list = changedBy(dice, dice.one(good)), is = isTaken(list)
      if (is ? taken >= 0.4 * count : refused >= 0.6 * count) continue
      is ? taken++ : refused++
      rows.push(`${is ? 'yes' : 'no'} ${list}`)
    }
    writeFileSync(LISTS, `${rows.join('\n')}\n`)
  }
  const rows = readFileSync(LISTS, 'utf8').trim().split('\n')
  assert.ok(rows.length >= 150)
  for (const row of rows) assert.equal(isTaken(row.slice(row.indexOf(' ') + 1)), row.startsWith('yes'), row.slice(0, 2000))
})

const HEAD = '{ name: "Hill", author: "somebody", version: 2, says: "One hill", players: [2, 8], money: 5000, map: "Hill", brand: { logo: "logo.png", colors: { mark: "#7fd1ff", ink: "#ffffff", back: "#000000" }, music: ["a.ogg"] } }'
const PACK: Files = new Map(Object.entries({
  'pack.json5': HEAD, 'rules/a.json5': '// one\n{ "Soldier": { price: 7 } }', 'rules/b.json5': '"Archer": { price: 9 }', 'events/c.json5': 'places: { a: [1, 2] }', 'assets/logo.png': 'x', 'assets/a.ogg': 'x', 'maps/Hill/Hill.map': 'x', 'text/de.json5': '{ "Hill": "Berg" }', 'assets/man.glb': 'x',
  'traits.json5': 'kinds: { men: "man" }, traits: { men: { hat: { mesh: "c:2", often: "1 in 20", excludes: "ace", moves: "hat", kind: "Rock" }, ace: { mesh: "b:1", often: { veteran: "1 in 9", heroic: "all" }, needs: "helmet" }, helmet: { mesh: "c:1" } } }',
}).map(([path, text]) => [path, utf8.encode(text)]))

/** So its model might be, if it were one. */
const MAN: Parameters<typeof byTable>[0] = { meshes: [], traits: traitsIn(['a:1 head', 'a:2 head', 'b:1/12 ace', 'c:1 helmet', 'c:2/60 hat']), brings: [], asks: [] }

/** The same on another one that lies in it */
const ON_PACK: Files = new Map([...PACK].map(([path, bytes]) => [path, path === 'pack.json5' ? utf8.encode(HEAD.replace('{', '{ on: "some-body/hill",')) : bytes] as const).concat([...PACK].map(([path, bytes]) => [`on/${path}`, bytes] as const)))

test('a folder in which anything stands is a pack, or its writer hears which file is wrong', () => {
  let opened = 0
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 4000); seed++) {
    const dice = new Dice(seed), files = new Map(dice.chance(0.5) ? PACK : ON_PACK)
    for (let i = 1 + dice.below(3); i > 0; i--) {
      const [path, content] = dice.one([...files])
      if (dice.chance(0.3)) files.delete(path)
      files.set(dice.chance(0.3) ? broken(dice, path, 1) : path, utf8.encode(broken(dice, new TextDecoder().decode(content))))
    }
    const where = `seed ${seed}`, { pack, mistakes } = openPack(files)
    assert.equal(pack === null, mistakes.length > 0, where)
    if (!pack) continue
    opened++
    assert.ok([...pack.assets.keys(), ...pack.maps.keys()].every(path => /^[A-Za-z0-9_-][A-Za-z0-9 ._/-]*$/.test(path) && !path.split('/').includes('..')), where)
    readJson5(pack.set)
    // An archive may have ./rules and on//rules in it.
    const there = new Set([...files.keys()].map(path => path.replace(/(^|\/)\.?\/+/g, '$1')))
    pack.set.split('\n').forEach((line, i) => assert.ok(there.has(whereIs(pack.set, i + 1).file.replace(/^.*:/, 'on/')), `${where}, ${JSON.stringify(line)}`))
    // What its table says goes over the names of the meshes, or the reason is told in words.
    for (const lines of pack.traits.values()) for (const thing of ['', 'Rock']) {
      try {
        assert.ok(byTable(MAN, lines, thing).traits.length <= MAN.traits.length, where)
      } catch (error) {
        assert.ok(error instanceof Error && /^[\w' ,.:;-]{10,400}$/.test(error.message), `${where}: ${String(error)}`)
      }
    }
    const told: Mistake[] = [], brand = pack.head.find(({ name }) => name === 'brand')
    if (brand?.value.is === 'group') readBrand(brand.value, mistake => void told.push(mistake))
  }
  assert.ok(opened > 300, `only ${opened} were opened`)
  assert.deepEqual(readBrand(readJson5('{}'), () => {}), NO_BRAND)
})

test('one file with letters changed on its way is the same pack, or another sum, or none', async () => {
  const whole = packFile(PACK), sum = sumOf(PACK)
  assert.equal(sumOf(await unpackFile(whole)), sum)
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 1500); seed++) {
    const dice = new Dice(seed), bytes = whole.slice(0, dice.chance(0.2) ? dice.below(whole.length) : whole.length)
    for (let i = dice.below(6); i >= 0; i--) bytes[dice.below(bytes.length)] = dice.chance(0.5) ? dice.below(256) : dice.one([0, 1, 127, 128, 255])
    const files = await unpackFile(bytes).catch((error: unknown) => (assert.ok(error instanceof Error && error.message.length > 5 && error.message.length < 200, `seed ${seed}: ${String(error)}`), null))
    if (files) openPack(files)
  }
})

test('the head of a picture that was changed says a size or none', () => {
  const heads = [[0x89, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 64, 0, 0, 0, 64, 8, 6, 0, 0, 0, 0, 0, 0], [0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 64, 0, 64, 1, 1, 0x11, 0], [...utf8.encode('RIFF\0\0\0\0WEBPVP8X'), ...Array.from({ length: 18 }, () => 9)]]
  assert.ok(spent(() => {
    for (let seed = 1; seed <= 20_000; seed++) {
      const dice = new Dice(seed), bytes = Uint8Array.from(dice.one(heads)).slice(0, 2 + dice.below(40))
      for (let i = dice.below(4); i >= 0; i--) bytes[dice.below(bytes.length)] = dice.below(256)
      const size = pictureSize(bytes)
      assert.ok(size === null || (Number.isInteger(size.width) && size.width >= 0 && Number.isInteger(size.height) && size.height >= 0), `seed ${seed}`)
    }
    pictureSize(new Uint8Array(1 << 22).fill(0xff).fill(0xd8, 1, 2))
  }) < 4000)
})
