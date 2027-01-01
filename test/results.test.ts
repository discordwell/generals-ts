// What stays of a match that is over (src/net/record.ts), and what the host gets to see of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { Seeing } from '../judge/lines.ts'
import { outcome } from '../src/browser/page/resultwords.ts'
import type { Machines, Match } from '../src/net/machines.ts'
import { GAME } from '../src/net/protocol.ts'
import { agreed, type Ending, type MatchFile, resultOf, toFile, withoutSet } from '../src/net/record.ts'

type Recorded = NonNullable<ReturnType<Machines['recordOf']>>
const row = (slot: number, hasWon: boolean, out = 0): Ending['players'][number] => ({ slot, side: 'America', isLed: false, hasWon, out, unitsBuilt: 9, unitsLost: 1, unitsDestroyed: 2, buildingsBuilt: 3, buildingsLost: 0, buildingsDestroyed: 1, earned: 5000 })
const ending = (winner: number, seconds = 600): Ending => ({ seconds, how: 'won', players: [row(0, winner === 0, winner === 0 ? 0 : 599), row(1, winner === 1, winner === 1 ? 0 : 599)] })
const filesOf = (company: Company, who = 0): MatchFile[] => company.robots[who]!.client.results.filter(({ isTakenBack }) => !isTakenBack).map(toFile)
const inShort = ({ number, ended, seconds, players, saidBy }: MatchFile): string => `${number} ${ended} ${seconds} ${players.map(({ name, computer, won, out }) => `${name ?? computer}${won ? ' won' : ''}${out === null ? '' : ` out ${out}`}`).join(', ')} by ${saidBy.same}:${saidBy.otherwise} ${saidBy.who}`

/** It plays whatever it is told, and says at the end what it was told to say. */
function machine(): Machines & { begun: Match[]; record: Recorded | null; isOver: boolean } {
  const own = {
    begun: [] as Match[], record: null as Recorded | null, isOver: false, areThere: true, canPlayBeside: false,
    begin(match: Match) { return own.begun.push(match) > 0 },
    stateOf: () => ({ seconds: 1, isOver: own.isOver, back: 0 }), recordOf: (match: string) => own.record?.match === match ? own.record : null,
    freeFor: () => 'server' as const, along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {},
    armiesOf: () => [], runsOn: () => null, sizeOf: () => 0, seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, again() {}, save() {}, savedOf: () => null,
  }
  return own
}

