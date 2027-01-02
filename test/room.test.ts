import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { Clock, G, GameSlot, LANRoom, LANRoomFile, Money, PlayedBy, SlotState, StartPressed, enterRoom, ownProgram, startWhenMapIsThere, sumOfMap, type Player, writeChanges, hearsOfBeacon, textOfBeacon, whyStopped } from '../src/engine/all.ts'
import { settingsOf } from '../src/net/machines.ts'
import { emptySeat } from '../src/net/member.ts'
import { ANTI_MAPHACK, type Room, type Seat, SLOTS, type UpLetter, usualWaiting } from '../src/net/protocol.ts'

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
    ThePlayerTemplateStore: { getPlayerTemplateCount: () => 3, getNthPlayerTemplate: () => null },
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
  const said: Room = { code: 'x', me, host: 0, phase: 'room', game: 0, seed: 0, held: null, slow: [], wait: usualWaiting(2), watch: 0, isLocked: false, beside: null, main: null, back: null, battle: null, changes: 0, values: new Map(), seats }
  const told: UpLetter[] = []
  const room = new LANRoom({ room: said, closed: null, setup: null, isLost: false, tell: (letter: UpLetter) => void told.push(letter), step() {}, events: () => [] } as never)
  Object.assign(room, { m_room: said })
  return { room, told }
}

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

test('in a match that a machine plays for all nobody is heard whom this player has muted, and he is told when its line is dead', () => {
  const { room } = roomOf(0, { ...player(0, 'A'), id: 1 }, { ...player(1, 'B'), id: 2 }, { ...player(2, 'C'), id: 3 })
  const lobby = room.m_lobby as { muted: LANRoom['m_lobby']['muted']; isLost: boolean }, chat: string[] = [], said: string[] = []
  const given: Parameters<NonNullable<typeof LANRoomFile.showMatch>>[1][] = []
  LANRoomFile.showMatch = (_, match) => void given.push(match)
  const inner = room as unknown as { OnMatch(room: Room, played: object): void; lookAtLine(): void; m_room: Room }
  Object.assign(room, { fillGame() {}, writePreferences() {}, OnChat: (_: number, name: string) => void chat.push(name), say: (word: string) => void said.push(word) })
  inner.OnMatch(inner.m_room, { game: 1, match: 'x-1', ticket: new Uint8Array(16) })
  LANRoomFile.showMatch = null
  const match = given[0]!
  const all = (): string => {
    chat.length = 0
    for (const [slot, name] of ['A', 'B', 'C'].entries()) match.hear({ kind: 'chat', slot, name, text: 'hello' })
    return chat.join('')
  }
  lobby.muted = { isAll: false, ids: [] }
  assert.equal(all(), 'ABC')
  lobby.muted = { isAll: false, ids: [2] }
  assert.equal(all(), 'AC')
  lobby.muted = { isAll: true, ids: [] }
  assert.equal(all(), 'A')
  for (const [isMatch, isRoom] of [[false, false], [true, false], [true, true], [false, true], [false, false]] as const) {
    match.lost(isMatch)
    lobby.isLost = isRoom
    inner.lookAtLine()
  }
  assert.deepEqual(said, ['Reconnecting', 'Connected'])
})

