// What one page can do to a room when whoever sits before it has changed it and means ill: it says what it likes, as often as it likes, and comes and goes. The others play on, and the host can send him away.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import type { Client } from '../src/net/client.ts'
import type { Machines } from '../src/net/machines.ts'
import { FIXED, GAME, LISTED, SLOTS, type UpLetter, upLetter, upPacket } from '../src/net/protocol.ts'

const MEGABYTE = 1 << 20
const often = (company: Company, seconds: number, then: (round: number) => void): void => {
  for (let round = 0; round < seconds * 20; ++round) {
    then(round)
    company.wait(1 / 20)
  }
}
const closedOf = ({ client }: { client: Client }): string | null => client.closed

test('a page that says by turns that it bears 60 steps a second and that it does not changes the steps of all no more than twice in twenty seconds', () => {
  const company = new Company(3)
  company.begin()
  often(company, 20, round => company.robots[2]!.client.bears(round % 2 === 1))
  const { changes } = company.robots[0]!
  assert.ok(changes.length >= 1 && changes.length <= 3, `${changes.length} changes`)
  assert.equal(changes[0]!.change, 'steps30')
})

test('no two have the same color or place on the map, however it is written and wherever it was chosen', () => {
  const company = new Company(4)
  const choose = (who: number, name: 'color' | 'start', value: string): void => {
    company.tell({ kind: 'set', place: company.robots[who]!.client.room!.me, name, value }, who)
    company.wait(1)
  }
  const valuesOf = (who: number): Record<string, string> => Object.fromEntries(company.room.seats.find(({ place }) => place === company.robots[who]!.client.room!.me)!.values)
  choose(1, 'start', '3')
  for (const value of ['03', ' 3', '3 ', '+3', '3.0', '3x', '-1']) choose(2, 'start', value)
  assert.deepEqual(valuesOf(2), {})
  // Chosen while he only watches, and then he sits down.
  company.tell({ kind: 'move', from: 3, to: SLOTS }, 3)
  company.wait(1)
  choose(3, 'start', '5')
  choose(3, 'color', '6')
  choose(2, 'start', '5')
  company.tell({ kind: 'move', from: SLOTS, to: 3 }, 3)
  company.wait(1)
  assert.deepEqual([valuesOf(1), valuesOf(2), valuesOf(3)], [{ start: '3' }, { start: '5' }, { color: '6' }])
})

test('nobody is called as the link of the room, which a host who films his screen has hidden', () => {
  const company = new Company(3), { code } = company.room
  for (const name of [code, code.toUpperCase(), `${code.slice(0, 3)} ${code.slice(3)}`]) {
    company.tell({ kind: 'rename', name }, 1)
    company.wait(1)
    const names = company.room.seats.map(({ name }) => name)
    assert.ok(names.every(name => !name.toLowerCase().replaceAll(' ', '').includes(code)), names.join(', '))
  }
})

test('whoever stands in for the host for some seconds cannot do what cannot be taken back', () => {
  const company = new Company(3)
  company.tell({ kind: 'move', from: 0, to: SLOTS })
  company.wait(1)
  const { host } = company
  company.kill(0)
  company.wait(15)
  const room = (): NonNullable<Client['room']> => company.robots[1]!.client.room!
  assert.equal(room().host, 1)
  const letters: UpLetter[] = [
    { kind: 'set', place: GAME, name: LISTED, value: 'zerohour' }, { kind: 'set', place: GAME, name: FIXED, value: 'map,rules' }, { kind: 'watch', seconds: null }, { kind: 'lock', is: true }, { kind: 'renew' },
    { kind: 'remove', id: room().seats.find(({ place }) => place === SLOTS)!.id, isForGood: true },
  ]
  for (const letter of letters) company.tell(letter, 1)
  company.wait(1)
  assert.deepEqual([...room().values], [])
  assert.deepEqual([room().watch, room().isLocked, room().code, room().seats.length], [0, false, host.room!.code, 9])
  // He may choose the map meanwhile.
  company.tell({ kind: 'set', place: GAME, name: 'map', value: 'another' }, 1)
  company.wait(1)
  assert.equal(room().values.get('map'), 'another')
})

