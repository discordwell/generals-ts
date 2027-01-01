// The enlarged pictures come from the net by and by. What is missing, broken or slow there never holds up whoever asks for one.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INDEX, Large, nameOf, type PackEntry, pathOf, type Sum, writeIndex, writePack } from '../src/browser/artform.ts'
import { ArtSet, type Line, LineError, type Store } from '../src/browser/artset.ts'
import { checksum } from '../src/browser/checksum.ts'

const bytes = (...numbers: number[]): Uint8Array<ArrayBuffer> => new Uint8Array(numbers)
/** Pack `n` has the pictures 10n and 10n + 1; the last one has only a half one. */
const sumOf = (n: number): Sum => [n * 0x01000193 >>> 0, 0xffffffff - n]
function made(count: number): Map<string, Uint8Array<ArrayBuffer>> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>(), packs: PackEntry[] = []
  const pictures = Array.from({ length: count }, (_, n) => {
    const own = [10 * n, 10 * n + 1].map(k => ({ sum: sumOf(k), width: 8 + n, height: 4, colour: bytes(k, 1, 2), cover: k % 2 === 1 ? bytes(k) : null }))
    const pack = writePack(own), sum = checksum(pack)
    packs.push({ sum, bytes: pack.length })
    files.set(pathOf(nameOf(sum)), pack)
    return own.map(({ sum }) => ({ sum, packs: [n === count - 1 ? null : n, n] as const }))
  }).flat()
  return files.set(INDEX, writeIndex(packs, pictures))
}
const memory = (kept = new Map<string, ArrayBuffer>()): Store & { kept: Map<string, ArrayBuffer> } => ({
  kept, read: async name => kept.get(name) ?? null, write: (name, bytes) => void kept.set(name, bytes), names: async () => [...kept.keys()], remove: name => void kept.delete(name),
})
const from = (files: Map<string, Uint8Array<ArrayBuffer>>, asked: string[] = []): Line => async path => {
  asked.push(path)
  const file = files.get(path)
  if (!file) throw new LineError(404)
  return file.slice().buffer
}

test('a picture comes with what hides behind it, and is kept for the next visit, also without a line', async () => {
  const store = memory(), asked: string[] = [], set = new ArtSet(from(made(3), asked), store)
  const [first, second] = await Promise.all([set.ask(sumOf(10), Large.FULL), set.ask(sumOf(11), Large.FULL)])
  assert.deepEqual(first, { width: 9, height: 4, colour: bytes(10, 1, 2), cover: null })
  assert.deepEqual(second!.cover, bytes(11))
  assert.equal(asked.length, 2, 'the index, and one pack for both')
  assert.equal(await set.ask([1, 2], Large.FULL), null)
  assert.equal(await set.ask(sumOf(20), Large.FULL), null)
  assert.equal((await set.ask(sumOf(20), Large.HALF))!.width, 10)
  const later = new ArtSet(async () => { throw new LineError(0) }, store)
  assert.equal((await later.ask(sumOf(10), Large.FULL))!.width, 9)
  assert.equal(await later.ask(sumOf(0), Large.FULL), null)
})

test('a broken file is asked for once more, and then nobody waits for it', async () => {
  const files = made(3), store = memory(), asked: string[] = []
  const [broken] = [...files].find(([path]) => path !== INDEX)!, whole = from(files, asked)
  const line: Line = async (path, how) => {
    const answer = await whole(path, how)
    if (path === broken) new Uint8Array(answer)[9]! ^= 1
    return answer
  }
  const set = new ArtSet(line, store)
  assert.equal(await set.ask(sumOf(0), Large.FULL), null)
  assert.equal(asked.filter(path => path === broken).length, 2)
  assert.equal((await set.ask(sumOf(10), Large.FULL))!.width, 9)
  // One that has gone bad on this machine comes anew.
  for (const [name, content] of store.kept) if (name !== INDEX) store.kept.set(name, content.slice(1))
  assert.equal((await new ArtSet(whole, store).ask(sumOf(10), Large.FULL))!.width, 9)
})

test('no index, or none that can be read: there are no pictures', async () => {
  assert.equal(await new ArtSet(from(new Map()), memory()).ask(sumOf(0), Large.FULL), null)
  assert.equal(await new ArtSet(from(new Map([[INDEX, bytes(1, 2, 3)]])), memory()).ask(sumOf(0), Large.FULL), null)
})

test('a line that has gone is not asked for each picture', async () => {
  const files = made(30), asked: string[] = [], whole = from(files, asked)
  const set = new ArtSet(async (path, how) => {
    if (path === INDEX) return whole(path, how)
    asked.push(path)
    throw new LineError(503)
  }, memory())
  for (let n = 0; n < 20; n++) assert.equal(await set.ask(sumOf(10 * n), Large.FULL), null)
  assert.ok(asked.length < 6, `${asked.length}`)
})

test('what somebody waits for comes before what will be needed some time', async () => {
  const asked: string[] = [], whole = from(made(12), asked), open: (() => void)[] = []
  const set = new ArtSet(async (path, how) => {
    const answer = await whole(path, how)
    if (path !== INDEX) await new Promise<void>(resolve => open.push(resolve))
    return answer
  }, memory())
  await Promise.all(Array.from({ length: 10 }, (_, n) => set.expect(sumOf(10 * n), Large.FULL)))
  await new Promise(resolve => setTimeout(resolve))
  assert.equal(open.length, 1)
  const waited = set.ask(sumOf(90), Large.FULL)
  await new Promise(resolve => setTimeout(resolve))
  assert.equal(open.length, 2)
  open[1]!()
  assert.equal((await waited)!.width, 17)
})
