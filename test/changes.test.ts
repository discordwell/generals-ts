// A list of changes (docs/balance.md) done to rules that are made up here, and taken back. rust/rules/tests/rules.rs does the same to the same rules, and judge/rustrules.ts --balance to those of the game in both engines.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  applyChanges, DamageType, G, isForbidden, kindsOf, LocomotorSetType, Looks, MOST, nameOfWord, type Player, readChanges, RecorderClass, type ThingTemplate,
} from '../src/engine/all.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'
import { differences } from '../src/packs/differences.ts'
import { quiet, useSmallRules } from './smallrules.ts'

before(useSmallRules)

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
  applyChanges("B1*a*1|'*PACK%3AMage*M%C3%A4ge|+*Object*Mage*Soldier|=*Object*Mage**DisplayName*PACK%3AMage|=*Object*Mage**BuildCost*900|=*Object*Mage**Prerequisites*Object = Hut,Object = Soldier Hut")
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

test('what comes in several forms has the price of whoever has the button, and the forms have the rest', () => {
  const at = (name: string) => thing(name).m_buildCost, before = [at('CartBase'), at('CartRed')]
  applyChanges(written('"Cart": { price: 300, health: "x2" }'))
  const body = thing('CartRed').getBehaviorModuleInfo().m_info[0]!.second as unknown as { m_maxHealth: number }
  assert.deepEqual([at('CartBase'), at('CartRed'), body.m_maxHealth], [300, before[1], 400])
  applyChanges('')
  applyChanges(written('ban: ["Cart"]'))
  assert.ok(isForbidden(quiet() as Player, thing('CartBase')))
  applyChanges('')
  assert.deepEqual([at('CartBase'), at('CartRed')], before)
})

test('where a unit and what a general chooses for his points have one name, a price is what somebody pays', () => {
  assert.match(written('"Archer": { price: 700 }'), /=\*Object\*Archer\*\*BuildCost\*700/)
  assert.doesNotMatch(written('"Archer": { price: 700 }'), /Science/)
  assert.match(written('"SCIENCE_Archer": { price: 2 }'), /Science/)
})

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

test('a share without an end is a mistake, also of what is nothing', () => {
  for (const share of [`"x${'9'.repeat(400)}"`, `"${'9'.repeat(400)}%"`]) assert.equal(compile(`{ Soldier: { scatter: ${share} } }`).mistakes.length, 1)
})

test('whose last word is the number of the game says nothing of it', () => {
  // The range of this weapon is 0, which nobody could ask for.
  const list = written('"Soldier": { range: 30, price: 700, armor: { flame: "10%" } }, "Soldier ": { primary: { range: "x2" }, price: 500, armor: { flame: "50%" }, health: 5 }')
  assert.deepEqual([whyNot(list), readChanges(list)!.all.length], [null, 2])
  assert.deepEqual(differences(list).map(({ what }) => what), [['health 300 → 5']])
})

