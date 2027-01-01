// A list of changes (docs/balance.md) done to rules that are made up here, and taken back. rust/rules/tests/rules.rs does the same to the same rules, and judge/rustrules.ts --balance to those of the game in both engines.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  applyChanges, ArmorStore, ControlBar, DamageType, G, GameTextManager, INI, INILoadType, isForbidden, kindsOf, LocomotorSetType, LocomotorStore, ModuleFactory, MOST, NameKeyGenerator, type Player, readChanges, RecorderClass, ScienceStore, SpecialPowerStore, ThingFactory,
  type ThingTemplate, UpgradeCenter, WeaponStore,
} from '../src/engine/all.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'
import { differences } from '../src/packs/differences.ts'

const RULES = `Object Shell
End
Weapon Gun
 PrimaryDamage = 10
 ProjectileObject = Shell
 DelayBetweenShots = 1000
End
Armor Skin
 Armor = FLAME 50%
End
Locomotor Feet
 Speed = 30
End
Object Hut
 DisplayName = OBJECT:Hut
 CommandSet = Bar
End
Object Soldier
 DisplayName = OBJECT:Soldier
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
Weapon Bow
 PrimaryDamage = 5
 DelayBetweenShots = Min:100 Max:1000
End
Object Archer
 DisplayName = OBJECT:Archer
 ButtonImage = Small
 SelectPortrait = Large
 WeaponSet
  Conditions = None
  Weapon = PRIMARY Bow
 End
End
Object Market
 KindOf = FS_TECHNOLOGY
End
ObjectReskin Guard Soldier
End
Upgrade Upgrade_Flag
 DisplayName = UPGRADE:Flag
 BuildCost = 1000
End
CommandButton Train
 Command = UNIT_BUILD
 Object = Soldier
End
CommandSet Bar
 1 = Train
End
`
const TEXTS = [['OBJECT:Archer', 'Archer'], ['OBJECT:Hut', 'Hut'], ['OBJECT:Soldier', 'Soldier'], ['UPGRADE:Flag', 'Flag']].map(([label, text]) => ({ label, text, speech: '' }))
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

