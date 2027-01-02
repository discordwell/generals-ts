// Ways around the rules of src/engine/prorules.ts that games of invented players did not find. No comparison with the original sees them, since it has no such rules.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  AICommandParms, AICommandType, AIUpdateInterface, AttackNugget, CommandSourceType, DumbProjectileBehavior, enforceProRules, G, hasEnough, isReplacementOutOfReach, KindOfType, MissileAIUpdate, NeutronBlastBehavior, type Object as GameObject, OCLSpecialPower, OpenContain, type Player, Pro, ProductionType, ProductionUpdate, RebuildHoleBehavior,
  Relationship, ReplaceObjectUpgrade, SpecialPowerType, type ThingTemplate, type UpgradeTemplate, Coord3D, fullPlace, ICoord3D, PolygonTrigger, readLimit, sayLimit, writeLimit,
} from '../src/engine/all.ts'
import { nameOfProRules, withPlaces } from '../src/packs/pro.ts'

afterEach(() => enforceProRules('', 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
const template = (part: object): ThingTemplate => {
  const thing: ThingTemplate = quiet({ getName: () => '', getBehaviorModuleInfo: () => ({ getCount: () => 1, getNthName: () => 'AutoDepositUpdate', getNthData: () => null }), getFinalOverride: () => thing, ...part })
  return thing
}
const market = template({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_FS_TECHNOLOGY }), hut = template({ isKindOf: () => false })
const upgrade = quiet<UpgradeTemplate>({ getUpgradeName: () => 'real' })

function playerWith(...objects: GameObject[]): Player { return quiet({ iterateObjects: (look: (object: GameObject) => void) => objects.forEach(look) }) }

test('a fake building does not become a real one of which its owner has enough, and one that is becoming real counts', () => {
  enforceProRules('blackMarkets1', 0)
  G.TheThingFactory = quiet({ findTemplate: () => market })
  const module: ReplaceObjectUpgrade = Object.create(ReplaceObjectUpgrade.prototype)
  Object.assign(module, { isTriggeredBy: (name: string) => name === 'real', getReplaceObjectUpgradeModuleData: () => ({ m_replaceObjectName: 'market' }) })
  const fakeOf = (owner: () => Player, orders: object[] = []): GameObject => quiet({
    getTemplate: () => hut, getBehaviorModules: () => [module], getControllingPlayer: owner,
    getProductionUpdateInterface: () => ({ firstProduction: () => orders[0] ?? null, nextProduction: () => null }),
  })
  const order = { getProductionType: () => ProductionType.PRODUCTION_UPGRADE, getProductionUpgrade: () => upgrade }
  const alone: Player = playerWith(), first = fakeOf(() => alone)
  assert.equal(isReplacementOutOfReach(first, upgrade), false)
  const busy: Player = playerWith(fakeOf(() => busy, [order])), second = fakeOf(() => busy)
  assert.equal(isReplacementOutOfReach(second, upgrade), true)
})

test('a hole counts as the building that rises from it again, and only once while it rises', () => {
  enforceProRules('blackMarkets2', 0)
  let rising: GameObject | null = null
  G.TheGameLogic = quiet({ findObjectByID: () => rising })
  const behavior: RebuildHoleBehavior = Object.create(RebuildHoleBehavior.prototype)
  Object.assign(behavior, { m_rebuildTemplate: market, m_reconstructingID: 7 })
  const hole = quiet<GameObject>({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_REBUILD_HOLE, getTemplate: () => hut, getBehaviorModules: () => [behavior] })
  const building = quiet<GameObject>({ getTemplate: () => market })
  assert.equal(hasEnough(playerWith(hole), market), false)
  assert.equal(hasEnough(playerWith(hole, building), market), true)
  rising = building
  assert.equal(hasEnough(playerWith(hole, building), market), false)
})

test('of soldiers and vehicles there are so many in all, and whoever builds or gathers is not among them', () => {
  const kind = (...kinds: number[]): ThingTemplate => template({ isKindOf: (kind: number) => kinds.includes(kind) })
  const soldier = kind(KindOfType.KINDOF_INFANTRY), tank = kind(KindOfType.KINDOF_VEHICLE), dozer = kind(KindOfType.KINDOF_VEHICLE, KindOfType.KINDOF_DOZER), army = playerWith(...[soldier, tank, dozer, hut].map(it => quiet<GameObject>({ getTemplate: () => it })))
  enforceProRules('units3', 0)
  assert.equal(hasEnough(army, tank), false)
  enforceProRules('units2', 0)
  assert.deepEqual([soldier, tank, dozer, hut].map(it => hasEnough(army, it)), [true, true, false, false])
})

const [one, other] = [0, 1].map(() => quiet<Player>({ isPlayableSide: () => true, getRelationship: () => Relationship.NEUTRAL }))
/** What happens without a truce and during one */
function both<T>(play: () => T): [without: T, during: T] {
  G.TheGameLogic = quiet({ getFrame: () => 100 })
  enforceProRules('', 0)
  const without = play()
  enforceProRules('truce1', 0)
  assert.equal(Pro.truce, 1)
  return [without, play()]
}

test('a neutron shell does nothing to others during a truce', () => {
  const blast: NeutronBlastBehavior = Object.create(NeutronBlastBehavior.prototype)
  Object.assign(blast, { getObject: () => quiet({ getControllingPlayer: () => one }), getNeutronBlastBehaviorModuleData: () => ({ m_affectAllies: true }) })
  assert.deepEqual(both(() => {
    let dead = 0
    blast.neutronBlastToObject(quiet({ getControllingPlayer: () => other, isKindOf: (kind: number) => kind === KindOfType.KINDOF_INFANTRY, kill: () => void ++dead }))
    return dead
  }), [1, 0])
})

test('a grenade that flies into the house of another kills nobody in it during a truce', () => {
  const data = { m_garrisonHitKillCount: 1 }
  const shots = [Object.create(DumbProjectileBehavior.prototype) as DumbProjectileBehavior, Object.create(MissileAIUpdate.prototype) as MissileAIUpdate]
  for (const shot of shots) {
    Object.assign(shot, {
      m_detonationWeaponTmpl: null, getObject: () => quiet({ getControllingPlayer: () => one }), projectileIsArmed: () => true, projectileGetLauncherID: () => 0, detonate() {},
      getDumbProjectileBehaviorModuleData: () => data, getMissileAIUpdateModuleData: () => data,
    })
    assert.deepEqual(both(() => {
      let dead = 0
      const man = quiet({ isKindOfMulti: () => true, kill: () => void ++dead }), house = { getContainCount: () => 1, isGarrisonable: () => true, isImmuneToClearBuildingAttacks: () => false, getContainedItemsList: () => [man] }
      G.TheGameLogic = quiet({ getFrame: () => 100 })
      try { shot.projectileHandleCollision(quiet({ getControllingPlayer: () => other, getContain: () => house })) } catch { /* what comes behind it asks for more than is here */ }
      return dead
    }), [1, 0])
  }
})

test('nobody gets into the house of another during a truce', () => {
  const house: OpenContain = Object.create(OpenContain.prototype)
  const man = quiet<GameObject>({ getControllingPlayer: () => one, isAnyKindOf: (mask: unknown) => mask === undefined, getRelationship: () => Relationship.NEUTRAL })
  Object.assign(house, { getObject: () => quiet({ getControllingPlayer: () => other }), getOpenContainModuleData: () => ({ m_allowNeutralInside: true, m_forbidInsideKindOf: null }) })
  assert.deepEqual(both(() => house.isValidContainerFor(man, true)), [true, false])
})

test('a script that presses the button of a forbidden upgrade gets nothing', () => {
  let asked = 0
  G.TheUpgradeCenter = quiet({ canAffordUpgrade: () => ++asked === 0 })
  const factory: ProductionUpdate = Object.create(ProductionUpdate.prototype)
  Object.assign(factory, { getObject: () => quiet({ getControllingPlayer: () => one }) })
  const forbidden = quiet<UpgradeTemplate>({ getUpgradeName: () => 'Demo_Upgrade_SuicideBomb', getUpgradeType: () => 0 })
  enforceProRules('', 0)
  factory.queueUpgrade(forbidden)
  assert.equal(asked, 1)
  enforceProRules('noDemolitions', 0)
  factory.queueUpgrade(forbidden)
  assert.equal(asked, 1, 'nobody asks any more whether he can pay for it')
})

test('the rockets of a storm do not fly by an order to attack either, by the rules Original too', () => {
  const power: OCLSpecialPower = Object.create(OCLSpecialPower.prototype), ai: AIUpdateInterface = Object.create(AIUpdateInterface.prototype)
  Object.assign(power, { findOCL: () => ({ m_nuggets: [new AttackNugget()] }), getSpecialPowerTemplate: () => quiet({ getSpecialPowerType: () => SpecialPowerType.SPECIAL_SCUD_STORM }) })
  let shots = 0
  Object.assign(ai, { getObject: () => quiet({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_STRUCTURE, getBehaviorModules: () => [power] }), isAllowedToRespondToAiCommands: () => true, privateAttackPosition: () => void ++shots })
  for (const rules of ['', 'noSuperweapons']) {
    enforceProRules(rules, 0)
    ai.aiDoCommand(new AICommandParms(AICommandType.AICMD_ATTACK_POSITION, CommandSourceType.CMD_FROM_PLAYER))
    assert.equal(shots, 1, `by '${rules}'`)
  }
})

test('an area of the map limits what each player builds there, if its name says so', () => {
  for (const name of ['Limit 2 defences: Hilltop', 'Limit 0 buildings: Way up']) assert.equal(writeLimit(readLimit(name)!), name)
  for (const name of ['Hilltop', 'Limit', 'Limit 2', 'Limit 100 defences', 'Limit -1 defences', 'Limit 2 tanks: Hilltop', 'limit 2 defences']) assert.equal(readLimit(name), null, name)
  assert.deepEqual(['Limit 2 defences: Hilltop', 'Limit 1 superweapons', 'Limit 0 defences: Way up'].map(name => sayLimit(readLimit(name)!)), ['No more than 2 defences each here (Hilltop)', 'No more than 1 superweapon each here', 'No defences here (Way up)'])

  const area = new PolygonTrigger(4), at = (x: number, y: number): Coord3D => new Coord3D(x, y, 0)
  area.setTriggerName('Limit 2 defences: Hilltop')
  for (const [x, y] of [[0, 0], [100, 0], [100, 100], [0, 100]] as const) {
    const corner = new ICoord3D()
    Object.assign(corner, { x, y })
    area.addPoint(corner)
  }
  PolygonTrigger.addPolygonTrigger(area)
  const gun = template({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_FS_BASE_DEFENSE }), standing = (thing: ThingTemplate, x: number): GameObject => quiet({ getTemplate: () => thing, getPosition: () => at(x, 50) })
  const two = playerWith(standing(gun, 20), standing(gun, 40), standing(hut, 60)), one = playerWith(standing(gun, 20), standing(gun, 140), standing(hut, 60))
  assert.equal(fullPlace(two, gun, at(50, 50)), null, 'without the rule')
  enforceProRules('placedDefences', 0)
  assert.equal(fullPlace(two, gun, at(50, 50))?.place, 'Hilltop')
  assert.deepEqual([fullPlace(two, gun, at(150, 50)), fullPlace(two, hut, at(50, 50)), fullPlace(one, gun, at(50, 50))], [null, null, null])
  PolygonTrigger.deleteTriggers()
})
test('the limits of a map go beside each set of rules', () => {
  const usual = 'noSuperweapons,silos1,oneCannon,noAuroras,noDemoBikes,noDemolitions,noNukeMigs'
  assert.equal(withPlaces(usual, true), `${usual},placedDefences`)
  assert.equal(withPlaces(withPlaces(usual, true), false), usual)
  assert.deepEqual([usual, withPlaces(usual, true), 'placedDefences', ''].map(rules => nameOfProRules(rules, false)), ['Usual', 'Usual', '', ''])
})
