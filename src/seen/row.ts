// What a player's machine is told of one thing: a row of whole numbers in small steps, and how a row is said by what has changed since one that both sides have.

import { type Coder, NUMBER, oneOf, signed } from './bits.ts'
import { OUTFIT_BITS } from '../formats/traits.ts'
import { M, NOBODY, type World } from './world.ts'

/** Half a unit of the map is about a point of the screen. */
export const PLACE = 2
export const TURN = 256
/** From the way it looks to the way it goes */
export const DRIFT = 64
/** How far up its guns look */
export const PITCH = 64
const SPEED = 32
const CLIMB = 8
/** The bar over a thing has no more steps than this for those who are not on its side. */
const BAR = 32

export const F = {
  X: 0, Y: 1, HIGH: 2, ANGLE: 3, SPEED: 4,
  /** From the way it looks to the way it goes. In a crowd they are not the same. */
  DRIFT: 5, CLIMB: 6, TURRET: 7, PITCH: 8, HEALTH: 9, C0: 10, C1: 11, C2: 12, C3: 13, MARKS: 14, LEVEL: 15, BUILT: 16, LOOK: 17, OWNER: 18,
  /** From here on for its owner alone. */
  TASK: 19, LOAD: 20, PROGRESS: 21, HOLDER: 22,
  /** For all who see it: by which it differs from others of its kind. It is another one only where its look is, and a shell has none. */
  OUTFIT: 23,
} as const
export const FIELDS = 24
/** Those that change seldom. They are asked for with one question together. */
const SELDOM = [F.MARKS, F.LEVEL, F.BUILT, F.LOOK, F.OWNER], OWN = [F.TASK, F.LOAD, F.PROGRESS, F.HOLDER]
/** Marks that somebody may know who is not on its side. */
const OPEN = M.BUILDING | M.RIDES | M.DEAD | M.FOUND | M.SHOT | M.OFF

const turnOf = (radians: number, steps: number): number => ((Math.round(radians / (2 * Math.PI) * steps) % steps) + steps) % steps

/** The thing as this player may know it. `holder` is his name for that in which it is. */
export function rowOf(world: World, i: number, player: number, holder: number, to: Int32Array): void {
  const isOwn = world.isAlly(player, world.owner[i]!), isMine = world.owner[i] === player
  // Who pretends to be on his side is told as those of his side are: by the steps of its health alone one would know it.
  const seemsOwn = isOwn || world.isAlly(player, world.seemsOwner[i]!), seemsMine = !isOwn && world.seemsOwner[i] === player
  to[F.X] = Math.round(world.x[i]! * PLACE)
  to[F.Y] = Math.round(world.y[i]! * PLACE)
  to[F.HIGH] = Math.round(world.high[i]!)
  to[F.ANGLE] = turnOf(world.angle[i]!, TURN)
  to[F.SPEED] = Math.round(world.speed[i]! * SPEED)
  to[F.DRIFT] = to[F.SPEED] === 0 ? 0 : turnOf(world.drift[i]!, DRIFT)
  to[F.CLIMB] = Math.round(world.climb[i]! * CLIMB)
  to[F.TURRET] = turnOf(world.turret[i]!, 256)
  to[F.PITCH] = turnOf(world.pitch[i]!, PITCH)
  to[F.HEALTH] = Math.ceil(world.health[i]! * (seemsOwn ? 255 : BAR))
  for (let n = 0; n < 4; n++) to[F.C0 + n] = (isOwn ? world.conditions : world.seemsConditions)[4 * i + n]! | 0
  to[F.MARKS] = isOwn ? world.marks[i]! : world.marks[i]! & OPEN
  to[F.LEVEL] = world.level[i]!
  to[F.BUILT] = world.built[i]!
  to[F.LOOK] = isOwn ? world.look[i]! : world.seemsLook[i]!
  to[F.OWNER] = isOwn ? world.owner[i]! : world.seemsOwner[i]!
  to[F.OUTFIT] = world.marks[i]! & M.SHOT ? 0 : isOwn ? world.outfit[i]! : world.seemsOutfit[i]!
  to[F.TASK] = isMine ? world.task[i]! : seemsMine ? world.seemsTask[i]! : 0
  to[F.LOAD] = isMine ? world.load[i]! : seemsMine ? world.seemsLoad[i]! : 0
  to[F.PROGRESS] = isMine ? world.progress[i]! : 0
  to[F.HOLDER] = isMine ? holder : 0
}

