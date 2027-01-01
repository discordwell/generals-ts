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

// Translated to TypeScript and changed: BunkerBusterBehavior.cpp and BunkerBusterBehavior.h.

import {
  BehaviorModuleData, DamageInfo, type DieModuleInterface, FXList, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, ObjectID, ObjectStatusTypes,
  StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, type WeaponTemplate, type Xfer, ref, Pro,
} from './all.ts'

const nk = new StaticNameKey('BunkerBusterBehavior')

const dataFieldParse: readonly FieldParse<BunkerBusterBehaviorModuleData>[] = [
  ['UpgradeRequired', INI.parseAsciiString, null, 'm_upgradeRequired'],
  ['DetonationFX', INI.parseFXList, null, 'm_detonationFX'],
  ['CrashThroughBunkerFX', INI.parseFXList, null, 'm_crashThroughBunkerFX'],
  ['CrashThroughBunkerFXFrequency', INI.parseDurationUnsignedInt, null, 'm_crashThroughBunkerFXFrequency'],
  ['SeismicEffectRadius', INI.parseReal, null, 'm_seismicEffectRadius'],
  ['SeismicEffectMagnitude', INI.parseReal, null, 'm_seismicEffectMagnitude'],
  ['ShockwaveWeaponTemplate', INI.parseWeaponTemplate, null, 'm_shockwaveWeaponTemplate'],
  ['OccupantDamageWeaponTemplate', INI.parseWeaponTemplate, null, 'm_occupantDamageWeaponTemplate'],
  [null, null, null, 0],
]

export class BunkerBusterBehaviorModuleData extends BehaviorModuleData {
  /** Upgrade required to kill garrisoned units */
  m_upgradeRequired = ''
  /** FXList to play upon detonation */
  m_detonationFX: FXList | null = null
  /** FXList to play as the bomb goes smashing through the bunker */
  m_crashThroughBunkerFX: FXList | null = null
  /** How often to play the above FX */
  m_crashThroughBunkerFXFrequency = 4
  /** Read from the INI and not used: DO_SEISMIC_SIMULATIONS is defined nowhere. */
  m_seismicEffectRadius = 140
  m_seismicEffectMagnitude = 6
  /** a weapon that gets fired when the buster gets busted, intended to generate a shockwave effect only */
  m_shockwaveWeaponTemplate: WeaponTemplate | null = null
  /** a weapon that gives the damage for each occupant of the container struck as they are getting kicked out */
  m_occupantDamageWeaponTemplate: WeaponTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Kills garrisoned objects. */
export class BunkerBusterBehavior extends UpdateModule implements DieModuleInterface {
  /** Upgrade required to use the upgraded pulse FX */
  m_upgradeRequired: UpgradeTemplate | null = null
  m_victimID: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BunkerBusterBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getBunkerBusterBehaviorModuleData(): BunkerBusterBehaviorModuleData { return this.getModuleData() as BunkerBusterBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BunkerBusterBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, BunkerBusterBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getDie(): DieModuleInterface | null { return this }

  override onObjectCreated(): void {
    const modData = this.getBunkerBusterBehaviorModuleData()

    // convert module upgrade name to a pointer
    this.m_upgradeRequired = G.TheUpgradeCenter!.findUpgrade(modData.m_upgradeRequired)
  }

  override update(): UpdateSleepTime {
    const modData = this.getBunkerBusterBehaviorModuleData()
    const ai = this.getObject()!.getAI()
    // is this a SMART bomb?
    if (ai) {
      if (this.m_victimID === ObjectID.INVALID_ID) {
        const victim = ai.getCurrentVictim()
        if (victim) this.m_victimID = victim.getID()
      }

      // not too much
      if (G.TheGameLogic!.getFrame() % modData.m_crashThroughBunkerFXFrequency === 1) {
        const crashFX = modData.m_crashThroughBunkerFX
        if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_MISSILE_KILLING_SELF) && crashFX) FXList.doFXObj(crashFX, this.getObject())
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDie(_damageInfo: DamageInfo | null): void {
    // do what we came here to do!
    this.bustTheBunker()
  }

  bustTheBunker(): void {
    const modData = this.getBunkerBusterBehaviorModuleData()
    // A closed fault: a bomb that is shot down on its way clears the bunker all the same.
    if (Pro.repairs && !this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_MISSILE_KILLING_SELF)) return

    if (this.m_upgradeRequired !== null) {
      const weaponUpgraded = this.getObject()!.getControllingPlayer()!.hasUpgradeComplete(this.m_upgradeRequired)
      if (!weaponUpgraded) return
    }

    // here is where we kill everyone inside any targeted garrisoned buildings
    const target = G.TheGameLogic!.findObjectByID(this.m_victimID)

    let objectForFX = this.getObject()!

    // Was the pilot aiming at an object?
    if (target) {
      objectForFX = target

      const contain = target.getContain()
      // Was that object something that bunkerbusters bust?
      if (contain && contain.isBustable()) {
        if (modData.m_occupantDamageWeaponTemplate) {
          const damageInfo = new DamageInfo()
          damageInfo.in.m_damageType = modData.m_occupantDamageWeaponTemplate.getDamageType()
          damageInfo.in.m_deathType = modData.m_occupantDamageWeaponTemplate.getDeathType()
          damageInfo.in.m_sourceID = this.getObject()!.getID()
          damageInfo.in.m_sourcePlayerMask = this.getObject()!.getControllingPlayer()!.getPlayerMask()
          damageInfo.in.m_amount = 100
          contain.harmAndForceExitAllContained(damageInfo) // Ouch!
        } else contain.killAllContained()
      }
    }

    // DetonationFX done on the building
    const detonationFX = modData.m_detonationFX
    if (detonationFX) FXList.doFXObj(detonationFX, objectForFX)

    if (modData.m_shockwaveWeaponTemplate) G.TheWeaponStore!.createAndFireTempWeapon(modData.m_shockwaveWeaponTemplate, objectForFX, objectForFX.getPosition())
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }
}
