import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Game } from '../src/net/game.ts'
import { Member } from '../src/net/member.ts'
import { type Room, type Seat, SLOTS, THEN } from '../src/net/protocol.ts'

/** Frames in a second, and seconds before the first of a case: whoever has just begun to play has more time. */
const RATE = 30, BEFORE = 20

interface Case { line: string; people: number; wait: Room['wait']; gone: { who: number; from: number; to: number }[]; votes: { who: number; against: number; at: number }[]; says: string }
/** rust/host/src/gone.rs reads the same. */
const cases: Case[] = readFileSync(new URL('../rust/host/src/gone.txt', import.meta.url), 'utf8').split('\n').filter(line => line && !line.startsWith('#')).map(line => {
  const [set, all, ...says] = line.split(' | '), [people, wait] = set!.split(' '), [each, inAll, then] = wait!.split('/'), words = all!.split(' ')
  const gone = words.flatMap(word => { const at = /^(\d+):(\d+)-(\d*)$/.exec(word); return at ? [{ who: Number(at[1]), from: Number(at[2]), to: at[3] ? Number(at[3]) : Infinity }] : [] })
  const votes = words.flatMap(word => { const at = /^(\d+)>(\d+)@(\d+)$/.exec(word); return at ? [{ who: Number(at[1]), against: Number(at[2]), at: Number(at[3]) }] : [] })
  assert.equal(gone.length + votes.length, words.length, line)
  return { line, people: Number(people), wait: { each: Number(each), inAll: Number(inAll), then: THEN.find(name => name === then)! }, gone, votes, says: says.join(' | ') }
})

/** What the relay does, in the words of the file */
function played({ people, wait, gone, votes }: Case): string {
  const seats = Array.from({ length: 8 }, (_, place): Seat => ({ place, kind: place < people ? 'player' : 'open', id: place, name: `P${place}`, values: new Map(), isHere: true, isReady: true, loaded: 100, isOut: false, isLetGo: false, left: 0, asksPause: false, isBeside: false, without: [], delay: 0 }))
  const room = { code: 'abcd', me: 0, host: 0, phase: 'loading', game: 1, seed: 1, held: null, slow: [], wait, watch: null, isLocked: false, beside: null, main: null, back: null, battle: null, changes: 0, values: new Map(), seats } satisfies Room
  const line = {} as NonNullable<Member['connection']>, members = seats.slice(0, people).map(seat => new Member(`token${seat.place}`, 1, seat, 0))
  const game = new Game(room, members), says: string[] = [], stood: string[] = []
  let since: number | null = null
  const was = members.map(() => ''), end = Math.max(...gone.flatMap(({ from, to }) => [from, to]).filter(Number.isFinite)) + 2 * wait.each + 30
  for (let frame = -BEFORE * RATE; frame <= end * RATE; ++frame) {
    const time = frame / RATE, now = (BEFORE + time) * 1000, at = time.toFixed(1)
    for (const member of members) {
      const isGone = gone.some(({ who, from, to }) => who === member.seat.place && time >= from && time < to)
      if (isGone && member.connection) member.goneAt = now
      member.connection = isGone ? null : line
      if (!isGone) member.ran = game.closed
    }
    for (const { who, against, at } of votes) if (frame === at * RATE) members[who]!.seat.without = [against]
    game.tick(now, now, true)
    for (const [who, { seat }] of members.entries()) {
      const is = seat.isOut ? wait.then : !seat.isLetGo ? '' : wait.then === 'computer' ? 'computer' : 'stands'
      if (is !== was[who] && time > 0) says.push(`${who} ${is || 'back'} ${at}`)
      was[who] = is
    }
    if (game.held && since === null) since = time
    else if (!game.held && since !== null) {
      stood.push(`${since.toFixed(1)}-${at}`)
      since = null
    }
  }
  if (since !== null) stood.push(`${since.toFixed(1)}-`)
  return `${says.join(', ') || 'nothing'} | ${stood.join(' ') || 'never'}`
}

test('the relay does with whoever is gone what stands in the cases, and the machine that plays for all does the same', () => {
  assert.ok(THEN.every(then => cases.some(({ wait }) => wait.then === then)) && cases.every(({ people }) => people <= SLOTS))
  for (const it of cases) assert.equal(`${it.line.slice(0, it.line.length - it.says.length)}${played(it)}`, it.line)
})
