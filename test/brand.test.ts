// What a pack says of itself, and which of its files may be seen and heard: a stranger wrote it.

import { deepEqual, equal, match, throws } from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { pictureSize } from '../src/formats/picturesize.ts'
import { sha256 } from '../src/formats/sha256.ts'
import { isAddress, madeBy, readShelf, SHELF, shelve } from '../src/packs/address.ts'
import { isAsset, mayLook } from '../src/packs/assets.ts'
import { contrast, NO_BRAND, ownName, readBrand, USUAL } from '../src/packs/brand.ts'
import { readJson5 } from '../src/packs/json5.ts'
import { isLikeTheirs, tidy } from '../src/packs/words.ts'

const brandOf = (text: string): [ReturnType<typeof readBrand>, string[]] => {
  const mistakes: string[] = []
  return [readBrand(readJson5(text), ({ line, message }) => mistakes.push(`${line}: ${message}`)), mistakes]
}

test('the sum of a file is the one that everybody else says', () => {
  for (const size of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 100_003]) {
    const bytes = randomBytes(size)
    equal(sha256(bytes), createHash('sha256').update(bytes).digest('hex'), `${size} bytes`)
  }
})

test('a brand is read, and every mistake in it has its line', () => {
  const [brand, none] = brandOf('{ logo: "logo.png", title: "pictures/title.jpg", colors: { mark: "#7FD1ff", ink: "#f4f1ff", back: "#15122b" }, music: ["a.ogg", "b.mp3"] }')
  deepEqual(none, [])
  deepEqual(brand, { ...NO_BRAND, logo: 'logo.png', title: 'pictures/title.jpg', colors: { mark: '#7fd1ff', ink: '#f4f1ff', back: '#15122b' }, music: ['a.ogg', 'b.mp3'] })
  const [left, mistakes] = brandOf('{\nlogo: "logo.svg",\ntitle: "../title.png",\nmotto: "x",\ncolors: { ink: "#222222" },\n}')
  deepEqual(left, NO_BRAND)
  deepEqual(mistakes.map(line => line.split(':')[0]), ['2', '3', '4', '5'])
  match(mistakes[3]!, /ink cannot be read on back/)
})

test('the usual colors can be read', () => {
  equal(contrast('#ffffff', '#000000'), 21)
  equal(contrast(USUAL.ink, USUAL.back) > 7, true)
})

test('no pack goes by the name of Electronic Arts, and no name turns the line around', () => {
  const entry = (text: string): Parameters<typeof ownName>[0] => ({ name: 'name', line: 3, value: { line: 3, is: 'text', text } })
  for (const text of ['Electronic Arts', 'EA Wizards', 'electronicarts', 'Ｅlectronic Ａrts', '', ' \u200b ', 'x'.repeat(61)]) throws(() => ownName(entry(text)), { line: 3 }, text)
  equal(ownName(entry('Sea  of\n\u202eTeams')), 'Sea of Teams')
})

test('a file of a pack lies in its assets and nowhere else', () => {
  for (const file of ['wizard.glb', 'men/wizard 2.glb', 'zauberer-ä.GLB']) equal(isAsset(file, 'model'), true, file)
  for (const file of ['../wizard.glb', '/wizard.glb', 'a/../wizard.glb', 'a//wizard.glb', '.glb', 'a/.glb', 'https://x.y/wizard.glb', 'wizard.glb?x', 'a\\b.glb', 'wizard.png', 'wizard', '%2e%2e/a.glb', 'a*b.glb', 'a|b.glb']) equal(isAsset(file, 'model'), false, file)
  equal(mayLook({ does: '^', kind: 'Object', name: 'X', what: 'model', file: 'wizard.glb' }), true)
  equal(mayLook({ does: '^', kind: 'Object', name: 'X', what: 'constructor', file: 'wizard.glb' }), false)
  equal(mayLook({ does: '^', kind: 'Weapon', name: 'X', what: 'model', file: 'wizard.glb' }), false)
})

test('the size of a picture stands in its head', () => {
  const png = Buffer.alloc(40)
  png.write('\x89PNG\r\n\x1a\n', 'latin1')
  png.writeUInt32BE(13, 8)
  png.write('IHDR', 12)
  png.writeUInt32BE(30_000, 16)
  png.writeUInt32BE(20_000, 20)
  deepEqual(pictureSize(png), { type: 'image/png', width: 30_000, height: 20_000 })
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xff, 0xc2, 0, 17, 8, 2, 0, 1, 64, 3)
  deepEqual(pictureSize(jpeg), { type: 'image/jpeg', width: 320, height: 512 })
  const webp = Buffer.alloc(40)
  webp.write('RIFF....WEBPVP8X', 'latin1')
  webp.set([0xff, 1, 0, 0xff, 2, 0], 24)
  deepEqual(pictureSize(webp), { type: 'image/webp', width: 512, height: 768 })
  for (const bytes of [new Uint8Array(0), new Uint8Array(50), jpeg.subarray(0, 12), Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 0), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1"/>')]) equal(pictureSize(bytes), null)
})