test('the room is his who has made it, also when his line was gone for longer than a place is kept', () => {
  const company = new Company(3)
  const { code } = company.room
  company.kill(0)
  company.wait(80)
  const room = (): NonNullable<Client['room']> => company.robots[1]!.client.room!
  assert.deepEqual([room().host, room().seats[0]!.kind], [1, 'open'])
  company.tell({ kind: 'lock', is: true }, 1)
  company.wait(1)
  assert.equal(room().isLocked, false)
  company.reload(0, { code })
  company.wait(2)
  assert.equal(company.room.host, company.room.me)
  company.tell({ kind: 'remove', id: company.room.seats[1]!.id, isForGood: true })
  company.wait(1)
  assert.equal(closedOf(company.robots[1]!), 'removed')
  // Two minutes without him, and whoever is the host can do everything.
  company.kill(0)
  company.wait(130)
  company.tell({ kind: 'lock', is: true }, 2)
  company.wait(1)
  assert.equal(company.robots[2]!.client.room!.isLocked, true)
})

test('whoever is kept out stays out, also when another page of his is in the room', () => {
  const company = new Company(2)
  const come = (name: string, address = 'his'): string | null => closedOf(company.come({ name, address }))
  const keepOut = (name: string): void => {
    company.tell({ kind: 'remove', id: company.room.seats.find(seat => seat.name === name)!.id, isForGood: true })
    company.wait(1)
  }
  come('A')
  come('B')
  let times = 0
  for (let name = 'A', next = 2; name !== '' && times < 10; ++times) {
    keepOut(name)
    const other = name[0] === 'A' ? 'B' : 'A'
    come(`${name[0]}${next++}`)
    name = company.room.seats.find(seat => seat.name.startsWith(other))?.name ?? ''
  }
  assert.equal(times, 4)
  assert.ok(!company.room.seats.some(({ name }) => /^[AB]/.test(name)))
  assert.equal(come('C'), 'removed')
  assert.equal(come('D', 'another'), null)
})

test('in a house with many, who has been there stays when others of it are kept out, and in the house of the host nobody else is', () => {
  const company = new Company(1)
  const ways = ['house', 'address 0'].map(address => {
    const friend = company.come({ name: 'Friend', address })
    for (const name of ['X', 'Y', 'Z']) {
      company.come({ name, address })
      company.tell({ kind: 'remove', id: company.room.seats.find(seat => seat.name === name)!.id, isForGood: true })
      company.wait(1)
    }
    const who = company.robots.indexOf(friend)
    company.reload(who, { address })
    company.wait(2)
    const isBack = closedOf(friend)
    const next = closedOf(company.come({ name: 'Another', address }))
    company.tell({ kind: 'remove', id: company.room.seats.find(seat => seat.values.size === 0 && seat.place === friend.client.room!.me)!.id, isForGood: false })
    company.wait(1)
    return [isBack, next]
  })
  assert.deepEqual(ways, [[null, 'removed'], [null, null]])
})

test('whoever was sent away has no place here any more: the lock and the new link hold for him too', () => {
  const company = new Company(3)
  company.begin()
  const old = company.room.code, token = company.tokens[2]!
  const remove = (): void => {
    const seat = company.room.seats[2]!
    if (seat.kind === 'player' && seat.id) company.tell({ kind: 'remove', id: seat.id, isForGood: false })
    company.wait(1)
  }
  company.tell({ kind: 'lock', is: true })
  remove()
  assert.equal(closedOf(company.come({ code: old }, token)), 'locked')
  company.tell({ kind: 'lock', is: false })
  company.tell({ kind: 'renew' })
  company.wait(1)
  assert.notEqual(company.room.code, old)
  assert.equal(closedOf(company.come({ code: old }, token)), 'no room')
  // By the new one he may come once more.
  assert.equal(closedOf(company.come({}, token)), null)
})

test('of the people from one address only so many count for how many a relay bears', () => {
  const company = new Company(1)
  for (let i = 0; i < 30; ++i) company.come({ address: 'a house' })
  const { players, watchers } = company.service.relay!.counts
  assert.deepEqual([players + watchers, company.service.relay!.crowd], [31, 25])
})