// Who watches three minutes late is in the middle of a match when it is over for the others, and the machine ends his line when the next one begins: he sat before a picture that stood for all of that one.
test('when the machine has ended his line whoever still sees the match goes into the next one of the room, when he has its map, or comes to the score', t => {
  const { room } = roomOf(SLOTS, player(0, 'A'), { ...player(SLOTS, 'B') }), lobby = room.m_lobby as unknown as Record<string, unknown> & { room: Room }, began: number[] = [], given: Parameters<NonNullable<typeof LANRoomFile.showMatch>>[1][] = []
  const nothing = (): void => {}, usual = { TheNetwork: G.TheNetwork, TheGameLogic: G.TheGameLogic }
  let quits = 0, hasMap = true
  t.after(() => {
    LANRoomFile.showMatch = null
    Object.assign(G, usual)
  })
  LANRoomFile.showMatch = ({ game }, match) => void (began.push(game), given.push(match))
  Object.assign(G, { TheNetwork: { hasGame: () => true, isInGame: () => true, getLocalPlayerID: () => -1, detach: nothing }, TheGameLogic: { getFrame: () => 9 }, TheShell: { top: () => null, isShellActive: () => false } })
  Object.assign(room, { m_isShown: true, OnGameState: nothing, OnGameOptions: nothing, sayWhoWatches: nothing, sayWhoHosts: nothing, sayWhoRuns: nothing, moveMap: nothing, lookForArmies: nothing, writePreferences: nothing, QuitGame: () => void quits++, fillGame: () => void Object.assign(room, { m_hasMap: hasMap }) })
  Object.assign(room.m_currentGame, { m_inProgress: true })
  const round = (now: Partial<Room>, game: number): void => {
    lobby.room = { ...lobby.room, ...now }
    lobby.played = { game, match: `x-${game}`, ticket: new Uint8Array(16) }
    room.update()
  }
  Object.assign(room, { m_played: { game: 1, match: 'x-1', ticket: new Uint8Array(16) }, m_isMatchClosed: false })
  const inner = room as unknown as { OnMatch(room: Room, played: object): void }
  inner.OnMatch({ ...lobby.room, game: 1 }, { game: 1 })
  round({ phase: 'room', game: 1 }, 1)
  round({ phase: 'playing', game: 2 }, 2)
  assert.deepEqual([began, quits], [[1], 0], 'as long as the letters come he sees the rest of it')
  hasMap = false
  given[0]!.ended()
  round({}, 2)
  assert.deepEqual(began, [1], 'its map is still on its way')
  hasMap = true
  round({}, 2)
  assert.deepEqual([began, quits], [[1, 2], 0])
  // And when the room plays no other one.
  given[1]!.ended()
  round({ phase: 'room' }, 2)
  assert.equal(quits, 1)
  Object.assign(G.TheNetwork!, { hasGame: () => false })
  round({}, 2)
  round({}, 2)
  assert.deepEqual([began, quits], [[1, 2], 1])
})

test('a word of the game\'s list stands nowhere: not in a name, not in what somebody says in the room or in the game', t => {
  const { room, told } = roomOf(0, player(0, 'A'), player(1, 'B'))
  const usual = G.TheLanguageFilter
  t.after(() => void Object.assign(G, { TheLanguageFilter: usual, TheNetwork: null }))
  G.TheLanguageFilter = { filterLine: (line: { value: string }) => void (line.value = line.value.replace(/fie/gi, '***')) } as never
  Object.assign(G.TheWritableGlobalData!, { getPath_UserData: () => '' })
  Object.assign(G.TheMultiplayerSettings!, { getColor: () => null })
  room.RequestNameChange('Fie on you')
  assert.deepEqual(told.at(-1), { kind: 'rename', name: '*** on you' })
  Object.assign(room, { add: (line: string) => void seen.push(line), OnChatInGame: (_: number, line: string) => void seen.push(line) })
  Object.assign(G, { TheNetwork: null })
  room.OnChat(1, 'Fie', 'fie, he says')
  Object.assign(G, { TheNetwork: { isInGame: () => true }, TheShell: { isShellActive: () => false } })
  room.OnChat(1, 'Fie', 'fie, he says')
  assert.deepEqual(seen, ['[***] ***, he says', '[***] ***, he says'])
})

test('whoever watches is told once when a place is free in which he could play, and not when he has just left his own, and why he has none', () => {
  const said: string[] = [], free = 'A place is free. To play, open its list and choose your name.'
  const after = (old: Partial<Room> | null, now: Partial<Room>): string[] => {
    said.length = 0
    const { room } = roomOf(0, player(0, 'A'))
    const { m_room } = room as unknown as { m_room: Room }
    Object.assign(room, { fillGame() {}, say: (word: string) => void said.push(word), m_room: { ...m_room, ...now } })
    room.OnGameOptions(old && { ...m_room, ...old })
    return [...said]
  }
  const seat = (kind: Seat['kind']): Seat[] => [{ ...player(0, 'A') }, { ...emptySeat(1), kind }, { ...player(SLOTS, 'B') }]
  const taken = { me: SLOTS, seats: seat('closed') }, open = { me: SLOTS, seats: seat('open') }
  assert.deepEqual(after(taken, open), [free])
  assert.deepEqual(after(open, open), [])
  assert.deepEqual(after({ ...open, phase: 'playing' }, open), [free])
  assert.deepEqual(after(null, open), [free])
  assert.deepEqual(after({ ...open, me: 0 }, open), [])
  assert.deepEqual(after(taken, { ...open, phase: 'playing' }), [])
  assert.deepEqual(after(null, taken), ['All places are taken, so you watch. The host can open another one.'])
})

