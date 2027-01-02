// Several people lead one army: docs/together.md. The engine's part without a map, and the room's with invented engines.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { Company } from '../judge/company.ts'
import {
  CommandList, Coord3D, Crew, G, type GameInfo, GameMessage, GameMessage_Type, MessageStream, MSG_CAMERA_FINISHED, MSG_POPUP_READ, MSG_POPUP_VOTE, Network, type Object as Thing, type ObjectID, orderFromBytes, orderToBytes, type Player, crewOf, type ScriptAction, ScriptAction_ScriptActionType, Squad, startCrewGame, withHandOf,
} from '../src/engine/all.ts'
import type { FrameEntry, Line } from '../src/net/line.ts'
import { CREW, GAME, PARTS, SLOTS } from '../src/net/protocol.ts'

const before = { ...G }
let army: Player, sent: Uint8Array[], closed: number
beforeEach(() => {
  army = { m_currentSelection: new Squad(), m_squads: Array.from({ length: 10 }, () => new Squad()), getPlayerIndex: () => 2 } as unknown as Player
  sent = []
  closed = 0
  Object.assign(G, {
    TheCommandList: new CommandList(), ThePlayerList: { getLocalPlayer: () => army, getNthPlayer: () => army, findPlayerWithNameKey: () => null }, TheSidesList: { getNumSides: () => 0 }, TheInGameUI: { clearPopupMessageData: () => void closed++, placedIsBack() {} },
    TheAudio: { getMusicTrackName: () => '' }, TheTacticalView: { isCameraMovementFinished: () => true, isTimeFrozen: () => false },
  })
})
afterEach(() => void Object.assign(G, { TheCommandList: before.TheCommandList, ThePlayerList: before.ThePlayerList, TheSidesList: before.TheSidesList, TheInGameUI: before.TheInGameUI, TheAudio: before.TheAudio, TheTacticalView: before.TheTacticalView, TheNetwork: null, TheCrew: null }))

const message = (type: GameMessage_Type, ...numbers: number[]): GameMessage => {
  const msg = new GameMessage(type)
  for (const number of numbers) msg.appendIntegerArgument(number)
  return msg
}
/** A page in this seat, with frames that are there already. */
function begin(seat: number, frames: FrameEntry[][], seats = 2, sat: number[] = []): Network {
  const line = { slot: seat, take: (frame: number) => frames[frame - 1] ?? null, send: (...orders: Uint8Array[]) => void sent.push(...orders), events: () => [], loaded() {}, ran() {} } as unknown as Line
  G.TheCrew = new Crew(seat, sat)
  const network = (G.TheNetwork = new Network(line, { getConstSlot: (slot: number) => ({ isHuman: () => slot < seats, isOccupied: () => slot < seats, getName: () => `${slot}` }) } as unknown as GameInfo, seat))
  network.loadProgressComplete()
  return network
}
const ordersOf = (): GameMessage[] => {
  const all: GameMessage[] = []
  for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) all.push(msg)
  return all
}
const words = (bytes: Uint8Array): [GameMessage_Type, number[]] => {
  const msg = orderFromBytes(bytes)!
  return [msg.getType(), Array.from({ length: msg.getArgumentCount() }, (_, at) => msg.getArgument(at).integer)]
}
const camera = { getActionType: () => ScriptAction_ScriptActionType.MOVE_CAMERA_TO } as unknown as ScriptAction
const popup = { getActionType: () => ScriptAction_ScriptActionType.INGAME_POPUP_MESSAGE, getParameter: () => ({ getInt: () => 1 }) } as unknown as ScriptAction

