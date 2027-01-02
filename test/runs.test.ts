import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import type { Machines, Match, Purpose } from '../src/net/machines.ts'
import { GAME, LISTED, OTHER_GAME, SLOTS } from '../src/net/protocol.ts'
import { COULD_RUN, couldRun, RUNS, runnerOf, STANDS_BY, THINKERS } from '../src/net/runs.ts'

interface Trial {
  free: ReturnType<Machines['freeFor']>
  asked: Purpose | null
  begun: Match[]
  state: ReturnType<Machines['stateOf']>
}
/** A room whose relay has machines, or none, with the switch on. */
function roomOf(people: number, free: Trial['free'], oneRuns = true): { company: Company; trial: Trial; set(name: string, value: string): void; runs(): string } {
  const company = new Company(people, { oneRuns }), trial: Trial = { free, asked: null, begun: [], state: { seconds: 1, isOver: false, back: 0 } }
  const machines = {
    areThere: true, canPlayBeside: false, freeFor: (_: string, purpose: Purpose) => (trial.asked = purpose, trial.free), begin: match => trial.free !== null && trial.begun.push(match) > 0, stateOf: () => trial.state, along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {}, armiesOf: () => [], recordOf: () => null, runsOn: () => null, sizeOf: () => 0, savedOf: () => null,
    seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, again() {}, save() {},
  } satisfies Machines
  for (const { room } of company.service.relay!['rooms'].values()) Object.assign(room, { machines })
  company.wait(1)
  const set = (name: string, value: string): void => {
    company.tell({ kind: 'set', place: GAME, name, value })
    company.wait(1)
  }
  return { company, trial, set, runs: () => JSON.stringify(runnerOf(company.room)) }
}
const SERVER = JSON.stringify({ on: 'server', name: '', plays: false, standsBy: '' }), ALL = JSON.stringify({ on: 'all', name: '', plays: false, standsBy: '' })

test('until the lead turns it on the host chooses, also for more than eight, and no room says who runs its match', () => {
  const { company, trial, set, runs } = roomOf(9, 'server', false)
  assert.equal(runs(), 'null')
  company.begin()
  assert.deepEqual([company.room.phase, trial.begun.length], ['playing', 0])
  company.tell({ kind: 'end', game: company.room.game })
  company.wait(5)
  set('antimaphack', '1')
  assert.equal(runs(), 'null')
  company.begin()
  assert.equal(trial.begun.length, 1)
})

test('with it on a server plays every match of more than eight, and nobody has chosen it', () => {
  const { company, trial, set, runs } = roomOf(9, 'server')
  assert.deepEqual([runs(), trial.asked], [SERVER, { isBeside: false, isMany: true, isLent: true }])
  for (const other of ['generals', 'mod']) {
    set(OTHER_GAME, other)
    assert.equal(runs(), ALL, other)
  }
  set(OTHER_GAME, '')
  for (const [name, value] of [[RUNS, 'all'], ['antimaphack', '']] as const) set(name, value)
  assert.equal(runs(), SERVER, 'the host has no say in it')
  set(LISTED, 'zerohour')
  assert.equal(company.service.relay!.listed[0]?.values.get('antimaphack'), '', 'and the list does not call it by what it prevents')
  company.begin()
  assert.deepEqual([trial.begun.length, company.room.phase, company.host.played?.game], [1, 'playing', 1])
})

test('among two to eight each page works it out, unless the host has chosen otherwise, and then the room says who runs it', () => {
  const { company, trial, set, runs } = roomOf(2, 'server')
  assert.equal(runs(), 'null')
  set('antimaphack', '1')
  assert.deepEqual([runs(), trial.asked], [SERVER, { isBeside: false, isMany: false, isLent: true }])
  set('antimaphack', '')
  assert.equal(runs(), 'null')
  company.begin()
  assert.deepEqual([company.room.phase, trial.begun.length], ['playing', 0])
})

test('a room that is large for a while has nothing left of it when it is small again', () => {
  const { company, set, runs } = roomOf(2, 'server')
  company.tell({ kind: 'slots', count: 16 })
  company.wait(1)
  assert.deepEqual([runs(), company.room.values.get('antimaphack')], [SERVER, '1'])
  company.tell({ kind: 'slots', count: 8 })
  company.wait(1)
  assert.deepEqual([runs(), company.room.values.get('antimaphack')], ['null', undefined])
  set('antimaphack', '1')
  assert.equal(runs(), SERVER)
})

test('a machine that comes or goes takes nobody\'s word back that he is ready, and a short silence is no news', () => {
  const { company, trial, runs } = roomOf(9, 'server')
  for (const { client } of company.robots) client.ready()
  company.wait(1)
  trial.free = null
  company.wait(2)
  assert.equal(runs(), SERVER)
  company.wait(3)
  assert.equal(runs(), ALL)
  trial.free = 'server'
  company.wait(1)
  assert.equal(runs(), SERVER)
  assert.deepEqual(company.room.seats.slice(1, 9).map(({ isReady }) => isReady), Array(8).fill(true))
})

