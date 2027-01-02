import assert from 'node:assert/strict'
import { test } from 'node:test'

// As src/browser/page/many.ts says it for a page with &armies, before the engine is loaded.
Object.assign(globalThis, { isForMany: true })
const { G, EnableSlotListUpdates, UpdateSlotList, GameInfoToAsciiString, Money, MultiplayerSettings, ParseAsciiStringToGameInfo, SkirmishGameInfo, SlotState, PartitionCell, PartitionManager, PLAYERMASK_ALL, PlayerTemplate, PlayerTemplateStore, Region3D, numberOfPlace, populateRandomSideAndColor, SightingInfo, Squad, VictoryConditions, VictoryType, StoredFiles, XferDisk, XferLoad, XferOptions, XferSave, GameLogic } = await import('../src/engine/all.ts')
const { MORE_COLOURS, onDark } = await import('../src/engine/manycolours.ts')
type Player = import('../src/engine/all.ts').Player
type Thing = import('../src/engine/all.ts').Object
type Xfer = import('../src/engine/all.ts').Xfer

function saved(players: number, write: (xfer: Xfer) => void): number {
  XferDisk.files = new StoredFiles()
  const save = new XferSave()
  save.open('game')
  save.m_players = players
  write(save)
  const { length } = save.m_fileFP!
  save.close()
  return length
}
function loaded(players: number, read: (xfer: Xfer) => void): void {
  const load = new XferLoad()
  load.setOptions(XferOptions.XO_NO_POST_PROCESSING)
  load.open('game')
  assert.equal(load.m_players, 16, 'a file that says nothing of it is for the 16 of the original')
  load.m_players = players
  read(load)
  load.close()
}

test('a saved game of many players has masks of 16 bytes, and one of the original its two', () => {
  const info = new SightingInfo()
  Object.assign(info, { m_howFar: 300, m_forWhom: 1 << 9, m_data: 7 })
  const few = saved(16, xfer => info.xfer(xfer)), many = saved(67, xfer => info.xfer(xfer))
  assert.equal(many - few, 14)
  loaded(67, xfer => {
    const other = new SightingInfo()
    other.xfer(xfer)
    assert.deepEqual([other.m_howFar, other.m_forWhom, other.m_data], [300, 1 << 9, 7])
  })
})

/** Who sits at the page, and how many players this game has: only of a game of many the page is told no more than what he knows of the map. */
const sit = (seat: number, players: number): void => void (G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => seat }), getPlayerCount: () => players } as never)
/** A map of one row of cells, for the game that `sit` has named */
function cellsOf(count: number): InstanceType<typeof PartitionManager> {
  const before = { terrain: G.TheTerrainLogic, data: G.TheWritableGlobalData }, map = new Region3D()
  Object.assign(map.hi, { x: 40 * count, y: 40 })
  G.TheTerrainLogic = { getExtent: (to: typeof map) => void (to.lo.set(map.lo), to.hi.set(map.hi)), getCornerHeights: (_x: number, _y: number, width: number, height: number) => new Uint8Array(width * height) } as never
  G.TheWritableGlobalData = { m_partitionCellSize: 40 } as never
  const manager = Object.assign(new PartitionManager(), { refreshShroudForLocalPlayer() {} })
  manager.init()
  G.TheTerrainLogic = before.terrain
  G.TheWritableGlobalData = before.data
  return manager
}

test('on a page for many each player of a small game sees with his own eyes, so that the engine in TypeScript can go on with it when the one in Rust cannot begin', () => {
  sit(2, 5)
  const map = cellsOf(100), of = (player: number): number => map.m_cells[50]!.getShroudStatusForPlayer(player)
  map.m_cells[50]!.setShroudLevel(3, -1, 0)
  map.m_cells[50]!.addThreatValue(3, 700)
  assert.deepEqual([2, 3, 4].map(of), [2, 0, 2])
  assert.deepEqual([2, 3, 4].map(player => map.m_cells[50]!.getThreatValue(player)), [0, 700, 0])
  saved(16, xfer => map.xfer(xfer))
  const other = cellsOf(100)
  loaded(16, xfer => other.xfer(xfer))
  assert.deepEqual(other.m_shroudLevels, map.m_shroudLevels)
})

