/** Where two engines part that play the same small game: with the same seed both say the same, to the last digit, as long as both do the same. So the first line that only one of them has is the fault, and all behind it may come of it. */
import type { Line, Word } from './scene.ts'

/** Numbers of what comes into being in a scene begin here. Each engine counts its own, so they are told by their order. */
const NEW = 1_000_000

export interface Parting { second: number; here: string[]; there: string[] }

function bySecond(all: readonly Line[]): Map<number, string[]> {
  // What comes and goes within one step, as a shell that is shot down before the muzzle, only an engine knows that is asked in the middle of it.
  const comes = new Map(all.filter(([, verb]) => verb === 'born').map(([second, , who]) => [who, second])), short = new Set(all.filter(([second, verb, who]) => verb === 'gone' && comes.get(who!) === second).map(([, , who]) => who))
  const events = all.filter(([, , who]) => !short.has(who))
  const isNew = (word: Word): boolean => typeof word === 'number' && Number.isInteger(word) && word >= NEW && word < 2 * NEW
  const order = new Map([...new Set(events.flatMap(line => (line[1] === 'chance' ? [] : line.filter(isNew))) as number[])].sort((a, b) => a - b).map((number, i) => [number, `new${i + 1}`])), seconds = new Map<number, string[]>()
  for (const [second, verb, ...all] of events) {
    // Who has made it only an engine knows that has already named the maker: of a plane and what hangs in it, which come in the same step, one names the load first.
    const words = verb === 'born' ? all.slice(0, -1) : all
    // What something has at most when it comes into being, not each engine says of each thing.
    if (verb === 'whole' && isNew(words[0]!)) continue
    const line = [verb, ...words.map(word => (typeof word !== 'number' ? word : isNew(word) && verb !== 'chance' ? order.get(word)! : Math.fround(word)))].join(' ')
    ;(seconds.get(second) ?? seconds.set(second, []).get(second)!).push(line)
  }
  return seconds
}
/** Lines of `a` that `b` has not, each as often as it is there too much. */
function without(a: readonly string[], b: readonly string[]): string[] {
  const left = [...b]
  return a.filter(line => {
    const at = left.indexOf(line)
    if (at >= 0) left.splice(at, 1)
    return at < 0
  })
}

/** In which order things are said within a step does not count. Null: both have said the same to the end. */
export function whereTheyPart(here: readonly Line[], there: readonly Line[]): Parting | null {
  const [a, b] = [bySecond(here), bySecond(there)]
  for (const second of [...new Set([...a.keys(), ...b.keys()])].sort((a, b) => a - b)) {
    const [mine, its] = [a.get(second) ?? [], b.get(second) ?? []], parting = { second, here: without(mine, its), there: without(its, mine) }
    if (parting.here.length || parting.there.length) return parting
  }
  return null
}
