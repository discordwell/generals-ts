import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { Narrow } from '../judge/lines.ts'
import type { Machines } from '../src/net/machines.ts'
import { ANTI_MAPHACK, GAME, isStopped, SLOTS, STOPS } from '../src/net/protocol.ts'

const MEGABYTE = 1 << 20
const MINUTE = 1800

const back = (company: Company): void => company.tell({ kind: 'back', game: company.room.game, frame: company.room.back! })

test('the host lets the game go on from a minute ago, and all are in it within seconds', () => {
  const company = new Company(4, { size: MEGABYTE })
  company.begin()
  company.wait(330)
  const { game, back: frame } = company.room
  assert.deepEqual([game, frame], [1, 5 * MINUTE])
  const before = company.robots[0]!.states.slice()
  back(company)
  company.wait(10)
  const { phase, game: next, held, seats } = company.room
  assert.deepEqual([next, phase, held, seats.slice(0, 4).map(({ name, isOut }) => `${name} ${isOut}`)], [2, 'playing', null, ['P0 false', 'P1 false', 'P2 false', 'P3 false']])
  assert.ok(company.frames().every(ran => ran > frame! + 100), `${company.frames()}`)
  assert.ok(company.isSame())
  // It is the same game up to there, and another one afterwards: other orders have been given.
  assert.deepEqual(company.robots.map(({ took }) => took.length), [1, 1, 1, 1])
  assert.equal(company.robots[0]!.states[frame!], before[frame!])
  assert.notEqual(company.robots[0]!.states[frame! + 600 - 1], before[frame! + 600 - 1])
  company.wait(120)
  assert.ok(company.isSame())
})

test('where no engine can give its state all play it again from its beginning up to there', () => {
  const company = new Company(3, { machine: { frame: 1 } })
  company.begin()
  company.wait(150)
  back(company)
  company.wait(40)
  assert.ok(company.room.phase === 'playing' && company.frames().every(ran => ran > 2 * MINUTE), `${company.room.phase} ${company.frames()}`)
  assert.ok(company.isSame())
})

test('each time it leads farther back, as long as the game has not come beyond the moment at which it went wrong', () => {
  const company = new Company(2, { size: MEGABYTE })
  company.begin()
  assert.equal(company.room.back, 0)
  company.wait(265)
  for (const minute of [4, 3, 2, 1, 0, 0]) {
    assert.equal(company.room.back, minute * MINUTE)
    back(company)
    company.wait(20)
  }
  company.wait(310)
  assert.equal(company.room.back, 5 * MINUTE)
  assert.ok(company.isSame())
})

test('when the relay, the page of the host and half of the others have ended at once, all are back in the same game within a minute', () => {
  const company = new Company(8, { size: 3 * MEGABYTE })
  company.begin()
  company.wait(600)
  const before = Math.max(...company.frames())
  company.service.end()
  for (const who of [0, 2, 4, 6]) company.kill(who)
  company.wait(5)
  company.service.start()
  company.wait(10)
  for (const who of [0, 2, 4, 6]) company.reload(who, { code: company.robots[1]!.client.room!.code })
  company.wait(25)
  assert.deepEqual([company.room.phase, company.room.held, company.room.me, company.room.host], ['playing', null, 0, 0])
  assert.ok(company.frames().every(ran => ran > before), `${company.frames()} after ${before}`)
  assert.ok(company.isSame())
  // They have been waited for, and nobody has lost his army.
  assert.ok(company.robots.every(({ changes }) => changes.length === 0))
})

test('when all pages have ended nobody can give a state any more, and the one that was kept serves', () => {
  const company = new Company(3, { size: MEGABYTE, wait: { each: 60, inAll: 300, then: 'computer' } })
  company.begin()
  company.wait(600)
  const { code } = company.room, [before] = company.frames() as [number]
  company.service.end()
  for (const who of [0, 1, 2]) company.kill(who)
  company.wait(20)
  company.service.start()
  company.wait(5)
  for (const who of [0, 1, 2]) company.reload(who, { code })
  company.wait(20)
  assert.ok(company.robots.every(({ took }) => took.length === 1 && took[0]!.frame >= 9 * MINUTE))
  assert.ok(company.frames().every(ran => ran > before), `${company.frames()} after ${before}`)
  assert.ok(company.isSame())
  // And the host can still go back from there.
  back(company)
  company.wait(20)
  assert.ok(company.room.game === 2 && company.isSame() && company.frames().every(ran => ran > 9 * MINUTE))
})

