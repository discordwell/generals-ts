// Tries the camera of a match that somebody watches (src/rust/match/director.ts) over a whole war, without a picture: how often it flies, how long it stays, and whether there is something to see where it stands.
//
//   node judge/melee.ts <folder of Zero Hour> --map Meridian --count 64 --to FOLDER -- track=FOLDER/war.track      plays the war
//   node tools/director.ts FOLDER/war.track [--from 0] [--to 99] [--long]                                          from this minute to that one. --long: a line for each place

import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Director, type Place } from '../src/rust/match/director.ts'
import { readTrack } from './warmap/track.ts'

const { values, positionals: [path] } = parseArgs({ allowPositionals: true, options: { from: { type: 'string', default: '0' }, to: { type: 'string', default: '999' }, long: { type: 'boolean', default: false } } })
if (!path) throw new Error('usage: node tools/director.ts TRACK')
const track = readTrack(readFileSync(path)), { players, steps } = track
const seconds = track.seconds.filter(({ frame }) => frame / steps / 60 >= Number(values.from) && frame / steps / 60 < Number(values.to))
/** Places in a track have 16 bits for the whole of the map. */
const X = track.width / 65535, Y = track.height / 65535

interface Dot extends Place { player: number; kind: number }
function dots(of: Uint8Array): Dot[] {
  const view = new DataView(of.buffer, of.byteOffset, of.byteLength)
  return Array.from({ length: of.length / 6 }, (_, at) => ({ player: of[6 * at]!, kind: of[6 * at + 1]!, x: view.getUint16(6 * at + 2, true) * X, y: view.getUint16(6 * at + 4, true) * Y }))
}
/** What the picture shows around its middle */
const SIGHT = 420, REACH = 220
const isNear = (a: Place, b: Place, far: number): boolean => Math.abs(a.x - b.x) < far && Math.abs(a.y - b.y) < far

let base = 0
const director = new Director(track.width, track.height, { near: 260, low: 300, usual: 390, high: 450 }, () => players[base++ % players.length]!, players[0]!, 0)
let before: Place = players[0]!
let wasFlying = false, flights = 0, flying = 0, stood = 0, seen = 0, empty = 0, fights = 0, most = 0, ours = 0, strikes = 0, came = 0, since = 0
const stays: number[] = [], due: { at: Place; when: number }[] = []
let cuts = 0
for (const [second, { things, gone, hits, strikes: falling }] of seconds.entries()) {
  const all = dots(things).filter(({ kind }) => kind !== 0), wars = new Set<number>()
  for (let at = 0; at < hits.length; at += 2) wars.add(hits[at]! * 256 + hits[at + 1]!)
  // Nobody has written down who shoots. Two stand near each other whose armies are at war in this second: then both do.
  const cells = new Map<number, Dot[]>(), cellOf = ({ x, y }: Place): number => Math.floor(y / REACH) * 1000 + Math.floor(x / REACH)
  for (const it of all) (cells.get(cellOf(it)) ?? cells.set(cellOf(it), []).get(cellOf(it))!).push(it)
  const shooters: Dot[] = all.filter(it => [-1001, -1000, -999, -1, 0, 1, 999, 1000, 1001].some(by => cells.get(cellOf(it) + by)?.some(other => (wars.has(it.player * 256 + other.player) || wars.has(other.player * 256 + it.player)) && isNear(it, other, REACH))))
  for (const it of shooters) director.see(it, 1)
  director.crowd(dots(things).map(({ x, y, player, kind }) => ({ x, y, owner: player, counts: kind === 0 ? 0.5 : 1 })))
  const dead = dots(gone)
  for (const it of dead) director.see(it, 3)
  for (const it of dots(falling)) {
    director.launch(it, second)
    strikes++
    due.push({ at: it, when: second + 5 })
  }
  let at = director.step(second)
  for (let part = 1; part < 30; part++) at = director.step(second + part / 30)
  while (due[0] && due[0].when <= second) if (isNear(due.shift()!.at, at, SIGHT)) came++
  const inSight = shooters.filter(it => isNear(it, at, SIGHT)).length + dead.filter(it => isNear(it, at, SIGHT)).length
  // The best that there was: the fullest window around any of them
  const best = Math.max(0, ...shooters.filter((_, i) => i % 5 === 0).map(one => shooters.filter(it => isNear(it, one, SIGHT)).length))
  if (director.isFlying) flying++
  else {
    stood++
    if (best >= 5) fights++
    if (best >= 5 && inSight === 0) empty++
    if (best >= 5) {
      most += best
      ours += inSight
    }
    if (inSight > 0) seen++
  }
  if (!director.isFlying && Math.hypot(at.x - before.x, at.y - before.y) > 2500) cuts++
  before = { ...at }
  if (director.isFlying && !wasFlying) {
    flights++
    stays.push(second - since)
    if (values.long) console.log(`${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')} leaves ${at.x.toFixed()},${at.y.toFixed()} after ${second - since} s, ${inSight} fighting there, ${best} where most do`)
  }
  if (!director.isFlying && wasFlying) since = second
  wasFlying = director.isFlying
}
const middle = stays.sort((a, b) => a - b)[stays.length >> 1] ?? 0, part = (of: number, all: number): string => `${(100 * of / Math.max(1, all)).toFixed()} of 100`
console.log(`${(seconds.length / 60).toFixed(1)} minutes: ${flights} flights and ${cuts} cuts, ${part(flying, seconds.length)} of the time in the air, it stays ${middle} s in the middle, ${stays[0] ?? 0} at least and ${stays.at(-1) ?? 0} at most`)
console.log(`where it stands somebody fights in ${part(seen, stood)} seconds; while there was a fight of five or more somewhere (${fights} s) it looked at an empty field in ${part(empty, fights)}, and had ${(ours / Math.max(1, fights)).toFixed(1)} fighting in the picture, where the best place had ${(most / Math.max(1, fights)).toFixed(1)}`)
console.log(`${strikes} superweapons, ${came} of them in the picture five seconds later`)
