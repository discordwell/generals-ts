import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { type AIGroup, CommandList, Coord3D, G, type GameInfo, GameMessage, GameMessage_Type, MSG_HAND_BACK, Network, Player as PlayerOfGame, type Player, Relationship, orderFromBytes, orderToBytes, PhysicsBehavior, ScriptEngine, ScriptEngine_TFade, Squad } from '../src/engine/all.ts'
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

// Everybody sat before the loading screen for ever when the host had ended the match while it loads, or a map had stopped the engines of the others.
test('whoever still waits for the others when the match is over waits no longer, and can leave it', () => {
  for (const kind of ['over', 'closed'] as const) {
    let events: unknown[] = []
    const line = { slot: 0, take: () => null, due: () => 0, send() {}, leave() {}, events: () => events.splice(0), loaded() {} } as unknown as Line, network = new Network(line, { getConstSlot: () => ({ isHuman: () => true, isOccupied: () => false }) } as unknown as GameInfo, 0)
    network.loadProgressComplete()
    assert.equal(network.isProgressComplete(), false)
    events = [{ kind }]
    assert.equal(network.isProgressComplete(), true)
    G.TheCommandList!.appendMessage(new GameMessage(GameMessage_Type.MSG_CLEAR_GAME_DATA))
    network.update()
    assert.ok(network.isFrameDataReady() && !network.hasGame())
  }
})

// A friend who came in the middle of a mission and got a seat while the map still loaded, with which he would have watched, sat at the first frame for ever: the game that had come anew for his seat went to the one without it.
test('what comes anew over the line while the map still loads is for the game that begins next', () => {
  const taken: number[] = [], ran: number[] = []
  const line = { slot: 0, take: (frame: number) => { taken.push(frame); return [] }, due: () => 0, send() {}, leave() {}, events: () => [], loaded() {}, ran: (frame: number) => void ran.push(frame) } as unknown as Line
  const network = new Network(line, { getConstSlot: () => ({ isHuman: () => true, isOccupied: () => false }) } as unknown as GameInfo, 0)
  network.loadProgressComplete()
  let isItsGame = false
  network.isItsGame = () => isItsGame
  assert.equal(network.isProgressComplete(), true, 'it begins, so that it can be left')
  network.update()
  network.frameDone()
  assert.ok(network.isInGame() && !network.isFrameDataReady())
  assert.deepEqual([taken, ran], [[], []])
  isItsGame = true
  network.update()
  network.frameDone()
  assert.deepEqual([taken, ran], [[1], [1]])
})