test('whoever uncovers the map as far as he sees does so with another sight too', () => {
  const list = written('"Archer": { sight: 60 }')
  assert.deepEqual([list.includes('ShroudClearingRange'), whyNot(list)], [false, null])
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

test('a list made by hand cannot say what those who are asked to play with it would not hear of', () => {
  const hidden: [string, string][] = [
    ['a button is gone', '=*CommandSet*Bar**1*Nothing'], ['a button trains somebody else', '=*CommandButton*Train**Object*Archer'], ['a new button for somebody who is there', '+*CommandButton*B*Train|=*CommandButton*B**Object*Archer|=*CommandSet*Bar**2*B'],
    ['somebody has the name of another', '=*Object*Soldier**DisplayName*OBJECT%3AArcher'], ['he is small', '=*Object*Soldier**Scale*0.2'], ['he has other buttons', '=*Object*Soldier**CommandSet*Bar'], ['he has no weapon', '=*Object*Soldier**WeaponSet*Conditions = None'],
    ['all with this weapon', '=*Weapon*Gun**PrimaryDamage*99'], ['the weapon of another', '>*Weapon*Soldier*Gun*Bow'], ['a word of the game', "'*OBJECT%3ASoldier*Archer"], ['a magazine of none', '+*Weapon*Gun_1b*Gun|=*Weapon*Gun_1b**ClipSize*0.99'],
  ]
  for (const [what, line] of hidden) assert.match(whyNot(`B1*a*1|${line}`) ?? 'taken', /^no set says this/, what)
})

test('nobody plays under a name that turns the line around, or under that of somebody else', () => {
  const line = '=*Object*Soldier**BuildCost*5'
  assert.equal(whyNot(`B1*Good*1|${line}`), null)
  for (const head of ['B1*Good%E2%80%AE*1', 'B1*a*1%0A', 'B1*Electronic Arts*1']) assert.match(whyNot(`${head}|${line}`)!, /^nobody can play under this name/, head)
  assert.match(whyNot("B1*Good*1|'*PACK%3Ax*a%E2%80%AEb")!, /^no set says this/)
  assert.equal(nameOfWord(`${'0'.repeat(16)} Good\u202Egame`), 'Good game', 'what a room says of it')
  assert.match(compile('name: "EA Official", "Soldier": { price: 5 }').mistakes[0]!.text, /no set goes by the name/)
})

test('a short list cannot fill the memory of everybody in a room', () => {
  const modules = (count: number): string => Array.from({ length: count }, (_, i) => `|#*Soldier*AutoHealBehavior*t${i}`).join('')
  assert.deepEqual([whyNot(`B1*a*1${modules(3)}`), whyNot(`B1*a*1${modules(1000)}`)?.slice(0, 16)], [null, 'no set says this'])
  assert.match(whyNot('B1*a*1|+*Object*A*Soldier|+*Object*B*A')!, /^no set says this: \+ Object B A/)
  // A recording or a saved game brings its list without a room that has looked at it.
  const before = counts()
  for (const list of [`B1*a*1${modules(1000)}`, 'B1*a*1|+*Object*A*Soldier|+*Object*B*A', 'B1*a*1|army*A*ffffff|script*Pack.a**called|if*CONDITION_TRUE|do*CALL_SUBROUTINE*Pack.a']) assert.throws(() => applyChanges(list), /nobody could play/)
  assert.deepEqual(counts(), before)
})

test('an entry with a new thing means that one alone, whoever else has its name', () => {
  applyChanges(written('"Soldier": { like: "Soldier", at: "Hut", price: 1 }, "Two": { like: "Soldier", name: "Soldier", at: "Hut", price: 2 }'))
  assert.deepEqual([look('Soldier'), thing('Pack_Soldier').m_buildCost, thing('Pack_Soldier2').m_buildCost], [AS_MADE, 1, 2])
  applyChanges('')
})

test('a pack is the same game for whoever has it in another language, once its names stand in it', () => {
  const all = ['Soldier', 'Hut', 'Archer'].map(name => thing(name)), called = (...titles: string[]): void => all.forEach((it, i) => void Object.assign(it, { m_displayName: titles[i] }))
  const text = '"Mage": { like: "Footman", at: "House", needs: ["House"], price: 5 }, "mage ": { health: 7 }, ban: ["Bowman"], limit: { "Footman": 3 }'
  called('Footman', 'House', 'Bowman')
  const { list, names, mistakes } = compile(text)
  called('Fußsoldat', 'Haus', 'Schütze')
  const alone = compile(text).mistakes, again = compile(text, { mark: { address: '', version: '1', sum: '0'.repeat(64) }, files: new Set(), names })
  called('Soldier', 'Hut', 'Archer')
  assert.deepEqual([mistakes, names.get('house'), names.get('mage')], [[], ['Hut'], ['Pack_Mage']])
  assert.match(alone[0]!.text, /There is no "Footman"/)
  assert.deepEqual([again.mistakes, readChanges(again.list)!.all], [[], readChanges(list)!.all])
})

test('of ten thousand mistakes somebody hears the first hundred, soon, and of a note once', () => {
  const many = (one: (i: number) => string): string => Array.from({ length: 5000 }, (_, i) => one(i)).join()
  const began = performance.now()
  for (const text of [`{ ban: [${many(i => `"no${i}"`)}] }`, `{ ${many(i => `x${i}: {}`)} }`, `{ Soldier: { ${many(i => `f${i}: 1`)} } }`, `{ Soldier: { needs: [${many(() => '"Hut"')}] } }`, `{ M: { at: "Hut", like: [${many(() => '"Hut"')}] } }`, `{ ban: ["${'x'.repeat(60000)}"] }`]) {
    const { mistakes } = compile(text)
    assert.ok(mistakes.length > 0 && mistakes.length <= 100 && mistakes.every(({ text }) => text.length <= 301), text.slice(0, 20))
  }
  const { notes, list } = compile(`{ ban: [${many(() => '"arch"')}, ${many(() => '"Hut"')}] }`.replace('"arch"', '"Archer"').replaceAll('"arch"', '"Hut"'))
  assert.deepEqual([notes.length <= 2, readChanges(list)!.all.length], [true, 2])
  assert.ok(performance.now() - began < 5000)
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
  assert.deepEqual(differences(list).filter(({ title }) => title === 'Soldier').map(({ what }) => what.join()), ['has another picture'], 'what of the game looks otherwise everybody is told')
})

test('the words of a pack are read in the language of each player, and count as those of its author', () => {
  const { list } = inPack('"Mage": { like: "Soldier", about: "Makes gold" }'), titleOf = (): string => thing('Pack_Mage').getDisplayName()
  Looks.words = { sum: SUM, texts: new Map([['Mage', 'Zauberer']]) }
  applyChanges(list)
  assert.equal(titleOf(), 'Zauberer')
  applyChanges('')
  Looks.words = { sum: '1'.repeat(64), texts: new Map([['Mage', 'Zauberer']]) }
  applyChanges(list)
  assert.equal(titleOf(), 'Mage', 'those of another pack do not count')
  applyChanges('')
  Looks.words = null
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