before(() => {
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(), TheThingFactory: new ThingFactory(), TheModuleFactory: new ModuleFactory(), TheWeaponStore: new WeaponStore(), TheArmorStore: new ArmorStore(), TheLocomotorStore: new LocomotorStore(),
    TheScienceStore: new ScienceStore(), TheSpecialPowerStore: new SpecialPowerStore(), TheUpgradeCenter: new UpgradeCenter(), TheGameText: Object.assign(new GameTextManager(), { m_stringInfo: TEXTS, m_stringLUT: TEXTS, m_textCount: TEXTS.length }), ThePlayerTemplateStore: { m_playerTemplates: [] }, TheWritableGlobalData: quiet(), TheControlBar: Object.assign(Object.create(ControlBar.prototype), { m_commandButtons: null, m_commandSets: null }),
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

test('a thing is changed also for whoever does not ask for its last override', () => {
  // As the original does where it asks how long something takes to build
  const first = G.TheThingFactory!.findTemplate('Soldier', false)!
  applyChanges('B1*a*1|=*Object*Soldier**BuildTime*7|=*Object*Soldier**Prerequisites*Object = Hut')
  assert.deepEqual([first.getBuildTime(), first.m_prereqInfo.length, G.TheThingFactory!.findTemplate('Hut', false)!.m_isBuildFacility], [7, 1, true])
  applyChanges('')
  assert.deepEqual([first.getBuildTime(), first.m_prereqInfo.length, G.TheThingFactory!.findTemplate('Hut', false)!.m_isBuildFacility], [1, 0, false])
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

/** What comes of a set as somebody writes it */
function written(text: string): string {
  const { list, mistakes } = compile(text)
  assert.deepEqual(mistakes, [])
  return list
}

test('a set says it in shares and new numbers, and the later of two entries counts', () => {
  applyChanges(written('"soldier": { price: "+20%", health: 450, damage: "x2", reload: 2, speed: "-50%", armor: { flame: "10%" } }, "Soldier ": { health: 600, price: 500 }'))
  assert.deepEqual([look('Soldier'), look('Guard')], [{ cost: 500, health: 600, damage: 20, pause: 60, flame: 10, speed: 15, modules: 2 }, AS_MADE])
  applyChanges('')
})

test('a share is one of what the files say, also when a map played before has written over that, and the map has its way again behind it', () => {
  const upgrade = G.TheUpgradeCenter!.findUpgrade('Upgrade_Flag')!
  Object.assign(G, { TheGameEngine: { m_rulesOfFiles: new Map([[upgrade, { ...upgrade }]]) } })
  Object.assign(upgrade, { m_cost: 9000, m_displayNameLabel: 'UPGRADE:OfTheMap' })
  const list = written('"Flag": { price: "+50%" }')
  assert.match(list, /BuildCost\*1500/)
  assert.deepEqual([differences(list).map(({ title, what }) => `${title}: ${what.join()}`), upgrade.m_cost, whyNot(list)], [['Flag: price $1000 → $1500'], 9000, null])
  Object.assign(upgrade, { m_cost: 1000, m_displayNameLabel: 'UPGRADE:Flag' })
  Object.assign(G, { TheGameEngine: null })
})

test('a new thing of a set stands on the bar of its building, and the rest of the set knows it', () => {
  const list = written('"Mage": { like: "Soldier", at: "Hut", price: 900, heals: { amount: 5 } }, "Mage ": { damage: 1 }, limit: { "Mage": 2 }')
  applyChanges(list)
  const [, button] = G.TheControlBar!.findCommandSet('Bar')!.m_command
  assert.deepEqual([button!.getThingTemplate()!.getFinalOverride().getDisplayName(), look('Pack_Mage'), look('Soldier')], ['Mage', { ...AS_MADE, cost: 900, damage: 1, modules: 3 }, AS_MADE])
  applyChanges('')
  assert.deepEqual([G.TheControlBar!.findCommandSet('Bar')!.m_command[1], whyNot(list), whyNot(list.replace('BuildCost*900', 'BuildCost*9000000'))?.slice(0, 16)], [null, null, 'no set says this'])
})

test('a list from somebody who means ill is refused with a word, whatever it calls its fields', () => {
  for (const line of ['=*Object*Soldier**constructor*1', '=*Science*Soldier**toString*1', '=*CommandSet*Bar**__proto__*Train', '#*Soldier*ActiveBody*x', '=*Object*Soldier**BuildCost*nan', '=*Weapon*Gun**constructor*1', '=*Weapon*Gun*Body_1*PrimaryDamage*5']) assert.match(whyNot(`B1*a*1|${line}`) ?? 'taken', /^no set says this/, line)
})

test('what the pro rules call a thing goes by what the set of this game makes of it, whatever was played before', () => {
  applyChanges('')
  const market = thing('Market'), isMarket = (): boolean => kindsOf(market) !== 0
  assert.equal(isMarket(), false)
  applyChanges('B1*a*1|#*Market*AutoDepositUpdate*Money')
  assert.equal(isMarket(), true)
  applyChanges('')
  assert.equal(isMarket(), false)
})

test('a new thing can have the pictures of another one', () => {
  const list = written('"Mage": { like: "Soldier", at: "Hut", picture: "Archer" }')
  assert.equal(whyNot(list), null)
  applyChanges(list)
  const button = G.TheControlBar!.findCommandSet('Bar')!.m_command[1]!, { m_buttonImageName, m_selectedPortraitImageName } = thing('Pack_Mage')
  assert.deepEqual([button.m_buttonImageName, m_buttonImageName, m_selectedPortraitImageName], ['Small', 'Small', 'Large'])
  applyChanges('')
})

const SUM = '0'.repeat(64)
const inPack = (text: string, ...files: string[]): ReturnType<typeof compile> => compile(text, { mark: { address: 'some/body', version: '1', sum: SUM }, files: new Set(files) })
test('the look and the voices of a thing are files of its pack, and its shell looks otherwise than that of the others', () => {
  const { list, mistakes } = inPack('"Mage": { like: "Soldier", at: "Hut", model: "mage.glb", picture: "mage.png", sounds: { select: ["yes.ogg", "no.ogg"] }, primary: { throws: "ball.glb" } }\n"Soldier": { portrait: "mage.png" }', 'mage.glb', 'ball.glb', 'mage.png', 'yes.ogg', 'no.ogg')
  assert.deepEqual(mistakes, [])
  assert.equal(whyNot(list), null)
  const { all, pack } = readChanges(list)!
  assert.deepEqual(pack, { address: 'some/body', version: '1', sum: SUM })
  assert.deepEqual(all.flatMap(change => (change.does === '^' ? [[change.name, change.what, change.file]] : [])), [['Pack_Mage', 'model', 'mage.glb'], ['Pack_Mage', 'picture', 'mage.png'], ['Pack_Mage', 'select', 'yes.ogg'], ['Pack_Mage', 'select', 'no.ogg'], ['Pack.Shell1', 'model', 'ball.glb'], ['Soldier', 'portrait', 'mage.png']])
  applyChanges(list)
  const shellOf = (name: string): string | undefined => thing(name).m_weaponTemplateSets[0]!.m_template[0]!.m_projectileName
  assert.deepEqual([shellOf('Pack_Mage'), shellOf('Soldier')], ['Pack.Shell1', 'Shell'])
  applyChanges('')
})

test('whatever a pack names is there, and is of the sort that belongs there', () => {
  const lines = (...args: Parameters<typeof inPack>): string[] => inPack(...args).mistakes.map(({ text }) => text)
  assert.match(lines('"Soldier": { model: "mage.glb" }', 'men/Mage.glb')[0]!, /there is no mage\.glb in assets: men\/Mage\.glb\?/)
  assert.match(lines('"Soldier": { model: "mage.png" }', 'mage.png')[0]!, /model is a file in assets/)
  assert.match(lines('"Soldier": { sounds: { model: "mage.glb" } }', 'mage.glb')[0]!, /sounds has made, select/)
  assert.match(lines('"Flag": { model: "mage.glb" }', 'mage.glb')[0]!, /nothing that one sees/)
  assert.match(compile('"Soldier": { model: "mage.glb" }').mistakes[0]!.text, /A pack has/)
  assert.notEqual(inPack('name: "Nothing else"').list, '', 'a pack without rules says all the same which one it is')
})

test('a new thing that nobody builds needs no place, and one can be unarmed', () => {
  const list = written('"Mage": { like: "Soldier", shoots: "nothing" }')
  assert.equal(whyNot(list), null)
  applyChanges(list)
  assert.deepEqual([thing('Pack_Mage').m_weaponTemplateSets.some(set => set.hasAnyWeapons()), G.TheControlBar!.findCommandSet('Bar')!.m_command[1]], [false, null])
  applyChanges('')
})

test('a time between shots that goes by chance stays within its ends, also when the shortest is the longest that there is', () => {
  const list = written('"Archer": { reload: 3600 }')
  assert.deepEqual([/Min:\d+ Max:\d+/.exec(decodeURIComponent(list))?.[0], whyNot(list)], ['Min:3600000 Max:3600000', null])
})

test('all mistakes of a set are told at once, each with its line', () => {
  const { mistakes, list } = compile('{\n Soldir: { price: 1 },\n Soldier: { prise: 1, price: -5,\n  reload: 0 },\n ban: [Hut, "Hutt"],\n}')
  assert.deepEqual([mistakes.map(({ line }) => line), list], [[5], ''], 'a text that cannot be read has one')
  const more = compile('{\n Soldir: { price: 1 },\n Soldier: { prise: 1, price: -5,\n  reload: 0 },\n ban: ["Hut", "Soldiers"],\n}').mistakes
  assert.deepEqual(more.map(({ line, text }) => `${line} ${/\S+\?$|(\S+ )?\S+ is the least/.exec(text)?.[0]}`), ['2 Soldier?', '3 price?', '3 and $0 is the least', '4 0.03333 s is the least', '5 Soldier?'])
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