test('whoever is muted stays so when he leaves and comes again', () => {
  const company = new Company(3)
  const [, guest, loud] = company.robots
  const heard = (): number => guest!.events.filter(event => event.includes('"chat"')).length
  const say = (): void => {
    company.robots.at(-1)!.client.chat('hello', null)
    company.wait(1)
  }
  say()
  assert.equal(heard(), 1)
  company.tell({ kind: 'mute', id: company.room.seats[2]!.id, is: true }, 1)
  company.wait(1)
  loud!.client.quit()
  company.wait(1)
  company.come({ name: 'P2' }, company.tokens[2]!)
  say()
  assert.equal(heard(), 1)
  const { ids } = guest!.client.muted
  assert.deepEqual(ids, [company.room.seats[2]!.id])
  company.tell({ kind: 'mute', id: ids[0]!, is: false }, 1)
  company.wait(1)
  say()
  assert.equal(heard(), 2)
})

test('whoever leaves and comes again and again says little more than if he had stayed', () => {
  const company = new Company(2)
  for (let times = 0; times < 20; ++times) {
    const { client } = company.come({ name: 'Loud', address: 'his' })
    for (let line = 0; line < 5; ++line) client.chat(`line ${line}`, null)
    company.wait(0.5)
    client.quit()
    company.wait(0.5)
  }
  const lines = company.robots[1]!.events.filter(event => event.includes('"chat"')).length
  assert.ok(lines >= 5 && lines <= 40, `${lines} lines in a minute`)
})

test('codes that a room had long ago are forgotten, and with the last of them the room', () => {
  const company = new Company(1), relay = company.service.relay!
  for (let times = 0; times < 30; ++times) {
    company.tell({ kind: 'renew' })
    company.wait(2)
  }
  assert.equal(relay['before'].size, 20)
  company.host.quit()
  company.wait(5)
  assert.deepEqual([relay['rooms'].size, relay['before'].size], [0, 0])
})

/** In this frame something goes wrong in the machine of one of them: whether he and all others have the same again. */
const isHealed = (company: Company, who: number): boolean => {
  const robot = company.robots[who]!
  robot.partsAt = robot.client.progress.ran + 50
  const before = robot.took.length
  company.wait(25)
  const { length } = robot.states, other = company.robots[0]!.states
  return robot.took.length === before + 1 && robot.states[length - 20] === other[length - 20]
}

test('who is out of step is found and helped, whatever one of the others says of his own sums or does not say', () => {
  const ways: ((client: Client, company: Company) => void)[] = [
    client => {
      const ran = client.ran.bind(client)
      client.ran = frame => ran(frame, null)
    },
    (client, company) => {
      const look = (): void => {
        const { ran, closed } = client.progress
        for (let frame = ran; frame <= closed; ++frame) client.tell({ kind: 'sum', game: 1, frame, sum: frame })
        company.world.at(company.world.now + 30, look)
      }
      look()
    },
  ]
  for (const way of ways) {
    const company = new Company(4, { size: 20_000 })
    way(company.robots[3]!.client, company)
    company.begin()
    company.wait(60)
    assert.ok(isHealed(company, 2), `${ways.indexOf(way)}`)
  }
})

test('those who only watch do not say what is right, however many they are', () => {
  const company = new Company(3, { size: 20_000 })
  const liars = Array.from({ length: 6 }, () => company.come())
  for (const [i, { client }] of liars.entries()) client.tell({ kind: 'move', from: client.room!.me, to: SLOTS + i })
  company.wait(1)
  company.begin()
  for (const { client } of liars) {
    const ran = client.ran.bind(client)
    client.ran = (frame, sum) => ran(frame, sum === null ? null : 7)
  }
  company.wait(20)
  company.robots[2]!.partsAt = company.robots[2]!.client.progress.ran + 50
  company.wait(40)
  const [a, , c] = company.robots, { length } = c!.states
  assert.ok(c!.took.length > 0)
  assert.equal(c!.states[length - 20], a!.states[length - 20])
})

test('whoever says again and again that he is out of step, or that a state was not right, costs the others no more than one state in a minute', () => {
  for (const isRight of [true, false]) {
    const company = new Company(4, { size: 20_000 }), liar = company.robots[3]!
    let given = 0
    for (const { client } of company.robots) {
      const give = client.give.bind(client)
      client.give = (frame, bytes) => {
        ++given
        give(frame, bytes)
      }
    }
    company.begin()
    const ran = liar.client.ran.bind(liar.client), took = liar.client.took.bind(liar.client)
    liar.client.ran = (frame, sum) => ran(frame, sum === null ? null : sum ^ 1)
    liar.client.took = sum => took(isRight ? sum : sum ^ 1)
    company.wait(400)
    const [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room)
    const { length } = room!['game']!.saves.states
    assert.ok(given >= 6 && given <= 7 + 3 + 7 && length >= 4, `${isRight}: ${given} states in seven minutes, ${length} are kept`)
    assert.ok(isHealed(company, 2))
  }
})