test('the host reads why somebody who comes can only watch, and not when a player has gone to watch', () => {
  const said: string[] = [], { room } = roomOf(0, player(0, 'A')), closed: Seat = { ...emptySeat(1), kind: 'closed' }
  const { m_room } = room as unknown as { m_room: Room }, sayWhoWatches = (old: Seat[], now: Seat[], me = 0): string[] => {
    said.length = 0
    Object.assign(room, { say: (word: string) => void said.push(word), m_said: new Map(), m_room: { ...m_room, me, seats: now } })
    ;(room as unknown as { sayWhoWatches(old: Room): void }).sayWhoWatches({ ...m_room, me, seats: old })
    return [...said]
  }
  const a = player(0, 'A'), b = { ...player(1, 'B'), id: 7 }, late = { ...b, place: SLOTS }
  assert.deepEqual(sayWhoWatches([a, closed], [a, closed, late]), ['B can only watch: all places are taken. Open one, or choose a larger map.'])
  assert.deepEqual(sayWhoWatches([a, b], [a, closed, late]), ['B watches.'])
  assert.deepEqual(sayWhoWatches([a, emptySeat(1)], [a, emptySeat(1), late]), ['B watches.'])
  assert.deepEqual(sayWhoWatches([a, closed, late], [a, closed, late]), [])
})

test('a host who starts while his map is on its way to somebody need not press again', t => {
  const MINE = 'mine\\hill\\hill.map', OTHER = 'mine\\lake\\lake.map'
  t.after(() => void (G.TheLAN = null))
  const begin = () => {
    const { room, told } = roomOf(0, player(0, 'A'), player(1, 'B')), game = room.GetMyGame(), said: string[] = []
    Object.assign(G, {
      TheLAN: room, TheWritableGlobalData: { m_netMinPlayers: 1, m_defaultStartingCash: new Money() },
      TheMapCache: { findMap: () => ({ m_numPlayers: 2, m_isOfficial: false, m_displayName: 'Hill' }), updateCache() {}, getUserMapDir: () => 'mine' },
      TheMultiplayerSettings: { getNumColors: () => 8, getStartCountdownTimerSeconds: () => 0 },
    })
    Object.assign(room, { say: (text: string) => void said.push(text) })
    for (const place of [0, 1]) {
      const slot = new GameSlot()
      slot.setState(SlotState.SLOT_PLAYER, 'AB'[place]!, place + 1)
      slot.setAccept()
      game.getSlot(place)!.set(slot)
    }
    game.m_amIHost = true
    game.setMap(MINE)
    const has = (is: boolean): void => game.getSlot(1)!.setMapAvailability(is), starts = (): number => told.filter(({ kind }) => kind === 'start').length
    has(false)
    StartPressed()
    assert.deepEqual([said.filter(text => text.startsWith('GUI:PlayerNoMap')), starts()], [['GUI:PlayerNoMapWillTransfer'], 0])
    startWhenMapIsThere()
    assert.equal(starts(), 0, 'not before it is there')
    return { game, has, starts }
  }
  const one = begin()
  one.has(true)
  startWhenMapIsThere()
  assert.equal(one.starts(), 1)
  startWhenMapIsThere()
  assert.equal(one.starts(), 1, 'once')

  const another = begin()
  another.game.setMap(OTHER)
  another.has(true)
  startWhenMapIsThere()
  another.game.setMap(MINE)
  startWhenMapIsThere()
  assert.equal(another.starts(), 0, 'he has chosen another map meanwhile')

  const waits = begin()
  waits.game.getSlot(1)!.unAccept()
  waits.has(true)
  startWhenMapIsThere()
  waits.game.getSlot(1)!.setAccept()
  startWhenMapIsThere()
  assert.equal(waits.starts(), 0, 'somebody was no longer ready')
})

test('whoever is no longer in a room reads why, and not that it is gone when it is not', () => {
  const why = (closed: string): string => {
    const { room } = roomOf(0, player(0, 'A'))
    Object.assign(room.m_lobby, { closed })
    room.m_currentGame.m_inProgress = true // The menu behind the game says it.
    G.TheNetwork = null
    room.OnClosed()
    const { reason } = LANRoomFile
    LANRoomFile.reason = ''
    return reason
  }
  assert.deepEqual(['elsewhere', 'removed', 'no room'].map(why), ['You are in this room from another window now.', 'The host has removed you.', 'LAN:ErrorGameGone'])
})

