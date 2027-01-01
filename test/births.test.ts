// New things of a set that make others: `builds` (docs/balance.md), with rules that are made up here.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  applyChanges, ArmorStore, ControlBar, G, GameTextManager, INI, INILoadType, LocomotorStore, ModuleFactory, NameKeyGenerator, ScienceStore, SpecialPowerStore, ThingFactory, UpgradeCenter, WeaponStore,
} from '../src/engine/all.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'

const RULES = `Object Mason
 DisplayName = OBJECT:Mason
 KindOf = DOZER
 CommandSet = MasonBar
End
Object FakeTower
 DisplayName = OBJECT:Tower
 KindOf = STRUCTURE FS_FAKE
End
Object Tower
 DisplayName = OBJECT:Tower
 KindOf = STRUCTURE
End
Object Wall
 DisplayName = OBJECT:Wall
 KindOf = STRUCTURE
End
Object Soldier
 DisplayName = OBJECT:Soldier
End
CommandButton BuildTower
 Command = DOZER_CONSTRUCT
 Object = Tower
End
CommandButton BuildWall
 Command = DOZER_CONSTRUCT
 Object = Wall
End
CommandButton Train
 Command = UNIT_BUILD
 Object = Soldier
End
CommandButton Halt
 Command = STOP
End
CommandButton Sell
 Command = SELL
End
CommandSet MasonBar
 1 = BuildTower
 2 = BuildWall
 14 = Halt
End
CommandSet OfSomeBuilding
 14 = Sell
End
CommandSet OfSomeUnit
 14 = Halt
End
`
const TEXTS = ['Mason', 'Soldier', 'Tower', 'Wall'].map(text => ({ label: `OBJECT:${text}`, text, speech: '' }))
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

before(() => {
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(), TheThingFactory: new ThingFactory(), TheModuleFactory: new ModuleFactory(), TheWeaponStore: new WeaponStore(), TheArmorStore: new ArmorStore(), TheLocomotorStore: new LocomotorStore(),
    TheScienceStore: new ScienceStore(), TheSpecialPowerStore: new SpecialPowerStore(), TheUpgradeCenter: new UpgradeCenter(), TheGameText: Object.assign(new GameTextManager(), { m_stringInfo: TEXTS, m_stringLUT: TEXTS, m_textCount: TEXTS.length }),
    ThePlayerTemplateStore: { m_playerTemplates: [] }, TheWritableGlobalData: quiet(), TheControlBar: Object.assign(Object.create(ControlBar.prototype), { m_commandButtons: null, m_commandSets: null }),
    TheFileSystem: quiet({ openFile: () => ({ readEntireAndClose: () => new TextEncoder().encode(RULES) }) }),
  })
  G.TheNameKeyGenerator!.init()
  G.TheModuleFactory!.init()
  new INI().load('rules', INILoadType.INI_LOAD_OVERWRITE, null)
})
const barOf = (name: string): (string | undefined)[] => G.TheControlBar!.findCommandSet(G.TheThingFactory!.findTemplate(name, false)!.friend_getCommandSetString())!.m_command.map(button => button?.getThingTemplate()?.getName() ?? button?.getName()).filter(Boolean)

test('who has a bar of his own builds what stands in it and nothing else, in this order', () => {
  const { list, mistakes } = compile('"Gardener": { like: "Mason", builds: ["Spire", "Wall"] }\n"Spire": { like: "Tower" }')
  assert.deepEqual(mistakes, [])
  assert.equal(whyNot(list), null, 'a list with it is one that somebody else may send')
  assert.match(whyNot(list.replace(/(\*Pack_Gardener_Bar\*\*\d+\*)\w+/, '$1Sell'))!, /^no set says this/, 'and one in which he sells is none')
  applyChanges(list)
  assert.deepEqual([barOf('Pack_Gardener'), barOf('Mason')], [['Pack_Spire', 'Wall', 'Halt'], ['Tower', 'Wall', 'Halt']])
  applyChanges('')
})

test('whoever cannot build a thing is told so', () => {
  const lines = (text: string): string[] => compile(text).mistakes.map(({ line, text }) => `${line} ${text}`)
  assert.match(lines('"Gardener": {\n like: "Mason",\n builds: ["Soldier"] }')[0]!, /^3 Soldier is nothing that Mason could build/)
  assert.match(lines('"Officer": { like: "Soldier", builds: ["Soldier"] }')[0]!, /Soldier builds nothing and trains nobody/)
  assert.match(lines('"Gardener": { like: "Mason", builds: ["Spyre"] }\n"Spire": { like: "Tower" }')[0]!, /There is no "Spyre"/)
})

test('a new building is like the real one, and not like the one that only looks so', () => {
  const { list, mistakes } = compile('"Spire": { like: "Tower" }')
  assert.deepEqual([mistakes, /\+\*Object\*Pack_Spire\*(\w+)/.exec(list)?.[1]], [[], 'Tower'])
})