test('a game that has ended for all goes on too, with everybody at his old place, and who has come since then looks on', () => {
  const company = new Company(3, { size: MEGABYTE })
  company.begin()
  company.wait(200)
  for (const { client } of company.robots) client.leave()
  company.wait(3)
  assert.equal(company.room.phase, 'room')
  // They change places, one has gone, and another one comes.
  company.tell({ kind: 'move', from: 1, to: 5 }, 1)
  company.robots[2]!.client.quit()
  company.wait(1)
  const late = company.come()
  company.wait(1)
  back(company)
  company.wait(5)
  company.reload(2)
  company.wait(20)
  const { phase, seats } = company.room
  assert.deepEqual([phase, seats.slice(0, 3).map(({ name, isOut }) => `${name} ${isOut}`)], ['playing', ['P0 false', 'P1 false', 'P2 false']])
  assert.ok(late.client.room!.me >= SLOTS)
  assert.ok(company.isSame() && company.frames().every(ran => ran > 3 * MINUTE), `${company.frames()}`)
})

test('whoever does not come back is led by the computer after a minute, and who was led before is so still', () => {
  const company = new Company(3, { size: MEGABYTE, wait: { each: 10, inAll: 60, then: 'computer' } })
  company.begin()
  company.wait(100)
  company.kill(2)
  company.wait(60)
  assert.equal(company.room.seats[2]!.isLetGo, true)
  back(company)
  company.wait(10)
  assert.deepEqual([company.room.phase, company.room.seats[2]!.isLetGo], ['playing', true])
  company.kill(1)
  company.wait(65)
  back(company)
  company.wait(15)
  assert.equal(company.room.phase, company.room.seats[1]!.isLetGo ? 'playing' : 'loading')
  company.wait(50)
  assert.deepEqual([company.room.phase, company.room.seats[1]!.isLetGo], ['playing', true])
})

test('only the one whose room it is can go back, and to no other moment than the room says', () => {
  const company = new Company(3, { size: MEGABYTE })
  company.begin()
  company.wait(200)
  company.tell({ kind: 'back', game: 1, frame: company.room.back! }, 1)
  company.tell({ kind: 'back', game: 1, frame: 100 })
  company.tell({ kind: 'back', game: 2, frame: company.room.back! })
  company.wait(2)
  assert.equal(company.room.game, 1)
})

test('what a game has left on the disk goes with the next one, and with the room', () => {
  const company = new Company(2, { size: MEGABYTE })
  company.begin()
  company.wait(500)
  const { files } = company.service
  assert.equal([...files.keys()].filter(name => name.includes('-')).length, 5)
  for (const { client } of company.robots) client.leave()
  company.wait(3)
  company.begin()
  assert.equal([...files.keys()].filter(name => name.includes('-')).length, 0)
  company.wait(70)
  for (const { client } of company.robots) client.quit()
  company.wait(5)
  assert.equal(files.size, 0)
})

test('a room between two games stands again when the program of the relay has ended', () => {
  const company = new Company(3)
  company.tell({ kind: 'set', place: 0, name: 'side', value: '3' })
  company.wait(3)
  company.service.end()
  company.wait(2)
  company.service.start()
  company.wait(5)
  const { phase, seats, code } = company.robots[2]!.client.room!
  assert.deepEqual([phase, code, seats.slice(0, 3).map(({ name, isHere }) => `${name} ${isHere}`), seats[0]!.values.get('side')], ['room', company.room.code, ['P0 true', 'P1 true', 'P2 true'], '3'])
  company.begin(10)
  assert.ok(company.isSame() && company.frames().every(ran => ran > 100))
})

/** The engine of everybody in the list ends with an error in this frame, and his page comes back into the room by itself. */
function fallAt(company: Company, frame: number, who: readonly number[], seconds: number): void {
  const { code } = company.room
  const waiting = new Set(who)
  for (let i = 0; i < seconds * 10; ++i) {
    company.wait(0.1)
    for (const one of who) {
      const { client } = company.robots[one]!
      if (waiting.has(one) && client.progress.ran >= frame) {
        const fell = { game: client.room!.game, frame: client.progress.ran }
        waiting.delete(one)
        company.kill(one)
        company.world.at(company.world.now + 5000, () => company.reload(one, { code, fell }))
      }
    }
  }
}