test('when somebody else becomes the host he is told so, and the others who it is, but nobody when he has only changed his row', () => {
  const said: string[] = [], seats = [{ ...player(0, 'A'), id: 1 }, { ...player(1, 'B'), id: 2 }, { ...player(2, 'C'), id: 3 }]
  const hear = (me: number, host: number, after: Seat[] = seats, isPlaying = false): string | undefined => {
    said.length = 0
    const { room } = roomOf(me, ...seats), inner = room as unknown as { m_room: Room; sayWhoHosts(old: Room): void }, old = inner.m_room
    room.m_currentGame.m_inProgress = isPlaying
    Object.assign(room, { say: (word: string) => void said.push(word), m_room: { ...old, host, seats: after } })
    inner.sayWhoHosts(old)
    return said[0]
  }
  assert.equal(hear(2, 1), 'B is the host now.')
  assert.equal(hear(1, 1), 'You are the host now.')
  assert.equal(hear(1, 1, seats, true), 'You are the host now. Press Escape, then Players, for what a host can do.')
  assert.equal(hear(2, 5, [{ ...seats[0]!, place: 5 }, ...seats.slice(1)]), undefined)
})

test('when the match goes over to another computer while it runs everybody reads whose it is', () => {
  const said: string[] = [], seats = [{ ...player(0, 'A'), id: 1 }, { ...player(1, 'B'), id: 2 }]
  const hear = (before: string, now: string, phase: Room['phase'] = 'playing'): string => {
    const valuesOf = (words: string): Room['values'] => new Map(words.split(' ').flatMap((word, i) => (word ? [[['runs', 'standsby'][i]!, word]] : [])))
    const { room } = roomOf(0, ...seats), inner = room as unknown as { m_room: Room; sayWhoRuns(old: Room): void }, of = (words: string): Room => ({ ...inner.m_room, phase, values: valuesOf(words) }), old = of(before)
    Object.assign(room, { add: (word: string) => void said.push(word), m_room: of(now) })
    inner.sayWhoRuns(old)
    return said.splice(0).join()
  }
  assert.deepEqual([hear('1', '2'), hear('', 'server'), hear('server', '1')], ["Runs on B's computer", 'Runs on the server', "Runs on A's computer"])
  assert.deepEqual([hear('1', '1'), hear('1', ''), hear('1', '2', 'room')], ['', '', ''])
  assert.deepEqual([hear('1', '1 2'), hear('1 2', '1'), hear('1 2', '2')], ["B's computer stands by and could see everything too.", '', "Runs on B's computer"])
})

test('the page asks for the room as soon as the relay has answered, which is before the main menu is there and the room is shown', () => {
  const { room } = roomOf(1, player(0, 'A'), player(1, 'B'))
  Object.assign(room, { m_room: null })
  assert.deepEqual([room.getNotReady(), room.isListed(), room.isHosted(), room.isMany(), room.mayRule(), room.looksOn(), room.GetMyName()], [[], false, false, false, false, false, ''])
})

test('a program that does not know a rule of the room says that it is another one', () => {
  const { room, told } = roomOf(1, player(0, 'A'), player(1, 'B'))
  const { seats, values } = (room as unknown as { m_room: Room }).m_room
  /** As the relay keeps it. */
  const says = (): string | undefined => {
    told.length = 0
    room.tellProgram()
    const letter = told.find(({ kind }) => kind === 'set') as Extract<UpLetter, { kind: 'set' }> | undefined
    if (letter) seats[1]!.values.set('program', letter.value)
    return seats[1]!.values.get('program')
  }
  values.set('pro', 'noAuroras,hackers4')
  seats[0]!.values.set('program', says()!)
  for (const seat of seats.slice(0, 2)) seat.values.set('files', '1 2')
  assert.ok(room.isSame())
  values.set('pro', 'noAuroras,aRuleOfTomorrow')
  says()
  assert.ok(!room.isSame())
})

