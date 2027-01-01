/**
 * The host of letters in Rust (rust/seen) against the one in TypeScript (src/seen): the same worlds, and every letter has to be the same to the last byte. The worlds are invented (judge/seen/invented.ts); the line loses, overtakes and is late.
 *
 *   node judge/seenrust.ts [--things 150] [--frames 1500] [--seed 1] [--lost 5] [--keep FILE]
 *
 * --keep FILE   writes the worlds and the letters there and asks Rust nothing: so rust/seen/tests/letters.bin is made, which both languages hold their letters against in their own tests
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { dice, Invented, WIDE } from './seen/invented.ts'
import { Guest } from '../src/seen/guest.ts'
import { lotOf, SETTINGS, Viewer } from '../src/seen/host.ts'
import { putWorld } from '../src/seen/words.ts'

const { values } = parseArgs({ options: { things: { type: 'string', default: '150' }, frames: { type: 'string', default: '1500' }, seed: { type: 'string', default: '1' }, lost: { type: 'string', default: '5' }, keep: { type: 'string' } } })
const SECRET = 12345, PLAYERS = [0, 2], LATE = 3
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