test('orders of all seats go to the one army, each with its seat, and nobody gives up for all', () => {
  const move = new GameMessage(GameMessage_Type.MSG_DO_MOVETO), giveUp = new GameMessage(GameMessage_Type.MSG_SELF_DESTRUCT)
  move.appendLocationArgument(new Coord3D(1, 2, 3))
  giveUp.appendBooleanArgument(true)
  const order = orderToBytes(move)!
  const network = begin(0, [[{ slot: 0, bytes: order }, { slot: 1, bytes: order }, { slot: 1, bytes: orderToBytes(giveUp)! }], [{ slot: 1, change: 'stands' }, { slot: 1, bytes: order }], [{ slot: 1, change: 'back' }, { slot: 1, bytes: order }], [{ slot: 3, change: 'back' }, { slot: 3, bytes: order }], [{ slot: 1, change: 'computer' }, { slot: 0, bytes: order }], [{ slot: 1, change: 'back' }, { slot: 1, bytes: order }]])
  const seats = [1, 2, 3, 4].map(() => {
    network.update()
    const all = ordersOf().map(msg => [msg.getPlayerIndex(), msg.m_seat])
    G.TheCommandList = new CommandList()
    return all
  })
  assert.deepEqual(seats, [[[2, 0], [2, 1]], [], [[2, 1]], [[2, 3]]], 'who is gone gives no orders and takes nothing with him, and who comes late has a seat')
  assert.deepEqual(network.seatsHere(), [0, 1, 3])
  // A battle goes on on another day, and he does not come. No computer takes the army that the others lead, and nobody waits for him to read a window.
  network.update()
  assert.deepEqual(ordersOf().map(msg => [msg.getType(), msg.m_seat]), [[GameMessage_Type.MSG_DO_MOVETO, 0]])
  assert.deepEqual(network.seatsHere(), [0, 3])
  G.TheCommandList = new CommandList()
  network.update()
  assert.deepEqual([ordersOf().length, network.seatsHere()], [1, [0, 1, 3]])
})

test('each has his own choice and his own groups, and what has gone goes from all hands', () => {
  begin(1, [])
  const crew = G.TheCrew!, order = (seat: number): GameMessage => Object.assign(message(GameMessage_Type.MSG_DO_STOP), { m_seat: seat })
  const choose = (seat: number, ...ids: number[]): void => withHandOf(order(seat), () => {
    army.m_currentSelection!.m_objectIDs = ids as ObjectID[]
    army.m_squads[3]!.m_objectIDs = ids.slice(0, 1) as ObjectID[]
  })
  choose(0, 10, 11)
  choose(1, 20, 21)
  choose(2, 11, 30)
  assert.deepEqual([0, 1, 2].map(seat => crew.chosenBy(seat)), [[10, 11], [20, 21], [11, 30]])
  assert.deepEqual(crew.squadsHere(army)[3]!.m_objectIDs, [20], 'the keys of the one who sits here call his own groups')
  crew.withEach(army, () => army.m_currentSelection!.removeObject({ getID: () => 11 } as Thing))
  assert.deepEqual([0, 1, 2].map(seat => crew.chosenBy(seat)), [[10], [20, 21], [30]])
  assert.ok(crew.isChosen(30 as ObjectID) && !crew.isChosen(11 as ObjectID))
  assert.deepEqual(army.m_currentSelection!.m_objectIDs, [10], 'between two orders the army has the hand of the first one')
  assert.throws(() => withHandOf(order(2), () => { throw new Error('an order that breaks off') }))
  assert.deepEqual(army.m_currentSelection!.m_objectIDs, [10])
})

test('with an army each an order goes to the army of whoever gives it, and a third one leads one of them with another hand', () => {
  const second = { ...army, m_currentSelection: new Squad(), getPlayerIndex: () => 7 } as unknown as Player, move = new GameMessage(GameMessage_Type.MSG_DO_MOVETO)
  move.appendLocationArgument(new Coord3D(1, 2, 3))
  const order = orderToBytes(move)!
  Object.assign(G, { TheScriptEngine: { m_party: { members: [army, second] } } })
  const network = begin(1, [[0, 1, 3].map(slot => ({ slot, bytes: order })), [{ slot: 0, change: 'lost' }, { slot: 1, change: 'lost' }]], 4, [0, 1, 3]), crew = G.TheCrew!
  network.update()
  assert.deepEqual(ordersOf().map(msg => [msg.getPlayerIndex(), crew.handIn(msg.m_seat)]), [[2, 0], [7, 0], [2, 1]])
  // Who comes in the middle gets from the engine whom the third one has chosen, by his army and his place in it.
  crew.takeHand(0, 1, [31 as ObjectID], [])
  assert.deepEqual([0, 1, 3].map(seat => [...crew.chosenBy(seat)]), [[], [], [31]])
  assert.deepEqual([2, 3, 4].map(seat => crew.armyAmong(2, seat)), [0, 0, 0], 'seat 2 was empty when they began')
  G.TheCommandList = new CommandList()
  network.update()
  assert.deepEqual(ordersOf().map(msg => [msg.getType(), msg.getPlayerIndex()]), [[GameMessage_Type.MSG_SELF_DESTRUCT, 7]], 'the third one leads the first army on, and the second one has nobody and goes to the others')
  G.TheScriptEngine = null
})

