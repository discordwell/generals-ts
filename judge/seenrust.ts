/**
 * The host of letters in Rust (rust/seen) against the one in TypeScript (src/seen): the same worlds, and every letter has to be the same to the last byte. The worlds are invented (judge/seen/invented.ts); the line loses, overtakes and is late.
 *
 *   node judge/seenrust.ts [--things 150] [--frames 1500] [--seed 1] [--lost 5] [--late 3] [--keep FILE]
 *   node judge/seenrust.ts --game FILE --seats 2,3
 *
 * --game FILE   worlds and letters of a real game, that `rust/x run door watch ... words=FILE` has written: this host has to write the same letters, and another host the same once more out of a world in which all that a player may not know is
 *               different (judge/seen/hidden.ts). What he may know says World.isSeen here, and the engine itself in rust/door/src/watch.rs, where --prove is
 * --keep FILE   writes the worlds and the letters there and asks Rust nothing: so rust/seen/tests/letters.bin is made, which both languages hold their letters against in their own tests
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { Numbers, otherWorld } from './seen/hidden.ts'
import { dice, Invented, WIDE } from './seen/invented.ts'
import { Guest } from '../src/seen/guest.ts'
import { lotOf, SETTINGS, Viewer } from '../src/seen/host.ts'
import { putWorld, takeWorld } from '../src/seen/words.ts'
import { World } from '../src/seen/world.ts'

const { values } = parseArgs({ options: { things: { type: 'string', default: '150' }, frames: { type: 'string', default: '1500' }, seed: { type: 'string', default: '1' }, lost: { type: 'string', default: '5' }, late: { type: 'string', default: '3' }, keep: { type: 'string' }, game: { type: 'string' }, seats: { type: 'string', default: '2,3' } } })
const SECRET = 12345
if (values.game) process.exit(provesGame(values.game) ? 0 : 1)
const PLAYERS = [0, 2], LATE = Number(values.late)
const seed = Number(values.seed), random = dice(seed + 1000), invented = new Invented(seed, Number(values.things)), words: number[] = [], all: Uint8Array[] = []
const seats = PLAYERS.map(player => ({ viewer: new Viewer(player, { ...SETTINGS, lot: lotOf(SECRET) }), guest: null as Guest | null, coming: [] as { at: number; bytes: Uint8Array }[], said: [-1, []] as [number, boolean[]] }))
let names = 0
for (let n = 0; n < Number(values.frames); n++) {
  const world = invented.frame()
  putWorld(world, words, names)
  names = world.names.length
  for (const seat of seats) {
    const guest = seat.guest ??= new Guest(world.across, WIDE * WIDE, seat.viewer.player)
    for (const { bytes } of seat.coming.filter(({ at }) => at === n)) guest.read(bytes)
    if (random() > 0.05) seat.said = guest.confirmation()
    const [newest, before] = seat.said, half = (from: number): number => before.slice(from, from + 32).reduce((bits, is, i) => bits | (is ? 1 << i : 0), 0)
    words.push(newest, half(0), half(32))
    if (newest >= 0) seat.viewer.confirm(newest, before)
    seat.viewer.look(world)
    const bytes = seat.viewer.letter(world, { x: 800, y: 800, across: 300, up: 200 })
    all.push(bytes)
    if (random() * 100 >= Number(values.lost)) seat.coming.push({ at: n + 1 + Math.floor(random() * LATE), bytes })
  }
}
const sent = Buffer.concat(all.flatMap(bytes => [Buffer.from(Uint32Array.of(bytes.length).buffer), bytes])), worlds = Buffer.from(Int32Array.from(words).buffer)
if (values.keep) {
  writeFileSync(values.keep, Buffer.concat([Buffer.from(Uint32Array.of(worlds.length).buffer), worlds, sent]))
  console.log(`${values.keep}: ${worlds.length + sent.length} bytes`)
  process.exit()
}
const folder = mkdtempSync(join(tmpdir(), 'seen-')), [from, to] = [join(folder, 'in'), join(folder, 'out')]
writeFileSync(from, worlds)
execFileSync('rust/x', ['run', 'seen', from, to, String(SECRET), PLAYERS.join(',')], { stdio: 'inherit' })
const got = readFileSync(to)
let at = 0
for (const [i, bytes] of all.entries()) {
  const length = got.readUInt32LE(at), other = got.subarray(at + 4, at + 4 + length)
  at += 4 + length
  if (Buffer.compare(bytes, other) === 0) continue
  const byte = bytes.findIndex((value, n) => value !== other[n])
  console.log(`letter ${Math.floor(i / seats.length)} to player ${PLAYERS[i % seats.length]}: ${bytes.length} and ${length} bytes, the first other one is byte ${byte}`)
  process.exit(1)
}
console.log(`${all.length} letters, ${sent.length} bytes: the same`)

/** Two things over the worlds of a real game: the host in TypeScript writes what the one in Rust has written, and nothing hidden is in it. */
function provesGame(file: string): boolean {
  const bytes = readFileSync(file), words = new Int32Array(bytes.buffer, bytes.byteOffset, bytes.length >> 2), world = new World(), random = dice(5)
  const seats = values.seats.split(',').map(player => {
    const numbers = new Numbers(random), lot = lotOf(SECRET), settings = { ...SETTINGS, lot }
    return { player: Number(player), numbers, viewer: new Viewer(Number(player), settings), other: new Viewer(Number(player), { ...settings, lot: id => lot(numbers.original(id)) }) }
  })
  let at = 0, letters = 0, size = 0, unlike = 0, parted = 0
  while (at < words.length) {
    at = takeWorld(world, words, at)
    const floats = new Float32Array(words.buffer, words.byteOffset, words.length)
    for (const { player, numbers, viewer, other } of seats) {
      const view = { x: floats[at]!, y: floats[at + 1]!, across: 300, up: 200 }, newest = words[at + 2]!, before = Array.from({ length: 64 }, (_, i) => (words[at + 3 + (i >> 5)]! >>> (i & 31) & 1) !== 0), length = words[at + 5]!
      at += 6
      const letter = Buffer.from(words.buffer, words.byteOffset + 4 * at, length)
      at += Math.ceil(length / 4)
      const hidden = otherWorld(world, player, i => world.isSeen(i, player), numbers, random)
      for (const [host, seen] of [[viewer, world], [other, hidden]] as const) {
        if (newest >= 0) host.confirm(newest, before)
        host.look(seen)
      }
      if (Buffer.compare(viewer.letter(world, view), letter) && unlike++ < 3) console.log(`frame ${world.frame}, player ${player}: this host writes another letter`)
      if (Buffer.compare(other.letter(hidden, view), letter) && parted++ < 3) console.log(`frame ${world.frame}, player ${player}: a letter that is another one where only hidden things are different`)
      letters++
      size += length
    }
  }
  console.log(`${letters} letters, ${size} bytes, up to frame ${world.frame} with ${world.count} things: ${unlike} are others than this host writes, ${parted} part in a world that is different where nothing is seen`)
  return unlike + parted === 0 && letters > 0
}