test('when the machine has just been taken more than eight hear it before they begin, and stay as ready as they were', () => {
  const { company, trial, runs } = roomOf(9, 'server')
  for (const { client } of company.robots) client.ready()
  company.wait(1)
  trial.free = null
  company.tell({ kind: 'start', isWithout: false })
  company.wait(1)
  assert.deepEqual([runs(), trial.begun.length, company.room.phase], [ALL, 0, 'room'])
  company.tell({ kind: 'start', isWithout: false })
  company.wait(1)
  assert.deepEqual([trial.begun.length, company.room.phase === 'room'], [0, false])
})

test('nobody plays on the computer of a player before he has read whose it is', () => {
  const { company, trial, runs } = roomOf(9, 'server'), [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room)
  for (const { client } of company.robots) client.ready()
  company.wait(1)
  trial.free = { token: room!.members[1]!.token }
  company.tell({ kind: 'start', isWithout: false })
  company.wait(1)
  assert.deepEqual([runs(), trial.begun.length, company.room.phase], [JSON.stringify({ on: 'person', name: 'P1', plays: true, standsBy: '' }), 0, 'room'])
  company.wait(1)
  company.tell({ kind: 'start', isWithout: false })
  company.wait(1)
  assert.equal(trial.begun.length, 1)
})

test('the room names everybody whose computer has all of the match, and nobody can write that it is somebody else', () => {
  const { company, trial, set } = roomOf(9, 'server'), [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room), token = (who: number): string => room!.members[who]!.token
  trial.free = { token: token(0), standsBy: token(4) }
  company.wait(1)
  assert.deepEqual(runnerOf(company.room), { on: 'person', name: 'P0', plays: true, standsBy: 'P4' })
  assert.deepEqual(room!.named, { runs: token(0), standsBy: token(4) })
  set(STANDS_BY, '')
  assert.equal(runnerOf(company.room)?.standsBy, 'P4')
  trial.free = 'server'
  company.wait(1)
  assert.equal(runnerOf(company.room)?.standsBy, '')
})

test('on somebody\'s own computer the room has his name, also when he takes another one or only watches', () => {
  const { company, trial, runs } = roomOf(9, 'here')
  const person = (name: string, plays: boolean): string => JSON.stringify({ on: 'person', name, plays, standsBy: '' })
  assert.equal(runs(), SERVER, 'nobody of the room sits at the computer of the relay')
  const [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room)
  room!.members[0]!.isAtRelay = true
  company.wait(1)
  assert.equal(runs(), person('P0', true))
  company.tell({ kind: 'rename', name: 'Fred' })
  company.wait(1)
  assert.equal(runs(), person('Fred', true))
  company.tell({ kind: 'move', from: 0, to: SLOTS })
  company.wait(1)
  assert.equal(runs(), person('Fred', false))
  trial.free = { token: room!.members[1]!.token }
  company.wait(1)
  assert.equal(runs(), person('P1', true), 'or the page of somebody is the machine')
})

test('the room has the box for one machine only while there is one, and with too many armies the computer of a player is none', () => {
  const { company, trial, set, runs } = roomOf(2, null, false), could = (): unknown => {
    const now = couldRun(company.room)
    return now && `${now.on} ${now.name} ${now.plays}`
  }
  company.wait(5)
  assert.equal(could(), null)
  trial.free = 'server'
  company.wait(2)
  assert.deepEqual([could(), runs()], ['server  false', 'null'])
  set(COULD_RUN, '')
  assert.equal(could(), 'server  false', 'the host does not say it')
  const [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room)
  room!.members[0]!.isAtRelay = true
  trial.free = 'here'
  company.wait(2)
  assert.equal(could(), 'person P0 true')
  trial.free = null
  company.wait(2)
  assert.equal(could(), 'person P0 true', 'a line that has broken off for a moment is no news')
  company.wait(4)
  assert.equal(could(), null)
  trial.free = 'here'
  company.tell({ kind: 'slots', count: 64 })
  company.wait(3)
  assert.equal(could(), 'person P0 true')
  company.tell({ kind: 'fill', becomes: 'computer', level: 'hard' })
  company.wait(2)
  assert.ok(company.room.seats.length > THINKERS)
  assert.equal(could(), null)
  trial.free = 'server'
  company.wait(2)
  assert.equal(could(), 'server  false')
})

test('a map that the machine cannot play is played by each page, and the next one by the machine again', () => {
  const { company, trial, set, runs } = roomOf(9, 'server')
  set('mapCRC', '1 1 1')
  trial.state = { seconds: 0, isOver: true, back: 0, isRefused: true }
  company.begin()
  company.wait(2)
  assert.deepEqual([company.room.phase, company.host.played?.game, runs()], ['room', 0, ALL])
  company.begin()
  assert.deepEqual([company.room.phase, trial.begun.length], ['playing', 1])
  company.tell({ kind: 'end', game: company.room.game })
  company.wait(5)
  set('mapCRC', '2 2 2')
  assert.equal(runs(), SERVER)
})