test('a room plays the engine that all its players have, and says before the game who lacks the one in Rust', t => {
  const programWith = (engine: string): string => {
    PlayedBy.engine = engine
    const program = ownProgram()
    PlayedBy.engine = ''
    return program
  }
  const both = programWith('rust1.AAAAAAAA'), old = programWith(''), newer = programWith('rust1.BBBBBBBB')
  t.after(() => void (PlayedBy.engine = ''))
  const enter = (...programs: string[]) => {
    const { room } = roomOf(0, ...programs.map((_, place) => player(place, 'ABCDEFGHIJ'[place]!)))
    const inside = room as unknown as { m_room: Room; fillGame(room: Room): void; sayEngines(): void }
    programs.forEach((program, place) => inside.m_room.seats[place]!.values.set('program', program).set('files', '1 2'))
    const said: string[] = []
    Object.assign(room, { say: (text: string) => void said.push(text) })
    const look = (): { engine: string; said: string[] } => {
      inside.fillGame(inside.m_room)
      inside.sayEngines()
      return { engine: room.GetMyGame().getEngine(), said: said.splice(0) }
    }
    return { room, seats: inside.m_room.seats, look }
  }
  assert.deepEqual(enter(both, both).look(), { engine: 'rust1.AAAAAAAA', said: [] })
  assert.deepEqual(enter(old, old).look(), { engine: '', said: [] }, 'nobody misses what nobody has')

  const { room, seats, look } = enter(both, both, old)
  assert.deepEqual(look(), { engine: '', said: ['C has only the older engine, so this room plays with it. It is slower in large battles.'] })
  assert.ok(room.isSame(), 'and they can begin')
  assert.deepEqual(look().said, [], 'once')
  seats[2] = emptySeat(2)
  assert.equal(look().engine, 'rust1.AAAAAAAA', 'as soon as he has gone')

  seats[2] = { ...player(SLOTS, 'W'), values: new Map([['program', old], ['files', '1 2']]) }
  assert.deepEqual(look(), { engine: 'rust1.AAAAAAAA', said: ['W has only the older engine, and cannot watch the games of this room.'] }, 'who only watches takes it from nobody')
  assert.ok(room.isSame())

  seats[2] = player(2, 'C')
  seats[2].values.set('program', old).set('files', '1 2')
  ;(room as unknown as { m_room: Room }).m_room.values.set(ANTI_MAPHACK, '1')
  assert.deepEqual(look().said, [], 'where another machine plays for all nobody needs an engine')

  const other = enter(both, newer)
  other.look()
  assert.ok(!other.room.isSame(), 'a page from before has to be loaded again')
})

test('a page that leaves rooms to the older engine says so among up to eight, and keeps its own with more', t => {
  t.after(() => void Object.assign(PlayedBy, { engine: '', leavesRooms: false }))
  Object.assign(PlayedBy, { engine: 'rust1.AAAAAAAA', leavesRooms: true })
  const { room } = roomOf(0, player(0, 'A')), said: string[] = []
  let isMany = false
  Object.assign(room, { isMany: () => isMany, tellFact: (_: number, name: string, value: string) => void said.push(`${name} ${/rust/.test(value)}`) })
  room.tellProgram()
  isMany = true
  room.tellProgram()
  assert.deepEqual(said, ['program false', 'program true'])
})

test('the same map with other rules beside it is another one', () => {
  const alone = sumOfMap('maps\\hill\\hill.map')
  files.set('maps\\hill\\map.ini', new TextEncoder().encode('Object'))
  assert.notEqual(sumOfMap('maps\\hill\\hill.map'), alone)
  assert.equal(sumOfMap('maps\\other\\other.map'), '')
})

test('a room that is entered during the films ends them, and is shown when the main menu is there', t => {
  const windows: string[] = []
  let isFilm = true
  const { room: { m_lobby } } = roomOf(0, player(0, 'A'))
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_playSizzle: true, m_afterIntro: true, getPath_UserData: () => '' })
  Object.assign(G, {
    TheDisplay: { isMoviePlaying: () => isFilm, stopMovie: () => void (isFilm = false) },
    TheShell: { top: () => windows.at(-1) ?? null, push: (name: string) => void windows.push(name) },
  })
  LANRoomFile.enter = () => m_lobby
  t.after(() => {
    LANRoomFile.enter = G.TheLAN = null
  })
  enterRoom('')
  assert.equal(isFilm, false)
  assert.equal(G.TheWritableGlobalData!.m_playSizzle, false, 'nor does the next one come')
  G.TheLAN!.update()
  assert.equal(windows.length, 0)
  // What the client does when the films are over.
  G.TheWritableGlobalData!.m_afterIntro = false
  G.TheLAN!.update()
  assert.equal(windows.length, 0, 'the map behind the menu is still to be loaded')
  windows.push('menu')
  G.TheLAN!.update()
  G.TheLAN!.update()
  assert.deepEqual(windows, ['menu', 'Menus/LanGameOptionsMenu.wnd'])
})

test('how far out the camera goes is what the host of the room has said, and never more than there is', () => {
  const { room } = roomOf(1, player(0, 'A'), player(1, 'B'))
  const { m_room, fillGame } = room as unknown as { m_room: Room; fillGame(room: Room): void }
  const reachWith = (said?: string): number => {
    if (said !== undefined) m_room.values.set('reach', said)
    fillGame.call(room, m_room)
    return room.GetMyGame()!.getReach()
  }
  assert.deepEqual([reachWith(), reachWith('150'), reachWith('100'), reachWith('100000'), reachWith('')], [100, 150, 100, 150, 100])
})

