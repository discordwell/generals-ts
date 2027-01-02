// Where the first game has less than Zero Hour: texts, a picture, a key and a colour.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Dict, G, GadgetGameMessage, GameMakeColor, GameMessage, GameMessage_Type, GameTextManager, type GameWindow, GUICommandType, InitSkirmishGameGadgets, KEY_STATE_DOWN, KindOfType, MapCache, MappableKeyType, MetaEventTranslator, MetaMap, Object as GameObject, RTS, SkirmishBattleHonors, SlotState, W3DRadar, WaterTransparencySetting,
  BRUTAL, GameInfoToAsciiString, Money, ParseAsciiStringToGameInfo, PlayedBy, RULES_LARGE_BATTLES, RULES_ORIGINAL, SkirmishGameInfo, populateMapListboxNoReset, whyNoBrutal,
} from '../src/engine/all.ts'
import { firstSoldiers } from '../src/browser/page/edit/gamenames.ts'

RTS.GENERALS = true
/** A part of the engine that does nothing but this. */
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

test('a map that is beaten by as many brutal armies as fit on it has the gold star', t => {
  t.mock.method(SkirmishBattleHonors.prototype, 'load', () => true)
  t.mock.method(SkirmishBattleHonors.prototype, 'getEnduranceMedal', (_map: string, of: SlotState) => (of === SlotState.SLOT_BRUTAL_AI ? 1 : 0))
  const maps = new MapCache()
  maps.set('maps\\small\\small.map', { m_numPlayers: 2, m_numStarts: 2, m_isMultiplayer: true, m_displayName: 'Small' } as never)
  const sent: unknown[] = []
  Object.assign(G, {
    TheMapCache: maps,
    TheMappedImageCollection: { findImageByName: (name: string) => (name === 'RedYell_Star' ? null : { name, getImageWidth: () => 10 }) },
    TheWindowManager: quiet({ winSendSystemMsg: (_window: unknown, message: number, a: { data?: unknown; x?: number }, b: unknown) => {
      if (message === GadgetGameMessage.GLM_ADD_ENTRY) sent.push((a.data as { name?: string } | null)?.name ?? a.data)
      if (message === GadgetGameMessage.GLM_SET_ITEM_DATA) sent.push(b)
      return 0
    } }),
  })
  const rows = Array.from({ length: 10 }, () => ({ listHeight: 0, cell: [] }))
  populateMapListboxNoReset(quiet({ winGetUserData: () => ({ columns: 2, columnWidth: [10, 100], listLength: 10, endPos: 0, displayPos: 0, displayHeight: 10, listData: rows, slider: null }) }), true, true)
  assert.deepEqual(sent.slice(0, 4), ['Star-Gold', 'Small', 'maps\\small\\small.map', 3])
})

test('the armies of the skirmish menu have no tool tips', () => {
  const tips: string[] = []
  Object.assign(G, {
    TheSkirmishGameInfo: quiet({ getSlot: () => quiet(), getConstSlot: () => quiet() }), TheMultiplayerSettings: quiet({ getColor: () => quiet() }), TheThingTemplateStore: quiet(), ThePlayerTemplateStore: quiet(), TheGameText: quiet(), TheMappedImageCollection: quiet(), TheMouse: quiet(),
    TheNameKeyGenerator: quiet({ nameToKey: (name: string) => name }),
    TheWindowManager: quiet({ winGetWindowFromId: (_parent: unknown, id: string) => (id.endsWith(':ListboxInfo') ? null : quiet({ winSetTooltipFunc: () => void (id.includes('PlayerTemplate') && tips.push(id)) })) }),
  })
  InitSkirmishGameGadgets()
  assert.deepEqual(tips, [])
})

test('F plays a recording fast, and what is said about it is no missing text', () => {
  const said: string[] = []
  const texts = new GameTextManager()
  texts.m_stringInfo = []
  texts.m_stringLUT = []
  G.TheMetaMap = new MetaMap()
  G.TheMetaMap.generateMetaMap()
  Object.assign(G, {
    ThePlayerList: { getLocalPlayer: () => quiet() }, TheGameText: texts, TheWritableGlobalData: { m_TiVOFastMode: false }, TheGameClient: { getFrame: () => 10 }, TheShell: { isShellActive: () => false }, TheGameLogic: { isInReplayGame: () => true },
    TheInGameUI: { message: (text: string) => void said.push(text) },
  })
  const press = new GameMessage(GameMessage_Type.MSG_RAW_KEY_DOWN)
  press.appendIntegerArgument(MappableKeyType.MK_F)
  press.appendIntegerArgument(KEY_STATE_DOWN)
  const keys = new MetaEventTranslator()
  for (const isFast of [true, false]) {
    keys.translateGameMessage(press)
    assert.equal(G.TheWritableGlobalData!.m_TiVOFastMode, isFast)
  }
  assert.deepEqual(said, ['Fast Forward is on', 'Fast Forward is off'])
})

test('the radar shows water in the blue of the first game, whose files do not say one', () => {
  const drawn = new Set<number>()
  const radar = Object.assign(Object.create(W3DRadar.prototype) as W3DRadar, {
    m_textureWidth: 2, m_textureHeight: 2, m_mapExtent: { lo: { z: 0 }, hi: { z: 50 } }, m_terrainTexture: { Get_Surface_Level: () => ({ DrawPixel: (_x: number, _y: number, color: number) => void drawn.add(color), Release_Ref: () => {} }) },
    radarToWorld2D: () => {},
  })
  Object.assign(G, { TheWaterTransparency: new WaterTransparencySetting(), TheTerrainLogic: { findBridgeAt: () => null } })
  radar.buildTerrainTexture({ isUnderwater: (_x: number, _y: number, water: { value: number } | null, ground?: { value: number }) => {
    if (water) water.value = 10
    if (ground) ground.value = 10
    return true
  } } as never)
  assert.deepEqual([...drawn], [GameMakeColor(140, 140, 255, 255)])
})