test('the ground around his base is drawn for whoever plays against 63, also when it was looked at in the name of another player first', () => {
  const list = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }), getPlayerCount: () => 67, getNthPlayer: (at: number) => ({ getPlayerMask: () => (1 << at) & 0xffff }) }
  const before = { display: G.TheDisplay, radar: G.TheRadar, manager: G.ThePartitionManager }, drawn = new Map<number, number>()
  G.ThePlayerList = list as never
  G.TheDisplay = { setShroudLevel: (x: number, _y: number, status: number) => void drawn.set(x, status) } as never
  G.TheRadar = { setShroudLevel() {} } as never
  try {
    const map = G.ThePartitionManager = cellsOf(100)
    map.doShroudReveal(2000, 20, 100, 1 << 2) // Players 34 and 66 have this mask too.
    map.m_cells[50]!.setShroudStatusForPlayer(2, 0) // As Rust says it behind the first frame.
    assert.equal(map.m_cells[50]!.getShroudStatusForPlayer(2), 0)
    assert.equal(drawn.get(50), 0)
  } finally {
    G.TheDisplay = before.display
    G.TheRadar = before.radar
    G.ThePartitionManager = before.manager
  }
})

test('what the fortieth player knows of the map comes back with a saved game', () => {
  sit(40, 67)
  const map = cellsOf(1000)
  for (let cell = 200; cell < 260; cell++) map.m_cells[cell]!.setShroudLevel(40, 0, 0)
  map.m_cells[230]!.setShroudLevel(40, -2, 0)
  const length = saved(67, xfer => map.xfer(xfer))
  assert.ok(length < 67 * 8 + 100, `${length} bytes for 67 players who know next to nothing of 1000 cells`)
  const other = cellsOf(1000)
  loaded(67, xfer => other.xfer(xfer))
  assert.deepEqual(other.m_shroudLevels, map.m_shroudLevels)
  assert.deepEqual([199, 200, 230, 260].map(cell => other.m_cells[cell]!.getShroudStatusForPlayer(40)), [2, 1, 0, 2])
})

test('a saved game of eight is read by a page that has room for sixty-four', () => {
  sit(5, 11)
  const map = cellsOf(100), other = cellsOf(100)
  map.m_cells[50]!.setShroudLevel(5, -1, 0)
  saved(16, xfer => map.xfer(xfer))
  loaded(16, xfer => other.xfer(xfer))
  assert.deepEqual(other.m_shroudLevels, map.m_shroudLevels)
})

test('the fortieth player chooses units and groups as the first does, and who falls goes out of them', () => {
  // A mask has 16 bits, and his is 0.
  const chosen = new Squad(), player = {
    m_currentSelection: chosen, getPlayerMask: () => 0, addAIGroupToCurrentSelection() {},
    setCurrentlySelectedAIGroup: (group: { m_ids: number[] } | null) => void (chosen.m_objectIDs = [...group?.m_ids ?? []] as never), getCurrentSelectionAsAIGroup: (group: { m_ids: number[] }) => void (group.m_ids = [...chosen.m_objectIDs]),
  } as unknown as Player
  const group = () => {
    const it = { m_ids: [] as number[], add: (thing: Thing) => void it.m_ids.push(thing.getID()), remove: (thing: Thing) => (it.m_ids = it.m_ids.filter(id => id !== thing.getID())).length === 0 }
    return it
  }
  G.TheAI = { createGroup: group, destroyGroup() {} } as never
  G.ThePlayerList = { getPlayerCount: () => 41, getNthPlayer: (at: number) => (at === 40 ? player : { getPlayerMask: () => (1 << at) & 0xffff, m_currentSelection: new Squad(), getCurrentSelectionAsAIGroup() {}, setCurrentlySelectedAIGroup() {} }), getEachPlayerFromMask(mask: { value: number }) {
    mask.value = 0
    return null
  } } as never
  const tank = { getID: () => 77, isMassSelectable: () => true, getDrawable: () => null } as unknown as Thing
  GameLogic.prototype.selectObjectFor(player, tank, true)
  assert.deepEqual(chosen.m_objectIDs, [77])
  GameLogic.prototype.deselectObject.call(GameLogic.prototype, tank, PLAYERMASK_ALL, true)
  assert.deepEqual(chosen.m_objectIDs, [])
})

