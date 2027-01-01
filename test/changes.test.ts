// A list of changes (docs/balance.md) done to rules that are made up here, and taken back. rust/rules/tests/rules.rs does the same to the same rules, and judge/rustrules.ts --balance to those of the game in both engines.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  applyChanges, ArmorStore, ControlBar, DamageType, G, GameTextManager, INI, INILoadType, isForbidden, LocomotorSetType, LocomotorStore, ModuleFactory, MOST, NameKeyGenerator, type Player, RecorderClass, ScienceStore, SpecialPowerStore, ThingFactory,
  type ThingTemplate, UpgradeCenter, WeaponStore,
} from '../src/engine/all.ts'

const RULES = `Weapon Gun
 PrimaryDamage = 10
 DelayBetweenShots = 1000
End
Armor Skin
 Armor = FLAME 50%
End
Locomotor Feet
 Speed = 30
End
Object Hut
End
Object Soldier
 BuildCost = 500
 Body = ActiveBody Body_1
  MaxHealth = 300
  InitialHealth = 300
 End
 Behavior = AIUpdateInterface AI_1
 End
 Locomotor = SET_NORMAL Feet
 WeaponSet
  Conditions = None
  Weapon = PRIMARY Gun
 End
 ArmorSet
  Conditions = None
  Armor = Skin
 End
End
ObjectReskin Guard Soldier
End
`
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

before(() => {
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(), TheThingFactory: new ThingFactory(), TheModuleFactory: new ModuleFactory(), TheWeaponStore: new WeaponStore(), TheArmorStore: new ArmorStore(), TheLocomotorStore: new LocomotorStore(),
    TheScienceStore: new ScienceStore(), TheSpecialPowerStore: new SpecialPowerStore(), TheUpgradeCenter: new UpgradeCenter(), TheGameText: Object.assign(new GameTextManager(), { m_stringInfo: [], m_stringLUT: [] }), TheWritableGlobalData: quiet(), TheControlBar: Object.assign(Object.create(ControlBar.prototype), { m_commandButtons: null, m_commandSets: null }),
    TheFileSystem: quiet({ openFile: () => ({ readEntireAndClose: () => new TextEncoder().encode(RULES) }) }),
  })
  G.TheNameKeyGenerator!.init()
  G.TheModuleFactory!.init()
  new INI().load('rules', INILoadType.INI_LOAD_OVERWRITE, null)
})

const thing = (name: string): ThingTemplate => G.TheThingFactory!.findTemplate(name, false)!.getFinalOverride()
function look(name: string): Record<string, unknown> {
  const it = thing(name), ai = it.friend_getAIModuleInfo()!, weapon = it.m_weaponTemplateSets[0]!.m_template[0]!
  return {
    cost: it.m_buildCost, health: (it.getBehaviorModuleInfo().m_info.find(({ m_moduleTag }) => m_moduleTag === 'Body_1')!.second as unknown as { m_maxHealth: number }).m_maxHealth, damage: weapon.m_primaryDamage, pause: weapon.m_minDelayBetweenShots,
    flame: it.m_armorTemplateSets[0]!.m_template!.adjustDamage(DamageType.DAMAGE_FLAME, 100), speed: Math.round(ai.m_locomotorTemplates.get(LocomotorSetType.LOCOMOTORSET_NORMAL)![0]!.getFinalOverride().m_maxSpeed * 30),
    modules: it.getBehaviorModuleInfo().m_info.length,
  }
}
const AS_MADE = { cost: 500, health: 300, damage: 10, pause: 30, flame: 50, speed: 30, modules: 2 }
/** All that is in the stores, by name */
const counts = (): number[] => [G.TheThingFactory!.m_templateHashMap.size, G.TheWeaponStore!.m_weaponTemplateVector.length, G.TheArmorStore!.m_armorTemplates.size, G.TheLocomotorStore!.m_locomotorTemplates.size, G.TheThingFactory!.m_nextTemplateID]

