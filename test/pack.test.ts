// A pack as a folder and as one file, without the game: src/packs/pack.ts.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { writeZip } from '../src/formats/zip.ts'
import { LARGEST, NAMES, namesFile, openPack, packFile, sumOf, unpackFile, whereIs } from '../src/packs/pack.ts'
import { filesOf } from '../tools/pack.ts'

const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)
const HEAD = '{ name: "Wizard Wars", author: "somebody", version: 2, says: "Gold out of nothing", players: [2, 8], money: 5000, brand: { logo: "logo.png" } }'
const files = (more: Record<string, string>, head = HEAD): Map<string, Uint8Array<ArrayBuffer>> => new Map(Object.entries({ 'pack.json5': head, ...more }).map(([path, text]) => [path, bytes(text)]))
const said = (more: Record<string, string>, head?: string): string[] => openPack(files(more, head)).mistakes.map(({ file, line, text }) => `${file}:${line}: ${text}`)

test('a pack is opened: its name, how it is played, and its files', () => {
  const { pack, mistakes } = openPack(files({ 'rules/units.json5': '// one\n{ "Ranger": { price: 7 } }', 'events/waves.json5': 'places: { a: [1, 2] }', 'assets/wizard.glb': 'glTF', 'maps/My Hill/My Hill.map': 'x', 'text/de.json5': '{ "Wizard": "Zauberer" }', 'README.md': '# It' }))
  assert.deepEqual(mistakes, [])
  assert.deepEqual([pack!.name, pack!.author, pack!.version, pack!.says, pack!.for, pack!.on, pack!.play], ['Wizard Wars', 'somebody', '2', 'Gold out of nothing', 'Zero Hour', '', { players: [2, 8], money: 5000 }])
  assert.deepEqual([[...pack!.assets.keys()], [...pack!.maps.keys()], pack!.texts.get('de')!.get('Wizard')], [['wizard.glb'], ['My Hill/My Hill.map'], 'Zauberer'])
  assert.equal(pack!.head.find(({ name }) => name === 'brand')!.value.is, 'group')
})

test('a line of its one text is a line of one of its files', () => {
  const { pack } = openPack(files({ 'events/b.json5': '\n\n x: 1', 'rules/a.json5': '/* { */ // {\n{\n "Ranger": { price: 7 },\n}\n' })), lines = pack!.set.split('\n')
  for (const [word, file, line] of [['Ranger', 'rules/a.json5', 3], ['x: 1', 'events/b.json5', 3], ['Wizard Wars', 'pack.json5', 1]] as const) assert.deepEqual(whereIs(pack!.set, lines.findIndex(text => text.includes(word)) + 1), { file, line })
})

test('a pack has a table of its own for who wears what of its models, and what is wrong in it is told by its line', () => {
  const table = `{\n kinds: { mage: "wizard" },\n traits: { mage: { hat: { mesh: "b:1", often: "1 in 12" } } } }`, { pack } = openPack(files({ 'traits.json5': table, 'assets/Wizard.glb': '1' }))
  assert.deepEqual(pack!.traits.get('Wizard.glb')!.map(({ name, shares }) => [name, shares]), [['hat', [1 / 12]]])
  assert.equal(pack!.set.includes('hat'), false)
  assert.match(said({ 'traits.json5': table }).join(), /^traits\.json5:2: mage: there is no model wizard\.glb in assets\/$/)
  assert.match(said({ 'traits.json5': 'traits: { wizard: {\n hat: { mesh: "b:1", speed: 7 } } }', 'assets/wizard.glb': '1' }).join(), /^traits\.json5:2: a trait has mesh, often, needs, excludes, moves, kind, behind, when, [a-z, ]+, and no speed$/)
})

test('all that is wrong is told at once, each with its file and line', () => {
  assert.deepEqual(said({ 'rules/a.json5': '{\n a: 5% }', 'rules/b.txt': '', 'x/y.json5': '', 'assets/a.exe': '', 'maps/a.map': '', 'text/german.json5': '' }).map(text => text.split(': ')[0]), ['assets/a.exe:1', 'maps/a.map:1', 'rules/a.json5:2', 'rules/b.txt:1', 'text/german.json5:1', 'x/y.json5:1'])
  assert.match(said({}, '{ author: "x",\n\n nme: "y" }').join(), /pack\.json5:1: it says no name yet.*pack\.json5:3: .*: name\?/)
  assert.match(said({}, '{ name: "x", author: "y", players: [8, 2], for: "Chess", on: "https://x/y" }').join(), /the least and the most.*a pack is for.*it builds on/)
  assert.match(openPack(new Map()).mistakes[0]!.text, /there is no pack\.json5/)
})

test('a path that is another file on another machine, or leads out of the folder, is refused', () => {
  for (const path of ['assets/../../x.png', '/assets/x.png', 'assets//x.png', 'assets/x\\y.png', 'assets/c:x.png', 'assets/ä.png', 'assets/x /y.png', 'assets/x./y.png', `assets/${'x'.repeat(LARGEST.path)}.png`, 'assets/\u202Egnp.x.png']) {
    const { pack } = openPack(files({ [path]: '' }))
    assert.ok(pack === null || [...pack.assets.keys()].every(name => /^[\w-]+\.png$/.test(name)), path)
  }
  assert.match(said({ 'assets/a.png': '', 'assets/A.png': '' }).join(), /is the same for many a computer/)
})

