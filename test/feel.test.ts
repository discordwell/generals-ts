import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, runRelay, World } from '../judge/lines.ts'
import { type Display, FilterTypes, FramePacer, G, type GlobalData, type View } from '../src/engine/all.ts'
import { Client } from '../src/net/client.ts'
import { Relay } from '../src/net/relay.ts'

G.TheTacticalView = { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => FilterTypes.FT_VIEW_DEFAULT } as unknown as View
G.TheDisplay = { isMoviePlaying: () => false } as unknown as Display
G.TheWritableGlobalData = { m_TiVOFastMode: false } as unknown as GlobalData

test('over a line an order costs hardly more than the way there and back, the game keeps its pace, and what moves takes even steps from picture to picture', () => {
  for (const [roundTrip, loss, uneven] of [[125, 0, 5], [125, 0.01, 10], [230, 0.01, 20]] as const) {
    const world = new World(1)
    const relay = new Relay(world.bytes)
    runRelay(world, relay)
    const pacer = new FramePacer()
    pacer.m_between = true
    let last = 0
    const orders: number[] = []
    const ways: number[] = []
    // As worker.ts and GameEngine do it.
    const run = (): void => {
      if (!client.setup) return
      for (let due = client.due(world.now, 100); due > 0; due--) {
        for (const _ of client.take(++last)!) ways.push(world.now - orders.shift()!)
        client.ran(last, null)
        pacer.m_ranSince++
      }
    }
    const client: Client = new Client({ connect: line(world, relay, { roundTrip, loss, jitter: uneven, sockets: 3 }), code: '', token: world.bytes(16), name: 'a', now: () => world.now, life: 1, onFrames: run })
    G.TheNetwork = { isInGame: () => true, getLastFrame: () => last, getTime: () => client.time(world.now) } as unknown as typeof G.TheNetwork
    const pass = (seconds: number): void => {
      for (let i = 0; i < seconds * 100; i++) {
        world.runTo(world.now + 10)
        client.step()
      }
    }
    pass(3)
    client.tell({ kind: 'start', isWithout: false })
    pass(2)
    client.loaded(100)
    pass(3)
    const [begun, first] = [world.now, last]
    const steps: number[] = []
    let before = 0
    for (let i = 0; i < 60 * 120; i++) {
      world.runTo(world.now + 1000 / 60)
      client.step()
      run()
      if (world.random() < 0.1) {
        orders.push(world.now)
        client.send(world.bytes(20))
      }
      pacer.update(1 / 60, 30)
      pacer.takeLogicFrames()
      const shown = last + (pacer['m_phase'] - 1) * pacer['m_ranFrames']
      if (i > 600) steps.push((shown - before) * 2)
      before = shown
    }
    const at = (list: number[], part: number): number => list.toSorted((a, b) => a - b)[Math.floor(list.length * part)]!
    const about = `${roundTrip} ms, ${loss * 100} % lost`
    assert.ok(at(ways, 0.5) < roundTrip + uneven, `${about}: ${at(ways, 0.5)} ms from order to frame`)
    const frames = (world.now - begun) * 30 / 1000
    assert.ok(Math.abs(last - first - frames) < 5, `${about}: ${last - first} frames in a time for ${frames}`)
    assert.ok(at(steps, 0.02) > 0.85 && at(steps, 0.98) < 1.15, `${about}: steps from ${at(steps, 0.02)} to ${at(steps, 0.98)}`)
  }
})

test('whoever has loaded his map and says so in each round, as long as the others are not there, is heard at once when the game goes on', () => {
  const world = new World(2), relay = new Relay(world.bytes)
  runRelay(world, relay)
  const client = new Client({ connect: line(world, relay, { roundTrip: 50, loss: 0, jitter: 0, sockets: 3 }), code: '', token: world.bytes(16), name: 'a', now: () => world.now, life: 1 })
  const pass = (seconds: number, inEach: () => void): void => {
    for (const until = world.now + seconds * 1000; world.now < until; inEach()) {
      world.runTo(world.now + 1)
      client.step()
    }
  }
  pass(1, () => {})
  client.tell({ kind: 'start', isWithout: false })
  pass(8, () => void (client.setup && client.loaded(100)))
  let frame = 0, orderAt = 0, cameAt = Infinity
  pass(3, () => {
    for (; client.due(world.now, 1) > 0; client.ran(frame, null)) if (client.take(++frame)!.length > 0) cameAt = Math.min(cameAt, world.now)
    if (orderAt === 0) client.send(new Uint8Array([1, 2, 3])), orderAt = world.now
  })
  assert.ok(cameAt - orderAt < 200, `an order needs ${cameAt - orderAt} ms`)
})
