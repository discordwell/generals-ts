import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { columnsFor, some, untilStart, waitedFor } from '../src/browser/page/manywords.ts'
import { EnableSlotListUpdates, G, type GameInfo, NameKeyGenerator, SlotState, teamsOfMap, UpdateSlotList } from '../src/engine/all.ts'
import { dealt } from '../src/net/dealt.ts'
import { settingsOf } from '../src/net/machines.ts'
import { COLORS, GAME, SLOTS, TEAMS, WATCHING } from '../src/net/protocol.ts'
import { givenTo, LEVELS } from '../src/browser/page/levels.ts'

const kinds = (company: Company): string => company.room.seats.filter(({ place }) => place < SLOTS).map(({ kind }) => ({ player: 'P', computer: 'C', open: '.', closed: 'x' })[kind]).join('')

test('the host starts without those who are not ready: they watch, and have their places again behind that game', () => {
  const company = new Company(12)
  const ready = [1, 2, 4, 5, 6, 7, 8, 10]
  for (const i of ready) company.robots[i]!.client.ready()
  company.wait(2)
  company.tell({ kind: 'start', isWithout: false })
  company.wait(2)
  assert.equal(company.room.phase, 'room')
  // Somebody who is no host cannot do it.
  company.tell({ kind: 'start', isWithout: true }, 1)
  company.wait(2)
  assert.equal(company.room.phase, 'room')
  company.tell({ kind: 'start', isWithout: true })
  company.wait(10)
  assert.equal(company.room.phase, 'playing')
  assert.equal(kinds(company), 'PPP.PPPPP.P.')
  const late = [3, 9, 11].map(i => company.robots[i]!.client)
  assert.ok(late.every(({ room }) => room!.me >= SLOTS))
  assert.ok(late.every(({ progress }) => progress.ran > 100), 'they see the game')
  for (const i of [0, ...ready]) company.tell({ kind: 'leave', game: 1 }, i)
  company.wait(5)
  assert.equal(company.room.phase, 'room')
  assert.deepEqual(company.robots.map(({ client }) => client.room!.me), company.robots.map((_, i) => i))
})

test('where nobody may watch whoever was not ready waits for the next game without seeing this one', () => {
  const company = new Company(3, { watch: null })
  company.robots[1]!.client.ready()
  company.wait(1)
  company.tell({ kind: 'start', isWithout: true })
  company.wait(8)
  assert.equal(company.room.phase, 'playing')
  const late = company.robots[2]!.client
  assert.deepEqual([late.room!.me >= SLOTS, late.setup, late.progress.ran], [true, null, 0])
  for (const i of [0, 1]) company.tell({ kind: 'leave', game: 1 }, i)
  company.wait(4)
  assert.equal(late.room!.me, 2)
})

test('everybody but the host can be left out, though as many watch already as may come for that', () => {
  const company = new Company(SLOTS)
  for (let i = 0; i < WATCHING - 1; ++i) company.come()
  assert.equal(company.robots.at(-1)!.client.room!.me, SLOTS + WATCHING - 2)
  company.tell({ kind: 'fill', becomes: 'computer', level: 'hard' })
  company.tell({ kind: 'start', isWithout: true })
  company.wait(8)
  assert.equal(company.room.phase, 'playing')
  assert.equal(kinds(company), `P${'.'.repeat(SLOTS - 1)}`)
  company.tell({ kind: 'leave', game: 1 })
  company.wait(5)
  assert.equal(kinds(company), 'P'.repeat(SLOTS))
})

test('a room becomes larger and smaller: whoever sits behind its end moves to a free place, and nobody is sent away', () => {
  const company = new Company(3)
  const [, second, third] = company.robots.map(({ client }) => client)
  company.tell({ kind: 'slots', count: 16 })
  company.wait(1)
  second!.tell({ kind: 'move', from: 1, to: 14 })
  third!.tell({ kind: 'move', from: 2, to: 3 })
  company.tell({ kind: 'slot', slot: 5, becomes: 'computer' })
  company.wait(1)
  third!.ready()
  company.wait(1)
  assert.equal(kinds(company), 'P..P.C........P.')
  company.tell({ kind: 'slots', count: 8 })
  company.wait(1)
  assert.equal(kinds(company), 'PP.P.C..')
  assert.deepEqual([second!.room!.me, third!.room!.me, company.room.seats[3]!.isReady], [1, 3, true])
  company.tell({ kind: 'slots', count: 2 })
  company.wait(1)
  assert.equal(kinds(company), 'PP.P') // Where no place is free there are more of them.
})