test('whoever takes the seat of somebody who has left for good leads the army that has got his, with a hand of his own, and so does the page', () => {
  const second = { ...army, m_currentSelection: new Squad(), m_squads: Array.from({ length: 10 }, () => new Squad()), getPlayerIndex: () => 7 } as unknown as Player, players = [army, second], seen: string[] = []
  let local = second
  Object.assign(G, {
    TheScriptEngine: { m_party: { members: players } }, TheGameLogic: { getFrame: () => 1 }, TheControlBar: { setControlBarSchemeByPlayer: (player: Player) => void seen.push(`bar of ${player.getPlayerIndex()}`) },
    ThePlayerList: { getLocalPlayer: () => local, getNthPlayer: (at: number) => players.find(it => it.getPlayerIndex() === at), setLocalPlayer: (player: Player) => void (local = player) },
  })
  Object.assign(G.TheInGameUI!, { deselectAllDrawables: () => void seen.push('nobody chosen') })
  Object.assign(army, { findNaturalCommandCenter: () => ({ getPosition: () => new Coord3D() }) })
  Object.assign(G.TheTacticalView!, { lookAt: () => void seen.push('looks home'), setAngleAndPitchToDefault() {}, setZoomToDefault() {} })
  const move = new GameMessage(GameMessage_Type.MSG_DO_MOVETO)
  move.appendLocationArgument(new Coord3D(1, 2, 3))
  const order = orderToBytes(move)!, network = begin(1, [[{ slot: 2, bytes: order }], [{ slot: 1, change: 'left' }], [{ slot: 1, change: 'back' }, { slot: 1, bytes: order }, { slot: 0, bytes: order }]], 3, [0, 1]), crew = G.TheCrew!
  const next = (): number[][] => {
    G.TheCommandList = new CommandList()
    network.update()
    return ordersOf().map(msg => [msg.getType(), msg.getPlayerIndex(), crew.handIn(msg.m_seat)])
  }
  next()
  assert.deepEqual(next(), [[GameMessage_Type.MSG_SELF_DESTRUCT, 7, 0]])
  assert.equal(crew.armyOf(1), 1)
  second.m_isPlayerDead = true // As the engine does in that frame.
  const [his, mine] = next()
  assert.deepEqual([his!.slice(0, 2), mine], [[GameMessage_Type.MSG_DO_MOVETO, 2], [GameMessage_Type.MSG_DO_MOVETO, 2, 0]])
  assert.ok(his![2]! > 0, 'and not with the hand of the first one')
  assert.equal(local, army)
  assert.deepEqual(seen, ['nobody chosen', 'bar of 2', 'looks home'], 'once')
  assert.deepEqual([crew.isAlone(1), crew.isAlone(0), crew.armyAmong(2, 1)], [false, false, 1])
  Object.assign(G, { TheScriptEngine: null, TheGameLogic: before.TheGameLogic, TheControlBar: before.TheControlBar })
})

test('a way of the camera is over when the first page says so, and a late word does not end the next one', () => {
  const network = begin(0, [[{ slot: 1, bytes: new Uint8Array() }], [], []].map(() => []))
  const crew = G.TheCrew!
  crew.act(camera)
  assert.equal(crew.isCameraMovementFinished(), false)
  network.update()
  network.update()
  assert.deepEqual(sent.map(words), [[MSG_CAMERA_FINISHED, [1, 0]]], 'this page says it once')
  crew.hear(message(MSG_CAMERA_FINISHED, 1, 0))
  assert.equal(crew.isCameraMovementFinished(), true)
  crew.act(camera)
  crew.hear(message(MSG_CAMERA_FINISHED, 1, 0)) // That of a slower page
  assert.equal(crew.isCameraMovementFinished(), false)
  crew.hear(message(MSG_CAMERA_FINISHED, 2, 0))
  assert.equal(crew.isCameraMovementFinished(), true)
})

