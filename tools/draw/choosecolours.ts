// Chooses the colours of players behind the game's own eight (MORE_COLOURS of src/engine/manycolours.ts) by what reaches the screen: the player's colour is a stripe on a tank, folded, in the light of the map.
//
//   node tools/draw/choosecolours.ts [--count 56] [--tries 6] [--keep] MEASURED.json ...
//
// Each file is what `run.ts colours --measure` has written: for 64 colours the mean of the points that show them, on units of several kinds, on one ground. From that follows for each kind what of any other colour would be seen there.
// Then the colours are taken so that the two most alike are as far apart as they can be: on vehicles and buildings, on soldiers, and as plain spots on the radar, each by itself, for an eye that sees all colours and for one that
// sees red and green alike. And none is like the ground.
// --keep only says how good those are that there are.

import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { inEye, MORE_COLOURS, partsOf } from '../../src/engine/manycolours.ts'
import type { Reaching } from './colours.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { count: { type: 'string', default: '56' }, tries: { type: 'string', default: '6' }, keep: { type: 'boolean', default: false } } })
if (positionals.length === 0) throw new Error('usage: node tools/draw/choosecolours.ts MEASURED.json ...')
const OWN = 8, STEPS = 21

/** Least squares for a few unknowns */
function solve(rows: readonly (readonly number[])[], wanted: readonly number[]): number[] {
  const n = rows[0]!.length, matrix = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => rows.reduce((sum, row) => sum + row[i]! * row[j]!, i === j ? 1e-6 : 0)), rows.reduce((sum, row, at) => sum + row[i]! * wanted[at]!, 0)])
  for (let i = 0; i < n; i++) {
    const pivot = matrix.slice(i).reduce((best, row, at) => (Math.abs(row[i]!) > Math.abs(matrix[best]![i]!) ? i + at : best), i)
    ;[matrix[i], matrix[pivot]] = [matrix[pivot]!, matrix[i]!]
    for (let j = 0; j < n; j++) if (j !== i) {
      const times = matrix[j]![i]! / matrix[i]![i]!
      for (let k = i; k <= n; k++) matrix[j]![k]! -= times * matrix[i]![k]!
    }
  }
  return matrix.map((row, i) => row[n]! / row[i]!)
}

const bright = (parts: readonly number[]): number => Math.max(...parts)
/** Machado, Oliveira and Fernandes, 2009: who has no cones for green. By light and not by the numbers of a picture */
function withoutGreen(parts: readonly number[]): number[] {
  const light = parts.map(part => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number], [r, g, b] = light
  const seen = [0.367322 * r + 0.860646 * g - 0.227968 * b, 0.280085 * r + 0.672501 * g + 0.047413 * b, -0.01182 * r + 0.04294 * g + 0.968881 * b]
  return seen.map(part => { const it = Math.max(0, Math.min(1, part)); return 255 * (it <= 0.0031308 ? 12.92 * it : 1.055 * it ** (1 / 2.4) - 0.055) })
}

