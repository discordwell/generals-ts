// The repairs that came with number 4 (docs/repairs.md), with things that are made up here. rust/logic/tests/repairs.rs asks the other engine the same, and with the game's own files judge/faults/both.ts plays the same scenes in both.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, test } from 'node:test'
import {
  ArmorSetType, AutoAcquireStates, type BodyModuleInterface, Coord3D, DamageType, Dict, ExperienceTracker, G, GeometryType, GeometryInfo, KindOfMaskType, KindOfType, learnFrom, MaxHealthUpgrade, NameKeyGenerator, type Object as GameObject, ObjectID, OpenContain, Pro, REPAIRS, repairFiles, SidesList, TheKey_playerFaction, TheKey_playerName, type ThingTemplate, WeaponAffectsMaskType, WeaponTemplate,
} from '../src/engine/all.ts'

afterEach(() => void (Pro.repairs = 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
const make = <T extends object>(kind: { prototype: T }, fields: object): T => Object.assign(Object.create(kind.prototype) as T, fields)
/** In a game of number 3, which goes on as it was, and in one of number 4 */
const both = <T>(play: () => T): [before: T, now: T] => [3, 4].map(repairs => (Pro.repairs = repairs, play())) as [T, T]

test('both engines know the same newest number', () => {
  const [, number] = /pub const REPAIRS: i32 = (\d+);/.exec(readFileSync(new URL('../rust/rules/src/filerepairs.rs', import.meta.url), 'utf8'))!
  assert.equal(Number(number), REPAIRS)
})

test('a computer plays a general also on a map of the first game', () => {
  G.TheNameKeyGenerator = new NameKeyGenerator()
  const side = (name: string): Dict => { const d = new Dict(); d.setAsciiString(TheKey_playerName.key(), name); d.setAsciiString(TheKey_playerFaction.key(), 'FactionRed'); return d }
  const names = both(() => {
    const sides = new SidesList()
    sides.m_skirmishSides[sides.m_numSkirmishSides++]!.init(side('SkirmishRed'))
    sides.addMissingSides(['SkirmishRed', 'SkirmishRedGeneral', 'PlyrCivilian', ''])
    return sides.m_skirmishSides.slice(0, sides.m_numSkirmishSides).map(({ m_dict }) => m_dict.getAsciiString(TheKey_playerFaction.key()))
  })
  assert.deepEqual(names, [['FactionRed'], ['FactionRed', 'FactionRedGeneral']])

  // A mod has more armies than the sixteen of the C++ have room for.
  const many = new SidesList(), before = Pro.repairs
  Pro.repairs = 4
  many.addMissingSides(Array.from({ length: 20 }, (_, i) => `SkirmishOfMod${i}`))
  Pro.repairs = before
  assert.equal(many.m_numSkirmishSides, 20)
})

test('what lies in the files is repaired by the number, and taken back', () => {
  const weapon = (fields: object = {}): WeaponTemplate => Object.assign(new WeaponTemplate(), fields), fire = [quiet(), null, null, null]
  const gun = weapon(), up = weapon(), jam = weapon({ m_damageType: DamageType.DAMAGE_SUBDUAL_VEHICLE }), first = weapon({ m_primaryDamage: 70, m_fireOCLs: fire }), last = weapon({ m_fireOCLs: fire }), blast = weapon({ m_primaryDamage: 300 })
  const all: ThingTemplate[] = [], nugget = (first: string, second: object = { setModuleTagNameKey() {} }): object => ({ first, second, clone: () => nugget(first, second) })
  const thing = ({ kinds = [], weapons = [], modules = [], picture = '', slots = 0, seeks = 1 }: { kinds?: KindOfType[]; weapons?: (WeaponTemplate | null)[]; modules?: object[]; picture?: string; slots?: number; seeks?: number }) => {
    const info = { m_info: modules }, sets = [{ m_template: weapons, hasAnyWeapons: () => weapons.length > 0 }], ai = { m_turretData: [slots ? { m_turretWeaponSlots: slots } : null], m_autoAcquireEnemiesWhenIdle: seeks, m_locomotorTemplates: new Map() }, kindof = new KindOfMaskType()
    for (const kind of kinds) kindof.set(kind)
    const it = quiet<ThingTemplate>({ m_kindof: kindof, isKindOf: (kind: KindOfType) => kindof.test(kind), m_weaponTemplateSets: sets, m_pictureName: picture, getBehaviorModuleInfo: () => info, friend_getAIModuleInfo: () => ai, friend_getNextTemplate: () => all[all.indexOf(it) + 1] ?? null })
    all.push(it)
    return { guns: () => sets[0]!.m_template.filter(weapon => weapon !== null).length, skills: () => info.m_info.length, seeks: () => ai.m_autoAcquireEnemiesWhenIdle }
  }
  const death = (weapon: WeaponTemplate): object => nugget('FireWeaponWhenDeadBehavior', { m_deathWeapon: weapon })
  const carried = thing({ kinds: [KindOfType.KINDOF_PORTABLE_STRUCTURE], weapons: [gun, up, null], slots: 1 }), driven = thing({ weapons: [gun, up, null], slots: 1 })
  thing({ modules: [death(blast), death(first), death(last)] })
  const jammer = thing({ weapons: [jam, null, null] })
  thing({ weapons: [jam, null, null], seeks: AutoAcquireStates.AAS_Idle_No })
  const [saboteur, , other] = [thing({ picture: 'mask', modules: [nugget('SabotageOne')] }), thing({ picture: 'mask', modules: [nugget('SabotageOne'), nugget('SabotageTwo')] }), thing({ picture: 'hood', modules: [nugget('SabotageOne')] })]
  G.TheWeaponStore = quiet({ m_weaponTemplateVector: [] })
  G.TheThingFactory = quiet({ firstTemplate: () => all[0] })
  G.TheObjectCreationListStore = quiet({ m_ocls: new Map() })
  G.TheNameKeyGenerator = quiet({ nameToKey: () => 8 })
  const says = (): number[] => [carried.guns(), driven.guns(), first.m_primaryDamage, last.m_primaryDamage, blast.m_primaryDamage, jammer.seeks(), saboteur!.skills(), other!.skills()]
  const asTheyAre = [2, 2, 70, 0, 300, 1, 1, 1]
  assert.deepEqual(says(), asTheyAre)
  repairFiles(3)
  assert.deepEqual(says(), asTheyAre)
  repairFiles(4)
  assert.deepEqual(says(), [1, 2, 0, 0, 300, AutoAcquireStates.AAS_Idle_No, 2, 1])
  repairFiles(0)
  assert.deepEqual(says(), asTheyAre)
})

test('a shell that is wider than its full damage does all of it to a building that it touches', () => {
  const { WEAPON_AFFECTS_ALLIES, WEAPON_AFFECTS_ENEMIES, WEAPON_AFFECTS_NEUTRALS } = WeaponAffectsMaskType
  const ball = new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 3, 3, 3), at = new Coord3D(22, 0, 0)
  const harm = (primary: number, touches: boolean, isBuilding = true): number => {
    let taken = 0
    const part = { getPosition: () => at, getGeometryInfo: () => ball, getOrientation: () => 0 }
    const shell = quiet<GameObject>({ ...part, getID: () => 1, getProducerID: () => 9, getBehaviorModules: () => [] }), tower = quiet<GameObject>({ ...part, getID: () => 2, isKindOf: () => isBuilding, attemptDamage: (info: { in: { m_amount: number } }) => void (taken = info.in.m_amount) })
    G.TheWritableGlobalData = quiet({ m_historicDamageLimit: 30 })
    G.TheGameLogic = quiet({ getFrame: () => 100, findObjectByID: (id: number) => (id === 1 ? shell : null) })
    // So far from the ball around it, squared
    G.ThePartitionManager = quiet({ geomCollidesWithGeom: () => touches, iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType: () => ({ firstWithNumeric: (far: { value: number }) => (far.value = 9, tower), nextWithNumeric: () => null, destroy() {} }) })
    const weapon = Object.assign(new WeaponTemplate(), { m_primaryDamage: primary, m_secondaryDamage: 8, m_secondaryDamageRadius: 15, m_affectsMask: WEAPON_AFFECTS_ALLIES | WEAPON_AFFECTS_ENEMIES | WEAPON_AFFECTS_NEUTRALS, m_projectileTmpl: quiet() })
    weapon.dealDamageInternal(1, ObjectID.INVALID_ID, at, quiet({ getField: () => 1 }), true)
    return taken
  }
  assert.deepEqual(both(() => [harm(40, true), harm(40, false), harm(0, true), harm(40, true, false)]), [[8, 8, 8, 8], [40, 8, 8, 8]])
})

test('an armor that comes after a rank is worth as much as one before it', () => {
  G.TheWritableGlobalData = quiet({ m_healthBonus: [1, 1.25, 1.5, 2] })
  const added = (flag: ArmorSetType | null): number => {
    let health = 400
    const body = quiet<BodyModuleInterface>({ getMaxHealth: () => health, setMaxHealth: (to: number) => void (health = to), testArmorSetFlag: (set: ArmorSetType) => set === flag })
    make(MaxHealthUpgrade, { getMaxHealthUpgradeModuleData: () => ({ m_addMaxHealth: 80 }), getObject: () => ({ getBodyModule: () => body }) }).upgradeImplementation()
    return health - 400
  }
  assert.deepEqual(both(() => [added(null), added(ArmorSetType.ARMORSET_VETERAN), added(ArmorSetType.ARMORSET_ELITE), added(ArmorSetType.ARMORSET_HERO)]), [[80, 80, 80, 80], [80, 100, 120, 160]])
})

test('what somebody leaves behind hands on what it learns, and who has a mind of his own keeps it', () => {
  const object = (id: number, isTrainable: boolean, ai: object | null): GameObject => {
    const it = quiet<GameObject>({ getID: () => id, getAI: () => ai, getContain: () => null, getTemplate: () => ({ isTrainable: () => isTrainable }), getExperienceTracker: () => tracker }), tracker = new ExperienceTracker(it)
    return it
  }
  const sink = (o: GameObject): number => o.getExperienceTracker()!.getExperienceSink()
  const tank = object(1, true, {}), shell = object(2, false, {}), fire = object(3, false, null), drone = object(4, false, {}), house = object(5, false, null), rubble = object(6, false, null)
  shell.getExperienceTracker()!.setExperienceSink(1)
  learnFrom(shell, fire) // By way of the shell
  learnFrom(tank, drone)
  learnFrom(house, rubble)
  assert.deepEqual([fire, drone, rubble].map(sink), [1, 0, 0])
  learnFrom(tank, rubble)
  assert.equal(sink(rubble), 1)
})

test('who wants to touch a vehicle is not taken into it', () => {
  const sits = (wants: boolean): boolean => {
    let isIn = false
    const car = quiet<GameObject>(), pilot = quiet<GameObject>({ getAI: () => ({ getEnterTarget: () => car }), getBehaviorModules: () => [{ getCollide: () => null }, { getCollide: () => ({ wouldLikeToCollideWith: (other: GameObject) => wants && other === car }) }] })
    make(OpenContain, { m_containList: [], getObject: () => car, isValidContainerFor: () => true, addToContain: () => void (isIn = true) }).onCollide(pilot, null, null)
    return isIn
  }
  assert.deepEqual(both(() => [sits(true), sits(false)]), [[true, true], [false, true]])
})

