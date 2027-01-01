import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { SLOTS, TOURNAMENT, USUAL_SLOTS, WATCHING } from '../src/net/protocol.ts'

const names = (company: Company, who = 0): string[] => company.robots[who]!.client.room!.seats.filter(({ kind }) => kind === 'player').map(({ name }) => name)

test('into a locked room nobody new comes, and whoever has a place there comes back to it', () => {
  const company = new Company(3)
  company.tell({ kind: 'lock', is: true })
  company.wait(1)
  assert.equal(company.room.isLocked, true)
  const late = company.come()
  assert.equal(late.client.closed, 'locked')
  company.reload(1)
  company.wait(2)
  assert.deepEqual([names(company), company.robots[1]!.client.room!.me], [['P0', 'P1', 'P2'], 1])
  company.robots.pop()
  company.begin()
  company.reload(2)
  company.wait(5)
  assert.ok(company.isSame() && company.robots[2]!.client.room!.me === 2)
  // Only its host can do that, and open it again.
  company.tell({ kind: 'lock', is: false }, 1)
  company.wait(1)
  assert.equal(company.room.isLocked, true)
  company.tell({ kind: 'lock', is: false })
  company.wait(1)
  assert.equal(company.come().client.closed, null)
})

test('whoever is sent away in the middle of a game is out, his army is led on, and for good means for good', () => {
  const company = new Company(4)
  company.begin()
  company.tell({ kind: 'remove', id: company.robots[0]!.client.room!.seats[2]!.id, isForGood: true })
  company.wait(3)
  const out = company.robots[2]!
  assert.equal(out.client.closed, 'removed')
  assert.deepEqual(company.robots[0]!.changes.map(({ slot, change }) => [slot, change]), [[2, 'computer']])
  assert.equal(company.room.held, null)
  // By the same browser he does not come back, nor by another one in his house, whatever he calls himself.
  company.reload(2)
  company.wait(2)
  assert.equal(out.client.closed, 'removed')
  assert.equal(company.come({ name: 'Somebody else', address: 'address 2' }).client.closed, 'removed')
  // A name says nothing: somebody else may have the same.
  assert.equal(company.come({ name: 'P2' }).client.closed, null)
  company.wait(5)
  assert.ok(company.room.phase === 'playing' && [0, 1, 3].every(who => company.frames()[who]! > 300))
})

test('in a tournament whoever is sent away has lost', () => {
  const company = new Company(3, { wait: TOURNAMENT })
  company.begin()
  company.tell({ kind: 'remove', id: company.robots[0]!.client.room!.seats[1]!.id, isForGood: false })
  company.wait(2)
  assert.deepEqual(company.robots[0]!.changes.map(({ slot, change }) => [slot, change]), [[1, 'lost']])
})

test('who is the host for somebody whose line is gone cannot send people away, until that one has been gone for two minutes', () => {
  const company = new Company(4, { wait: { each: 300, inAll: 900, then: 'computer' } })
  company.kill(0)
  company.wait(15)
  assert.equal(company.robots[1]!.client.room!.host, 1)
  for (const letter of [{ kind: 'remove', id: company.robots[1]!.client.room!.seats[2]!.id, isForGood: true }, { kind: 'lock', is: true }, { kind: 'renew' }] as const) company.tell(letter, 1)
  company.wait(2)
  const { isLocked, code, seats } = company.robots[1]!.client.room!
  assert.deepEqual([isLocked, seats[2]!.kind], [false, 'player'])
  company.reload(0, { code })
  company.wait(2)
  assert.equal(company.room.host, 0)
  company.kill(0)
  company.wait(130)
  company.tell({ kind: 'remove', id: company.robots[1]!.client.room!.seats[2]!.id, isForGood: true }, 1)
  company.wait(2)
  assert.equal(company.robots[2]!.client.closed, 'removed')
})