/** One kind on one ground: what is seen of a colour of ours there. The colour's own parts count, and on soldiers how bright it is */
interface Scene { name: string; where: Where; isKept: number[][]; ground: number[]; of(parts: readonly number[]): number[] }
/** On a soldier a colour is never as strong as on a plate of steel, so what is a difference there counts for more. */
const WHERE = { steel: 1, soldier: 2, plain: 0.55 }
type Where = keyof typeof WHERE
const scenes: Scene[] = []
let own: number[][] = []
/** The same kind on the same ground, out of all files: the more colours were measured there the better is known what any other will be. */
const measured = new Map<string, { name: string; isSoldier: boolean; ground: number[]; isKept: number[][]; ours: { parts: number[]; seen: number[] }[] }>()
for (const file of positionals) {
  const { colours, reaching } = JSON.parse(readFileSync(file, 'utf8')) as { colours: number[]; reaching: Reaching[] }, all = colours.map(partsOf)
  own = all.slice(0, OWN)
  for (const { name, isSoldier, seen, ground, points } of reaching) {
    if (points < 10) continue
    const key = `${name} on ${ground.map(part => Math.round(part / 8)).join()}`, one = measured.get(key) ?? { name, isSoldier, ground, isKept: seen.slice(0, OWN), ours: [] }
    one.ours.push(...all.slice(OWN).map((parts, at) => ({ parts, seen: seen[OWN + at]! })))
    measured.set(key, one)
  }
}
for (const [key, { name, isSoldier, ground, isKept, ours }] of measured) {
  // The square, since in strong light what is bright already gets no brighter.
  const facts = (parts: readonly number[], c: number): number[] => [1, parts[c]! / 255, (parts[c]! / 255) ** 2, bright(parts) / 255, (bright(parts) / 255) ** 2]
  const numbers = [0, 1, 2].map(c => solve(ours.map(({ parts }) => facts(parts, c)), ours.map(({ seen }) => seen[c]!)))
  const of = (parts: readonly number[]): number[] => numbers.map((times, c) => Math.max(0, Math.min(255, facts(parts, c).reduce((sum, fact, i) => sum + fact * times[i]!, 0))))
  const off = ours.reduce((sum, { parts, seen }) => sum + Math.max(...of(parts).map((value, c) => Math.abs(value - seen[c]!))), 0) / ours.length
  if (off > 4) console.log(`${key}: what follows is off by ${off.toFixed(1)} of 255 from what was measured`)
  scenes.push({ name, where: isSoldier ? 'soldier' : 'steel', isKept, ground, of })
}
/** As a spot on the radar, in the list and under the name: that one is as it is, and there is no ground to lose it in. */
scenes.push({ name: 'a plain spot', where: 'plain', isKept: own, ground: [], of: parts => [...parts] })
const GREY = 0.35, GROUND = 0.8
console.log(Object.keys(WHERE).map(where => `${where}: ${[...new Set(scenes.filter(scene => scene.where === where).map(({ name }) => name))].join(', ')}`).join('\n'))

/** All that an eye has of a colour in one place, as a long list: how far two lists are apart is how far they are apart on all kinds and grounds together. */
type Lists = Float64Array[]
const places = Object.keys(WHERE).map(where => ({ times: WHERE[where as Where], its: scenes.filter(scene => scene.where === where) })).filter(({ its }) => its.length > 0)
const list = (seenOn: (scene: Scene) => number[]): Lists => places.map(({ times, its }) => Float64Array.from(its.flatMap(scene => {
  const seen = seenOn(scene), share = times / Math.sqrt(its.length)
  return [...inEye(seen).map(part => part * share * Math.sqrt(1 - GREY)), ...inEye(withoutGreen(seen)).map(part => part * share * Math.sqrt(GREY))]
})))
/** Where they are most alike */
function far(a: Lists, b: Lists, enough = 0): number {
  let least = Infinity
  for (let k = 0; k < a.length && least > enough * enough; k++) {
    const [one, other] = [a[k]!, b[k]!]
    let sum = 0
    for (let i = 0; i < one.length; i++) { const off = one[i]! - other[i]!; sum += off * off }
    least = Math.min(least, sum)
  }
  return Math.sqrt(least)
}

const grid = Array.from({ length: STEPS }, (_, i) => Math.round((255 * i) / (STEPS - 1)))
const choices = grid.flatMap(r => grid.flatMap(g => grid.map(b => [r, g, b]))).filter(parts => bright(parts) >= 100)
const kept = own.map((_, at) => list(({ isKept }) => isKept[at]!)), ours = choices.map(parts => list(({ of }) => of(parts)))
/** Each kind's ground by itself: a colour that is lost on the sand is not saved by the snow. How far from it on the kinds that stand there */
const grounds = [...new Map(scenes.filter(({ ground }) => ground.length > 0).map(scene => [scene.ground.map(Math.round).join(), scenes.filter(other => other.ground.map(Math.round).join() === scene.ground.map(Math.round).join())])).values()]
const fromGround = (seen: (scene: Scene) => number[]): number => Math.min(...grounds.map(all => all.reduce((sum, scene) => {
  const [a, b] = [inEye(seen(scene)), inEye(scene.ground)]
  return sum + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / all.length
}, 0)))
/**
 * From what a colour has to be far by itself. On the radar a spot is a point or two large: sand, grass, snow, water by night and where nobody has been yet lie below it, and what is nobody's is white. And on a unit a colour like the
 * paint that armies have anyway is none: sand, khaki, olive, steel.
 */
const OTHERS = [[150, 92, 40], [70, 82, 32], [205, 200, 228], [45, 45, 70], [0, 0, 0], [255, 255, 255], [176, 156, 118], [126, 112, 78], [96, 98, 66], [150, 150, 145]].map(inEye), BY_ITSELF = 0.35
const fromOthers = (parts: readonly number[]): number => { const own = inEye(parts); return Math.min(...OTHERS.map(other => Math.hypot(own[0] - other[0], own[1] - other[1], own[2] - other[2]))) }
const open = choices.map(parts => Math.min(fromGround(({ of }) => of(parts)), (fromOthers(parts) * BY_ITSELF) / GROUND))

