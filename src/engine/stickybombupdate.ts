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

// Translated to TypeScript and changed: StickyBombUpdate.cpp and StickyBombUpdate.h.

import {
  Coord3D, DamageInfo, DistanceCalculationType, FXList, type FieldParse, G, INI, KindOfType, LOGICFRAMES_PER_SECOND, type LifetimeUpdate, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponBonus, type WeaponTemplate, type Xfer,
  ref, refTo, sqr, toInt,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('StickyBombUpdate')
const key_LifetimeUpdate = new StaticNameKey('LifetimeUpdate')

const BOOBY_TRAPPED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_BOOBY_TRAPPED)

/** Of update, which only GameLogic calls. */
const newPos = new Coord3D()

export class StickyBombUpdateModuleData extends UpdateModuleData {
  m_attachToBone = ''
  m_offsetZ = 10
  m_geometryBasedDamageWeaponTemplate: WeaponTemplate | null = null
  m_geometryBasedDamageFX: FXList | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<StickyBombUpdateModuleData>[] = [
  ['AttachToTargetBone', INI.parseAsciiString, null, 'm_attachToBone'],
  ['OffsetZ', INI.parseReal, null, 'm_offsetZ'],
  ['GeometryBasedDamageWeapon', INI.parseWeaponTemplate, null, 'm_geometryBasedDamageWeaponTemplate'],
  ['GeometryBasedDamageFX', INI.parseFXList, null, 'm_geometryBasedDamageFX'],
  [null, null, null, 0],
]

/** Keeps a bomb on its target until its lifetime is over or somebody detonates it. */
export class StickyBombUpdate extends UpdateModule {
  m_targetID: ObjectID = ObjectID.INVALID_ID
  m_dieFrame = 0
  m_nextPingFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StickyBombUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStickyBombUpdateModuleData(): StickyBombUpdateModuleData {
    return this.getModuleData() as StickyBombUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StickyBombUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, StickyBombUpdateModuleData.buildFieldParse)
    return data
  }

  isTimedBomb(): boolean { return this.m_dieFrame > 0 }
  getDetonationFrame(): number { return this.m_dieFrame }

  override onObjectCreated(): void {
    // The producer is the one who has fired this weapon. His target tells where the bomb goes.
    const shooterID = this.getObject()!.getProducerID()
    const shooter = G.TheGameLogic!.findObjectByID(shooterID)
    if (shooter) {
      const ai = shooter.getAIUpdateInterface()
      if (ai) {
        const target = ai.getGoalObject()
        if (target) this.initStickyBomb(target, null)
      }
    }
  }

  initStickyBomb(target: Object | null, bomber: Object | null, specificPos: Coord3D | null = null): void {
    this.m_targetID = target ? target.getID() : ObjectID.INVALID_ID

    // Set the target as the producer ID -- so we can access it from other areas.
    this.getObject()!.setProducer(target)
    const now = G.TheGameLogic!.getFrame()

    const update = this.getObject()!.findUpdateModule(key_LifetimeUpdate.key()) as LifetimeUpdate | null
    if (update) {
      // we are a timer bomb
      this.m_dieFrame = update.getDieFrame()

      // The whole seconds that are left, and from them the next frame with a "ping".
      const pings = toInt(((this.m_dieFrame - now) >>> 0) / LOGICFRAMES_PER_SECOND)
      this.m_nextPingFrame = (this.m_dieFrame - pings * LOGICFRAMES_PER_SECOND) >>> 0
    } else {
      // we are a remotely triggered bomb.
      this.m_dieFrame = 0
      this.m_nextPingFrame = (now + LOGICFRAMES_PER_SECOND) >>> 0
    }
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)