test('sizes have ends', () => {
  assert.match(said({ 'rules/a.json5': `// ${'x'.repeat(LARGEST.text)}` }).join(), /KB, and 64 is the most/)
  const half = `a: 1 // ${'x'.repeat(LARGEST.text * 0.6)}`
  assert.match(said({ 'rules/a.json5': half, 'rules/b.json5': half }).join(), /KB together/)
  assert.match(said(Object.fromEntries(Array.from({ length: LARGEST.files + 1 }, (_, i) => [`assets/${i}.png`, '']))).join(), /500 files at most/)
})

test('the same files are the same bytes and the same sum, whoever has packed them', async () => {
  const all = files({ 'assets/b.png': 'b', 'assets/a.png': 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'rules/a.json5': 'a: 1' }), one = packFile(all)
  assert.deepEqual(packFile(new Map([...all].reverse())), one)
  const again = await unpackFile(one)
  assert.deepEqual([...again], [...all].sort(([a], [b]) => (a < b ? -1 : 1)))
  // As a program of a desktop packs a folder: smaller, with the folder around it, and with what it leaves there
  const zip = await writeZip([...[...all].map(([path, content]) => ({ name: `wizards/${path}`, content, time: new Date() })), { name: '__MACOSX/wizards/._pack.json5', content: bytes('x'), time: new Date() }, { name: 'wizards/.DS_Store', content: bytes('x'), time: new Date() }])
  const other = await unpackFile(new Uint8Array(await zip.arrayBuffer()))
  assert.equal(sumOf(other), sumOf(all))
  assert.match(sumOf(all), /^[\da-f]{64}$/)
  assert.notEqual(sumOf(all), sumOf(files({ 'assets/b.png': 'b' })))
})

test('a pack that builds on another one has what that has, and its own behind it', () => {
  const first = openPack(files({ 'rules/a.json5': '{ "Ranger": { price: 7 } }', 'assets/a.png': '1' })).pack!
  const { pack, mistakes } = openPack(files({ 'rules/a.json5': '{\n "Ranger": { price: 8 } }', 'assets/b.png': '2' }, '{ name: "More", author: "another", on: "somebody/wizards" }'), first)
  assert.deepEqual(mistakes, [])
  assert.deepEqual([...pack!.assets.keys()], ['a.png', 'b.png'])
  assert.deepEqual(pack!.set.split('\n').filter(line => line.startsWith('"')), ['"somebody/wizards:rules/a.json5":', '"rules/a.json5":'])
  assert.deepEqual(whereIs(pack!.set, pack!.set.split('\n').findIndex(line => line.includes('price: 8')) + 1), { file: 'rules/a.json5', line: 2 })
  assert.match(openPack(files({}, '{ name: "More", author: "another", on: "somebody/wizards" }')).mistakes[0]!.text, /that is not here: put the folder/)
})

test('a pack that builds on another one keeps what that says of who wears what, but not for a model that it has made anew', () => {
  const table = (...rows: string[]): string => `traits: { ${rows.map(row => `${row.split(' ')[0]}: { ${row.split(' ')[1]}: { mesh: "b:1" } }`).join(', ')} }`, below = { 'traits.json5': table('wizard hat', 'witch broom', 'cat bell'), 'assets/wizard.glb': '1', 'assets/witch.glb': '1', 'assets/cat.glb': '1' }
  const first = openPack(files(below)).pack!, { pack, mistakes } = openPack(files({ 'traits.json5': table('goblin club', 'wizard crown'), 'assets/goblin.glb': '1', 'assets/witch.glb': '2' }, '{ name: "More", author: "another", on: "somebody/wizards" }'), first)
  assert.deepEqual(mistakes, [])
  assert.deepEqual(['goblin', 'wizard', 'witch', 'cat'].map(name => pack!.traits.get(`${name}.glb`)!.map(({ name }) => name)), [['club'], ['crown', 'hat'], [], ['bell']])
})

test('a folder is read as it lies there, without what is hidden', () => {
  const folder = mkdtempSync(join(tmpdir(), 'pack-'))
  try {
    for (const path of ['pack.json5', 'rules/a.json5', '.git/config', 'assets/.x.png']) {
      mkdirSync(dirname(join(folder, path)), { recursive: true })
      writeFileSync(join(folder, path), path)
    }
    assert.deepEqual([...filesOf(folder).keys()], ['pack.json5', 'rules/a.json5'])
  } finally {
    rmSync(folder, { recursive: true })
  }
})

