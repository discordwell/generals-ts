// Whether the judge of an evening (tools/evening/judge.ts) finds what is wrong, and only that.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Saying } from '../tools/evening/guest.ts'
import { type Came, type Evening, fallOf, faultsOf, partings, PLANTS, speedOf, takeOvers, takenFrom, textsOf, uncheckedOf } from '../tools/evening/judge.ts'
import { type Deed, type Guest, guestsOf } from '../tools/evening/plan.ts'

type Without<T> = T extends unknown ? Omit<T, 'at'> : never
/** Two matches of a hundred seconds each, in which nothing goes wrong. */
function came(number: number, deeds: Deed[] = []): Came {
  const guest: Guest = { name: number === 0 ? 'Host' : `Guest ${number}`, about: '', line: { delay: 50, loss: 0 }, comes: 0, slower: 1, hasOldMap: false, browser: 'chromium', draws: false, deeds }
  const sayings: Saying[] = []
  const say = (second: number, saying: Without<Saying>): void => void sayings.push({ at: second * 1000, ...saying } as Saying)
  for (let second = 0; second < 300; second += 5) say(second, { kind: 'now', place: 'match', room: [3, 3, 3], frame: 0, closed: 0, game: 1, pictures: 0, drawn: 0, memory: 500, processor: second })
  for (const game of [1, 2]) {
    const from = 100 * game - 90
    if (number > 0) say(from, { kind: 'did', what: 'is ready' })
    else say(from + 2, { kind: 'did', what: `starts match ${game} with 3 of 3` })
    say(from + 5, { kind: 'match', game, place: number, engine: 'ts' })
    say(from + 50, { kind: 'sums', sums: [[game, 100, 7, 'engine'], [game, 200, 8 + game, 'engine'], [game, 200, 9, 'eyes']] })
    say(from + 85, { kind: 'over', game, how: 'watched', frame: 2400 })
  }
  say(300, { kind: 'left' })
  return { number, guest, measured: null, sayings }
}
const evening = (...all: Came[]): Evening => ({ matches: 2, all, machines: [] })
const stand = (second: number, seconds: number, why: string[] = []): Saying => ({ at: (second + seconds) * 1000, kind: 'stand', stand: { game: 1, from: second * 1000, ms: seconds * 1000, frame: 300, why } })
const kinds = (of: Evening): string[] => faultsOf(of).map(({ kind, who }) => `${kind}: ${who}`)

test('an evening in which nothing goes wrong has passed', () => assert.deepEqual(faultsOf(evening(came(0), came(1), came(2))), []))