test('a window that stops the time stands until all have read it, or the host has', () => {
  for (const isHost of [false, true]) {
    sent = []
    const network = begin(0, [[], []]), crew = G.TheCrew!
    network.update()
    sent = []
    crew.act(popup)
    assert.equal(crew.isTimeFrozen(), true)
    crew.isHost = () => isHost
    crew.readPopup()
    assert.deepEqual(sent.map(words), [[MSG_POPUP_VOTE, [1, isHost ? 1 : 0]]])
    crew.hear(Object.assign(message(MSG_POPUP_VOTE, 1, isHost ? 1 : 0), { m_seat: 0 }))
    if (!isHost) {
      assert.equal(sent.length, 1, 'the other one still reads')
      crew.hear(Object.assign(message(MSG_POPUP_VOTE, 1, 0), { m_seat: 1 }))
    }
    assert.deepEqual(words(sent[1]!), [MSG_POPUP_READ, [1]])
    assert.equal(crew.isTimeFrozen(), true, 'until the word of it is in a frame')
    crew.hear(message(MSG_POPUP_READ, 1))
    assert.equal(crew.isTimeFrozen(), false)
  }
  assert.equal(closed, 2)
})

test('nobody waits for whoever goes before he has read a window, and whoever comes while it stands gets it too', () => {
  const network = begin(0, [[], [], [{ slot: 1, change: 'stands' }], []]), crew = G.TheCrew!
  network.update()
  crew.act(popup)
  crew.hear(Object.assign(message(MSG_POPUP_VOTE, 1, 0), { m_seat: 0 }))
  const read = (): unknown[] => sent.map(words).filter(([type]) => type === MSG_POPUP_READ)
  network.update()
  assert.deepEqual(read(), [], 'the other one still reads')
  network.update()
  network.update()
  assert.deepEqual(read(), [[MSG_POPUP_READ, [1]]])
  // A page that comes from the state of another one while the third window stands
  begin(1, [])
  const late = G.TheCrew!
  assert.equal(late.comesInto(5, 3, 3), false, 'it has to open it')
  late.act(popup)
  assert.equal(late.popupNow(), 3)
  sent = []
  late.readPopup()
  assert.deepEqual(sent.map(words), [[MSG_POPUP_VOTE, [3, 0]]])
  // Its own state has differed, and it takes that of the others. The window stands there already, or has been read since.
  assert.equal(late.comesInto(5, 3, 3), true)
  assert.equal(late.popupNow(), 3)
  assert.equal(late.comesInto(5, 3, 0), true)
  assert.equal(late.isTimeFrozen(), false)
  assert.equal(closed, 1)
})

test('whoever comes in the middle looks at somebody of his from the usual height, and not as the opening of the mission has left the camera', () => {
  begin(1, [])
  const unit = (x: number, isSelectable: boolean, box: unknown = null): Thing => ({ getPosition: () => new Coord3D(x, 0, 0), isSelectable: () => isSelectable, getContainedBy: () => box }) as unknown as Thing
  const view = { at: 0, isUsual: false, isNear: true, lookAt(pos: Coord3D) { this.at = pos.x }, setAngleAndPitchToDefault() { this.isUsual = true }, setZoomToDefault() { this.isNear = false } }
  let units: Thing[] = []
  Object.assign(army, { findNaturalCommandCenter: () => null, iterateObjects: (each: (it: Thing) => void) => units.forEach(it => void each(it)) })
  G.TheTacticalView = view as unknown as NonNullable<typeof G.TheTacticalView>
  units = [unit(9000, false), unit(9001, true, {}), unit(5, true), unit(6, true)]
  G.TheCrew!.lookHome()
  assert.deepEqual([view.at, view.isUsual, view.isNear], [5, true, false])
  units = [unit(9000, false)]
  G.TheCrew!.lookHome()
  assert.equal(view.at, 9000, 'there is nobody else')
})

test('the time stands for a way of the camera until the line says that it is over, however slowly this page draws it', () => {
  begin(0, [])
  const crew = G.TheCrew!, freeze = { getActionType: () => ScriptAction_ScriptActionType.CAMERA_MOD_FREEZE_TIME } as unknown as ScriptAction
  crew.hear(message(MSG_CAMERA_FINISHED, 0, 0))
  crew.act(camera)
  assert.equal(crew.isTimeFrozen(), false)
  crew.act(freeze)
  assert.equal(crew.isTimeFrozen(), true)
  crew.hear(message(MSG_CAMERA_FINISHED, 0, 0))
  assert.equal(crew.isTimeFrozen(), true, 'that was the way before')
  crew.hear(message(MSG_CAMERA_FINISHED, 1, 0))
  assert.equal(crew.isTimeFrozen(), false)
  crew.act(camera)
  assert.equal(crew.isTimeFrozen(), false, 'the next way does not stop it by itself')
})