test('a page that has room for sixty-four says a game of two as every other page does, and one of forty whole', () => {
  const colours = new MultiplayerSettings()
  for (let i = 0; i < 8; i++) colours.newMultiplayerColorDefinition(`${i}`)
  Object.assign(G, {
    TheGameState: { realMapPathToPortableMapPath: (path: string) => path, portableMapPathToRealMapPath: (path: string) => path }, TheMultiplayerSettings: colours, ThePlayerTemplateStore: { getPlayerTemplateCount: () => 12 },
    TheWritableGlobalData: { m_defaultStartingCash: new Money() }, TheMapCache: { getMapExtension: () => 'map', findMap: () => null }, TheGameText: { fetch: (name: string) => name },
  })
  for (const [players, slots] of [[2, 8], [8, 8], [9, 9], [40, 40], [64, 64]] as const) {
    const game = new SkirmishGameInfo(), read = new SkirmishGameInfo()
    game.setMap('maps\\small\\small.map')
    for (let i = 0; i < players; i++) game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
    const settings = GameInfoToAsciiString(game)
    assert.equal(settings.split('S=').at(-1)!.split(':').filter(slot => /^[HCOX]/.test(slot)).length, slots)
    assert.ok(ParseAsciiStringToGameInfo(read, settings), settings)
    assert.equal(read.getNumPlayers(), players)
  }
})

test('two who play in a room for more than eight have its colors, and the engine is told that there are more than those of the files', () => {
  Object.assign(G, {
    TheGameState: { realMapPathToPortableMapPath: (path: string) => path }, TheMultiplayerSettings: { getNumColors: () => 64 }, ThePlayerTemplateStore: { getPlayerTemplateCount: () => 12 },
    TheWritableGlobalData: { m_defaultStartingCash: new Money() }, TheMapCache: { getMapExtension: () => 'map', findMap: () => null },
  })
  const game = new SkirmishGameInfo(), slots = (): number => GameInfoToAsciiString(game).split('S=').at(-1)!.split(':').filter(slot => /^[HCOX]/.test(slot)).length
  for (let i = 0; i < 2; i++) game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
  game.getSlot(0)!.setColor(7)
  assert.equal(slots(), 8)
  game.getSlot(0)!.setColor(11)
  assert.equal(slots(), 9)
})

test('behind a match of many there are the eight colours of the files again, and no others', () => {
  const settings = new MultiplayerSettings()
  for (let i = 0; i < 8; i++) settings.newMultiplayerColorDefinition(`${i}`)
  const own = settings.getColor(7)
  settings.dropColorsForMany()
  assert.equal(settings.getNumColors(), 8)
  for (let times = 0; times < 2; times++) {
    settings.addColorsForMany()
    assert.equal(settings.getNumColors(), 64)
    assert.ok(settings.getColor(63))
    settings.dropColorsForMany()
    assert.deepEqual([settings.getNumColors(), settings.getColor(7) === own, settings.getColor(8)], [8, true, null])
  }
})