test('a sound that plays once, of an object that stands on the map, is not switched off by the map', () => {
  let switched = 0
  const drawable = quiet({ getBaseSoundAmbientInfo: () => ({ isPermanentSound: () => false }), enableAmbientSoundFromScript: () => void switched++ })
  G.TheNameKeyGenerator = quiet({ nameToKey: () => 1 })
  GameObject.prototype.updateObjValuesFromMapProperties.call(quiet({ getDrawable: () => drawable, setTimeAndWeather: () => {} }), new Dict())
  assert.equal(switched, 0)
})

test('the settings of a game have only the keys that the first game reads, and the rules behind the eighth slot', () => {
  Object.assign(G, {
    TheGameState: { realMapPathToPortableMapPath: (path: string) => path, portableMapPathToRealMapPath: (path: string) => path },
    TheWritableGlobalData: { m_defaultStartingCash: new Money() }, TheMapCache: { getMapExtension: () => 'map', findMap: () => null },
  })
  const game = new SkirmishGameInfo()
  game.setMap('maps\\small\\small.map')
  game.setRules(RULES_LARGE_BATTLES)
  const settings = GameInfoToAsciiString(game)
  assert.deepEqual(settings.split(';').map(part => part.split('=')[0]), ['M', 'MC', 'MS', 'SD', 'C', 'S', ''])
  assert.equal(settings.split('S=').at(-1)!.split(':')[8], 'R1')
  const read = new SkirmishGameInfo()
  assert.ok(ParseAsciiStringToGameInfo(read, settings))
  assert.equal(read.getRules(), RULES_LARGE_BATTLES)
  assert.equal(read.getProRules(), '')
})

test('a game says the rules that its players have agreed on, and one that nobody here knows is refused', () => {
  const game = new SkirmishGameInfo()
  game.setMap('maps\\small\\small.map')
  const before = GameInfoToAsciiString(game)
  game.setProRules('noSuperweapons,silos1,hackers4')
  const settings = GameInfoToAsciiString(game)
  assert.equal(settings, before.replace(/;$/, 'PnoSuperweapons,silos1,hackers4:;'))
  const read = new SkirmishGameInfo()
  assert.ok(ParseAsciiStringToGameInfo(read, settings))
  assert.equal(read.getProRules(), 'noSuperweapons,silos1,hackers4')
  for (const wrong of ['aRuleOfTomorrow', 'hackers', 'hackers0', 'hackers100', 'noSuperweapons1', 'silos3', 'hackers4,']) {
    assert.ok(!ParseAsciiStringToGameInfo(new SkirmishGameInfo(), settings.replace(/P[^:]*:/, `P${wrong}:`)), wrong)
  }
})

test('Brutal stands in the settings of a game by its own letter, and where the engine in TypeScript plays one reads that it is not there', () => {
  const game = new SkirmishGameInfo()
  game.setMap('maps\\small\\small.map')
  game.getSlot(0)!.setState(SlotState.SLOT_PLAYER, 'Player')
  game.getSlot(1)!.setState(SlotState.SLOT_HARDEST_AI)
  game.getSlot(2)!.setState(SlotState.SLOT_BRUTAL_AI)
  const settings = GameInfoToAsciiString(game), read = new SkirmishGameInfo()
  assert.match(settings, /:CB,[^:]*:CH,/)
  assert.ok(ParseAsciiStringToGameInfo(read, settings))
  assert.deepEqual([1, 2].map(i => [read.getSlot(i)!.getState(), read.getSlot(i)!.isAI(), read.getSlot(i)!.isOccupied()]), [[SlotState.SLOT_HARDEST_AI, true, true], [SlotState.SLOT_BRUTAL_AI, true, true]])
  assert.equal(read.getSlot(1)!.getName(), BRUTAL)
  assert.match(whyNoBrutal(RULES_LARGE_BATTLES), /plays like Hard/)
  PlayedBy.engine = 'rust1.0'
  try {
    assert.equal(whyNoBrutal(RULES_LARGE_BATTLES), '')
    assert.match(whyNoBrutal(RULES_ORIGINAL), /needs the rules Optimized/)
  } finally {
    PlayedBy.engine = ''
  }
})

test('a new group of the editor has a soldier in the first game too, whose barracks have no mark', () => {
  const man = { getName: () => 'Man', isKindOf: (kind: number) => kind === KindOfType.KINDOF_INFANTRY || kind === KindOfType.KINDOF_CAN_ATTACK }
  const barracks = { getDefaultOwningSide: () => 'North', isKindOf: (kind: number) => kind === KindOfType.KINDOF_STRUCTURE, friend_getCommandSetString: () => 'trains', friend_getNextTemplate: () => null }
  const set = { getCommandButton: (slot: number) => (slot === 1 ? { getCommandType: () => GUICommandType.GUI_COMMAND_UNIT_BUILD, getThingTemplate: () => man } : null) }
  Object.assign(G, { TheThingFactory: { firstTemplate: () => barracks }, TheControlBar: { findCommandSet: (name: string) => (name === 'trains' ? set : null) } })
  assert.deepEqual(firstSoldiers(), { North: 'Man' })
})
