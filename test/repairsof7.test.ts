// The repairs that came with number 7 (docs/repairs.md). rust/logic/tests/small.rs asks the other engine the same.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { DisabledMaskType, DisabledType, G, NAMEKEY, NameKeyGenerator, type NameKeyType, type ObjectStatusTypes, Object as GameObject, Pro, RadarUpgrade } from '../src/engine/all.ts'

afterEach(() => void (Pro.repairs = 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
const { DISABLED_EMP, DISABLED_HACKED, DISABLED_COUNT } = DisabledType

/** How many radars and how much power its player has when a station is well again that gives 10 and has a radar by an upgrade */
function station(repairs: number, harm: (it: GameObject, upgrade: () => void) => void): [radars: number, power: number] {
  Pro.repairs = repairs
  let radars = 0, power = 10, frame = 5
  G.TheGameLogic = quiet({ getFrame: () => frame })
  G.TheNameKeyGenerator ??= new NameKeyGenerator()
  G.TheAudio = quiet({ getMiscAudio: () => ({}) })
  const player = { addRadar: () => void radars++, removeRadar: () => void radars--, getEnergy: () => ({ adjustPower: (by: number, comes: boolean) => void (power += comes ? by : -by) }) }
  const it: GameObject = Object.create(GameObject.prototype), radar: RadarUpgrade = Object.create(RadarUpgrade.prototype)
  let isUpgraded = false
  Object.assign(radar, { getObject: () => it, getRadarUpgradeModuleData: () => ({ m_isDisableProof: false }), isAlreadyUpgraded: () => isUpgraded })
  Object.assign(it, {
    m_isDisabled: false, m_disabledMask: new DisabledMaskType(), m_disabledTillFrame: new Array(DISABLED_COUNT).fill(0), m_interfaces: { m_specialPower: [] }, m_behaviors: [], m_drawable: null,
    getAI: () => null, getContain: () => null, getControllingPlayer: () => player, findUpdateModule: () => null, isKindOf: () => false, testStatus: (_: ObjectStatusTypes) => false,
    getTemplate: () => ({ getEnergyProduction: () => 10, getEnergyBonus: () => 0 }),
  })
  Object.assign(it, { findModule: (key: NameKeyType) => key === NAMEKEY('RadarUpgrade') ? radar : null })
  harm(it, () => { radar.upgradeImplementation(); isUpgraded = true })
  frame = 15
  it.checkDisabledStatus()
  return [radars, power]
}

test('the radar and the power of a building that is disabled in two ways come back once when both end in the same frame', () => {
  const harm = (it: GameObject, upgrade: () => void): void => {
    upgrade()
    it.setDisabledUntil(DISABLED_EMP, 15)
    it.setDisabledUntil(DISABLED_HACKED, 15)
  }
  assert.deepEqual([0, 6, 7].map(repairs => station(repairs, harm)), [[2, 20], [2, 20], [1, 10]])
})

test('a radar that comes by an upgrade while its building is disabled counts once', () => {
  const harm = (it: GameObject, upgrade: () => void): void => {
    it.setDisabledUntil(DISABLED_EMP, 15)
    upgrade()
  }
  assert.deepEqual([0, 6, 7].map(repairs => station(repairs, harm)), [[2, 10], [2, 10], [1, 10]])
})