test('each of sixty-four gets a colour of his own by chance, also behind a menu for eight', () => {
  const before = { settings: G.TheMultiplayerSettings, templates: G.ThePlayerTemplateStore }
  const settings = new MultiplayerSettings(), side = new PlayerTemplate()
  for (let i = 0; i < 8; i++) settings.newMultiplayerColorDefinition(`${i}`)
  const store = new PlayerTemplateStore()
  store.m_playerTemplates.push(side)
  Object.assign(G, { TheMultiplayerSettings: settings, ThePlayerTemplateStore: store })
  try {
    for (const [players, colours] of [[64, 64], [8, 8]] as const) {
      settings.dropColorsForMany()
      const game = new SkirmishGameInfo()
      game.init()
      game.enterGame()
      for (let i = 0; i < players; i++) {
        game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
        game.getSlot(i)!.setPlayerTemplate(0)
      }
      populateRandomSideAndColor(game)
      assert.equal(settings.getNumColors(), colours)
      assert.equal(new Set(Array.from({ length: players }, (_, i) => game.getSlot(i)!.getColor())).size, players)
    }
  } finally {
    Object.assign(G, { TheMultiplayerSettings: before.settings, ThePlayerTemplateStore: before.templates })
  }
})

test('the settings of a match of sixty-four can be read behind a menu for eight, as the list of recordings does, and those of a game of eight add no colours', () => {
  const before = { TheMultiplayerSettings: G.TheMultiplayerSettings, TheGameState: G.TheGameState }, settings = new MultiplayerSettings()
  for (let i = 0; i < 8; i++) settings.newMultiplayerColorDefinition(`${i}`)
  Object.assign(G, { TheMultiplayerSettings: settings, TheGameState: { realMapPathToPortableMapPath: (path: string) => path, portableMapPathToRealMapPath: (path: string) => path } })
  try {
    for (const [players, colours] of [[8, 8], [64, 64]] as const) {
      const game = new SkirmishGameInfo(), read = new SkirmishGameInfo()
      for (const it of [game, read]) it.init()
      game.enterGame()
      game.setMap('maps\\small\\small.map')
      for (let i = 0; i < players; i++) {
        game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
        game.getSlot(i)!.setColor(i)
      }
      const text = GameInfoToAsciiString(game)
      settings.dropColorsForMany()
      assert.ok(ParseAsciiStringToGameInfo(read, text), text)
      assert.equal(settings.getNumColors(), colours)
      assert.deepEqual(Array.from({ length: players }, (_, i) => read.getSlot(i)!.getColor()), Array.from({ length: players }, (_, i) => i))
    }
  } finally {
    Object.assign(G, before)
  }
})

test('who had fallen before a match of many was saved is not said to be beaten again when it is loaded, and who falls behind it is', () => {
  const names = ['TheGameLogic', 'ThePartitionManager', 'TheGameClient', 'TheInGameUI', 'TheAudio', 'TheGameInfo', 'TheRecorder', 'TheNameKeyGenerator'] as const, before = Object.fromEntries(names.map(name => [name, G[name]])), said: string[] = []
  Object.assign(G, {
    TheGameLogic: { getFrame: () => 54000 }, ThePartitionManager: { revealMapForPlayerPermanently: () => {} }, TheGameClient: { updateFakeDrawables: () => {} }, TheAudio: { addAudioEvent: () => 0 }, TheGameInfo: null,
    TheInGameUI: { message_AsciiString: (_label: string, name: string) => void said.push(name) }, TheRecorder: { isMultiplayer: () => true }, TheNameKeyGenerator: { nameToKey: () => -1 },
  })
  try {
    for (const [count, expected] of [[64, ['42']], [8, ['2', '4', '6', '8', '5']]] as const) {
      const standing = new Set(Array.from({ length: count }, (_, i) => i + 1).filter(i => i === 1 || i % 2 === 1 || i === 42))
      const players = Array.from({ length: count }, (_, i) => ({
        m_isPlayerDead: !standing.has(i + 1), isLocalPlayer: () => i === 0, hasAnyBuildings_KindOfMaskType: () => standing.has(i + 1), getPlayerIndex: () => i + 1, getPlayerDisplayName: () => `${i + 1}`,
        getPlayerNameKey: () => 0, killPlayer: () => {}, getRelationship: () => 0, getDefaultTeam: () => null,
      })) as unknown as Player[]
      const victory = new VictoryConditions()
      victory.setVictoryConditions(VictoryType.VICTORY_NOBUILDINGS)
      players.forEach((player, i) => (victory.m_players[i] = player))
      victory.m_localSlotNum = 0
      victory.keepFallen()
      said.length = 0
      victory.update()
      standing.delete(count === 64 ? 42 : 5)
      victory.update()
      assert.deepEqual(said, expected)
    }
  } finally {
    Object.assign(G, before)
  }
})