test('who is named gets other numbers, whoever shares with him keeps his own, and afterwards all is as it was', () => {
  const before = counts()
  applyChanges('B1*a*1|=*Object*Soldier**BuildCost*700|=*Object*Soldier*Body_1*MaxHealth*450|+*Weapon*Gun_1b*Gun|=*Weapon*Gun_1b**PrimaryDamage*25|=*Weapon*Gun_1b**DelayBetweenShots*500|>*Weapon*Soldier*Gun*Gun_1b|' +
    '+*Armor*Skin_1b*Skin|=*Armor*Skin_1b**Armor*FLAME 10%25|>*Armor*Soldier*Skin*Skin_1b|+*Locomotor*Feet_1b*Feet|=*Locomotor*Feet_1b**Speed*60|>*Locomotor*Soldier*Feet*Feet_1b|#*Soldier*AutoHealBehavior*Heals|=*Object*Soldier*Heals*HealingAmount*5')
  assert.deepEqual(look('Soldier'), { cost: 700, health: 450, damage: 25, pause: 15, flame: 10, speed: 60, modules: 3 })
  assert.deepEqual(look('Guard'), AS_MADE)
  applyChanges('')
  assert.deepEqual([look('Soldier'), look('Guard'), counts()], [AS_MADE, AS_MADE, before])
})

test('a new thing is a copy of its own, and is gone afterwards', () => {
  const before = counts()
  applyChanges("B1*a*1|'*PACK:Mage*M%C3%A4ge|+*Object*Mage*Soldier|=*Object*Mage**DisplayName*PACK:Mage|=*Object*Mage**BuildCost*900|=*Object*Mage**Prerequisites*Object = Hut,Object = Soldier Hut")
  assert.deepEqual([look('Mage'), look('Soldier'), thing('Mage').getDisplayName(), thing('Mage').m_prereqInfo.length], [{ ...AS_MADE, cost: 900 }, AS_MADE, 'Mäge', 2])
  assert.notEqual(thing('Mage').getTemplateID(), thing('Soldier').getTemplateID())
  applyChanges('')
  assert.deepEqual([G.TheThingFactory!.findTemplate('Mage', false), counts(), G.TheThingFactory!.firstTemplate()!.getName()], [null, before, 'Guard'])
})

test('what is banned nobody builds, as long as that game lasts', () => {
  const player = quiet() as Player
  assert.equal(isForbidden(player, thing('Hut')), false)
  applyChanges('B1*a*1|-*Object*Hut')
  assert.deepEqual([isForbidden(player, thing('Hut')), isForbidden(player, thing('Soldier'))], [true, false])
  applyChanges('')
  assert.equal(isForbidden(player, thing('Hut')), false)
})

test('a list that cannot be leaves nothing behind', () => {
  const before = counts()
  for (const last of ['=*Object*Nobody**BuildCost*1', '=*Object*Soldier**NoSuchWord*1', '=*Object*Soldier*NoTag*MaxHealth*1', '+*Object*Hut*Soldier', '>*Weapon*Soldier*Gun*Nothing', '#*Soldier*NoSuchClass*x', '=*Object*Soldier**Prerequisites*Object = Hut,End', '-*Weapon*Gun']) {
    assert.throws(() => applyChanges(`B1*a*1|=*Object*Soldier**BuildCost*700|+*Object*Mage*Soldier|${last}`), new RegExp('INI|Unknown|none'), last)
    assert.deepEqual([look('Soldier'), counts()], [AS_MADE, before], last)
  }
})

test('the settings of a recording are read as a whole, also when a set stands in them, and what else it says as far as the original reads it', () => {
  const text = `US=1;S=X:X:B1*long*1${'|-*Object*Hut'.repeat(1000)}:;`, bytes = new TextEncoder().encode(`${text}\0${'a'.repeat(3000)}\0`)
  let at = 0
  const file = quiet({ read: (buffer: Uint8Array, size: number) => {
    buffer.set(bytes.subarray(at, at + size))
    at += size
    return size
  } })
  const recorder: RecorderClass = Object.assign(Object.create(RecorderClass.prototype), { m_file: file })
  assert.deepEqual([recorder.readAsciiString(MOST.list + 1024), recorder.readAsciiString().length], [text, 1023])
})