test('in any other game nobody can say what only a crew can', () => {
  begin(0, [])
  const bytes = orderToBytes(message(MSG_CAMERA_FINISHED, 1, 0))!
  assert.ok(orderFromBytes(bytes))
  G.TheCrew = null
  assert.equal(orderFromBytes(bytes), null)
  assert.equal(orderToBytes(message(MSG_CAMERA_FINISHED, 1, 0)), null)
})

test('a mission of several begins with the chances that it has for one alone, and not with those of the room', () => {
  const { TheGameLogic, TheCampaignManager, TheScriptEngine, TheDisplay, TheWritableGlobalData, TheMessageStream, TheCommandList } = before, seats = [0, 1], nothing = (): void => {}
  const manager = { setCampaign: nothing, setCampaignAndMission: nothing, setGameDifficulty: nothing, setRankPoints: nothing, getRankPoints: () => 0, getCurrentMap: () => 'field.map', getCurrentMission: () => ({}), getCurrentCampaign: () => ({ isChallengeCampaign: () => false }) }
  Object.assign(G, {
    TheGameLogic: { isInGame: () => false }, TheCampaignManager: manager, TheScriptEngine: { setGlobalDifficulty: nothing }, TheDisplay: { isMoviePlaying: () => false }, TheWritableGlobalData: {}, TheMessageStream: new MessageStream(), TheCommandList: new CommandList(),
  })
  const game = { seed: 77, setSeed(seed: number) { this.seed = seed }, getConstSlot: (slot: number) => ({ isHuman: () => seats.includes(slot), isOccupied: () => seats.includes(slot), getName: () => '', getColor: () => 0 }), getSlot: () => ({ setIP: nothing }), setLocalIP: nothing, startGame: nothing }
  startCrewGame(game as unknown as GameInfo, 0, { send: nothing } as unknown as Line, { campaign: 'x', mission: 'y', difficulty: 1, rankPoints: 0, armies: 1, side: -1 })
  assert.equal(game.seed, 0)
  Object.assign(G, { TheGameLogic, TheCampaignManager, TheScriptEngine, TheDisplay, TheWritableGlobalData, TheMessageStream, TheCommandList })
})

test('the room: the mission, who does what, a mouse, and a friend who comes in the middle', () => {
  const room = new Company(2, { size: 2000, watch: 0 })
  for (const slot of [4, 5, 6, 7]) room.tell({ kind: 'slot', slot, becomes: 'closed' })
  room.tell({ kind: 'set', place: GAME, name: CREW, value: 'usa mission02 2 0' })
  room.tell({ kind: 'wait', wait: { each: 2, inAll: 30, then: 'stands' } })
  room.wait(1)
  assert.deepEqual(crewOf(room.room), { campaign: 'usa', mission: 'mission02', difficulty: 2, rankPoints: 0, armies: 1, side: -1 })
  room.begin(8)
  const [host, guest] = room.robots.map(({ client }) => client) as [(typeof room.robots)[0]['client'], (typeof room.robots)[0]['client']]
  // Also while they play, and nobody has to be ready again for it.
  room.tell({ kind: 'set', place: 0, name: PARTS, value: 'Army|Base' })
  room.tell({ kind: 'points', bytes: Uint8Array.of(1, 2, 3, 4) }, 1)
  room.wait(1)
  assert.equal(guest.room!.seats[0]!.values.get(PARTS), 'Army|Base')
  assert.deepEqual(host.pointers.get(1), { bytes: Uint8Array.of(1, 2, 3, 4), isNew: true })
  assert.equal(guest.pointers.size, 0)
  // Nobody waits long, and nobody loses anything.
  const { changes } = room.robots[0]!, ran = host.progress.ran
  room.kill(1)
  room.wait(20)
  assert.ok(host.progress.ran - ran > 17 * 30, 'the clock stood still for two seconds')
  assert.deepEqual(changes.map(({ slot, change }) => [slot, change]), [[1, 'stands']])
  room.reload(1)
  room.wait(12)
  assert.equal(changes.at(-1)!.change, 'back')
  room.come()
  room.wait(8)
  const late = room.robots[2]!.client
  assert.ok(late.room!.me >= SLOTS)
  room.tell({ kind: 'armies' }, 2)
  room.wait(1)
  assert.deepEqual(late.armies!.map(({ slot }) => slot), [2, 3], 'the seats that are free')
  late.takeArmy(2)
  room.wait(12)
  assert.equal(late.room!.me, 2)
  assert.deepEqual([changes.at(-1)!.slot, changes.at(-1)!.change], [2, 'back'])
  assert.ok(room.isSame())
})