const count = Number(values.count)
function closest(lists: readonly Lists[]): [far: number, one: number, other: number] {
  let best: [number, number, number] = [Infinity, 0, 0]
  for (const [a, one] of lists.entries()) for (let b = a + 1; b < lists.length; b++) { const it = far(one, lists[b]!); if (it < best[0]) best = [it, a, b] }
  return best
}
const say = (colours: readonly (readonly number[])[], lists: readonly Lists[]): void => {
  const [least, a, b] = closest([...kept, ...lists]), all = [...own, ...colours]
  console.log(`${all.length} colours: the two most alike are ${least.toFixed(4)} apart on the screen (${a + 1} ${all[a]!.join()} and ${b + 1} ${all[b]!.join()}); first 16: ${closest([...kept, ...lists].slice(0, 16))[0].toFixed(4)}, 24: ${closest([...kept, ...lists].slice(0, 24))[0].toFixed(4)}, 32: ${closest([...kept, ...lists].slice(0, 32))[0].toFixed(4)}; the nearest to a ground ${Math.min(...colours.map(parts => fromGround(({ of }) => of(parts)))).toFixed(4)}, to what is nobody's ${Math.min(...colours.map(fromOthers)).toFixed(4)}`)
}
const now = MORE_COLOURS.map(partsOf)
say(now, now.map(parts => list(({ of }) => of(parts))))
if (values.keep) process.exit()

let best: { least: number; chosen: number[] } | null = null, chance = 1
for (let start = 0; start < Number(values.tries); start++) {
  // How near each choice is to any that is taken, and to which one
  const chosen: number[] = [], toKept = ours.map((it, at) => Math.min(open[at]! * GROUND, ...kept.map(other => far(it, other))))
  const near = Float64Array.from(toKept)
  chance = (chance * 48271) % 2147483647
  for (let at = chance % ours.length; chosen.length < count; at = near.indexOf(Math.max(...near))) {
    chosen.push(at)
    for (const [i, it] of ours.entries()) near[i] = Math.min(near[i]!, far(it, ours[at]!))
  }
  const apartOf = (without: number, at: number): number => { let least = toKept[at]!; for (const [k, other] of chosen.entries()) if (k !== without) least = Math.min(least, far(ours[at]!, ours[other]!)); return least }
  // One of the two most alike goes to where the most room is.
  for (let step = 0, still = 0; step < 1500 && still < count; step++) {
    const rooms = chosen.map((at, k) => apartOf(k, at)), least = Math.min(...rooms), worst = rooms.map((room, k) => [room, k] as const).filter(([room]) => room <= least + 1e-9)[still % rooms.filter(room => room <= least + 1e-9).length]![1]
    let [to, room] = [chosen[worst]!, least]
    for (const at of ours.keys()) {
      if (toKept[at]! <= room) continue
      let it = toKept[at]!
      for (let k = 0; k < chosen.length && it > room; k++) if (k !== worst) it = Math.min(it, far(ours[at]!, ours[chosen[k]!]!, room))
      if (it > room + 1e-9) [to, room] = [at, it]
    }
    if (to === chosen[worst]) still++
    else [chosen[worst], still] = [to, 0]
  }
  const least = Math.min(...chosen.map((at, k) => apartOf(k, at)))
  console.log(`start ${start + 1}: ${least.toFixed(4)}`)
  if (!best || least > best.least) best = { least, chosen }
}

// Whoever needs fewer takes the first ones: so each next one is as far from all before it as it can be.
const left = new Set(best!.chosen), order: number[] = []
const near = new Map(best!.chosen.map(at => [at, Math.min(...kept.map(other => far(ours[at]!, other)))]))
while (left.size > 0) {
  const at = [...left].reduce((a, b) => (near.get(b)! > near.get(a)! ? b : a))
  left.delete(at)
  order.push(at)
  for (const other of left) near.set(other, Math.min(near.get(other)!, far(ours[at]!, ours[other]!)))
}
say(order.map(at => choices[at]!), order.map(at => ours[at]!))
const words = order.map(at => `0x${choices[at]!.map(part => part.toString(16).padStart(2, '0')).join('')}`)
for (let i = 0; i < words.length; i += 14) console.log(`  ${words.slice(i, i + 14).join(', ')},`)