test('whoever still has the page of an older program is told to load it again, and not that his game is another one', () => {
  const { room } = roomOf(0, player(0, 'A'))
  Object.assign(room, { m_currentGame: { isGameInProgress: () => true }, m_isOver: true })
  Object.assign(room.m_lobby, { closed: 'version' })
  room.OnClosed()
  assert.match(LANRoomFile.reason, /Load it again/)
  LANRoomFile.reason = ''
})

test('whoever has another version of the page than the host reads it when he accepts, in a room of eight too, and nobody waits for a match that cannot begin', () => {
  const { room, told } = roomOf(1, player(0, 'A'), player(1, 'B'))
  const { seats } = (room as unknown as { m_room: Room }).m_room, said: string[] = []
  Object.assign(room, { say: (text: string) => void said.push(text) })
  Object.assign(room.m_lobby, { ready: () => void told.push({ kind: 'ready' } as never) })
  for (const seat of seats.slice(0, 2)) seat.values.set('program', ownProgram()).set('files', '1 2')
  room.RequestAccept()
  assert.deepEqual([said, told.length], [[], 1], 'the same version')
  seats[0]!.values.set('program', ownProgram().replaceAll('.', '.9'))
  room.RequestAccept()
  assert.match(said.join(), /^Your page is another version than the one of the host/)
  assert.equal(told.length, 1, 'he is not ready')
})

test('what one of the others does again and again is said once in a while, and not each time', t => {
  const { room } = roomOf(0, player(0, 'A'), player(1, 'B'), player(2, 'C'))
  const inner = room as unknown as { m_room: Room; sayWhoWatches(old: Room | null): void; sayEngines(): void; OnGameState(old: Room | null): void }
  const clock = t.mock.method(Clock, 'timeGetTime', () => now), said: string[] = []
  let now = 1000
  Object.assign(G, { TheGameLogic: { isInMultiplayerGame: () => false } })
  Object.assign(room, { say: (line: string) => void said.push(line), countDown() {} })
  /** The room is another one, and what the page says of it. */
  const becomes = (then: () => void, change: (seats: Seat[]) => Seat[]): number => {
    const old = inner.m_room
    inner.m_room = { ...old, seats: change(old.seats) }
    said.length = 0
    then.call(null)
    now += 200
    return said.length
  }
  const often = (say: (old: Room) => void, change: (seats: Seat[], round: number) => Seat[]): number => {
    let count = 0
    for (let round = 0; round < 300; ++round) {
      const old = inner.m_room
      count += becomes(() => say(old), seats => change(seats, round))
    }
    return count
  }
  const change = (place: number, what: Partial<Seat>) => (seats: Seat[]): Seat[] => seats.map(seat => (seat.place === place ? { ...seat, ...what } : seat))
  // For a minute he asks for a pause and takes it back.
  const pauses = often(old => inner.OnGameState(old), (seats, round) => change(1, { asksPause: round % 2 === 0 })(seats))
  assert.ok(pauses >= 2 && pauses <= 7, `${pauses} times`)
  // Somebody who watches takes another name each time, or leaves and comes again.
  const watcher = (round: number, id: number): Seat => ({ ...player(SLOTS, `N${round}`), id })
  const renamed = often(old => inner.sayWhoWatches(old), (seats, round) => [...seats.slice(0, 8), watcher(round, 9)])
  assert.equal(renamed, 1)
  const come = often(old => inner.sayWhoWatches(old), (seats, round) => [...seats.slice(0, 8), watcher(round, 10 + round)])
  assert.ok(come >= 5 && come <= 20, `${come} times`)
  const before = PlayedBy.engine
  t.after(() => void (PlayedBy.engine = before))
  PlayedBy.engine = 'rust'
  const withRust = ownProgram()
  PlayedBy.engine = ''
  const without = ownProgram()
  const engines = often(() => inner.sayEngines(), (seats, round) => seats.slice(0, 8).map(seat => (seat.kind === 'player' ? { ...seat, name: seat.place === 1 ? `N${round}` : seat.name, values: new Map([['program', seat.place === 1 && round % 2 === 0 ? without : withRust]]) } : seat)))
  assert.ok(engines >= 1 && engines <= 20, `${engines} times`)
  assert.ok(clock.mock.callCount() > 0)
})

