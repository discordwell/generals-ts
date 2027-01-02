// How strong this computer is, by a piece of work of a few milliseconds that is as the rules are: numbers with a point, out of places all over a megabyte or two, and a question at each. What it means for a match of many says offer.ts.

const THINGS = 1 << 17
const STEPS = 200_000
/** Once more until none was quicker for so many rounds: the first ones are slow in every browser, and something else may have the processor for a moment. */
const PATIENCE = 6, MOST = 24

/** Milliseconds of the quickest round */
export async function timeOfWork(now: () => number = () => performance.now(), rest: () => Promise<void> = () => new Promise(done => setTimeout(done))): Promise<number> {
  const x = new Float32Array(THINGS), y = new Float32Array(THINGS), next = new Uint32Array(THINGS)
  // A step that has no divisor in common with their number comes by all of them.
  for (let i = 0; i < THINGS; i++) [x[i], y[i], next[i]] = [i * 7919 % 4001, i * 104729 % 3989, (i + 54_773) % THINGS]
  let best = Infinity, sum = 0
  for (let round = 0, since = 0; round < MOST && since < PATIENCE; round++, since++) {
    const began = now()
    sum += work(x, y, next)
    const took = now() - began
    if (took < best * 0.97) since = 0
    best = Math.min(best, took)
    await rest() // Between two rounds the page goes on.
  }
  return sum === 0 ? Infinity : best // So that no browser leaves the work out.
}

/** From one thing to the next: who is near it, and a little nearer to him */
function work(x: Float32Array, y: Float32Array, next: Uint32Array): number {
  let at = 0, near = 0
  for (let step = 0; step < STEPS; step++) {
    const to = next[at]!, dx = Math.fround(x[to]! - x[at]!), dy = Math.fround(y[to]! - y[at]!), far = Math.fround(Math.sqrt(dx * dx + dy * dy))
    if (far < 1500) {
      near++
      x[at] = Math.fround(x[at]! + dx / (far + 1))
      y[at] = Math.fround(y[at]! + dy / (far + 1))
    } else x[at] = Math.fround(x[at]! - dx * 0.001)
    at = to
  }
  return near + x[at]!
}

/** What a match of so many has needed here in the worst ten seconds of so many minutes: parts of the time that there is for a step, with thirty a second */
export interface Needed { load: number; minutes: number }

/** What is known of a computer */
export interface Computer {
  /** Milliseconds of the piece of work above. Null: not known yet */
  work: number | null
  /** On how many threads the rules go there */
  threads: number
  /** Gigabytes, as the browser says it: many say no more than 8, and some nothing. */
  memory: number | null
  /** By the number of armies, what was played on it */
  played: { readonly [armies: number]: Needed }
}

/** Milliseconds of a step with sixty a second, in the worst ten seconds of the first twenty minutes of a war of so many, in a page on THREADS threads of a machine that needs WORK for the piece of work above (docs/sixty-four.md). Strong computers cost no more than medium ones: their wars are shorter. */
const WARS: readonly (readonly [armies: number, step: number])[] = [[16, 12], [32, 20], [64, 28.3]]
const WORK = 1.6, THREADS = 6
/** So much of a step one thread does alone, and the others wait. Counted it is less, but a page has more to do with each thread. */
const ALONE = 0.35
const onThreads = (threads: number): number => ALONE + (1 - ALONE) / threads
/** When sixty steps a second are too many there are thirty, and nobody sees the difference but in the pictures. One of those costs so much more. */
export const LONGER = 1.2, STEP = 1000 / 30
/** Gigabytes that a computer has to have for so many */
const MEMORY: readonly (readonly [armies: number, gigabytes: number])[] = [[16, 4], [64, 8]]

/** The same as Needed.load, before anybody has played here */
function guess(armies: number, { work, threads }: Computer): number {
  const at = Math.max(1, WARS.findIndex(([count]) => armies <= count)), [a, b] = [WARS[at - 1]!, WARS[at]!]
  const step = a[1] + (b[1] - a[1]) * (armies - a[0]) / (b[0] - a[0])
  return step * LONGER * (work ?? WORK) / WORK * onThreads(threads) / onThreads(THREADS) / STEP
}
/** After so many minutes a war has had its largest battles, or nearly. Before that a match only says that it is worse than was thought. */
const LONG = 10
/** What was played here is the truth, and by how much the guess was off it is off for other numbers too. */
function asPlayed(computer: Computer): number {
  const off = Object.entries(computer.played).map(([armies, { load, minutes }]) => ({ times: load / guess(Number(armies), computer), isLong: minutes >= LONG }))
  const long = off.filter(({ isLong }) => isLong).map(({ times }) => times)
  return Math.max(long.length > 0 ? Math.max(...long) : 1, ...off.filter(({ isLong }) => !isLong).map(({ times }) => times))
}
/** At how much of its full speed the game goes in the largest battles of so many armies: 1 for all of it */
export const speedOf = (armies: number, computer: Computer): number => Math.min(1, 1 / (guess(armies, computer) * asPlayed(computer)))
/** What is kept of a match when it has needed this: a short one does not take the place of a long one that needed more. */
export const keepNeeded = (before: Needed | undefined, now: Needed): Needed => (before && now.minutes < Math.min(LONG, before.minutes) && now.load <= before.load ? before : now)
export const memoryFor = (armies: number): number => MEMORY.find(([count]) => armies <= count)?.[1] ?? MEMORY.at(-1)![1]
export const hasMemoryFor = (armies: number, { memory }: Computer): boolean => memory === null || memory >= memoryFor(armies)

/** A little less than all of it nobody feels, and the guess is no better. */
const ENOUGH = 0.95
export const bears = (armies: number, computer: Computer): boolean => hasMemoryFor(armies, computer) && speedOf(armies, computer) >= ENOUGH
/** What is offered first: the most that it bears */
export const mostFor = (counts: readonly number[], computer: Computer): number => counts.findLast(count => bears(count, computer)) ?? counts[0]!
/** What somebody reads before he begins */
export function wordsFor(armies: number, counts: readonly number[], computer: Computer): string {
  if (!hasMemoryFor(armies, computer)) return `Needs a computer with ${memoryFor(armies)} GB of memory.`
  if (bears(armies, computer)) return 'Runs at full speed on this computer.'
  const less = mostFor(counts.filter(count => count < armies), computer)
  return `Too much for this computer: the largest battles would run at ${Math.round(speedOf(armies, computer) * 10) * 10} % of full speed.${less < armies && bears(less, computer) ? ` ${less} armies run at full speed.` : ''}`
}