test('an army that stands still hears no orders until its player is back, but he can give up', () => {
  const giveUp = new GameMessage(GameMessage_Type.MSG_SELF_DESTRUCT)
  giveUp.appendBooleanArgument(true)
  const order: FrameEntry = { slot: 1, bytes: orderToBytes(move(3))! }
  const frames: FrameEntry[][] = [[order, { slot: 1, change: 'stands' }, order], [order, { slot: 1, bytes: orderToBytes(giveUp)! }], [{ slot: 1, change: 'back' }, order]]
  const line = { slot: 0, take: (frame: number) => frames[frame - 1] ?? null, send() {}, events: () => [], loaded() {} } as unknown as Line
  const network = new Network(line, { getConstSlot: () => ({ isHuman: () => true }) } as unknown as GameInfo, 0)
  network.loadProgressComplete()
  const heard = frames.map(() => {
    network.update()
    const types: GameMessage_Type[] = []
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) types.push(msg.getType())
    G.TheCommandList = new CommandList()
    return types
  })
  const { MSG_DO_MOVETO, MSG_SELF_DESTRUCT } = GameMessage_Type
  assert.deepEqual(heard, [[MSG_DO_MOVETO], [MSG_SELF_DESTRUCT], [MSG_HAND_BACK, MSG_DO_MOVETO]])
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

test('the scripts of the computer players go on for whoever has been told a frame earlier that the game is won', () => {
  const { TheNetwork, TheSidesList, TheScriptActions, TheScriptConditions, TheRecorder } = G
  const runs = [{} as Network, null].map(network => {
    let count = 0
    Object.assign(G, { TheNetwork: network, TheSidesList: { getNumSides: () => 0 }, ThePlayerList: { updateTeamStates: () => void count++ }, TheScriptActions: null, TheScriptConditions: null, TheRecorder: null })
    const engine: ScriptEngine = Object.assign(Object.create(ScriptEngine.prototype), {
      m_firstUpdate: false, m_closeWindowTimer: 0, m_endGameTimer: 50, m_fade: ScriptEngine_TFade.FADE_NONE, m_numCounters: 1, m_counters: [], m_uiInteractions: [], evaluateAndProgressAllSequentialScripts() {},
    })
    engine.update()
    return count
  })
  Object.assign(G, { TheNetwork, TheSidesList, TheScriptActions, TheScriptConditions, TheRecorder })
  assert.deepEqual(runs, [1, 0])
})

test('a player who has one dollar or a power plant more than the others think is found by the next checksum', () => {
  const sumWith = (money: number, power: number): number | null => {
    let said: number | null = null
    const line = { slot: 0, take: () => [], send() {}, events: () => [], loaded() {}, ran: (_frame: number, sum: number | null) => void (said = sum) } as unknown as Line
    const players = [0, 1].map(i => ({ getMoney: () => ({ countMoney: () => 1000 + i * money }), getEnergy: () => ({ getProduction: () => 10 + i * power, getConsumption: () => 5 }) }))
    G.ThePlayerList = { getPlayerCount: () => players.length, getNthPlayer: (i: number) => players[i] } as unknown as typeof G.ThePlayerList
    const network = new Network(line, { getConstSlot: () => ({ isHuman: () => true }) } as unknown as GameInfo, 0)
    network.loadProgressComplete()
    network.update()
    network.keepCRC(0x12345678, [])
    network.frameDone()
    return said
  }
  const usual = sumWith(0, 0)
  assert.equal(typeof usual, 'number')
  assert.equal(sumWith(0, 0), usual)
  assert.notEqual(sumWith(1, 0), usual)
  assert.notEqual(sumWith(0, 1), usual)
})

test('whoever chooses the same units again and again has them once, and his orders cost no more each time', () => {
  const { TheGameLogic } = G
  let asked = 0
  G.TheGameLogic = { findObjectByID: (id: number) => (++asked, id === 99 ? null : { getID: () => id, isSelectable: () => true }) } as unknown as typeof G.TheGameLogic
  const player: Player = Object.assign(Object.create(PlayerOfGame.prototype), { m_currentSelection: null, m_squads: [new Squad()] })
  for (const id of [3, 1, 2, 99]) player.m_squads[0]!.addObjectID(id)
  const chosen = (): number[] => {
    const group: number[] = []
    player.getCurrentSelectionAsAIGroup({ add: (object: { getID(): number }) => void group.push(object.getID()) } as unknown as AIGroup)
    return group
  }
  player.addAIGroupToCurrentSelection({ getAllIDs: () => [5, 1] } as unknown as AIGroup)
  for (let times = 0; times < 2000; ++times) {
    player.processAddTeamGameMessage(0, null)
    chosen()
  }
  asked = 0
  // Where somebody stands twice a group has him where he stands last.
  assert.deepEqual([...new Set(chosen().reverse())].reverse(), [5, 3, 1, 2])
  assert.ok(asked <= 1100, `${asked} units were looked up`)
  G.TheGameLogic = TheGameLogic
})

test('what the game before has left with the neutral player is gone when a match over a network begins', () => {
  const { TheNetwork, TheRankInfoStore } = G
  Object.assign(G, { TheNetwork: {}, TheRankInfoStore: { getRankInfo: () => null } })
  const neutral = new PlayerOfGame(0), other = new PlayerOfGame(3)
  neutral.m_attackedBy[3] = 1
  neutral.setPlayerRelationship(other, Relationship.ENEMIES)
  neutral.m_mpStartIndex = 5
  try {
    neutral.init(null)
  } finally {
    Object.assign(G, { TheNetwork, TheRankInfoStore })
  }
  assert.equal(neutral.getAttackedBy(3), false)
  assert.deepEqual([...neutral.m_playerRelations.m_map], [[0, Relationship.ALLIES]])
  assert.equal(neutral.getEnemies(), 0)
  assert.equal(neutral.getMpStartIndex(), 0)
})