test('when a fault ends the engines of most in the same frame the game goes back by itself, and farther the next time', () => {
  const company = new Company(5, { size: MEGABYTE })
  company.begin()
  company.wait(265)
  const at = company.frames()[0]! + 300
  fallAt(company, at, [0, 1, 2, 4], 40)
  assert.deepEqual([company.room.game, company.room.phase], [2, 'playing'])
  assert.ok(company.isSame() && company.robots.every(({ took }) => took.at(-1)!.frame === 4 * MINUTE))
  // The same fault once more.
  fallAt(company, at, [0, 1, 2, 3, 4], 60)
  assert.equal(company.room.game, 3)
  assert.ok(company.isSame() && company.robots.every(({ took }) => took.at(-1)!.frame === 3 * MINUTE))
})

test('a map that stops the engines of most, and again when it is played from its beginning once more, is played no more in this room', () => {
  const company = new Company(3, { size: MEGABYTE })
  company.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: '1 a' })
  company.wait(1)
  company.begin()
  fallAt(company, 30, [0, 1, 2], 20)
  assert.deepEqual([company.room.game, company.room.phase], [2, 'playing'])
  fallAt(company, 30, [0, 1, 2], 20)
  const { phase, seats, values } = company.room
  assert.deepEqual([phase, seats.filter(({ kind, isHere }) => kind === 'player' && isHere).length, isStopped(values)], ['room', 3, true])
  company.begin()
  assert.equal(company.room.phase, 'room')
  // Nobody takes that back, also not when the relay has begun anew, and with another map all goes on.
  company.tell({ kind: 'set', place: GAME, name: STOPS, value: '' })
  company.wait(3)
  company.service.end()
  company.wait(2)
  company.service.start()
  company.wait(5)
  company.begin()
  assert.deepEqual([company.room.phase, isStopped(company.room.values)], ['room', true])
  company.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: '2 b' })
  company.wait(1)
  company.begin()
  company.wait(30)
  assert.deepEqual([company.room.phase, company.room.game], ['playing', 3])
  assert.ok(company.isSame())
})

test('a machine that falls by itself changes nothing for the others', () => {
  const company = new Company(4, { size: MEGABYTE })
  company.begin()
  company.wait(100)
  fallAt(company, company.frames()[0]! + 100, [1], 30)
  fallAt(company, company.frames()[0]! + 100, [2], 30)
  assert.ok(company.room.game === 1 && company.room.phase === 'playing' && company.isSame())
})

test('when the relay itself has ended whoever has to open his page again and load the map has a minute for it, however short the others wait else', () => {
  const company = new Company(4, { size: MEGABYTE, wait: { each: 5, inAll: 30, then: 'computer' }, machine: { load: 40_000 } })
  company.begin(50)
  company.wait(130)
  const { code } = company.room
  company.service.end()
  for (const who of [0, 1]) company.kill(who)
  company.wait(3)
  company.service.start()
  company.wait(5)
  for (const who of [0, 1]) company.reload(who, { code })
  company.wait(60)
  assert.deepEqual([company.room.phase, company.room.held, company.robots.flatMap(({ changes }) => changes)], ['playing', null, []])
  assert.ok(company.isSame())
  // From then on it is as the room says.
  company.kill(1)
  company.wait(10)
  assert.equal(company.room.seats[1]!.isLetGo, true)
})

test('whoever goes on from a kept state is there as soon as that is, and does not wait for it with a map that is loaded', () => {
  const company = new Company(2, { size: MEGABYTE, machine: { load: 1000 } })
  company.begin()
  company.wait(200)
  const { code } = company.room, before = company.frames()[0]!
  company.service.end()
  for (const who of [0, 1]) company.kill(who)
  company.wait(1)
  company.service.start()
  for (const who of [0, 1]) company.reload(who, { code })
  company.wait(6)
  assert.ok(company.room.held === null && company.frames().every(ran => ran > before), `${JSON.stringify(company.room.held)} ${company.frames()} after ${before}`)
  assert.deepEqual(company.robots.map(({ took }) => took.length), [1, 1])
})

test('a state is for the engine that has begun this game, and not for the one that still has the game before', () => {
  const company = new Company(2, { size: 1000 })
  company.begin()
  company.wait(200)
  const robot = company.robots[1]!, { client } = robot
  robot.isStopped = true // Its engine is busy with something else while all of it comes.
  back(company)
  for (let i = 0; i < 100; ++i) {
    client.step()
    company.wait(0.02)
  }
  assert.equal(client.setup!.game, 2)
  assert.equal(client.state(), null)
  assert.notEqual(client.take(1), null)
  assert.equal(client.state()!.frame, 3 * MINUTE)
})