test('a machine says how a match went by places, the relay puts the names in, and only the host gets it, also with a page that was loaded again and at a relay that has started again', () => {
  const company = new Company(3), machines = machine(), { service } = company
  const meet = (): void => { for (const { room } of service.relay!['rooms'].values()) Object.assign(room, { machines }) }
  meet()
  company.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  company.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\hill top\\hill top.map' })
  company.tell({ kind: 'set', place: GAME, name: 'cash', value: '20000' })
  company.tell({ kind: 'set', place: GAME, name: 'rules', value: '1' })
  company.tell({ kind: 'slot', slot: 3, becomes: 'computer' })
  company.tell({ kind: 'set', place: 3, name: 'level', value: 'brutal' })
  company.tell({ kind: 'set', place: 1, name: 'team', value: '0' }, 1)
  company.wait(1)
  company.begin()
  const [match] = machines.begun
  assert.ok(!JSON.stringify(match!.settings).includes('P0'), 'no name stands in the settings')
  // Who goes before the end is in it all the same, and who takes his place afterwards is not.
  company.robots[2]!.client.quit()
  company.wait(2)
  service.end()
  service.start()
  meet()
  company.wait(5)
  machines.isOver = true
  company.wait(2)
  assert.deepEqual(filesOf(company), [], 'it has not come yet')
  const sum = Uint8Array.from({ length: 32 }, (_, i) => i)
  machines.record = { kind: 'record', isOfPage: false, match: match!.name, settings: match!.settings, seconds: 1900, how: 'won', players: [row(0, true), row(1, true, 801), { ...row(2, false, 1), isLed: true }, row(3, false, 1900)], recording: [{ name: '1798801234', sum, size: 70_000 }] }
  company.wait(2)
  const [file] = filesOf(company)
  assert.match(file!.began, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
  assert.deepEqual({ ...file, began: '', players: file!.players.map(({ place, name, computer, army, team, won, out, ledByComputer }) => [place, name ?? computer, army, team, won, out, ledByComputer]) }, {
    began: '', number: 1, seconds: 1900, ended: 'won', map: 'maps/hill top', rules: { version: 'optimized', cash: 20000, superweapons: 'all' },
    players: [[1, 'P0', 'America', null, true, null, undefined], [2, 'P1', 'America', 1, true, 800, undefined], [3, 'P2', 'America', null, false, 0, true], [4, 'brutal', 'America', null, false, 1899, undefined]],
    saidBy: { who: 'machine', same: 1, otherwise: 0 }, recording: { name: '1798801234', sha256: Buffer.from(sum).toString('hex'), bytes: 70_000 },
  })
  assert.deepEqual(filesOf(company, 1), [], 'nobody else gets it')
  // It is said several times and counts once.
  company.wait(20)
  assert.equal(company.host.results.length, 1)
  company.reload(0)
  company.wait(3)
  assert.deepEqual(filesOf(company), [file])
  service.end()
  service.start()
  meet()
  company.reload(0)
  company.wait(5)
  assert.deepEqual(filesOf(company), [file])
  company.tell({ kind: 'host', id: company.room.seats[1]!.id })
  company.wait(2)
  assert.deepEqual(filesOf(company, 1), [file], 'who becomes the host gets it')
})

test('where each page works the match out it counts what most of them say, and when they come to different ends nobody has won', () => {
  for (const [says, wanted] of [
    [[ending(0), ending(0)], '1 won 600 P0 won, P1 out 598 by 2:0 players'],
    [[ending(0), ending(1)], '1 unclear 600 P0, P1 out 598 by 1:1 players'],
    [[ending(1), ending(0), ending(1)], '1 won 600 P0 out 598, P1 won by 2:1 players'],
    [[null, ending(1)], '1 won 600 P0 out 598, P1 won by 1:0 players'],
    [[null, null], ''],
  ] as const) {
    const company = new Company(says.length)
    company.begin()
    for (const [who, one] of says.entries()) if (one) company.tell({ kind: 'ends', game: 1, ...one }, who)
    company.wait(1)
    for (const { client } of company.robots) client.leave()
    company.wait(40)
    assert.deepEqual(filesOf(company).map(inShort).join(), wanted)
  }
})

test('whoever only watches, speaks of another game or says alone in the middle of it that it is over says nothing that counts, and one page that looks on for long holds nothing up', () => {
  const company = new Company(4)
  company.tell({ kind: 'move', from: 2, to: 64 }, 2)
  company.wait(1)
  company.begin()
  company.tell({ kind: 'ends', game: 1, ...ending(1) }, 2)
  company.tell({ kind: 'ends', game: 7, ...ending(1) }, 1)
  company.wait(10)
  assert.deepEqual(filesOf(company), [])
  company.tell({ kind: 'ends', game: 1, ...ending(1) }, 1)
  company.wait(100)
  assert.deepEqual(filesOf(company), [], 'the match goes on for the two others')
  company.tell({ kind: 'ends', game: 1, ...ending(0) })
  company.wait(2)
  assert.deepEqual(filesOf(company), [], 'the third one says it in a moment')
  company.tell({ kind: 'ends', game: 1, ...ending(0) }, 3)
  company.wait(3)
  assert.deepEqual(filesOf(company).map(inShort), ['1 won 600 P0 won, P1 out 598 by 2:1 players'])

  const other = new Company(3)
  other.begin()
  for (const who of [0, 1]) other.tell({ kind: 'ends', game: 1, ...ending(0) }, who)
  other.wait(50)
  assert.deepEqual(filesOf(other), [], 'the last one may still say something else')
  other.wait(15)
  assert.deepEqual(filesOf(other).map(inShort), ['1 won 600 P0 won, P1 out 598 by 2:0 players'])
})

test('a host who has the match go on from an earlier moment takes back how it had ended', () => {
  const company = new Company(2, { size: 1 << 20 })
  company.begin()
  company.wait(200)
  for (const who of [0, 1]) company.tell({ kind: 'ends', game: 1, ...ending(0) }, who)
  company.wait(3)
  assert.equal(filesOf(company).length, 1)
  company.tell({ kind: 'back', game: 1, frame: company.room.back! })
  company.wait(20)
  assert.equal(company.room.phase, 'playing')
  assert.deepEqual([filesOf(company).length, company.host.results.length], [0, 1])
  for (const who of [0, 1]) company.tell({ kind: 'ends', game: 2, ...ending(1, 900) }, who)
  company.wait(3)
  assert.deepEqual(filesOf(company).map(inShort), ['2 won 900 P0 out 598, P1 won by 2:0 players'])
})

test('what a referee says counts before what the players say', () => {
  const company = new Company(2, { size: 1 << 16 }), referees: Seeing[] = []
  for (const { room } of company.service.relay!['rooms'].values()) Object.assign(room, { referees: { attend: (_: string, __: string, slots: number) => (referees.push(new Seeing(slots)), referees.at(-1)) } })
  company.begin()
  company.tell({ kind: 'ends', game: 1, ...ending(0) }, 0)
  company.tell({ kind: 'ends', game: 1, ...ending(1) }, 1)
  company.wait(3)
  company.wait(70)
  assert.deepEqual([referees.length, filesOf(company)], [1, []], 'it is waited for')
  referees[0]!.winners = [1]
  for (const { client } of company.robots) client.leave()
  company.wait(3)
  assert.deepEqual(filesOf(company).map(inShort), ['1 won 600 P0 out 598, P1 won by 1:1 referee'])
  // Also when none of them has said so.
  assert.deepEqual(agreed([ending(0), ending(0)], [1])!.players.map(({ hasWon }) => hasWon), [false, true])
  assert.deepEqual(agreed([ending(0)], [])!.how, 'unclear')
})

test('somebody fell when those saw it who were there, and not when a page that was loaded again found him fallen', () => {
  const late = { ...ending(0), players: [row(0, true), row(1, false, 900)] }
  assert.deepEqual(agreed([late, ending(0), late], null)!.players.map(({ out }) => out), [0, 599])
})

test('the rules stand in a record by their names, and not with all the numbers of a balance set', () => {
  const settings = `US=1;M=07userdata/maps/Hill;MC=0;MS=0;SD=0;C=100;SR=2;SC=5000;O=N;S=HP1,0,0,TT,-1,3,-1,1,1:CB,4,-1,-1,-1:X:X:X:X:X:X:R1:Pnarrow,slow:Z2:B1*Mine*1${'|-*Object*Hut'.repeat(3000)}:;`
  const { map, rules, players } = toFile(resultOf({ began: 0, number: 4, settings: withoutSet(settings), pack: '0123456789abcdef 300 author/pack', names: new Map([[0, 'Zoë;X']]) }, agreed([ending(0)], null)!))
  assert.deepEqual([withoutSet(settings).length < 200, map, rules], [true, 'userdata/maps/Hill', { version: 'optimized', cash: 5000, superweapons: 2, changes: 'narrow,slow', reach: '2', balance: 'Mine', pack: '0123456789abcdef 300 author/pack' }])
  assert.deepEqual(players.map(({ name, computer, team }) => [name, computer, team]), [['Zoë;X', undefined, 2], [undefined, 'brutal', null]])
})

test('a host reads in a few words how a match ended', () => {
  const player = (place: number, won: boolean, more: Partial<MatchFile['players'][number]> = {}): MatchFile['players'][number] => ({ place, name: `P${place}`, army: '', team: null, won, out: null, unitsBuilt: 0, unitsLost: 0, unitsDestroyed: 0, buildingsBuilt: 0, buildingsLost: 0, buildingsDestroyed: 0, earned: 0, ...more })
  const many = (team: number | null, count: number): MatchFile['players'] => Array.from({ length: count }, (_, i) => player(i + 1, true, { team }))
  for (const [ended, players, words] of [
    ['won', [player(1, true), player(2, false)], 'P1 won'],
    ['won', [player(1, false), { ...player(2, true, { computer: 'hard' }), name: '' }], 'Computer 2 (hard) won'],
    ['won', many(2, 3), 'P1, P2, P3 won'],
    ['won', many(2, 16), 'Team 2 won (16 players)'],
    ['won', many(null, 5), 'P1, P2, P3 and 2 more won'],
    ['won', [player(1, false)], 'Nobody won'],
    ['ended', [player(1, true)], 'Ended by the host'],
    ['unclear', [player(1, false)], 'Not clear: the players\' computers disagree'],
  ] as const) assert.equal(outcome({ ended, players: [...players] }), words)
})