test('a row of spaces or comments in front of a file without brackets is read at once', () => {
  for (const before of [' '.repeat(40), '\n'.repeat(5000), '/* a */'.repeat(5000), '// a\n'.repeat(5000), '/*'.repeat(20000)]) {
    const began = performance.now()
    openPack(files({ 'rules/a.json5': `${before}a: 1` }))
    assert.ok(performance.now() - began < 1000, before.slice(0, 5))
  }
})

/** An archive in which so many files name one and the same place, packed as `body` */
function oneForMany(count: number, body: Uint8Array, nameOf = (i: number): string => `rules/${i}.json5`): Uint8Array<ArrayBuffer> {
  const names = Array.from({ length: count }, (_, i) => bytes(nameOf(i))), from = 30 + body.length, list = names.reduce((sum, name) => sum + 46 + name.length, 0)
  const all = new Uint8Array(from + list + 22), view = new DataView(all.buffer)
  view.setUint32(0, 0x04034b50, true)
  all.set(body, 30)
  let at = from
  for (const name of names) {
    for (const [place, value] of [[0, 0x02014b50], [20, body.length], [28, name.length]] as const) view.setUint32(at + place, value, true)
    view.setUint16(at + 10, 8, true)
    all.set(name, at + 46)
    at += 46 + name.length
  }
  view.setUint32(at, 0x06054b50, true)
  view.setUint16(at + 10, count, true)
  view.setUint32(at + 16, from, true)
  return all
}
test('an archive whose files all lie at one place, which gives nothing, is not unpacked for hours', async () => {
  // Blocks of deflate with nothing in them
  const nothing = new Uint8Array(100_000).map((_, i) => (i % 5 > 2 ? 255 : 0))
  nothing[nothing.length - 5] = 1
  assert.deepEqual([...await unpackFile(oneForMany(1, nothing))].map(([path, content]) => [path, content.length]), [['rules/0.json5', 0]])
  await assert.rejects(unpackFile(oneForMany(50, nothing)), /damaged/)
  await assert.rejects(unpackFile(oneForMany(20_000, nothing.slice(-5))), /more than 2000 files/)
  await assert.rejects(unpackFile(oneForMany(2, nothing.slice(-5), i => ['rules/a.json5', './rules/a.json5'][i]!)), /twice/)
})

test('what the names of an author mean stands in a file of its own, and nothing else does', () => {
  const names = new Map([['Hütte "am See"', ['Hut', 'Hut_2']], ['archer', ['Archer']]]), { pack, mistakes } = openPack(new Map([...files({}), [NAMES, namesFile(names)]]))
  assert.deepEqual([mistakes, [...pack!.names].sort()], [[], [...names].sort()])
  for (const wrong of ['{ "a": "Hut" }', '{ "a": [] }', '{ "a": ["x y"] }', '{ "a": ["../x"], }', `{ "a": [${'"Hut",'.repeat(501)}] }`]) assert.match(said({ [NAMES]: wrong }).join(), /names\.json5:1: behind each name/, wrong.slice(0, 30))
})

test('the pack on which one builds lies in it, and what is wrong there is told with its folder', () => {
  const inside = (more: Record<string, string>, folder: string, head: string): Record<string, string> => Object.fromEntries(Object.entries({ 'pack.json5': head, ...more }).map(([path, text]) => [`${folder}${path}`, text]))
  const top = '{ name: "More", author: "another", on: "somebody/wizards" }', first = '{ name: "Wizard Wars", author: "somebody" }'
  const { pack, mistakes } = openPack(files({ 'rules/a.json5': '{ "Ranger": { price: 8 } }', ...inside({ 'rules/a.json5': '{ "Ranger": { price: 7 } }', 'assets/a.png': '1' }, 'on/', first) }, top))
  assert.deepEqual(mistakes, [])
  assert.deepEqual([pack!.name, pack!.on, [...pack!.assets.keys()]], ['More', 'somebody/wizards', ['a.png']])
  assert.ok(pack!.set.indexOf('price: 7') < pack!.set.indexOf('price: 8') && pack!.set.includes('"somebody/wizards:rules/a.json5"'), pack!.set)
  assert.match(openPack(files(inside({ 'rules/a.txt': '' }, 'on/', first), top)).mistakes.map(({ file, text }) => `${file} ${text}`).join(), /^on\/rules\/a\.txt in rules/)
  assert.match(openPack(files(inside({}, 'on/', first), first)).mistakes[0]!.text, /does not say which/)
  const deep = Object.assign({}, ...Array.from({ length: 7 }, (_, i) => inside({}, 'on/'.repeat(i + 1), top))) as Record<string, string>
  assert.match(openPack(files(deep, top)).mistakes.map(({ text }) => text).join(), /4 deep at most/)
})

test('who builds on another pack and has no pack.json5 of his own is told so, and does not play that one', () => {
  const on = Object.fromEntries([...files({ 'rules/a.json5': 'a: 1' })].map(([path, content]) => [`on/${path}`, new TextDecoder().decode(content)])), all = files(on)
  all.delete('pack.json5')
  assert.match(openPack(new Map([...all, ['Pack.json5', bytes(HEAD)]])).mistakes.map(({ text }) => text).join(), /there is no pack\.json5/)
})