test('the names of scripts and teams have as many digits for a place as in the Rust engine, or whoever loads a match of many does not find those of its first ten places', () => {
  const before = G.TheGameInfo
  try {
    for (const [players, names] of [[2, ['2', '7']], [8, ['2', '7']], [10, ['2', '9']], [11, ['02', '10']], [64, ['02', '63']]] as const) {
      const game = new SkirmishGameInfo()
      for (let i = 0; i < players; i++) game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
      G.TheGameInfo = game
      assert.deepEqual([2, Number(names[1])].map(numberOfPlace), names)
    }
    G.TheGameInfo = null
    assert.equal(numberOfPlace(2), '2', 'a mission')
  } finally {
    G.TheGameInfo = before
  }
})

// Nine computers on a map for sixteen: one of them got the fifteenth place, the settings named nine slots, and the engine in Rust did not understand them.
test('the settings name a slot for each place of the map, also when fewer play on it', () => {
  const before = { TheMapCache: G.TheMapCache, TheGameInfo: G.TheGameInfo }, game = new SkirmishGameInfo()
  const slots = (): number => GameInfoToAsciiString(game).split('S=').at(-1)!.split(':').filter(slot => /^[HCOX]/.test(slot)).length
  for (let i = 0; i < 9; i++) game.getSlot(i)!.setState(SlotState.SLOT_MED_AI)
  try {
    for (const [places, expected, name] of [[16, 16, '02'], [64, 64, '02'], [8, 9, '2'], [2, 9, '2']] as const) {
      Object.assign(G, { TheMapCache: { findMap: () => ({ m_numStarts: places }) }, TheGameInfo: game })
      assert.deepEqual([slots(), numberOfPlace(2)], [expected, name], `a map for ${places}`)
    }
  } finally {
    Object.assign(G, before)
  }
})

test('the name of whoever has a dark colour can be read on a dark window', () => {
  const light = (color: number): number => 0.299 * (color >> 16 & 255) + 0.587 * (color >> 8 & 255) + 0.114 * (color & 255)
  for (const color of MORE_COLOURS) assert.ok(light(onDark(color | 0xff000000)) > 120, color.toString(16))
  assert.equal(onDark(0xff_ff_e0_00 | 0) >>> 0, 0xffffe000, 'and a light one stays as it is')
})

test('the window of a room has controls for eight, and is brought up to date with more people and computers in it', () => {
  const room = new SkirmishGameInfo(), before = { ...G }
  Object.assign(G, { TheMapCache: { findMap: () => ({ m_isOfficial: true }) }, TheWindowManager: { winGetFocus: () => null } })
  room.init()
  room.enterGame()
  room.getSlot(20)!.setState(SlotState.SLOT_PLAYER, 'Ann')
  room.getSlot(40)!.setState(SlotState.SLOT_BRUTAL_AI)
  EnableSlotListUpdates(true)
  assert.doesNotThrow(() => UpdateSlotList(room, [], [], [], [], null, null, []))
  Object.assign(G, before)
})
