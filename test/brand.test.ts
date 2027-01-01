// What a pack says of itself, and which of its files may be seen and heard: a stranger wrote it.

import { deepEqual, equal, match, throws } from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { pictureSize } from '../src/formats/picturesize.ts'
import { sha256 } from '../src/formats/sha256.ts'
import { isAsset, mayLook } from '../src/packs/assets.ts'
import { contrast, NO_BRAND, ownName, readBrand, USUAL } from '../src/packs/brand.ts'
import { readJson5 } from '../src/packs/json5.ts'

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