test('a room whose players say different engines in Rust plays with the one that everybody has', () => {
  const before = PlayedBy.engine
  const programs = ['one', 'another'].map(engine => {
    PlayedBy.engine = engine
    return ownProgram()
  })
  PlayedBy.engine = before
  const engineOf = (...of: number[]): string => {
    const { room } = roomOf(0, ...of.map((program, place) => ({ ...player(place, `${place}`), values: new Map([['program', programs[program]!]]) })))
    let engine = '?'
    Object.assign(room.m_currentGame, { setEngine: (name: string) => void (engine = name) })
    ;(room as unknown as { fillGame(room: Room): void; m_room: Room }).fillGame((room as unknown as { m_room: Room }).m_room)
    return engine
  }
  assert.deepEqual([engineOf(0, 0), engineOf(0, 1), engineOf(1, 0, 0)], ['one', '', ''])
})

test('a name that the host hides in the middle of a match is another one everywhere on the page', t => {
  const { room } = roomOf(0, player(0, 'A'), player(1, 'Bad'), player(2, 'C'))
  const inner = room as unknown as { m_room: Room; m_setup: Room; fillGame(room: Room): void; takeNames(): void }
  const players = ['A', 'Bad', 'C'].map(name => ({ m_playerDisplayName: name })), renamed: unknown[] = []
  Object.assign(G, { TheNetwork: null, TheNameKeyGenerator: { nameToKey: (name: string) => Number(name.at(-1)) }, ThePlayerList: { findPlayerWithNameKey: (slot: number) => players[slot] } })
  t.after(() => void Object.assign(G, { TheNetwork: null }))
  LANRoomFile.onName = (...what) => void renamed.push(what)
  t.after(() => void (LANRoomFile.onName = null))
  inner.m_setup = inner.m_room = { ...inner.m_room, game: 1, phase: 'playing' }
  inner.fillGame(inner.m_setup)
  inner.m_room = { ...inner.m_room, seats: inner.m_room.seats.map(seat => (seat.place === 1 ? { ...seat, name: 'Player 2' } : seat)) }
  inner.takeNames()
  assert.deepEqual(renamed, [], 'nobody is there yet')
  Object.assign(G, { TheNetwork: { isInGame: () => true } })
  inner.takeNames()
  inner.takeNames()
  assert.deepEqual([players.map(({ m_playerDisplayName }) => m_playerDisplayName), room.GetMyGame().getSlot(1)!.getName(), renamed], [['A', 'Player 2', 'C'], 'Player 2', [[1, 'Player 2']]])
})

test('beacons of somebody who is muted say nothing, nor do those of anybody who places them all the time', t => {
  const { room } = roomOf(0, { ...player(0, 'A'), id: 1 }, { ...player(1, 'B'), id: 2 }, { ...player(2, 'C'), id: 3 }), { TheLAN } = G
  const players = [0, 1, 2].map(slot => ({ slot }) as unknown as Player)
  Object.assign(G, { TheLAN: room, TheNameKeyGenerator: { nameToKey: (name: string) => Number(name.at(-1)) }, ThePlayerList: { findPlayerWithNameKey: (slot: number) => players[slot] ?? null } })
  t.after(() => void Object.assign(G, { TheLAN }))
  const lobby = room.m_lobby as { muted: LANRoom['m_lobby']['muted'] }
  lobby.muted = { isAll: false, ids: [3] }
  const count = (slot: number): number => Array.from({ length: 50 }, () => hearsOfBeacon(players[slot]!)).filter(Boolean).length
  assert.deepEqual([count(0), count(1), count(2)], [50, 10, 0])
  assert.deepEqual([0, 1, 2].map(slot => textOfBeacon(players[slot]!, 'here\u202E a\u0301\u0301\u0301\u0301\u0301\u0301')), ['here a\u0301\u0301\u0301\u0301', 'here a\u0301\u0301\u0301\u0301', ''])
  G.TheLAN = null
  assert.ok(hearsOfBeacon(players[2]!) && textOfBeacon(players[2]!, 'x') === 'x')
})

test('a computer whose strength is no word that there is plays as an easy one', () => {
  for (const level of ['constructor', '__proto__', 'toString', 'x;y']) {
    const { room } = roomOf(0, player(0, 'A'), { ...player(1, ''), kind: 'computer', values: new Map([['level', level]]) }), { m_room } = room as unknown as { m_room: Room }
    ;(room as unknown as { fillGame(room: Room): void }).fillGame(m_room)
    assert.equal(room.GetMyGame().getSlot(1)!.getState(), SlotState.SLOT_EASY_AI)
    assert.match(settingsOf(m_room, 5), /:CE,-1,-1,-1,-1:/)
  }
})