test('with a new link the old one is dead, but not for those who have a place, also when they are gone at that moment', () => {
  const company = new Company(4)
  const { code: old } = company.room
  company.begin()
  company.kill(3)
  company.wait(1)
  company.tell({ kind: 'renew' })
  company.wait(1)
  const { code } = company.room
  assert.notEqual(code, old)
  assert.deepEqual(company.robots.slice(0, 3).map(({ client }) => client.room!.code), [code, code, code])
  assert.equal(company.come({ code: old }).client.closed, 'no room')
  assert.ok(company.come({ code }).client.room!.me >= SLOTS)
  company.reload(3, { code: old })
  company.wait(5)
  assert.deepEqual([company.robots[3]!.client.room!.code, company.robots[3]!.client.room!.me], [code, 3])
  // It is so too when the program of the relay has ended.
  company.kill(3)
  company.service.end()
  company.wait(1)
  company.service.start()
  company.wait(4)
  company.reload(3, { code: old })
  company.wait(5)
  assert.deepEqual(company.robots.slice(0, 4).map(({ client }) => [client.closed, client.room!.code]), [[null, code], [null, code], [null, code], [null, code]])
  assert.equal(company.come({ code: old }).client.closed, 'no room')
  assert.equal(company.service.rooms.length, 1)
})

test('whoever says a thousand lines in a minute is slowed down, he alone, and his orders are not', () => {
  const company = new Company(3)
  company.begin()
  const [, loud, quiet] = company.robots
  const heard = (from: string): number => company.robots[0]!.events.filter(event => event.includes('"chat"') && event.includes(`"name":"${from}"`)).length
  for (let i = 0; i < 60; ++i) {
    for (let line = 0; line < 17; ++line) loud!.client.chat(`line ${i} ${line}`, null)
    if (i % 10 === 0) quiet!.client.chat('hello', null)
    company.wait(1)
  }
  assert.equal(heard('P2'), 6)
  assert.ok(heard('P1') > 20 && heard('P1') < 40, `${heard('P1')}`)
  const delays = loud!.delays.slice(-20)
  assert.ok(delays.length > 10 && Math.max(...delays) < 200, `${delays}`)
  assert.ok(company.isSame() && company.robots.every(({ held }) => held === 0))
})

test('whoever changes his army all the time keeps nobody else from being ready', () => {
  const company = new Company(4)
  const { changes } = company.room
  for (const who of [1, 2]) company.robots[who]!.client.ready()
  for (let i = 0; i < 60; ++i) {
    for (let side = 0; side < 20; ++side) company.tell({ kind: 'set', place: 3, name: 'side', value: String(side) }, 3)
    company.wait(1)
  }
  assert.deepEqual([company.room.changes, company.room.seats.slice(0, 4).map(({ isReady }) => isReady)], [changes, [false, true, true, false]])
  company.tell({ kind: 'remove', id: company.robots[0]!.client.room!.seats[3]!.id, isForGood: true })
  company.wait(1)
  company.robots.pop()
  company.begin()
  assert.equal(company.room.phase, 'playing')
})

test('somebody hears nothing of one whom he has muted, wherever that one sits and whatever his name is, or of anybody', () => {
  const company = new Company(3)
  const heard = (): string[] => company.robots[0]!.events.flatMap(event => /"text":"(\w+)"/.exec(event)?.[1] ?? [])
  const quiet = company.room.seats[1]!.id
  company.tell({ kind: 'mute', id: quiet, is: true })
  company.wait(1)
  assert.deepEqual(company.host.muted.ids, [quiet])
  company.tell({ kind: 'move', from: 1, to: 6 }, 1)
  company.tell({ kind: 'rename', name: 'P2' }, 1)
  company.wait(1)
  company.robots[1]!.client.chat('one', null)
  company.robots[2]!.client.chat('two', null)
  company.wait(1)
  assert.deepEqual([heard(), company.host.muted.ids], [['two'], [quiet]])
  assert.ok(company.robots[2]!.events.some(event => event.includes('one')), 'the others hear him')
  // It is so too when the relay or his own page has begun anew.
  company.wait(3)
  company.service.end()
  company.service.start()
  company.wait(4)
  const { code } = company.room
  company.kill(0)
  company.reload(0, { code })
  company.wait(2)
  assert.deepEqual(company.host.muted, { kind: 'muted', isAll: false, ids: [quiet] })
  company.tell({ kind: 'mute', id: 0, is: true })
  company.wait(1)
  company.robots[2]!.client.chat('three', null)
  company.host.chat('mine', null)
  company.wait(1)
  assert.deepEqual(heard(), ['two', 'mine'])
})

