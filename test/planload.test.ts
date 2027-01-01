import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BattlePlanBonuses, G, KindOfMaskType, Object as GameObject, Player } from '../src/engine/all.ts'

const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

test('who joins a player with a battle plan sees farther, and who comes back out of a saved game sees as far as before', () => {
  Object.assign(G, { TheInGameUI: quiet(), TheRadar: quiet(), ThePlayerList: quiet(), TheNameKeyGenerator: quiet() })
  const bonuses = Object.assign(new BattlePlanBonuses(), { m_armorScalar: 1, m_sightRangeScalar: 2, m_bombardment: 0, m_holdTheLine: 0, m_searchAndDestroy: 0, m_validKindOf: new KindOfMaskType(), m_invalidKindOf: new KindOfMaskType() })
  const player: Player = Object.assign(Object.create(Player.prototype) as Player, { m_battlePlanBonuses: bonuses, m_spies: [], getNumBattlePlansActive: () => 1, getPlayerIndex: () => 1 })
  const sight = (isRestored: boolean): number => {
    let range = 100
    const object: GameObject = Object.assign(Object.create(GameObject.prototype) as GameObject, {
      m_team: null, getAIUpdateInterface: () => null, getDrawable: () => null, getStatusBits: () => ({ test: () => true }), findUpdateModule: () => null, areModulesReady: () => true, isKindOf: () => false, isAnyKindOf: (mask: unknown) => mask === bonuses.m_validKindOf,
      getVisionRange: () => range, setVisionRange: (to: number) => void (range = to), getShroudClearingRange: () => 0, setShroudClearingRange() {}, clearWeaponBonusCondition() {}, setWeaponBonusCondition() {},
    })
    object.setOrRestoreTeam(quiet({ isInList_TeamMemberList: () => false, getControllingPlayer: () => player }), isRestored)
    return range
  }
  assert.deepEqual([sight(false), sight(true)], [200, 100])
})
