import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { CommandList, Coord3D, G, type GameInfo, GameMessage, GameMessage_Type, Network, type Player, orderFromBytes, orderToBytes, PhysicsBehavior } from '../src/engine/all.ts'
import type { FrameEntry, Line } from '../src/net/line.ts'

const { TheCommandList, ThePlayerList, TheNameKeyGenerator } = G
beforeEach(() => {
  G.TheCommandList = new CommandList()
  G.TheNameKeyGenerator = { nameToKey: (name: string) => Number(name.at(-1)) } as typeof G.TheNameKeyGenerator
  const player = (slot: number): Player => ({ getPlayerIndex: () => slot + 2 }) as Player
  G.ThePlayerList = { findPlayerWithNameKey: player, getLocalPlayer: () => player(0) } as typeof G.ThePlayerList
})
afterEach(() => void Object.assign(G, { TheCommandList, ThePlayerList, TheNameKeyGenerator }))

function move(player: number): GameMessage {
  const msg = new GameMessage(GameMessage_Type.MSG_DO_MOVETO)
  msg.appendLocationArgument(new Coord3D(1, 2, 3))
  msg.friend_setPlayerIndex(player)
  return msg
}

test('an order that waits while a script stops the time does not go out again as an order of this player', () => {
  const sent: Uint8Array[] = []
  const frames: FrameEntry[][] = [[{ slot: 1, bytes: orderToBytes(move(3))! }], []]
  const line = { slot: 0, take: (frame: number) => frames[frame - 1] ?? null, send: (order: Uint8Array) => void sent.push(order), events: () => [], loaded() {} } as unknown as Line
  const network = new Network(line, { getConstSlot: () => ({ isHuman: () => true }) } as unknown as GameInfo, 0)
  network.loadProgressComplete()
  network.update()
  // The logic did not take the first frame's orders, and the player gives one of his own meanwhile.
  G.TheCommandList!.appendMessage(move(2))
  network.update()
  assert.equal(sent.length, 1)
  const waiting = G.TheCommandList!.getFirstMessage()
  assert.equal(waiting?.getPlayerIndex(), 3)
  assert.equal(waiting?.next(), null)
})

test('a mob whose new member is chosen with the others says so to all', () => {
  const msg = new GameMessage(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
  msg.appendBooleanArgument(false)
  for (const id of [7, 9]) {
    msg.appendBooleanArgument(false)
    msg.appendObjectIDArgument(id)
  }
  const heard = orderFromBytes(orderToBytes(msg)!)!
  assert.deepEqual(Array.from({ length: heard.getArgumentCount() }, (_, i) => heard.getArgument(i).objectID), [0, 0, 7, 0, 9])
})

test('a push by a train is the same for whoever has the unit on his screen and for whoever has not', () => {
  const { TheNetwork } = G
  G.TheNetwork = {} as Network
  const speeds = [true, false].map(isSeen => {
    const physics: PhysicsBehavior = Object.assign(Object.create(PhysicsBehavior.prototype), { m_vel: new Coord3D(3, 4, 0), m_velMag: 0 })
    physics.scrubVelocityZ(0)
    if (isSeen) physics.getVelocityMagnitude() // Drawable.calcPhysicsXformWheels
    physics.addVelocityTo(new Coord3D(3, 4, 0))
    return physics.getVelocityMagnitude()
  })
  G.TheNetwork = TheNetwork
  assert.deepEqual(speeds, [10, 10])
})