test('whoever only watches can see the game later than the host has said, and never sooner', () => {
  const company = new Company(2, { size: 1 << 20, watch: 60 })
  company.begin()
  company.wait(300)
  const { client } = company.come()
  for (const [seconds, late] of [[0, 60], [120, 120], [30, 60]] as const) {
    company.wait(10)
    client.lookOn(seconds)
    company.wait(30)
    const behind = (company.frames()[0]! - client.progress.ran) / 30
    assert.ok(client.room!.me >= SLOTS && Math.abs(behind - late) < 2, `${behind} s for ${seconds}`)
  }
  assert.ok(company.isSame())
})

test('whoever has lost sees the rest so much later, and nobody waits for him', () => {
  for (const size of [0, 1 << 20]) {
    const company = new Company(3, { size, machine: { frame: 1 } })
    company.begin()
    company.wait(300)
    const [, one] = company.robots
    one!.client.lookOn(60)
    for (let i = 0; i < 90; ++i) {
      company.wait(1)
      assert.ok(one!.states.length - 1 <= company.frames()[0]! - 1795, `${one!.states.length} of ${company.frames()}`)
    }
    assert.ok(one!.client.progress.ran > company.frames()[0]! - 1830, `${company.frames()}`)
    assert.equal(one!.took.length, size > 0 ? 1 : 0)
    assert.ok(company.isSame() && company.robots[0]!.held === 0 && company.room.seats[1]!.isOut)
    // He sees the end as late, and plays the next game like all others.
    for (const who of [0, 2]) company.robots[who]!.client.leave()
    company.wait(70)
    assert.ok(company.isSame() && one!.events.some(event => event.includes('"over"')))
    company.begin()
    assert.ok(company.frames().every(ran => ran > 30) && Math.max(...company.frames()) - Math.min(...company.frames()) < 10, `${company.frames()}`)
  }
})

test('whoever gives orders as large and as many as he can does not fill the line of a host with many guests, and only his own orders wait', () => {
  const company = new Company(24, { machine: { picture: 33 } })
  company.begin(8)
  const traffic = { up: 0, down: 0 }
  company.come({ kind: { traffic } })
  company.wait(5)
  const before = traffic.down
  for (let i = 0; i < 200; ++i) {
    for (let count = 0; count < 4; ++count) company.robots[1]!.give(company.world.bytes(4000))
    company.wait(0.1)
  }
  const all = (traffic.down - before) / 20 * 25 * 8 / 1e6
  assert.ok(all < 6, `${all} Mbit a second`)
  const delays = company.robots.slice(2, 24).flatMap(({ delays }) => delays.slice(-5))
  assert.ok(delays.length > 50 && Math.max(...delays) < 300, `${delays}`)
})

test('a room is there for ten minutes when whoever has made it is gone without a word, and when he comes back a place is free for him, however many have come meanwhile', () => {
  const company = new Company(1)
  const { code } = company.room
  company.kill(0)
  company.wait(300)
  company.reload(0, { code })
  company.wait(2)
  assert.equal(company.robots[0]!.client.closed, null)
  for (let i = 1; i < 4; ++i) company.come({ code })
  company.kill(0)
  company.wait(90)
  while (company.robots.at(-1)!.client.closed === null) company.come({ code })
  assert.equal(company.robots.at(-1)!.client.closed, 'full')
  assert.equal(company.robots.length, 1 + USUAL_SLOTS + WATCHING) // He himself, all who have got in, and the one who has not.
  company.reload(0, { code })
  company.wait(2)
  assert.deepEqual([company.robots[0]!.client.closed, company.robots[1]!.client.room!.host], [null, company.room.me])
  // Whoever goes by the button leaves nothing behind when he was the last.
  const alone = new Company(1), link = alone.room.code
  alone.tell({ kind: 'bye' })
  alone.wait(2)
  assert.equal(alone.come({ code: link }).client.closed, 'no room')
})