test('a state that hardly comes is given up, and another one gives his', () => {
  const company = new Company(4, { size: 200_000 }), liar = company.robots[3]!
  // Who only watches is asked first.
  company.tell({ kind: 'move', from: 3, to: SLOTS }, 3)
  company.wait(1)
  let asked = 0
  liar.client.give = frame => {
    ++asked
    let at = 0
    const look = (): void => {
      if (at < 200) liar.client['line']?.send(toBytes(upPacket, { state: { game: 1, frame, delivery: 0, size: 200_000, at: at++, stamp: 0, bytes: new Uint8Array(1) } }))
      company.world.at(company.world.now + 1000, look)
    }
    look()
  }
  company.begin()
  company.wait(20)
  assert.ok(isHealed(company, 2))
  assert.ok(asked > 0)
})

test('nobody looks like the host or anybody else by his name', () => {
  const company = new Company(1)
  company.tell({ kind: 'rename', name: 'Bob' })
  company.wait(1)
  const names = ['\u0412ob', 'B0B', 'Bob.', '', ';', 'Rob'].map(name => {
    const { client } = company.come({ name })
    return client.room!.seats.find(({ place }) => place === client.room!.me)!.name
  })
  assert.deepEqual(names, ['\u0412ob 2', 'B0B 3', 'Bob. 4', 'Player 5', 'Player 6', 'Rob'])
})

test('the host is asked only for what belongs to his room, however many names somebody asks for', () => {
  const company = new Company(2)
  for (let times = 0; times < 100; ++times) company.tell({ kind: 'want', name: `x${times}` }, 1)
  company.wait(20)
  assert.equal(company.host['wanted'].size, 0)
  company.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: '77' })
  company.wait(1)
  company.robots[1]!.client.fetch('77')
  company.wait(1)
  assert.deepEqual([...company.host['wanted']], ['77'])
  company.host.offer('77', new Uint8Array(1000))
  company.wait(2)
  assert.equal(company.robots[1]!.client.file?.bytes?.length, 1000)
})

test('nobody makes the relay write to its disk all the time', () => {
  const written = (isFlooded: boolean): number => {
    const company = new Company(8), { service } = company
    let bytes = 0
    for (const way of ['begin', 'add'] as const) {
      const write = service[way].bind(service)
      service[way] = (name, piece) => {
        bytes += piece.length
        return write(name, piece)
      }
    }
    company.begin(20)
    bytes = 0
    if (isFlooded) {
      company.robots[7]!.isFlooding = true
      often(company, 30, round => {
        for (let times = 0; times < 20; ++times) {
          const is = (round + times) % 2 === 0
          company.tell({ kind: 'mute', id: 0, is }, 7)
          company.tell({ kind: 'pause', is }, 7)
          company.tell({ kind: 'set', place: 7, name: 'has', value: `${round} ${times} ${'x'.repeat(200)}` }, 7)
        }
      })
    } else company.wait(30)
    return bytes
  }
  const usual = written(false), most = written(true)
  assert.ok(most < usual + 30 * 6 * 3000, `${usual} bytes in half a minute, and ${most}`)
})

test('a hidden name is the number of the place, also when the others have given no names', () => {
  const company = new Company(1)
  for (const name of ['Anna', '', '']) company.come({ name })
  const names = (): string[] => company.room.seats.slice(1, 4).map(({ name }) => name)
  assert.deepEqual(names(), ['Anna', 'Player 3', 'Player 4'])
  company.tell({ kind: 'hide', id: company.room.seats[1]!.id })
  company.wait(1)
  assert.deepEqual(names(), ['Player 2', 'Player 3', 'Player 4'])
})