test('the host reads what has stopped his countdown', () => {
  const seat = (id: number, more: object = {}): object => ({ id, place: id, kind: 'player', name: `P${id}`, isHere: true, isReady: true, isBeside: false, ...more })
  const room = (...seats: object[]): Room => ({ seats }) as unknown as Room, before = room(seat(0), seat(1))
  assert.deepEqual([
    whyStopped(before, room(seat(0), seat(1), seat(2, { isReady: false }))), whyStopped(before, room(seat(0))), whyStopped(before, room(seat(0), seat(1, { isHere: false }))), whyStopped(before, room(seat(0), seat(1, { isReady: false }))),
    whyStopped(before, room(seat(0), seat(1), seat(2, { place: 64 }))),
  ], ['P2 has taken a place.', 'P1 has left the room.', 'P1 has lost the connection.', 'P1 is not ready any more.', ''])
})

test('a campaign of a pack is chosen with its pack, which the room gives to everybody, and one of the game without any', () => {
  const sum = 'ab12'.repeat(16), list = writeChanges({ name: 'The Salt Road', version: '1', all: [], text: '', pack: { address: '', version: '1', sum } }), values = new Map([['balance', 'left from before'], ['pro', 'x']])
  const room = { values, seats: [], me: 0, host: 0, wait: { each: 0, inAll: 0, then: 'stands' }, phase: 'room' }, before = { ...G }, { pack } = LANRoomFile
  const missions = (name: string) => ({ m_name: name, getMission: () => ({ m_mapName: `maps\\${name}\\${name}.map` }) })
  const lan = Object.assign(Object.create(LANRoom.prototype) as object, { m_currentGame: { isGameInProgress: () => false }, m_sets: new Map([['', '']]), m_room: room, m_lobby: { tell: (words: { kind: string; name: string; value: string }) => void (words.kind === 'set' && values.set(words.name, words.value)) } }) as unknown as LANRoom
  const choose = (campaign: string): void => lan.RequestCrew({ campaign, mission: 'm1', difficulty: 1, rankPoints: 0, armies: 1, side: -1 })
  try {
    Object.assign(G, { TheCampaignManager: { m_campaignList: [missions('story'), missions('usa')] }, TheGameState: { realMapPathToPortableMapPath: (path: string) => path }, TheWritableGlobalData: { getPath_UserData: () => '' } })
    LANRoomFile.pack = { has: () => true, bytes: () => new Uint8Array(77), word: () => '', listOf: campaign => (campaign === 'story' ? list : ''), take: async () => {}, get: async () => false }
    choose('story')
    assert.deepEqual([values.get('pack'), values.get('pro')], [`${sum.slice(0, 16)} 77`, ''])
    assert.notEqual(values.get('balance'), '')
    choose('usa')
    assert.deepEqual([values.get('pack'), values.get('balance')], ['', ''])
  } finally {
    Object.assign(G, before)
    LANRoomFile.pack = pack
  }
})

test('a map that came from the host and is gone from the list again is fetched once more', () => {
  const asked: string[] = [], MAPS = 'C:\\user\\Maps\\', lan = Object.create(LANRoom.prototype) as LANRoom, { packMap, unpackMap } = LANRoomFile, { TheMapCache, TheFileSystem } = G, { warn } = console
  Object.assign(G, { TheMapCache: { getUserMapDir: () => MAPS.slice(0, -1) }, TheFileSystem: { doesFileExist: () => false } })
  Object.assign(LANRoomFile, { packMap: async () => new Uint8Array(1), unpackMap: async () => {} })
  console.warn = () => {}
  const has = (is: boolean): void => {
    Object.assign(lan, { m_hasMap: is })
    lan['moveMap']()
  }
  try {
    Object.assign(lan, {
      m_currentGame: { getMap: () => `${MAPS}hill\\hill.map` }, m_room: { values: new Map([['mapCRC', '7 7 7']]) }, m_lobby: { file: null, fetch: (name: string) => void asked.push(name) },
      m_wantedMap: '', m_hadMap: '', m_isMapHere: false, moveSet: () => true, movePack: () => true, isHosted: () => false, AmIHost: () => false,
    })
    for (let round = 0; round < 3; round++) has(false)
    assert.deepEqual(asked, ['7 7 7'], 'once for each time that it is missing')
    has(true)
    for (let round = 0; round < 4; round++) has(false)
    assert.deepEqual(asked, ['7 7 7', '7 7 7'])
  } finally {
    Object.assign(G, { TheMapCache, TheFileSystem })
    Object.assign(LANRoomFile, { packMap, unpackMap })
    console.warn = warn
  }
})