test('whoever stays on his page while the relay ends is heard again behind it, also when those who come back need a state at once', () => {
  const company = new Company(3, { size: 1 << 20 })
  company.begin()
  company.wait(100)
  const { code } = company.room, stays = company.robots[1]!
  company.service.end()
  company.kill(0)
  company.kill(2)
  company.wait(3)
  company.service.start()
  company.wait(5)
  company.reload(0, { code })
  company.reload(2, { code })
  company.wait(20)
  const before = stays.delays.length
  company.wait(40) // The invented players say it when something that they order does not count.
  assert.ok(company.isSame() && stays.delays.length > before + 30)
})

test('a part of a state that comes once more after the page has taken it does not take the page out of the match', () => {
  const company = new Company(3, { size: 1 << 20 })
  company.begin()
  company.wait(70)
  const { code } = company.room, late: Uint8Array[] = []
  company.kill(1)
  company.wait(2)
  company.reload(1, { code })
  const { client } = company.robots[1]!, receive = client['receive'].bind(client), took = client.took.bind(client)
  client['receive'] = bytes => {
    late.push(bytes.slice())
    receive(bytes)
  }
  // The relay sends again what nobody has confirmed for a second, as when the page was busy, and then all of it is there twice.
  let takes = 0
  client.took = sum => {
    ++takes
    took(sum)
    for (const bytes of late.slice(-20)) receive(bytes)
  }
  company.wait(30)
  assert.equal(takes, 1)
  assert.deepEqual([client.closed, company.isSame()], [null, true])
  assert.ok(Math.max(...company.frames()) - Math.min(...company.frames()) < 60)
})

test('whoever is back first when the power of the relay goes in the first seconds of a game is heard before the last one is back', () => {
  const company = new Company(4)
  company.begin()
  company.wait(30)
  company.tell({ kind: 'back', game: 1, frame: company.room.back! })
  company.wait(5)
  const { code } = company.room
  company.service.end(3000)
  company.kill(1)
  company.kill(2)
  company.wait(0.5)
  company.service.start()
  company.reload(1, { code })
  company.wait(8)
  const first = company.robots[1]!, { closed } = company.host.progress
  company.reload(2, { code })
  Object.assign(company.robots[2]!['machine'], { load: 9000 })
  for (let times = 0; times < 16; ++times) {
    company.wait(0.5)
    if (first.client.progress.ran > 0) first.give(Uint8Array.of(7, times))
  }
  assert.ok(closed > 40 && first.client.progress.ran > 0, `${closed} frames, ${company.frames()}`)
  company.wait(20) // An invented player says it when an order of his is left out.
  assert.ok(company.isSame() && Math.min(...company.frames()) > 300)
})

test('a minute whose state was lost on its way has another one soon, and until then the button leads to the one before', () => {
  const company = new Company(4, { size: 1 << 20, kind: { up: new Narrow(4) } })
  company.begin()
  while (company.frames()[0]! < 7200 + 10) company.wait(0.1)
  const { code } = company.room
  company.service.end()
  for (const who of [0, 1, 2]) company.kill(who)
  company.wait(3)
  company.service.start()
  for (const who of [0, 1, 2]) company.reload(who, { code })
  const leads = new Set<number>()
  for (let times = 0; times < 50; ++times) {
    company.wait(1)
    if (company.host.room) leads.add(company.room.back!)
  }
  const [before, later = 0] = [...leads].filter(frame => frame >= 5400)
  assert.ok(before === 5400 && later > 7200 && later < 7200 + 30 * 30, [...leads].join())
  for (const robot of company.robots) robot.took.length = 0
  company.tell({ kind: 'back', game: 1, frame: later })
  company.wait(12)
  assert.ok(company.room.phase === 'playing' && company.robots.every(({ took }) => took[0]?.frame === later), `${company.room.phase}, ${company.frames()}`)
  company.wait(100)
  assert.ok(company.isSame() && company.room.back! > later)
})

test('a state that has come whole is still there when the relay ends right behind it', () => {
  const company = new Company(4, { size: 1 << 20 })
  company.begin()
  while (company.frames()[0]! < 3600 + 300) company.wait(0.1)
  const states = (): string[] => [...company.service.files.keys()].filter(name => name.includes('-')).map(name => name.split('-').at(-1)!)
  assert.deepEqual(states(), ['1800', '3600'])
  company.service.end()
  company.wait(3)
  company.service.start()
  assert.deepEqual(states(), ['1800', '3600'])
})

