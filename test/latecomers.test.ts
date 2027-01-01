import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company, type CompanyOptions } from '../judge/company.ts'
import { settingsOf } from '../src/net/machines.ts'
import { type Army, GAME, LATECOMERS, letsLatecomersPlay, type Room, SLOTS } from '../src/net/protocol.ts'

const ARMIES: Army[] = [{ slot: 5, side: 3, units: 31, buildings: 9 }, { slot: 6, side: 4, units: 12, buildings: 4 }, { slot: 7, side: 2, units: 40, buildings: 12 }, { slot: 8, side: 2, units: 2, buildings: 3 }, { slot: 1, side: 2, units: 90, buildings: 3 }]

/** Three people and computers, twelve slots in all, and somebody who comes in the middle. */
class Match extends Company {
  constructor(options: CompanyOptions = {}) {
    super(3, { size: 2000, ...options })
    this.tell({ kind: 'slots', count: 12 })
    this.tell({ kind: 'fill', becomes: 'computer', level: 'hard' })
    this.tell({ kind: 'set', place: 5, name: 'side', value: '3' })
    this.wait(1)
    this.begin(8)
    this.tell({ kind: 'counts', game: 1, armies: ARMIES })
    this.wait(1)
  }
  late(): number {
    this.come()
    this.wait(8)
    return this.robots.length - 1
  }
  asks(who: number): number[] {
    this.tell({ kind: 'armies' }, who)
    this.wait(1)
    return this.robots[who]!.client.armies!.map(({ slot }) => slot)
  }
  at(who: number): Room { return this.robots[who]!.client.room! }
}

test('whoever comes in the middle takes the army of a computer, and never that of a person', () => {
  const match = new Match(), who = match.late(), { client } = match.robots[who]!
  assert.ok(match.at(who).me >= SLOTS)
  assert.deepEqual(match.asks(who), [7, 5, 6], 'the three largest of computers')
  client.takeArmy(5)
  match.wait(12)
  const { seats, me } = match.room
  assert.equal(client.room!.me, 5)
  assert.deepEqual([seats[5]!.kind, seats[5]!.values.get('side'), seats[5]!.isLetGo, me], ['player', '3', false, 0])
  // A computer led it until he had come as far as the others, and the frames of all say in the same one that it is his.
  const { changes } = match.robots[0]!
  assert.deepEqual(changes.map(({ slot, change }) => [slot, change]), [[5, 'back']])
  assert.ok(match.isSame())
  client.send(new Uint8Array([1, 2, 3]))
  match.wait(2)
  assert.ok(client.delay < 300)
  assert.ok(match.isSame())
  // Somebody else does not get it, and he who has one gets no other.
  const other = match.late()
  assert.deepEqual(match.asks(other), [7, 6, 8])
  match.robots[other]!.client.takeArmy(5)
  match.wait(6)
  assert.ok(match.at(other).me >= SLOTS)
  assert.ok(match.robots[other]!.client.progress.ran > 100, 'he watches')
  assert.deepEqual(match.asks(who), [])
  // When he goes a computer has it again, and when the match is over he sits in this slot.
  match.kill(who)
  match.wait(45) // Among few all wait for him first.
  assert.deepEqual(changes.slice(1).map(({ slot, change }) => [slot, change]), [[5, 'computer']])
  match.reload(who)
  match.wait(12)
  assert.equal(changes.at(-1)!.change, 'back')
  match.tell({ kind: 'end', game: 1 })
  match.wait(4)
  assert.equal(match.at(who).me, 5)
  assert.equal(match.at(who).phase, 'room')
})

test('who has watched from the beginning, or has played, gets none, nor does anybody where the host does not want it', () => {
  const match = new Match({ watch: 0 })
  const off = new Match()
  off.tell({ kind: 'end', game: 1 })
  off.wait(3)
  off.tell({ kind: 'set', place: GAME, name: LATECOMERS, value: '0' })
  off.begin(8)
  off.tell({ kind: 'counts', game: 2, armies: ARMIES })
  const late = off.late()
  assert.deepEqual(off.asks(late), [])
  off.robots[late]!.client.takeArmy(5)
  off.wait(5)
  assert.ok(off.at(late).me >= SLOTS)
  assert.equal(off.service.relay!.entryOf(off.room.code), 'late')
  assert.equal(match.service.relay!.entryOf(match.room.code), 'take')
  match.tell({ kind: 'leave', game: 1 }, 2)
  match.wait(1)
  assert.deepEqual(match.asks(2), [])
})

test('above eight it is so by itself, and below when the host says it', () => {
  assert.deepEqual([letsLatecomersPlay(new Map(), 12), letsLatecomersPlay(new Map(), 8)], [true, false])
  assert.deepEqual([letsLatecomersPlay(new Map([[LATECOMERS, '0']]), 12), letsLatecomersPlay(new Map([[LATECOMERS, '1']]), 8)], [false, true])
})

test('the host goes back to a moment before he came, and after it: he has to take it again, or has it', () => {
  const match = new Match()
  match.wait(70)
  const who = match.late()
  match.robots[who]!.client.takeArmy(5)
  match.wait(20)
  assert.equal(match.at(who).me, 5)
  match.tell({ kind: 'back', game: 1, frame: match.room.back! })
  match.wait(15)
  assert.equal(match.room.game, 2)
  assert.ok(match.at(who).me >= SLOTS, 'the computer has it again')
  match.tell({ kind: 'counts', game: 2, armies: ARMIES })
  match.wait(1)
  assert.deepEqual(match.asks(who), [7, 5, 6])
  match.robots[who]!.client.takeArmy(5)
  match.wait(100)
  assert.equal(match.at(who).me, 5)
  match.tell({ kind: 'back', game: 2, frame: match.room.back! })
  match.wait(20)
  assert.deepEqual([match.room.game, match.at(who).me, match.room.seats[5]!.isLetGo, match.room.phase], [3, 5, false, 'playing'])
  assert.ok(match.isSame())
})

test('the relay ends and begins again, and who has come late plays on', () => {
  const match = new Match(), who = match.late()
  match.robots[who]!.client.takeArmy(6)
  match.wait(10)
  match.service.end()
  match.wait(1)
  match.service.start()
  match.wait(15)
  assert.deepEqual([match.at(who).me, match.room.seats[6]!.kind, match.room.seats[6]!.isLetGo, match.room.phase], [6, 'player', false, 'playing'])
  assert.ok(match.isSame())
})

test('what the next match is made of says that he plays, with what the computer had', () => {
  const match = new Match(), who = match.late()
  match.robots[who]!.client.takeArmy(5)
  match.wait(10)
  assert.match(settingsOf(match.room, 1), /;S=HP1,[^:]*:HP2,[^:]*:HP3,[^:]*:CH,[^:]*:CH,[^:]*:HP6,0,0,TT,-1,3,/)
})