test('the host ends a match for all, and can let it go on all the same', () => {
  const company = new Company(3, { size: 1 << 20 })
  company.begin()
  company.wait(200)
  company.tell({ kind: 'end', game: 1 }, 1)
  company.wait(2)
  assert.equal(company.room.phase, 'playing', 'nobody else can')
  company.tell({ kind: 'end', game: 1 })
  company.wait(3)
  assert.equal(company.room.phase, 'room')
  assert.ok(company.robots.every(({ events }) => events.some(event => event.includes('"over"'))) && company.isSame())
  company.tell({ kind: 'back', game: 1, frame: company.room.back! })
  company.wait(15)
  assert.ok(company.room.phase === 'playing' && company.isSame() && company.frames().every(ran => ran > company.host.setup!.back!))
})

test('whoever is made the host has all that the host has, and each of the two stands in for the other', () => {
  const company = new Company(4)
  const second = company.room.seats[2]!.id
  company.tell({ kind: 'host', id: second }, 1)
  company.wait(1)
  assert.equal(company.room.host, 0)
  company.tell({ kind: 'host', id: second })
  company.wait(1)
  assert.equal(company.room.host, 2)
  company.tell({ kind: 'lock', is: true }, 2)
  company.tell({ kind: 'remove', id: company.room.seats[0]!.id, isForGood: true }, 2)
  company.wait(1)
  assert.deepEqual([company.room.isLocked, company.host.closed], [true, null], 'he cannot send him away whose room it is')
  company.kill(2)
  company.wait(15)
  assert.equal(company.room.host, 0)
  company.tell({ kind: 'lock', is: false })
  company.wait(1)
  assert.equal(company.room.isLocked, false)
})

test('among more than eight the host alone has a pause, twice and no longer than three minutes', () => {
  const company = new Company(10, { machine: { picture: 33 } })
  company.begin(8)
  const isPaused = (): boolean => company.room.held?.reason === 'pause'
  company.tell({ kind: 'pause', is: true }, 3)
  company.wait(2)
  assert.equal(isPaused(), false)
  company.tell({ kind: 'pause', is: true })
  company.wait(2)
  assert.ok(isPaused() && company.room.held!.left > 175_000 && company.room.held!.left <= 180_000)
  company.wait(100)
  company.tell({ kind: 'pause', is: false })
  company.wait(2)
  assert.equal(isPaused(), false)
  company.tell({ kind: 'pause', is: true })
  company.wait(170)
  assert.equal(isPaused(), true)
  company.wait(15)
  assert.equal(isPaused(), false)
  company.tell({ kind: 'pause', is: true })
  company.wait(2)
  assert.equal(isPaused(), false)
  assert.ok(company.isSame())
})

test('from five players on nobody stands for more than two seconds, however many others are in trouble straight behind each other', () => {
  for (const troubles of [2, 3, 4]) {
    const company = new Company(8)
    company.begin(15)
    const { world } = company
    for (let i = 0; i < troubles; ++i) world.at(world.now + 1600 * i, () => i % 2 === 0 ? company.kill(7 - i) : company.reload(7 - i))
    let frame = company.frames()[0]!, since = world.now, longest = 0
    for (const end = world.now + 20_000; world.now < end;) {
      company.wait(0.02)
      const ran = company.frames()[0]!
      if (ran !== frame) since = world.now
      frame = ran
      longest = Math.max(longest, world.now - since)
    }
    assert.ok(longest > 1000 && longest < 2000, `${troubles} in trouble: ${longest} ms`)
    assert.ok(company.room.seats.slice(0, 4).every(({ isLetGo }) => !isLetGo))
  }
})