test('a name that the host has hidden is a number for everybody and stays one', () => {
  const company = new Company(3, { size: 20_000 }), { service } = company
  const names = (who = 1): string[] => company.robots[who]!.client.room!.seats.slice(0, 3).map(({ name }) => name)
  const hide = (who: number): void => company.tell({ kind: 'hide', id: company.room.seats[2]!.id }, who)
  const rename = (): void => {
    company.tell({ kind: 'rename', name: 'Again' }, 2)
    company.wait(1)
  }
  company.begin()
  company.wait(130)
  hide(1)
  company.wait(1)
  assert.deepEqual(names(), ['P0', 'P1', 'P2'])
  hide(0)
  company.wait(1)
  assert.deepEqual(names(), ['P0', 'P1', 'Player 3'])
  // When the relay has started again, and in a game that goes on from before.
  service.end()
  company.wait(2)
  service.start()
  company.wait(5)
  company.tell({ kind: 'back', game: company.room.game, frame: company.room.back! })
  company.wait(10)
  assert.deepEqual([names()[2], company.robots[1]!.client.setup!.seats[2]!.name], ['Player 3', 'Player 3'])
  for (const { client } of company.robots) client.leave()
  company.wait(5)
  rename()
  assert.equal(names()[2], 'Player 3')
  company.robots[2]!.client.quit()
  company.wait(1)
  company.come({ name: 'P2' }, company.tokens[2]!)
  assert.equal(names()[2], 'Player 3')
  assert.ok(company.isSame())
})

test('a letter that is none ends the line of whoever has sent it, and nobody else notices, also when it was not read at once', () => {
  for (const spoilt of [Uint8Array.of(1, 255), Uint8Array.of(255, 255, 255, 255, 127)]) {
    for (const before of [0, 40]) {
      const company = new Company(3)
      company.begin()
      const { client } = company.robots[2]!
      // He has used up what he may say for now.
      for (let times = 0; times < before; ++times) client.tell({ kind: 'mute', id: 0, is: times % 2 === 0 })
      client['up'].store.append(spoilt)
      company.wait(15)
      assert.equal(client.closed, 'malformed')
      assert.deepEqual(company.robots.slice(0, 2).map(({ client }) => client.closed), [null, null])
      assert.ok(company.frames()[0]! > 30 && company.room.phase === 'playing')
    }
  }
})

/** Any letter that bytes can say: of each kind as often, also of those that come after this was written. */
function anyLetter(random: () => number): UpLetter {
  const number = (most: number): number => Math.floor(random() * (most + 1))
  for (let kind = number(63); ; kind = number(63)) {
    const bytes = Uint8Array.from({ length: 1 + number(12) }, (_, i) => (i === 0 ? kind : random() < 0.8 ? number(6) : number(255)))
    let letter: UpLetter
    try {
      letter = fromBytes(upLetter, bytes)
    } catch {
      continue
    }
    const word = ['map', 'mapCRC', 'balance', 'pack', 'antimaphack', 'rules', 'pro', 'color', 'start', 'side', 'team', 'program', 'files', 'has', 'online', 'level', 'colors', 'teams', '7', '1', '', 'x;y:z,=', 'userdata\\maps\\x\\x.map'][number(21)]!
    if ('name' in letter && random() < 0.9) Object.assign(letter, { name: word })
    if ('value' in letter) Object.assign(letter, { value: ['0', '1', '-1', '99999999999', '7', 'a,b,c', word][number(6)] })
    if ('game' in letter && random() < 0.9) Object.assign(letter, { game: 1 + number(3) })
    return letter
  }
}

/** And what stands beside the letters in a packet: how far he is, and parts of a state that nobody may have asked for. */
function anyPacket(random: () => number, frames: number): Uint8Array {
  const number = (most: number): number => Math.floor(random() * (most + 1)), near = (): number => Math.max(0, frames + number(40) - 20), is = (): boolean => random() < 0.3
  const game = 1 + number(2), bytes = new Uint8Array(number(30)), word = number(0xFFFFFFFF)
  return toBytes(upPacket, {
    ...(is() && { ping: { id: number(9), delay: word } }), ...(is() && { confirmed: number(3000) }), ...(is() && { frames: { game, took: number(2), confirmed: number(3000), ran: near(), behind: number(60) } }),
    ...(is() && { loses: { more: number(2), isMissing: is() } }), ...(is() && { state: { game, frame: near(), delivery: number(3), size: [0, 30, 20_000, 32 << 20][number(3)]!, at: number(40), stamp: word, bytes } }), ...(is() && { hasState: { game, frame: near(), delivery: number(3), unheard: number(5000), has: number(20_000), stamp: word, held: number(100) } }),
  })
}

