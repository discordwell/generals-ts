import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { G, LANRoom, Money, sumOfMap } from '../src/engine/all.ts'
import { emptySeat } from '../src/net/member.ts'
import { type Room, RULES, type Seat, type UpLetter } from '../src/net/protocol.ts'

/** What the room asks of the engine when no menu is open and no game's files are there. */
const files = new Map<string, Uint8Array>()
const seen: string[] = []
beforeEach(() => {
  files.clear()
  seen.length = 0
  const maps = new Map([['maps\\hill\\hill.map', { m_CRC: 7, m_numPlayers: 2 }]])
  Object.assign(G, {
    TheWritableGlobalData: { m_defaultStartingCash: new Money() },
    TheGameText: { fetch: (label: string) => label },
    TheMapCache: { findMap: (map: string) => maps.get(map) ?? null, updateCache() {}, getUserMapDir: () => 'mine' },
    TheGameState: { portableMapPathToRealMapPath: (map: string) => map },
    ThePlayerTemplateStore: { getPlayerTemplateCount: () => 3 },
    TheMultiplayerSettings: { getNumColors: () => 8 },
    TheFileSystem: {
      openFile(name: string) {
        const bytes = files.get(name)
        let at = 0
        return bytes ? { close() {}, read: (to: Uint8Array, size: number) => (to.set(bytes.subarray(at, at + size)), Math.min(size, bytes.length - at, (at += size, size))) } : null
      },
    },
  })
})

const player = (place: number, name: string): Seat => ({ ...emptySeat(place), kind: 'player', name, isHere: true, values: new Map([['side', '-1']]) })
function roomOf(me: number, ...players: Seat[]): { room: LANRoom; told: UpLetter[] } {
  const seats = Array.from({ length: 8 }, (_, place) => players.find(seat => seat.place === place) ?? emptySeat(place))
  const said: Room = { code: 'x', me, host: 0, phase: 'room', game: 0, seed: 0, held: null, slow: 0, rules: RULES, values: new Map(), seats }
  const told: UpLetter[] = []
  const room = new LANRoom({ room: said, closed: null, setup: null, isLost: false, tell: (letter: UpLetter) => void told.push(letter), step() {}, events: () => [] } as never)
  Object.assign(room, { m_room: said })
  return { room, told }
}

test('players who come with the same name at the same time get different ones', () => {
  const names = [1, 2].map(me => {
    const { room, told } = roomOf(me, player(0, 'Player'), player(1, 'Player'), player(2, 'Player 2'))
    room.OnGameOptions()
    return told.flatMap(letter => letter.kind === 'rename' ? [letter.name] : [])
  })
  assert.deepEqual(names, [['Player 3'], []])
  const { room, told } = roomOf(2, player(0, 'Player'), player(1, 'Player 2'), player(2, 'Player 2'))
  room.OnGameOptions()
  assert.deepEqual(told.filter(letter => letter.kind === 'rename'), [{ kind: 'rename', name: 'Player 3' }])
})

test('a name has nothing that parts the list of the slots in a recording, whoever sends it', () => {
  const { room } = roomOf(0, player(0, 'Player'), player(1, 'a,b:c;d'))
  room.OnGameOptions()
  assert.equal(room.GetMyGame().getSlot(1)!.getName(), 'abcd')
})

test('who has lost or only looks on does not tell those who play what he sees', () => {
  const { room } = roomOf(0, player(0, 'A'), player(1, 'B'))
  const isActive = [true, false]
  const players = isActive.map((_, slot) => ({ isPlayerActive: () => isActive[slot]!, getPlayerColor: () => 0 }))
  Object.assign(G, {
    TheNameKeyGenerator: { nameToKey: (name: string) => Number(name.at(-1)) },
    TheNetwork: { isInGame: () => true }, TheShell: { isShellActive: () => false }, TheAudio: { addAudioEvent() {} },
    ThePlayerList: { getLocalPlayer: () => players[0], findPlayerWithNameKey: (slot: number) => players[slot] },
    TheInGameUI: { messageColor: (_: unknown, _form: string, text: string) => void seen.push(text) },
  })
  room.OnChat(1, 'B', 'he is in the north')
  assert.deepEqual(seen, [])
  isActive[0] = false
  room.OnChat(1, 'B', 'he is in the north')
  isActive[0] = isActive[1] = true
  room.OnChat(1, 'B', 'hello')
  assert.deepEqual(seen, ['[B] he is in the north', '[B] hello'])
  G.TheNetwork = null
})

test('the same map with other rules beside it is another one', () => {
  const alone = sumOfMap('maps\\hill\\hill.map')
  files.set('maps\\hill\\map.ini', new TextEncoder().encode('Object'))
  assert.notEqual(sumOfMap('maps\\hill\\hill.map'), alone)
  assert.equal(sumOfMap('maps\\other\\other.map'), '')
})