const bytesOf = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>
const WIZARDS = { name: 'Wizard Wars', author: 'somebody', version: '1', says: 'Gold.', for: 'Zero Hour', on: '', brand: { ...NO_BRAND, logo: 'men/logo.PNG' }, assets: new Map([['men/logo.PNG', bytesOf('a picture')]]) }
test('what an author puts out says what it weighs and keeps the versions before it', () => {
  const first = shelve(WIZARDS, bytesOf('one'), sha256, null), shelf = readShelf(new TextDecoder().decode(first.get(SHELF)))
  deepEqual([...first.keys()], ['logo.png', 'wizard-wars-1.zip', SHELF])
  deepEqual(shelf.logo, { file: 'logo.png', size: 9, sum: sha256(bytesOf('a picture')) })
  deepEqual(shelf.versions, [{ version: '1', file: 'wizard-wars-1.zip', size: 3, sum: sha256(bytesOf('one')) }])
  const next = readShelf(new TextDecoder().decode(shelve({ ...WIZARDS, version: '1.1' }, bytesOf('two'), sha256, shelf).get(SHELF)))
  deepEqual(next.versions.map(({ version }) => version), ['1.1', '1'])
  throws(() => shelve(WIZARDS, bytesOf('another one'), sha256, next), /out already/)
})

test('an address is that of a repository, and what lies there is looked at', () => {
  for (const address of ['somebody/wizard-wars', 'a/b.c']) equal(isAddress(address), true, address)
  for (const address of ['', 'a', 'a/b/c', '../b', 'a/..', 'a/.git', '-a/b', 'a/b?c', 'a/b#c', 'a b/c', 'https://a/b', 'a_b/c', `${'a'.repeat(40)}/b`]) equal(isAddress(address), false, address)
  const text = new TextDecoder().decode(shelve(WIZARDS, bytesOf('one'), sha256, null).get(SHELF))
  for (const [from, to] of [['wizard-wars-1.zip', '../x.zip'], ['wizard-wars-1.zip', 'https://x.y/z.zip'], ['logo.png', 'logo.svg'], ['"size": 3', '"size": 99999999'], ['"size": 3', '"size": -3'], ['somebody', 'Electronic Arts'], ['"versions": [', '"versions": [[], '], ['"sum": "', '"sum": "0']]) throws(() => readShelf(text.replace(from!, to!)), Error, to)
})

test('a name that only looks like that of Electronic Arts is theirs too, and others stay what they are', () => {
  for (const name of ['Electronic Arts', 'ELECTRONIC-ARTS Inc.', 'Electr0nic Art5', 'EIectronic Arts', 'Еlесtrоniс Аrts', 'Élèctrönic Ärts', 'E l e c t r o n i c  A r t s', 'EA', 'E.A.', 'ЕА Games', 'E A', 'Westvvood', 'Ｅ Ａ']) equal(isLikeTheirs(name), true, name)
  for (const name of ['somebody', 'Andrea', 'Sea Wolves', '3A Games', 'Map 34', 'Tea', 'Plan E at dawn', 'Art of War', 'Электроник', 'Bea']) equal(isLikeTheirs(name), false, name)
})

test('a word of a stranger stays within its line', () => {
  equal(tidy(`\u202Ea\u0000b\n\n c\uD800 Z${'\u0301'.repeat(50)}!`), `a b c Ź\u0301\u0301!`.normalize('NFD'))
  equal(tidy('Ärger 🧙 नमस्ते'), 'Ärger 🧙 नमस्ते')
})

test('whatever author a pack names, its address stands beside him', () => {
  const pack = { author: 'somebody well known', on: '', for: 'Zero Hour' }
  equal(madeBy(pack, '1.2', 'some-body/wizard.wars'), '1.2 by somebody well known, from github.com/some-body/wizard.wars, on Zero Hour')
  equal(madeBy(pack, '1', 'examples/wizards'), '1 by somebody well known, on Zero Hour')
  equal(madeBy(pack, '1', 'mine'), '1 by somebody well known, on Zero Hour')
})