test('whoever had the link before the host made room for more than eight has a place as soon as there is one, but for who wants to watch', () => {
  const company = new Company(8), come = [0, 1, 2].map(() => company.come())
  assert.deepEqual(come.map(({ client }) => client.room!.me), [SLOTS, SLOTS + 1, SLOTS + 2])
  company.robots[3]!.client.tell({ kind: 'move', from: 3, to: SLOTS + 3 })
  company.wait(1)
  company.tell({ kind: 'slots', count: 12 })
  company.wait(1)
  assert.deepEqual(come.map(({ client }) => client.room!.me), [3, 8, 9])
  assert.equal(company.robots[3]!.client.room!.me, SLOTS + 3)
})

test('free places are filled with computers and emptied again in one go, and whoever is ready stays so', () => {
  const company = new Company(3)
  company.tell({ kind: 'slots', count: 12 })
  company.wait(1)
  company.robots[1]!.client.ready()
  company.tell({ kind: 'fill', becomes: 'computer', level: 'hard' })
  company.wait(1)
  assert.equal(kinds(company), 'PPPCCCCCCCCC')
  assert.deepEqual([company.room.seats[7]!.values.get('level'), company.room.seats[1]!.isReady], ['hard', true])
  company.robots[1]!.client.tell({ kind: 'fill', becomes: 'open', level: '' })
  company.tell({ kind: 'fill', becomes: 'computer', level: 'medium' })
  company.wait(1)
  assert.equal(company.room.seats.filter(({ values }) => values.get('level') === 'medium').length, 9)
  company.tell({ kind: 'fill', becomes: 'open', level: '' })
  company.wait(1)
  assert.equal(kinds(company), 'PPP.........')
})

test('among more than eight everybody has the place of his number and the color that the host has dealt out for it, also where a machine plays for all', () => {
  const company = new Company(3)
  company.tell({ kind: 'set', place: GAME, name: COLORS, value: '4,3,2,1,0,11,10,9,8,7' })
  company.tell({ kind: 'set', place: GAME, name: TEAMS, value: '0,0,0,0,0,1,1,1,1,1' })
  company.tell({ kind: 'set', place: 0, name: 'color', value: '6' })
  company.wait(1)
  const { seats, values } = company.room
  assert.equal(dealt(8, values), null)
  assert.match(settingsOf({ seats, values }, 1), /;S=HP1,0,0,TT,6,-1,-1,-1,1:HP2,0,0,TT,-1,-1,-1,-1,1:/)
  company.tell({ kind: 'slots', count: 12 })
  company.tell({ kind: 'slot', slot: 9, becomes: 'computer' })
  company.tell({ kind: 'slot', slot: 11, becomes: 'computer' })
  company.wait(1)
  const now = company.room
  assert.match(settingsOf(now, 1), /;S=HP1,0,0,TT,4,-1,0,0,1:HP2,0,0,TT,3,-1,1,0,1:HP3,0,0,TT,2,-1,2,0,1:X:X:X:X:X:X:CE,7,-1,9,1:X:CE,-1,-1,-1,-1:/)
})

test('whoever is out of a match and loses his line for minutes has his place again, however many watch, and only behind the match it is free', () => {
  const company = new Company(12)
  company.begin()
  for (let i = 0; i < WATCHING - 1; ++i) company.come()
  const out = [4, 7, 9]
  for (const i of out) company.tell({ kind: 'leave', game: 1 }, i)
  company.wait(2)
  for (const i of out) company.kill(i)
  company.wait(150)
  for (const i of out.slice(1)) company.reload(i)
  company.wait(3)
  assert.deepEqual(out.slice(1).map(i => [company.robots[i]!.client.closed, company.robots[i]!.client.room?.me]), [[null, 7], [null, 9]])
  assert.equal(company.room.seats[4]!.kind, 'player')
  for (const i of [0, 1, 2, 3, 5, 6, 8, 10, 11]) company.tell({ kind: 'leave', game: 1 }, i)
  company.wait(3)
  assert.deepEqual([company.room.phase, company.room.seats[4]!.kind], ['room', 'open'])
})

