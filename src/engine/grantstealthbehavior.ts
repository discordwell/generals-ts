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

// Translated to TypeScript and changed: GrantStealthBehavior.cpp and GrantStealthBehavior.h. Left out: checkForGrantStealth, which nothing calls.

import {
  DistanceCalculationType, type FieldParse, G, INI, KindOfMaskType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, PartitionFilterAlive, PartitionFilterRelationship,
  PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, ParticleSystemID, type ParticleSystemTemplate, SET_ALL_KINDOFMASK_BITS, StaticNameKey, type Thing, UpdateModule,
  UpdateModuleData, UpdateSleepTime, type Xfer, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('GrantStealthBehavior')

const dataFieldParse: readonly FieldParse<GrantStealthBehaviorModuleData>[] = [
  ['StartRadius', INI.parseReal, null, 'm_startRadius'],
  ['FinalRadius', INI.parseReal, null, 'm_finalRadius'],
  ['RadiusGrowRate', INI.parseReal, null, 'm_radiusGrowRate'],
  ['KindOf', KindOfMaskType.parseFromINI, null, 'm_kindOf'],
  ['RadiusParticleSystemName', INI.parseParticleSystemTemplate, null, 'm_radiusParticleSystemTmpl'],
  [null, null, null, 0],
]

export class GrantStealthBehaviorModuleData extends UpdateModuleData {
  m_initiallyActive = false
  m_singleBurst = false
  m_healingAmount = 0
  m_startRadius = 0
  m_finalRadius = 200
  m_radiusGrowRate = 10
  /** Only these types can heal -- defaults to everything. */
  m_kindOf = new KindOfMaskType()
  /** Optional particle system meant to apply to entire effect for entire duration. */
  m_radiusParticleSystemTmpl: ParticleSystemTemplate | null = null

  constructor() {
    super()
    SET_ALL_KINDOFMASK_BITS(this.m_kindOf)
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Grants permanent stealth to those whose stealth is permanently grantable */
export class GrantStealthBehavior extends UpdateModule {
  m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  m_currentScanRadius = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getGrantStealthBehaviorModuleData()

    this.m_currentScanRadius = d.m_startRadius

    const obj = this.getObject()!

    // The object has no place yet, so the particles stay at the map's origin. The reference makes them in the first update, where the object is.
    if (d.m_radiusParticleSystemTmpl) {
      const particleSystem = G.TheParticleSystemManager!.createParticleSystem(d.m_radiusParticleSystemTmpl)
      if (particleSystem) {
        particleSystem.setPosition(obj.getPosition())
        this.m_radiusParticleSystemID = particleSystem.getSystemID()
      }
    }

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void {
    if (this.m_radiusParticleSystemID !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_radiusParticleSystemID)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new GrantStealthBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getGrantStealthBehaviorModuleData(): GrantStealthBehaviorModuleData { return this.getModuleData() as GrantStealthBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new GrantStealthBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, GrantStealthBehaviorModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const self = this.getObject()!

    if (self.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const d = this.getGrantStealthBehaviorModuleData()
    // setup scan filters
    const relationship = new PartitionFilterRelationship(self, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES)
    const filterMapStatus = new PartitionFilterSameMapStatus(self)
    const filterAlive = new PartitionFilterAlive()
    const filters = [relationship, filterAlive, filterMapStatus]

    this.m_currentScanRadius = fround(this.m_currentScanRadius + d.m_radiusGrowRate)

    let thisIsFinalScan = false
    if (this.m_currentScanRadius >= d.m_finalRadius) {
      this.m_currentScanRadius = d.m_finalRadius
      thisIsFinalScan = true
    }

    // scan objects in our region
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      self.getPosition(), this.m_currentScanRadius, DistanceCalculationType.FROM_CENTER_2D, filters,
    )!
    // GRANT STEALTH TO FRIENDLIES IN RADIUS
    for (let obj = iter.first(); obj; obj = iter.next()) this.grantStealthToObject(obj)
    iter.destroy()

    if (thisIsFinalScan) {
      G.TheGameLogic!.destroyObject(self)
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  grantStealthToObject(obj: Object): void {
    if (obj === this.getObject()) return

    const d = this.getGrantStealthBehaviorModuleData()
    if (!obj.isAnyKindOf(d.m_kindOf)) return

    const stealth = obj.getStealth()
    if (stealth) {
      stealth.receiveGrant()
      const draw = obj.getDrawable()
      if (draw) draw.flashAsSelected()
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    // particle system id
    xfer!.xferUser_Ref(refTo(this, 'm_radiusParticleSystemID'), XferType.Enum)

    // Timer safety
    xfer!.xferReal(refTo(this, 'm_currentScanRadius'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