test('one who is gone for good is found, by what he says and by his silence', () => {
  const thrown = came(1)
  thrown.sayings.splice(thrown.sayings.findIndex(({ at }) => at > 60_000), Infinity, { at: 61_000, kind: 'left' })
  assert.ok(PLANTS.thrown(evening(came(0), thrown, came(2))))
  const silent = came(2)
  silent.sayings = silent.sayings.filter(({ at }) => at < 120_000)
  assert.deepEqual(kinds(evening(came(0), came(1), silent)), ['thrown out: Guest 2', 'no end: Guest 2'])
})
test('one who leaves a match before its end is found, though he is there for the next one', () => {
  const early = came(0)
  for (const saying of early.sayings) if (saying.kind === 'over' && saying.game === 1) saying.frame = 1000
  assert.deepEqual(kinds(evening(early, came(1), came(2))), ['thrown out: Host'])
})
test('where a machine plays for all the clock says who has left early, and not the frames that each page counts for itself', () => {
  const served = (): Came[] => [came(0), came(1), came(2)].map((one, i) => {
    for (const saying of one.sayings) {
      if (saying.kind === 'match') saying.engine = 'server'
      if (saying.kind === 'over') saying.frame -= 700 * i
    }
    return one
  })
  assert.deepEqual(faultsOf(evening(...served())), [])
  const all = served()
  for (const saying of all[2]!.sayings) if (saying.kind === 'over' && saying.game === 1) saying.at -= 40_000
  assert.deepEqual(kinds(evening(...all)), ['thrown out: Guest 2'])
})
test('whoever was to close his computer for good is not missed', () => {
  const closed = came(1, [{ kind: 'close', at: 30, seconds: null }])
  closed.sayings = closed.sayings.filter(({ at }) => at < 60_000)
  closed.sayings.push({ at: 60_000, kind: 'away', why: 'close', seconds: null })
  assert.deepEqual(faultsOf(evening(came(0), closed, came(2))), [])
})
test('a standstill of more than two seconds is found, and for whom it was', () => {
  const waits = [came(0), came(2), came(3), came(4)]
  for (const one of waits) one.sayings.push(stand(50, 17, ['gone #1']))
  const faults = faultsOf(evening(waits[0]!, came(1), ...waits.slice(1)))
  assert.deepEqual(faults.map(({ kind, who }) => `${kind}: ${who}`), ['standstill: 4 players'])
  assert.match(faults[0]!.what, /17\.0 s in match 1 .*gone Guest 1/)
  const longer = came(0)
  longer.sayings.push(stand(50, 2.01))
  assert.deepEqual(kinds(evening(longer, came(1))), ['standstill: Host'])
  const short = came(0)
  short.sayings.push(stand(50, 1.9))
  assert.deepEqual(faultsOf(evening(short, came(1))), [])
})
test('a standstill on a machine that is too full says so', () => {
  const stands = [came(0), came(1), came(2), came(3), came(4)]
  for (const one of stands) one.sayings.push(stand(50, 6))
  const on = (percent: number): string => faultsOf({ ...evening(...stands), machines: [{ name: 'one', guests: [0, 1, 2, 3, 4], waits: [[50_000, percent], [55_000, percent]] }] })[0]!.what
  assert.match(on(80), /WORK WAITED 80 % OF THAT TIME/)
  assert.doesNotMatch(on(10), /WORK WAITED/)
})
test('few players wait for who is gone as long as their room says, and for nothing else', () => {
  const waits = came(0), stands = came(0), other = came(2)
  waits.sayings.push(stand(50, 17, ['behind #1', 'gone #1']))
  assert.deepEqual(faultsOf(evening(waits, came(1), came(2))), [])
  stands.sayings.push(stand(50, 3))
  other.sayings.push(stand(50, 3.1))
  const stopped = evening(stands, came(1), other)
  assert.deepEqual(faultsOf(stopped).map(({ who }) => who), ['Host, Guest 2'])
  assert.ok(PLANTS.stop(stopped))
})
test('who only looks on does not make a crowd of four players, as in the room', () => {
  const waits = [came(0), came(2), came(3)], watcher = came(4)
  for (const one of waits) one.sayings.push(stand(50, 17, ['gone #1']))
  for (const saying of watcher.sayings) if (saying.kind === 'match') saying.place = 64
  assert.deepEqual(faultsOf(evening(waits[0]!, came(1), waits[1]!, waits[2]!, watcher)), [])
  assert.deepEqual(kinds(evening(waits[0]!, came(1), waits[1]!, waits[2]!, came(4))), ['standstill: Host, Guest 2, Guest 3'])
})
test('one that lasts is told again and again, and counts once', () => {
  const waits = came(1)
  waits.sayings.push(stand(50, 2.5), stand(50, 3), stand(50, 3.5))
  assert.deepEqual(kinds(evening(came(0), waits)), ['standstill: Guest 1'])
})
test('while his own computer sleeps nobody else is to blame', () => {
  const sleeper = came(1, [{ kind: 'sleep', at: 40, seconds: 60 }])
  sleeper.sayings.push({ at: 45_000, kind: 'away', why: 'sleep', seconds: 60 }, stand(45, 62))
  assert.deepEqual(faultsOf(evening(came(0), sleeper)), [])
})
test('who comes late into a running match runs after the others, and that is no standstill of theirs', () => {
  const late = came(1)
  late.guest.comes = null
  late.sayings.push(stand(16, 3))
  assert.deepEqual(faultsOf(evening(came(0), late, came(2))), [])
  late.sayings.push(stand(60, 3))
  assert.deepEqual(kinds(evening(came(0), late, came(2))), ['standstill: Guest 1'])
})
test('one bit: whoever is alone with his sum has parted, though nobody has told him', () => {
  const other = came(2)
  for (const saying of other.sayings) if (saying.kind === 'sums') saying.sums = saying.sums.map(([game, frame, sum, of]) => [game, frame, of === 'eyes' && game === 1 ? sum ^ 1 : sum, of])
  const parted = evening(came(0), came(1), other)
  assert.ok(PLANTS.bit(parted))
  assert.deepEqual(faultsOf(parted).map(({ who, what }) => `${who} ${what}`), ['Guest 2 has another game than the others from match 1, frame 200 on'])
})
test('one who is healed within seconds is no fault, and is found', () => {
  const other = came(2)
  other.sayings.push({ at: 60_000, kind: 'sums', sums: [[1, 150, 5, 'engine']] })
  const all = [came(0), came(1)]
  for (const one of all) one.sayings.push({ at: 60_000, kind: 'sums', sums: [[1, 150, 6, 'engine']] })
  const healed = evening(...all, other)
  assert.deepEqual(faultsOf(healed), [])
  assert.ok(PLANTS.bit(healed))
  assert.deepEqual(partings(healed).map(({ who, from, until }) => [who, from, until]), [['Guest 2', 150, 150]])
})
test('when all has gone down everybody has to play again within a minute, also who was not touched himself', () => {
  /** Plays at full speed, but not from `from` to `until`. */
  const one = (number: number, from: number, until: number): Came => {
    const some = came(number)
    for (const saying of some.sayings) if (saying.kind === 'now') {
      const played = saying.at / 1000 < from ? saying.at / 1000 : Math.max(from, saying.at / 1000 - until + from)
      Object.assign(saying, { frame: played * 30, closed: played * 30 })
    }
    some.sayings.push({ at: 250_000, kind: 'sums', sums: Array.from({ length: 90 }, (_, i) => [1, 300 + 100 * i, 7, 'engine']) })
    if (number === 0) some.sayings.push({ at: from * 1000, kind: 'away', why: 'close', seconds: 8 })
    return some
  }
  const good = evening(one(0, 100, 130), one(1, 100, 135), one(2, 100, 130)), bad = evening(one(0, 100, 130), one(1, 100, 170), one(2, 100, 130))
  assert.ok(fallOf(good)!.back.length === 3 && fallOf(good)!.back.every(({ seconds }) => seconds >= 30 && seconds < 45))
  assert.deepEqual([kinds(good), kinds(bad), fallOf(evening(came(0)))], [[], ['not back: Guest 1'], null])
})
test('a start that lets everybody wait is found', () => {
  const host = came(0)
  for (const saying of host.sayings) if (saying.kind === 'did' && saying.what.startsWith('starts match 2')) saying.at += 40_000
  assert.deepEqual(kinds(evening(host, came(1))), ['waited: all'])
})
test('a computer that takes an army in the first ten seconds, or again and again for moments, is found', () => {
  const told = (...changes: [number, number, number, string][]): Evening => {
    const all = [came(0), came(1), came(2)]
    // Each tells of the same frames.
    for (const one of all) one.sayings.push({ at: 50_000, kind: 'changes', changes })
    return evening(...all)
  }
  assert.deepEqual(faultsOf(told([1, 900, 1, 'computer'], [1, 1200, 1, 'back'])), [])
  assert.deepEqual(takeOvers(told([1, 900, 1, 'computer'], [1, 1200, 1, 'back'])), [{ who: 'Guest 1', game: 1, from: 900, until: 1200 }])
  assert.deepEqual(kinds(told([1, 200, 1, 'computer'], [1, 900, 1, 'back'])), ['taken over: Guest 1'])
  assert.deepEqual(kinds(told([1, 900, 2, 'computer'], [1, 960, 2, 'back'], [1, 1500, 2, 'computer'], [1, 1560, 2, 'back'])), ['taken over: Guest 2'])
})
test('an evening that was not played by the engine that was asked for has not passed', () => {
  const all = [came(0), came(1)]
  assert.deepEqual(faultsOf({ ...evening(...all), engine: 'ts' }), [])
  assert.deepEqual(kinds({ ...evening(...all), engine: 'rust' }), ['other engine: all', 'other engine: all'])
  for (const one of all) for (const saying of one.sayings) if (saying.kind === 'match' && saying.game === 1) saying.engine = 'rust'
  assert.deepEqual(faultsOf({ ...evening(...all), engine: 'rust' }).map(({ what }) => what), ['match 2 was played by ts, and rust was asked for'])
})
test('a match that one machine has from some moment on is no fault, and the plant for it is found when all are there', () => {
  const all = [came(0), came(1), came(2)], goes = (one: Came): void => {
    one.sayings.push({ at: 60_000, kind: 'match', game: 1, place: one.number, engine: 'server' })
    one.sayings.sort((a, b) => a.at - b.at)
  }
  for (const one of all.slice(1)) goes(one)
  assert.equal(PLANTS.over(evening(...all)), false)
  goes(all[0]!)
  assert.deepEqual([PLANTS.over(evening(...all)), faultsOf({ ...evening(...all), engine: 'ts' })], [true, []])
  // One who was out of step has the right game by it.
  for (const saying of all[1]!.sayings) if (saying.kind === 'sums') saying.sums = saying.sums.map(([game, frame, sum, of]) => [game, frame, game === 1 && of === 'engine' ? sum + 50 : sum, of])
  assert.deepEqual([partings(evening(...all)).map(({ who, isHealed }) => [who, isHealed]), faultsOf(evening(...all))], [[['Guest 1', true]], []])
})
test('how fast a match went is told from its clock', () => {
  const all = [came(0), came(1)]
  for (const one of all) {
    let frame = 0
    for (const saying of one.sayings) if (saying.kind === 'now') Object.assign(saying, { closed: frame += saying.at < 200_000 ? 150 : 75, frame })
  }
  assert.deepEqual(speedOf(evening(...all)).map(({ match, middle, most }) => [match, middle, most]), [[1, 100, 50]])
})
test('a host who has to press the button twice is told of', () => {
  const host = came(0)
  host.sayings.push({ at: 20_000, kind: 'did', what: 'has to press PLAY GAME once more, 00-006.png' })
  assert.deepEqual(kinds(evening(host, came(1))), ['waited: Host'])
})
test('the last one who is ready may say so a moment after the host has started', () => {
  const host = came(0), all = [host, came(1), came(2)]
  for (const saying of all[1]!.sayings) if (saying.kind === 'did' && saying.what === 'is ready' && saying.at < 50_000) saying.at -= 25_000
  for (const saying of all[2]!.sayings) if (saying.kind === 'did' && saying.what === 'is ready' && saying.at < 50_000) saying.at = 12_100
  assert.deepEqual(faultsOf(evening(...all)), [])
  for (const saying of all[2]!.sayings) if (saying.kind === 'did' && saying.what === 'is ready' && saying.at < 50_000) saying.at = -15_000
  assert.deepEqual(kinds(evening(...all)), ['waited: all'])
})
test('whoever sees a match a minute late comes to its score later than who has won, but not for ever later, and not before the others who are late', () => {
  const all = [came(0), came(1), came(2), came(3)]
  const over = (who: number, seconds: number, how: string): void => {
    for (const saying of all[who]!.sayings) {
      if (saying.kind === 'match') saying.engine = 'server'
      if (saying.kind === 'over' && saying.game === 2) Object.assign(saying, { at: (195 + seconds) * 1000, how })
    }
  }
  const seen = (): string[] => kinds({ ...evening(...all), late: 60 })
  over(0, 0, 'won')
  for (const who of [1, 2, 3]) over(who, 60, 'lost')
  assert.deepEqual(seen(), [])
  assert.deepEqual(kinds(evening(...all)), ['thrown out: Host'])
  over(2, 5, 'lost')
  assert.deepEqual(seen(), ['thrown out: Guest 2'])
  over(2, 100, 'lost')
  assert.deepEqual(seen(), ['waited: Guest 2'])
})
test('how much of its time was taken from a machine counts only while matches were played', () => {
  const machine: Evening['machines'][number] = { name: '', guests: [0], waits: [], taken: [[-10_000, 0, 0], [0, 500, 1000], [100_000, 510, 2000], [295_000, 530, 3000], [400_000, 3000, 6000]] }
  assert.equal(takenFrom(evening(came(0)), machine), 1.5)
  assert.equal(takenFrom(evening(came(0)), { ...machine, taken: [] }), null)
})
test('who plays on without a sum of his game is found, and a sum of zero is none', () => {
  const playing = (sums: number[]): Came => {
    const one = came(1)
    one.sayings = Array.from({ length: 20 }, (_, i): Saying => ({ at: i * 5000, kind: 'now', place: 'match', room: [3, 3, 3], frame: i * 150, closed: i * 150 + 2, game: 1, pictures: 0, drawn: 0, memory: 500, processor: 0 }))
    one.sayings.push({ at: 0, kind: 'sums', sums: sums.map(frame => [1, frame, frame === 1800 ? 0 : 7, 'engine']) })
    return one
  }
  const every = (step: number, last: number): number[] => Array.from({ length: last / step + 1 }, (_, i) => i * step)
  assert.deepEqual(uncheckedOf(playing(every(20, 2900))), [])
  assert.deepEqual(uncheckedOf(playing(every(100, 2900))), [])
  const [found] = uncheckedOf(playing([...every(20, 900), 1800]))
  assert.equal(found?.frame, 900)
  assert.ok(found.seconds > 50)
})
test('a clock that creeps, a frame in three seconds, is one standstill and not three short ones', () => {
  const creeping = (...spans: [from: number, seconds: number][]): string[] => {
    const all = [came(0), came(1), came(2), came(3), came(4)]
    for (const [i, [from, seconds]] of spans.entries()) all[1]!.sayings.push({ at: (from + seconds) * 1000, kind: 'stand', stand: { game: 1, from: from * 1000, ms: seconds * 1000, frame: 1 + i, why: [] } })
    return faultsOf(evening(...all)).map(({ who, what }) => `${who} ${what}`)
  }
  assert.deepEqual(creeping([50, 1.5], [51.6, 1.5], [53.2, 1.5]), ['Guest 1 stands still for 4.7 s in match 1 at frame 1'])
  assert.deepEqual(creeping([50, 1.5], [52, 1.5], [54, 1.5]), [], 'with half a second of play between them')
})
test('when the host ends a match that some see late, whoever still had an army is at the score first', () => {
  const all = [came(0), came(1), came(2), came(3)]
  for (const [who, [seconds, how]] of ([[0, 'watched'], [1, 'watched'], [60, 'lost'], [60, 'watched']] as const).entries()) for (const saying of all[who]!.sayings) {
    if (saying.kind === 'match') Object.assign(saying, { engine: 'server', place: who === 3 ? 64 : who })
    if (saying.kind === 'over' && saying.game === 2) Object.assign(saying, { at: (195 + seconds) * 1000, how })
  }
  assert.deepEqual(kinds({ ...evening(...all), late: 60 }), [])
})
test('people without a page who get no letter for more than two seconds stand still too, and many at one moment are one line', () => {
  const crowd = [{ name: 'Ada', at: 50, for: 1.9 }, { name: 'Bruno', at: 105, for: 3 }, ...['Cleo', 'Dario', 'Edda', 'Finn'].map((name, i) => ({ name, at: 301 + i, for: 4 + i }))]
  assert.deepEqual(faultsOf({ ...evening(came(0), came(1), came(2)), crowd }).map(({ kind, who, what }) => `${kind}: ${who} ${what}`), [
    'standstill: Bruno without a letter for 3.0 s, until second 105 of the match', 'standstill: 4 people without a page without a letter for 7.0 s, until second 304 of the match',
  ])
})
test('a text stands once in the list, with all who have read it', () => {
  const [a, b] = [came(0), came(1)]
  for (const [one, text] of [[a, 'Waiting 0:12'], [b, 'Waiting 0:07']] as const) one.sayings.push({ at: 1000, kind: 'text', text: { at: 1000, where: 'page, slow', text } })
  assert.deepEqual(textsOf(evening(a, b)).map(({ who }) => who), [['Host', 'Guest 1']])
})
test('eight players have every trouble among them once, and sixty-four some of each', () => {
  const troubles = (size: number): number => new Set(guestsOf(size, { arrive: 60, draw: 0 }).map(({ about }) => about)).size
  assert.equal(guestsOf(8, { arrive: 60, draw: 0 }).length, 7)
  assert.equal(troubles(8), 7)
  assert.equal(troubles(64), 8)
})
