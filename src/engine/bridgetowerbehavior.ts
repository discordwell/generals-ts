/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: BridgeTowerBehavior.cpp and BridgeTowerBehavior.h.

import {
  BehaviorModule, type BodyDamageType, type BridgeBehaviorInterface, BridgeTowerType, DamageInfo, type DamageModuleInterface, type DieModuleInterface, G, KindOfType, type Module, type ModuleData,
  ModuleInterfaceType, type NameKeyType, type Object, ObjectID, StaticNameKey, type Thing, type Xfer, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BridgeTowerBehavior')

const { BRIDGE_MAX_TOWERS } = BridgeTowerType

export abstract class BridgeTowerBehaviorInterface {
  abstract setBridge(bridge: Object | null): void
  abstract getBridgeID(): ObjectID
  abstract setTowerType(type: BridgeTowerType): void
}

/** Behavior module for the towers attached to bridges that can be targeted */
export class BridgeTowerBehavior extends BehaviorModule implements BridgeTowerBehaviorInterface, DieModuleInterface, DamageModuleInterface {
  /** the bridge we're a part of */
  m_bridgeID: ObjectID = ObjectID.INVALID_ID
  /** type of tower (positioning) we are. The C++ does not set it in the constructor. */
  m_type: BridgeTowerType = BridgeTowerType.BRIDGE_TOWER_FROM_LEFT

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BridgeTowerBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_DAMAGE | ModuleInterfaceType.MODULEINTERFACE_DIE }
  override getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  setBridge(bridge: Object | null): void {
    if (bridge === null) this.m_bridgeID = ObjectID.INVALID_ID
    else this.m_bridgeID = bridge.getID()
  }

  getBridgeID(): ObjectID { return this.m_bridgeID }

  setTowerType(type: BridgeTowerType): void { this.m_type = type }

  onDamage(damageInfo: DamageInfo | null): void {
    const bridge = G.TheGameLogic!.findObjectByID(this.getBridgeID())

    // sanity
    if (bridge === null) return

    // the same percentage of damage goes to the towers and the bridge
    const body = this.getObject()!.getBodyModule()!
    const damagePercentage = fround(damageInfo!.in.m_amount / body.getMaxHealth())

    const bridgeInterface = findBridgeInterface(bridge)
    if (bridgeInterface) {
      // damage each of the other towers if the source of this damage isn't from the bridge or other towers
      const source = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
      if (source === null || (source.isKindOf(KindOfType.KINDOF_BRIDGE) === false && source.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false)) {
        for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) {
          const tower = G.TheGameLogic!.findObjectByID(bridgeInterface.getTowerID(i as BridgeTowerType))
          if (tower && tower !== this.getObject()) {
            const towerBody = tower.getBodyModule()!
            const towerDamage = new DamageInfo()

            towerDamage.in.m_amount = fround(damagePercentage * towerBody.getMaxHealth())
            towerDamage.in.m_sourceID = this.getObject()!.getID() // we're now the source
            towerDamage.in.m_damageType = damageInfo!.in.m_damageType
            towerDamage.in.m_deathType = damageInfo!.in.m_deathType
            tower.attemptDamage(towerDamage)
          }
        }

        // damage bridge object: since we are the source, it doesn't propagate that damage to the towers
        const bridgeBody = bridge.getBodyModule()!
        const bridgeDamage = new DamageInfo()

        bridgeDamage.in.m_amount = fround(damagePercentage * bridgeBody.getMaxHealth())
        bridgeDamage.in.m_sourceID = this.getObject()!.getID() // we're now the source
        bridgeDamage.in.m_damageType = damageInfo!.in.m_damageType
        bridgeDamage.in.m_deathType = damageInfo!.in.m_deathType
        bridge.attemptDamage(bridgeDamage)
      }
    }
  }

  onHealing(damageInfo: DamageInfo | null): void {
    const bridge = G.TheGameLogic!.findObjectByID(this.getBridgeID())

    // sanity
    if (bridge === null) return

    // the same percentage of healing goes to the towers and the bridge
    const body = this.getObject()!.getBodyModule()!
    const healingPercentage = fround(damageInfo!.in.m_amount / body.getMaxHealth())

    const bridgeInterface = findBridgeInterface(bridge)
    if (bridgeInterface) {
      // heal each of the other towers if the source of this healing isn't from the bridge or other towers
      const source = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
      if (source === null || (source.isKindOf(KindOfType.KINDOF_BRIDGE) === false && source.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false)) {
        for (let i = 0; i < BRIDGE_MAX_TOWERS; ++i) {
          const tower = G.TheGameLogic!.findObjectByID(bridgeInterface.getTowerID(i as BridgeTowerType))
          if (tower && tower !== this.getObject()) {
            const towerBody = tower.getBodyModule()!
            tower.attemptHealing(fround(healingPercentage * towerBody.getMaxHealth()), this.getObject())
          }
        }

        // heal bridge object: since we are the source, it doesn't propagate that healing to the towers
        const bridgeBody = bridge.getBodyModule()!
        bridge.attemptHealing(fround(healingPercentage * bridgeBody.getMaxHealth()), this.getObject())
      }
    }
  }

  onBodyDamageStateChange(_damageInfo: DamageInfo | null, _oldState: BodyDamageType, _newState: BodyDamageType): void {}

  onDie(_damageInfo: DamageInfo | null): void {
    // kill the bridge object, this will kill all the towers
    const bridge = G.TheGameLogic!.findObjectByID(this.getBridgeID())
    if (bridge) bridge.kill()
  }

  /** Given an object, return a bridge tower interface if that object has one */
  static getBridgeTowerBehaviorInterfaceFromObject(obj: Object | null): BridgeTowerBehaviorInterface | null {
    // sanity
    if (obj === null || obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false) return null

    for (const bmi of obj.getBehaviorModules()) {
      const bridgeTowerInterface = bmi.getBridgeTowerBehaviorInterface()
      if (bridgeTowerInterface) return bridgeTowerInterface
    }

    // interface not found
    return null
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferObjectID(refTo(this, 'm_bridgeID'))
    xfer!.xferUser_Ref(refTo(this, 'm_type'), XferType.Enum as XferType<BridgeTowerType>)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

/** The C++ writes this loop out in onDamage and in onHealing. */
function findBridgeInterface(bridge: Object): BridgeBehaviorInterface | null {
  for (const bmi of bridge.getBehaviorModules()) {
    const bridgeInterface = bmi.getBridgeBehaviorInterface()
    if (bridgeInterface) return bridgeInterface
  }
  return null
}