    if (target) {
      const d = this.getStickyBombUpdateModuleData()
      const pos = target.getPosition()!.clone()

      if (specificPos) {
        pos.set(specificPos)
        pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
      } else if (target.isKindOf(KindOfType.KINDOF_IMMOBILE) && bomber) {
        // On a structure the bomb stays where it was put, at ground height, so that a mine clearing unit can get to it later.
        pos.set(bomber.getPosition()!)
        pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
      } else pos.z = fround(pos.z + d.m_offsetZ) // ride on the roof of the truck/tank

      this.getObject()!.setPosition(pos)

      // so the poor victim can trigger us from assorted places
      if (this.getObject()!.isKindOf(KindOfType.KINDOF_BOOBY_TRAP)) target.setStatus(BOOBY_TRAPPED)

      const soundCreateBomb = this.getObject()!.getTemplate()!.getPerUnitSound('StickyBombCreated')!.clone()
      soundCreateBomb.setPosition(this.getObject()!.getPosition())
      G.TheAudio!.addAudioEvent(soundCreateBomb)
    }
  }

  override update(): UpdateSleepTime {
    const target = this.getTargetObject()
    const self = this.getObject()!
    if (target) {
      if (target.isEffectivelyDead()) {
        G.TheGameLogic!.destroyObject(self)
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }

      if (target.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        // keep it at ground height for mine clearing units to reach
        const pos = self.getPosition()!
        newPos.x = pos.x
        newPos.y = pos.y
        newPos.z = G.TheTerrainLogic!.getGroundHeight(newPos.x, newPos.y)

        self.setPosition(newPos)
      } else {
        // make the bomb follow the target around
        const d = this.getStickyBombUpdateModuleData()
        const pos = target.getPosition()!
        newPos.x = pos.x
        newPos.y = pos.y
        newPos.z = fround(pos.z + d.m_offsetZ)

        self.setPosition(newPos)
      }
    }

    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextPingFrame) {
      this.m_nextPingFrame = (this.m_nextPingFrame + LOGICFRAMES_PER_SECOND) >>> 0

      const sound = self.getTemplate()!.getPerUnitSound('UnitBombPing')!.clone()
      sound.setObjectID(self.getID())
      G.TheAudio!.addAudioEvent(sound)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  getTargetObject(): Object | null {
    return G.TheGameLogic!.findObjectByID(this.m_targetID)
  }

  setTargetObject(obj: Object | null): void {
    this.m_targetID = obj ? obj.getID() : ObjectID.INVALID_ID
  }

  detonate(): void {
    const data = this.getStickyBombUpdateModuleData()

    const boobyTrappedObject = this.getTargetObject()
    if (data.m_geometryBasedDamageWeaponTemplate) {
      // We need to hurt people based on the size of the thing we are on.  The radius in our weapon
      // is the radius beyond our borders
      if (boobyTrappedObject) {
        const nullBonus = new WeaponBonus()
        const boundingCircle = boobyTrappedObject.getGeometryInfo().getBoundingCircleRadius()
        const primaryDamage = data.m_geometryBasedDamageWeaponTemplate.getPrimaryDamage(nullBonus)
        const secondaryDamage = data.m_geometryBasedDamageWeaponTemplate.getSecondaryDamage(nullBonus)
        let primaryDamageRange = data.m_geometryBasedDamageWeaponTemplate.getPrimaryDamageRadius(nullBonus)
        let secondaryDamageRange = data.m_geometryBasedDamageWeaponTemplate.getSecondaryDamageRadius(nullBonus)
        primaryDamageRange = fround(primaryDamageRange + boundingCircle)
        secondaryDamageRange = fround(secondaryDamageRange + boundingCircle)
        const primaryDamageRangeSqr = sqr(primaryDamageRange)
        const radius = Math.max(primaryDamageRange, secondaryDamageRange)

        const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
          boobyTrappedObject.getPosition(), radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)!
        const curVictimDistSqr = ref(0)
        let curVictim = iter.firstWithNumeric(curVictimDistSqr)
        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = data.m_geometryBasedDamageWeaponTemplate.getDamageType()
        damageInfo.in.m_deathType = data.m_geometryBasedDamageWeaponTemplate.getDeathType()
        damageInfo.in.m_sourceID = this.getObject()!.getID()
        damageInfo.in.m_sourcePlayerMask = this.getObject()!.getControllingPlayer()!.getPlayerMask()
        damageInfo.in.m_damageStatusType = data.m_geometryBasedDamageWeaponTemplate.getDamageStatusType()

        for (; curVictim !== null; curVictim = iter.nextWithNumeric(curVictimDistSqr)) {
          damageInfo.in.m_amount = curVictimDistSqr.value <= primaryDamageRangeSqr ? primaryDamage : secondaryDamage
          curVictim.attemptDamage(damageInfo)
        }

        // And we make FX based on that size too.
        if (data.m_geometryBasedDamageFX) FXList.doFXPos(data.m_geometryBasedDamageFX, boobyTrappedObject.getPosition(), null, 0, null, secondaryDamageRange)
        iter.destroy()
      }
    }

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) && boobyTrappedObject) boobyTrappedObject.clearStatus(BOOBY_TRAPPED)

    this.getObject()!.kill() // Most things just fire weapons in their death modules
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferObjectID(refTo(this, 'm_targetID'))
    xfer.xferUnsignedInt(refTo(this, 'm_dieFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_nextPingFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