// So much was given that the next letters had to wait for the next frame, and none came any more: nobody was heard in the room again, whatever he pressed.
test('whoever gives many orders in a pause does not stop the room when the match ends in it, or while others still load', () => {
  const company = new Company(3, { size: 20_000 }), many = (who: number): void => { for (let i = 0; i < 40; ++i) company.robots[who]!.give(new Uint8Array(4000).fill(i)) }
  company.begin()
  company.wait(130)
  for (const { client } of company.robots) client.askPause(true)
  company.wait(2)
  assert.equal(company.room.held?.reason, 'pause')
  many(0)
  company.wait(5)
  company.tell({ kind: 'end', game: 1 })
  company.wait(2)
  for (const { client } of company.robots) client.ready()
  company.wait(1)
  assert.deepEqual(company.room.seats.slice(0, 3).map(({ isReady }) => isReady), [true, true, true])

  back(company)
  for (const { machine } of company.robots.slice(1) as unknown as { machine: { load: number } }[]) machine.load = 15_000
  company.wait(8)
  assert.equal(company.room.phase, 'loading')
  many(0)
  company.wait(20)
  assert.deepEqual([company.room.phase, company.room.seats.slice(0, 3).map(({ isLetGo }) => isLetGo)], ['playing', [false, false, false]])
  assert.ok(company.isSame() && company.frames().every(ran => ran > 100), `${company.frames()}`)
})

// His name stood in the room, nobody could sit down there, and the next match had an army of his that nobody led.
test('the place of somebody who was sent away is free behind a match that has gone on from before that', () => {
  const company = new Company(3, { size: 20_000, watch: 0 }), places = (): string[] => company.room.seats.slice(0, 3).map(({ kind, name, isOut }) => `${kind} ${name} ${isOut}`)
  company.begin()
  company.wait(130)
  company.tell({ kind: 'remove', id: company.room.seats[2]!.id, isForGood: false })
  company.wait(2)
  back(company)
  company.wait(25)
  assert.deepEqual([company.room.phase, places()], ['playing', ['player P0 false', 'player P1 false', 'player P2 true']])
  company.tell({ kind: 'end', game: company.room.game })
  company.wait(2)
  assert.deepEqual(places(), ['player P0 false', 'player P1 false', 'open  false'])
  company.reload(2)
  company.wait(2)
  assert.equal(company.robots[2]!.client.room!.me, 2)
})

// What the room keeps of itself was some seconds old then, and said that the match runs: nobody had it any more, and a new one could not begin.
test('a match that the host has ended does not run again when the relay begins anew in the same second', () => {
  const company = new Company(3, { size: 20_000 })
  company.begin(20)
  company.tell({ kind: 'leave', game: 1 }, 2)
  company.wait(0.3)
  company.tell({ kind: 'end', game: 1 })
  company.wait(0.3)
  company.service.end()
  company.wait(1)
  company.service.start()
  company.wait(10)
  assert.equal(company.room.phase, 'room')
  company.begin(10)
  assert.deepEqual([company.room.phase, company.room.game], ['playing', 2])
  assert.ok(company.frames().every(ran => ran > 100) && company.isSame(), `${company.frames()}`)
})

// It had the places of the match that had not begun: whoever had moved meanwhile led the army of somebody else, and a battle that was saved from it could not be opened.
test('the last match goes on with its own people at their places, also when another one could not begin since', () => {
  const company = new Company(3, { size: 20_000 }), machines = { areThere: true, canPlayBeside: false, freeFor: () => 'server', begin: () => false, sizeOf: () => 0 } as unknown as Machines, places = (): unknown[] => company.robots.map(({ client }) => client.room!.me)
  for (const { room } of company.service.relay!['rooms'].values()) Object.assign(room, { machines })
  company.begin()
  company.wait(130)
  company.tell({ kind: 'end', game: 1 })
  company.wait(1)
  company.tell({ kind: 'move', from: 1, to: 5 }, 1)
  company.tell({ kind: 'set', place: GAME, name: ANTI_MAPHACK, value: '1' })
  company.wait(1)
  company.begin()
  assert.deepEqual([company.room.phase, places()], ['room', [0, 5, 2]])
  back(company)
  company.wait(25)
  assert.deepEqual([company.room.phase, places()], ['playing', [0, 1, 2]])
  assert.ok(company.isSame())
})