/** The cosines of a quarter turn in 64 steps, of 16384. Whole numbers, since both ends have to come to the same place, and no two browsers have to agree on a cosine. */
const COSINES = [
  16384, 16379, 16364, 16340, 16305, 16261, 16207, 16143, 16069, 15986, 15893, 15791, 15679, 15557, 15426, 15286, 15137, 14978, 14811, 14635, 14449, 14256,
  14053, 13842, 13623, 13395, 13160, 12916, 12665, 12406, 12140, 11866, 11585, 11297, 11003, 10702, 10394, 10080, 9760, 9434, 9102, 8765, 8423, 8076,
  7723, 7366, 7005, 6639, 6270, 5897, 5520, 5139, 4756, 4370, 3981, 3590, 3196, 2801, 2404, 2006, 1606, 1205, 804, 402, 0,
]
const WHOLE = 16384
function cosine(turn: number): number {
  const at = turn & 255, half = at > 128 ? 256 - at : at
  return half > 64 ? -COSINES[128 - half]! : COSINES[half]!
}

/** Where it will be `frames` later if it goes on as it goes. */
export function ahead(row: Int32Array, frames: number, axis: 0 | 1 | 2): number {
  if (axis === 2) return row[F.HIGH]! + row[F.CLIMB]! * frames / CLIMB
  const speed = row[F.SPEED]!
  if (speed === 0) return row[axis]!
  const turn = row[F.ANGLE]! + row[F.DRIFT]! * (TURN / DRIFT)
  return row[axis]! + cosine(axis === 0 ? turn : turn - 64) * speed * frames * PLACE / (SPEED * WHOLE)
}

/** The places of the guesses. Whoever moves changes otherwise than whoever stands. */
const G = {
  LISTED: 0, KIND: 4, PLACE: 12, X: 16, Y: X(1), HIGH: X(2), HAS_HIGH: X(3), HAS_ANGLE: X(3) + 2, ANGLE: X(3) + 4, HAS_SPEED: X(4) + 4, SPEED: X(4) + 6, HAS_TURRET: X(5) + 6, TURRET: X(5) + 8, HAS_HEALTH: X(6) + 8, HEALTH: X(6) + 10,
  HAS_CONDITIONS: X(7) + 10, CONDITION: X(7) + 12, HAS_SELDOM: X(7) + 140, HAS_ONE: X(7) + 142, SELDOM: X(7) + 152, HAS_OWN: X(12) + 152, HAS_OWN_ONE: X(12) + 154, OWN: X(12) + 160, HAS_DRIFT: X(16) + 160, DRIFT: X(16) + 162, HAS_CLIMB: X(17) + 162, CLIMB: X(17) + 164, HAS_PITCH: X(18) + 164, PITCH: X(18) + 166, REST: X(19) + 166,
}
function X(n: number): number { return 16 + n * NUMBER }
/** Whoever says more than rows has the places from REST on. */
export const { LISTED, KIND, REST } = G

const EMPTY = new Int32Array(FIELDS)
EMPTY[F.OWNER] = NOBODY