test('whoever has only the link hears how many can play there, so that his page is made for it', () => {
  const company = new Company(3), relay = company.service.relay!, { code } = company.room
  assert.deepEqual([relay.slotsOf(code), relay.slotsOf('nowhere')], [8, 8])
  company.tell({ kind: 'slots', count: 64 })
  company.wait(1)
  assert.equal(relay.slotsOf(code), 64)
})

test('the list says for whom the host waits, in few words, and takes as many columns as make it easiest to read', () => {
  assert.deepEqual([some([]), some(['Fred']), some(['Fred', 'Ann']), some(['Fred', 'Ann', 'Bo']), some(['Fred', 'Ann', 'Bo', 'Cy'])], ['', 'Fred', 'Fred and Ann', 'Fred, Ann and Bo', 'Fred, Ann and 2 more'])
  const row = { place: 0, kind: 'player', name: '', color: null, army: -1, level: '', team: -1, isReady: false, isHost: false, isHere: true, isBeside: false } as const
  assert.deepEqual(waitedFor({ rows: [{ ...row, name: 'host', isHost: true }, { ...row, name: 'late' }, { ...row, name: 'ready', isReady: true }, { ...row, name: 'gone', isReady: true, isHere: false }, { ...row, kind: 'computer' }] }).map(({ name }) => name), ['late', 'gone'])
  assert.deepEqual([null, 1000, 719_001, 720_000, -5000, -700_000].map(at => untilStart(at, 0)), ['', 'Starts in 0:01', 'Starts in 12:00', 'Starts in 12:00', 'Starts any moment now', ''])
  assert.equal(columnsFor(12, 1600, 400).columns, 2)
  assert.equal(columnsFor(64, 1650, 380).columns, 4)
  assert.ok(columnsFor(64, 1650, 380).size > 14)
})

test('who belongs together is said by the map: those who stand beside each other, and on a map that says nothing it goes by the numbers', () => {
  const path = new URL('../maps/Cinder Lake/', import.meta.url), name = readdirSync(path).find(name => name.endsWith('.map'))!, bytes = new Uint8Array(readFileSync(new URL(name, path)))
  const starts = new Map([['cinder', 16], ['bare', 12]])
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(),
    TheMapCache: { findMap: (map: string) => ({ m_numStarts: starts.get(map) }) },
    TheFileSystem: { openFile: (map: string) => (map === 'cinder' ? { size: () => bytes.length, readEntireAndClose: () => bytes, close() {} } : null) },
  })
  for (const teams of [2, 4, 8]) {
    const of = teamsOfMap('cinder', teams)
    assert.equal(of.length, 16)
    for (let team = 0; team < teams; team++) assert.equal(of.filter(it => it === team).length, 16 / teams)
  }
  assert.notDeepEqual(teamsOfMap('cinder', 2), Array.from({ length: 16 }, (_, i) => Math.floor(i / 8)))
  assert.deepEqual(teamsOfMap('bare', 4), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3])
})

test('the list of the seats goes through all of them, though the menu has boxes for eight alone', () => {
  const { TheMapCache } = G
  G.TheMapCache = { findMap: () => ({ m_isOfficial: true }) } as unknown as typeof TheMapCache
  const open = { isAI: () => false, isHuman: () => false, getState: () => SlotState.SLOT_OPEN, getColor: () => -1, getTeamNumber: () => -1, getPlayerTemplate: () => -1 }
  const game = { getMap: () => '', amIHost: () => false, getLocalSlotNum: () => -1, getSlot: () => open } as unknown as GameInfo
  EnableSlotListUpdates(true)
  try {
    assert.doesNotThrow(() => UpdateSlotList(game, [], [], [], [], null, null, []))
  } finally {
    EnableSlotListUpdates(false)
    G.TheMapCache = TheMapCache
  }
})

test('each level of the computers says what it is given beside what it earns, and only Brutal nothing', () => {
  assert.deepEqual(LEVELS.map(({ level }) => level), ['easy', 'medium', 'hard', 'brutal'])
  assert.deepEqual(LEVELS.map(({ given }) => given.startsWith('Is given nothing')), [false, false, false, true])
  assert.equal(givenTo(''), '')
})
