// Pictures of what stands on the map are read while the game runs, a few in each round. The list of it is made once, and whoever had died by the time his turn came ended the whole game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lessHurt } from '../src/browser/cratemodels.ts'
import { Crate, Drawable, G, ModelConditionFlags, ModelConditionFlagType, ModuleData, type RenderObjClass, ThingTemplate, W3DDisplay, W3DModelDraw, readAhead, startReadingAhead } from '../src/engine/all.ts'

test('whoever dies while pictures are still read does not end the game', () => {
  const read: string[] = []
  const stand = (name: string, x: number): Drawable => {
    let isRead = false
    const picture = { Is_Initialized: () => isRead, Init: () => { isRead = true; read.push(name) } }
    const model = { Get_Material_Info: () => ({ Texture_Count: () => 1, Peek_Texture: () => picture }), Get_Num_Sub_Objects: () => 0 } as unknown as RenderObjClass
    const module = Object.assign(Object.create(W3DModelDraw.prototype) as W3DModelDraw, { m_renderObject: model })
    return Object.assign(Object.create(Drawable.prototype) as Drawable, { m_modules: [[module], null], m_isModelDirty: false, m_row: 0, getObject: () => null, getPosition: () => ({ x, y: 0 }) })
  }
  const first = stand('first', 1), second = stand('second', 2), third = stand('third', 3)
  Object.assign(first, { m_nextDrawable: second })
  Object.assign(second, { m_nextDrawable: third })
  Object.assign(third, { m_nextDrawable: null })
  Object.assign(G, {
    TheWritableGlobalData: { m_timeOfDay: 0, m_weather: 0 }, TheGameClient: { firstDrawable: () => first }, TheGameLogic: { isInGame: () => true, isInShellGame: () => false, getFirstObject: () => null },
    TheTeamFactory: { m_prototypes: new Map() }, TheSidesList: { getNumSides: () => 0 },
  })
  startReadingAhead()
  assert.equal(readAhead(), true)
  assert.deepEqual(read, ['first'])
  Object.assign(second, { m_modules: [null, null], m_row: -1 }) // What Drawable.destroy and GameClient.destroyDrawable leave.
  while (readAhead());
  assert.deepEqual(read, ['first', 'third'])
})

const { MODELCONDITION_DAMAGED: DAMAGED, MODELCONDITION_REALLY_DAMAGED: REALLY_DAMAGED, MODELCONDITION_RUBBLE: RUBBLE } = ModelConditionFlagType
const flagsOf = (...on: number[]): ModelConditionFlags => { const flags = new ModelConditionFlags(); on.forEach(flag => flags.set(flag, true)); return flags }

// On a slow line a hospital that had fallen stood there whole for two seconds, until the file of its heap had come.
test('ours that is less hurt stands for what is hit, and not for what is a heap already', () => {
  const states = ([['whole', [flagsOf()]], ['hit', [flagsOf(DAMAGED)]], ['ruin', [flagsOf(REALLY_DAMAGED, RUBBLE)]], ['heap', [flagsOf(RUBBLE)]]] as const).map(([m_modelName, m_conditionsYesVec]) => ({ m_modelName, m_conditionsYesVec }))
  const findBestInfo = (asked: ModelConditionFlags) => states.find(({ m_conditionsYesVec: [flags] }) => [DAMAGED, REALLY_DAMAGED, RUBBLE].every(flag => flags!.test(flag) === asked.test(flag)))
  const house = { getDrawModuleInfo: () => ({ getCount: () => 1, getNthData: () => ({ getAsW3DModelDrawModuleData: () => ({ m_conditionStates: states, findBestInfo }) }) }) } as unknown as ThingTemplate
  assert.deepEqual(states.map(({ m_modelName }) => lessHurt(house, m_modelName)), [[], ['whole'], ['hit', 'whole'], []])
})

// All that the players of a game can come to have was on the graphics card after a minute, in each state and with each movement: nine parts in ten of it nobody ever saw.
test('the crate learns what somebody has in all its states, and what he can build as it is new', t => {
  const learnt: string[] = [], expected: string[] = [], looks = { new: flagsOf(), hit: flagsOf(REALLY_DAMAGED, RUBBLE), ruin: flagsOf(RUBBLE) }
  const thing = (name: string, builds: string[] = [], leaves: string[] = []): ThingTemplate => {
    const states = Object.entries(looks).map(([look, flags]) => ({ m_modelName: `${name} ${look}`, m_conditionsYesVec: [flags], m_animations: [], m_turrets: [], m_weaponRecoilBoneName: [], readFiles: () => ({ name: `${name} ${look}`, Get_Material_Info: () => null, Get_Num_Sub_Objects: () => 0 }) }))
    const data = { getAsW3DModelDrawModuleData: () => data, getStatesForTimeAndWeather: () => states, findBestInfo: () => states[0], m_okToChangeModelColor: false }
    return Object.assign(Object.create(ThingTemplate.prototype) as ThingTemplate, {
      m_weaponTemplateSets: [], m_buildVariations: [], getName: () => name, getAssetScale: () => 1, friend_getCommandSetString: () => builds.join(), getDrawModuleInfo: () => ({ getCount: () => 1, getNthData: () => data }), getBehaviorModuleInfo: () => ({ getCount: () => 1, getNthData: () => Object.assign(new ModuleData(), { leaves }) }), isBuildableItem: () => name !== 'wreck',
    })
  }
  const things = new Map([thing('builder', ['house'], ['wreck', 'wheel']), thing('house', ['tank']), thing('tank'), thing('wreck', [], ['tower', 'tank'])].map(it => [it.getName(), it]))
  let first: unknown = null, last = 0
  const comes = (name: string): void => { const next = first, id = ++last; first = { getID: () => id, getTemplate: () => things.get(name), getControllingPlayer: () => ({ isPlayableSide: () => true, getPlayerColor: () => 0 }), getNextObject: () => next } }
  Object.assign(Crate, { rows: { putsColorIn: () => true, expect: (names: Iterable<string>) => void expected.push(...names), learn: ({ name }: { name: string }) => { learnt.push(name); return true }, learnAnimation() {} } })
  t.after(() => void Object.assign(Crate, { rows: null }))
  Object.assign(G, {
    TheGameLogic: { isInGame: () => true, isInShellGame: () => false, getFirstObject: () => first }, TheThingFactory: { findTemplate: (name: string) => things.get(name) ?? null },
    TheControlBar: { findCommandSet: (names: string) => ({ getCommandButton: (i: number) => { const name = names.split(',')[i]; return name ? { getThingTemplate: () => things.get(name) } : null } }) },
  })
  W3DDisplay.m_assetManager = { Render_Obj_Exists: () => true, Waits_For_HAnim: () => false, Create_Render_Obj_char_float_int_char_char: () => null } as never
  comes('builder')
  startReadingAhead()
  while (readAhead());
  assert.deepEqual(learnt.splice(0), ['builder new', 'builder hit', 'builder ruin', 'house new', 'wreck new'])
  // All of a wreck's pieces lie there at once, and the files of ours for them came when they had gone again. And what he is when he is dead is there as suddenly.
  assert.deepEqual(expected, ['builder ruin', 'wreck', 'wreck new', 'tower', 'tank', 'wheel'])
  comes('house')
  while (readAhead());
  assert.deepEqual(learnt, ['house hit', 'house ruin', 'tank new'])
  // It broke, and with it the whole game: whoever draws without the crate has nobody to teach.
  comes('tank')
  assert.equal(readAhead(), true)
  Object.assign(Crate, { rows: null })
  while (readAhead());
  assert.deepEqual(learnt.slice(3), ['tank hit'])
})