test('no letter that anybody can write ends a room by a fault of the relay, not even when all of them write, the host too', t => {
  const faults = t.mock.method(console, 'error', () => {})
  let games = 0
  const kinds = new Set<string>()
  const first = Number(process.env.SEED ?? 1), last = first + Number(process.env.SEEDS ?? 15)
  for (let seed = first; seed < last; ++seed) {
    const company = new Company(4, { size: seed % 2 * 20_000 }, seed), { service, world: { random } } = company
    // Where a machine plays the match of some rooms it may say anything too.
    const machines: Machines = {
      areThere: true, recordOf: () => null, runsOn: () => null, sizeOf: () => 0, canPlayBeside: seed % 2 === 0, freeFor: () => 'server', along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {}, begin: () => random() < 0.9, stateOf: () => (random() < 0.3 ? null : { seconds: 100, isOver: random() < 0.02, back: random() < 0.5 ? 60 : 0, isRefused: random() < 0.02 }),
      armiesOf: () => Array.from({ length: Math.floor(random() * 4) }, () => ({ slot: Math.floor(random() * 8), side: 2, units: 9, buildings: 2 })), seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, again() {}, save() {}, savedOf: () => null,
    }
    for (const robot of company.robots) robot.ordersInMinute = 0 // They count their orders, and here each of them has changed his page.
    const isPlayed = (): void => { if (seed % 3 === 0) for (const { room } of service.relay!['rooms'].values()) Object.assign(room, { machines }) }
    isPlayed()
    company.begin(3)
    for (let round = 0; round < 60; ++round) {
      for (const robot of company.robots) {
        if (random() < 0.3 && !robot.client.closed && robot.client.room) robot.client['line']?.send(anyPacket(random, robot.client.progress.closed))
        const count = Math.floor(random() * 6)
        for (let i = 0; i < count && !robot.client.closed; ++i) {
          const letter = anyLetter(random)
          if (letter.kind === 'order' || (letter.kind === 'bye' && random() < 0.9)) continue // His own engine counts his orders: test/strangersmatch.test.ts has any of them.
          kinds.add(letter.kind)
          robot.client.tell(letter)
        }
      }
      company.wait(random() * 2)
      // Whoever was sent away or has left is another one.
      for (const [who, { client }] of company.robots.entries()) if (client.closed && random() < 0.5) company.reload(who, { code: [...service.relay!['rooms'].keys()][0] ?? '', address: `${seed} ${round} ${who}` })
      // The program ends now and then, sometimes by a power cut.
      if (random() < 0.04) {
        service.end(random() < 0.5 ? 0 : Math.floor(random() * 1500))
        company.wait(random() * 2)
        service.start()
        isPlayed()
      }
      if (service.relay!['rooms'].size === 0) break
      const [room] = [...service.relay!['rooms'].values()]
      if (random() < 0.1) for (const { client } of company.robots) client.ready()
      if (room && random() < 0.1) company.robots[Math.floor(random() * 4)]!.client.tell({ kind: 'start', isWithout: true })
    }
    games += [...service.relay!['rooms'].values()].reduce((sum, { room }) => sum + room.games, 0)
    assert.deepEqual(faults.mock.calls.map(({ arguments: [what] }) => String((what as Error).stack ?? what).split('\n').slice(0, 4).join(' ')), [], `seed ${seed}`)
  }
  assert.ok(games > 10 && kinds.size >= 36, `${games} games, ${kinds.size} kinds of letters`)
})

test('a room in which the relay meets a fault of its own goes on from what is kept of it, unless it meets it again', t => {
  const faults = t.mock.method(console, 'error', () => {})
  const company = new Company(3, { size: 20_000 }), relay = company.service.relay!
  const breakAt = (times: number): void => {
    for (const { room } of relay['rooms'].values()) {
      const step = room.step.bind(room)
      room.step = now => {
        if (--times === 0) throw new TypeError('a fault of ours')
        step(now)
      }
    }
  }
  company.begin()
  company.wait(20)
  const { code, game } = company.room, before = company.frames()[0]!
  breakAt(3)
  company.wait(10)
  assert.equal(faults.mock.callCount(), 1)
  assert.deepEqual([company.room.code, company.room.game, company.room.phase, company.room.host], [code, game, 'playing', 0])
  assert.ok(company.isSame() && company.frames().every(ran => ran > before + 100), `${before}, ${company.frames()}`)
  breakAt(3)
  company.wait(10)
  assert.deepEqual(company.robots.map(({ client }) => client.closed), ['no room', 'no room', 'no room'])
  assert.deepEqual([relay['rooms'].size, [...company.service.files.keys()]], [0, []])
})