/** `was` is what both sides have, null for somebody new, and `frames` how long ago that was. The row lies in `row` and comes to lie there. `player` is the one to whom it is said. */
export function sayRow(c: Coder, row: Int32Array, was: Int32Array | null, frames: number, player: number, across: number): void {
  const isNew = was === null, before = was ?? EMPTY, moves = !isNew && before[F.SPEED] !== 0 ? 1 : 0
  if (isNew) {
    row[F.X] = place(c, row[F.X]!, across)
    row[F.Y] = place(c, row[F.Y]!, across)
  } else {
    const x = Math.round(ahead(before, frames, 0)), y = Math.round(ahead(before, frames, 1))
    const is = c.bit(G.PLACE + moves, row[F.X] !== x || row[F.Y] !== y ? 1 : 0)
    row[F.X] = x + (is && signed(c, G.X, row[F.X]! - x))
    row[F.Y] = y + (is && signed(c, G.Y, row[F.Y]! - y))
  }
  const high = Math.round(ahead(before, frames, 2)), flies = high !== 0 ? 1 : 0
  row[F.HIGH] = high + (c.bit(G.HAS_HIGH + flies, row[F.HIGH] !== high ? 1 : 0) && signed(c, G.HIGH, row[F.HIGH]! - high))
  row[F.CLIMB] = before[F.CLIMB]! + (c.bit(G.HAS_CLIMB + flies, row[F.CLIMB] !== before[F.CLIMB] ? 1 : 0) && signed(c, G.CLIMB, row[F.CLIMB]! - before[F.CLIMB]!))
  row[F.ANGLE] = around(c, G.HAS_ANGLE + moves, G.ANGLE, row[F.ANGLE]!, before[F.ANGLE]!, TURN)
  row[F.SPEED] = before[F.SPEED]! + (c.bit(G.HAS_SPEED + moves, row[F.SPEED] !== before[F.SPEED] ? 1 : 0) && signed(c, G.SPEED, row[F.SPEED]! - before[F.SPEED]!))
  row[F.DRIFT] = row[F.SPEED] === 0 ? 0 : around(c, G.HAS_DRIFT + (before[F.DRIFT] ? 1 : 0), G.DRIFT, row[F.DRIFT]!, before[F.DRIFT]!, DRIFT)
  row[F.TURRET] = around(c, G.HAS_TURRET + moves, G.TURRET, row[F.TURRET]!, before[F.TURRET]!, 256)
  row[F.PITCH] = around(c, G.HAS_PITCH + moves, G.PITCH, row[F.PITCH]!, before[F.PITCH]!, PITCH)
  row[F.HEALTH] = before[F.HEALTH]! + (c.bit(G.HAS_HEALTH + moves, row[F.HEALTH] !== before[F.HEALTH] ? 1 : 0) && signed(c, G.HEALTH, row[F.HEALTH]! - before[F.HEALTH]!))
  sayConditions(c, row, before, moves)
  const few = (has: number, one: number, at: number, fields: readonly number[]): void => {
    const some = c.bit(has, fields.some(field => row[field] !== before[field]) ? 1 : 0)
    fields.forEach((field, n) => { row[field] = before[field]! + (some && c.bit(one + n, row[field] !== before[field] ? 1 : 0) && signed(c, at + n * NUMBER, row[field]! - before[field]!)) })
  }
  few(G.HAS_SELDOM + (isNew ? 1 : 0), G.HAS_ONE, G.SELDOM, SELDOM)
  if (row[F.OWNER] === player) few(G.HAS_OWN + moves, G.HAS_OWN_ONE, G.OWN, OWN)
  else for (const field of OWN) row[field] = 0
  row[F.OUTFIT] = row[F.MARKS]! & M.SHOT ? 0 : isNew || row[F.LOOK] !== before[F.LOOK] ? c.plain(OUTFIT_BITS, row[F.OUTFIT]!) : before[F.OUTFIT]!
}

/** Planes come from outside the map: there is room for half of it on each side. */
function place(c: Coder, value: number, across: number): number {
  const half = 1 << across - 1
  return c.plain(across + 1, Math.max(0, Math.min(4 * half - 1, value + half))) - half
}

function around(c: Coder, has: number, at: number, value: number, before: number, steps: number): number {
  if (!c.bit(has, value !== before ? 1 : 0)) return before
  const step = ((value - before + steps + steps / 2) % steps) - steps / 2
  return (before + signed(c, at, step) + steps) % steps
}

/** The numbers of the bits that have turned. */
function sayConditions(c: Coder, row: Int32Array, before: Int32Array, moves: number): void {
  const turned = Array.from({ length: 4 }, (_, n) => row[F.C0 + n]! ^ before[F.C0 + n]!)
  for (let n = 0; n < 4; n++) row[F.C0 + n] = before[F.C0 + n]!
  let word = 0
  for (let count = 0; count <= 128; count++) {
    while (word < 4 && turned[word] === 0) word++
    if (!c.bit(G.HAS_CONDITIONS + moves, word < 4 ? 1 : 0)) return
    const bit = word < 4 ? 31 - Math.clz32(turned[word]! & -turned[word]!) : 0
    const number = oneOf(c, G.CONDITION, 7, word * 32 + bit)
    row[F.C0 + (number >> 5)]! ^= 1 << (number & 31)
    if (word < 4) turned[word]! &= turned[word]! - 1
  }
}
