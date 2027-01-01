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

// Translated to TypeScript and changed: FirestormDynamicGeometryInfoUpdate.cpp and FirestormDynamicGeometryInfoUpdate.h.

import {
  Coord3D, DamageInfo, DamageType, DeathType, DistanceCalculationType, DynamicGeometryInfoUpdate, DynamicGeometryInfoUpdateModuleData, FXList, type FieldParse, G, INI, MAX_FIRESTORM_SYSTEMS, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, ParticleSystemID, ParticleSystemInfo_EmissionVolumeType, type ParticleSystemTemplate, Scorches, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('FirestormDynamicGeometryInfoUpdate')

const dataFieldParse: readonly FieldParse<FirestormDynamicGeometryInfoUpdateModuleData>[] = [
  ['DelayBetweenDamageFrames', INI.parseDurationReal, null, 'm_delayBetweenDamageFrames'],
  ['DamageAmount', INI.parseReal, null, 'm_damageAmount'],
  ['MaxHeightForDamage', INI.parseReal, null, 'm_maxHeightForDamage'],
  ['ParticleSystem1', INI.parseParticleSystemTemplate, null, 'm_particleSystem.0'],
  ['ParticleSystem2', INI.parseParticleSystemTemplate, null, 'm_particleSystem.1'],
  ['ParticleSystem3', INI.parseParticleSystemTemplate, null, 'm_particleSystem.2'],
  ['ParticleSystem4', INI.parseParticleSystemTemplate, null, 'm_particleSystem.3'],
  ['ParticleSystem5', INI.parseParticleSystemTemplate, null, 'm_particleSystem.4'],
  ['ParticleSystem6', INI.parseParticleSystemTemplate, null, 'm_particleSystem.5'],
  ['ParticleSystem7', INI.parseParticleSystemTemplate, null, 'm_particleSystem.6'],
  ['ParticleSystem8', INI.parseParticleSystemTemplate, null, 'm_particleSystem.7'],
  ['ParticleSystem9', INI.parseParticleSystemTemplate, null, 'm_particleSystem.8'],
  ['ParticleSystem10', INI.parseParticleSystemTemplate, null, 'm_particleSystem.9'],
  ['ParticleSystem11', INI.parseParticleSystemTemplate, null, 'm_particleSystem.10'],
  ['ParticleSystem12', INI.parseParticleSystemTemplate, null, 'm_particleSystem.11'],
  ['ParticleSystem13', INI.parseParticleSystemTemplate, null, 'm_particleSystem.12'],
  ['ParticleSystem14', INI.parseParticleSystemTemplate, null, 'm_particleSystem.13'],
  ['ParticleSystem15', INI.parseParticleSystemTemplate, null, 'm_particleSystem.14'],
  ['ParticleSystem16', INI.parseParticleSystemTemplate, null, 'm_particleSystem.15'],
  ['FXList', INI.parseFXList, null, 'm_fxList'],
  ['ParticleOffsetZ', INI.parseReal, null, 'm_particleOffsetZ'],
  ['ScorchSize', INI.parseReal, null, 'm_scorchSize'],
  [null, null, null, 0],
]

export class FirestormDynamicGeometryInfoUpdateModuleData extends DynamicGeometryInfoUpdateModuleData {
  m_fxList: FXList | null = null
  m_particleSystem: (ParticleSystemTemplate | null)[] = Array.from({ length: MAX_FIRESTORM_SYSTEMS }, () => null)
  m_particleOffsetZ = 0
  m_scorchSize = 0
  m_delayBetweenDamageFrames = 0
  m_damageAmount = 0
  /** things higher than this above us take no damage */
  m_maxHeightForDamage = 20

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DynamicGeometryInfoUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Update module adds the molestation of a particle system to Geometry changing */
export class FirestormDynamicGeometryInfoUpdate extends DynamicGeometryInfoUpdate {
  m_myParticleSystemID = new Int32Array(MAX_FIRESTORM_SYSTEMS).fill(ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID)
  /** TRUE once the effects have been fired off */
  m_effectsFired = false
  /** TRUE once we have placed the scorch mark */
  m_scorchPlaced = false
  /** frame we last did damage on */
  m_lastDamageFrame = 0

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FirestormDynamicGeometryInfoUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFirestormDynamicGeometryInfoUpdateModuleData(): FirestormDynamicGeometryInfoUpdateModuleData { return this.getModuleData() as FirestormDynamicGeometryInfoUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FirestormDynamicGeometryInfoUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FirestormDynamicGeometryInfoUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    super.update()

    // get out of here if we haven't fired yet
    if (this.m_startingDelayCountdown > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const modData = this.getFirestormDynamicGeometryInfoUpdateModuleData()

    // start effects for the first time
    if (this.m_effectsFired === false) {
      // On the ground, but note that we add a small amount to it to avoid particles from the system
      // (especially flat XY particles) from popping up through the terrain
      const pos = new Coord3D()
      pos.x = this.getObject()!.getPosition()!.x
      pos.y = this.getObject()!.getPosition()!.y
      pos.z = fround(modData.m_particleOffsetZ + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))

      for (let i = 0; i < MAX_FIRESTORM_SYSTEMS; i++) {
        const sys = G.TheParticleSystemManager!.createParticleSystem(modData.m_particleSystem[i]!)
        if (sys) {
          sys.setPosition(pos)
          this.m_myParticleSystemID[i] = sys.getSystemID()
        }
      }

      // A closed fault: nobody ever heard it. It has just been given another size, so it stands in no cell of the map until the frame is over, and who stands in none counts as out of sight.
      if (Pro.repairs) FXList.doFXPos(modData.m_fxList, pos)
      else FXList.doFXObj(modData.m_fxList, this.getObject())

      this.m_effectsFired = true

      this.getObject()!.getControllingPlayer()!.getAcademyStats()!.recordFirestormCreated()
    }

    // Parent goes first, and we use part of what he did to alter our bound particle system
    this.widen()

    // when we first start running backward ... make a scorch mark
    if (this.m_switchedDirections === true && this.m_scorchPlaced === false) {
      G.TheGameClient!.addScorch(this.getObject()!.getPosition(), modData.m_scorchSize, Scorches.SCORCH_1)
      this.m_scorchPlaced = true
    }

    // scan and do some damage every once in a while
    if (fround((G.TheGameLogic!.getFrame() - this.m_lastDamageFrame) >>> 0) >= modData.m_delayBetweenDamageFrames) {
      this.doDamageScan()
      this.m_lastDamageFrame = G.TheGameLogic!.getFrame()
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** The fire rises as wide as the storm is now. */
  private widen(): void {
    for (let i = 0; i < MAX_FIRESTORM_SYSTEMS; i++) {
      if (this.m_myParticleSystemID[i]) {
        const sys = G.TheParticleSystemManager!.findParticleSystem(this.m_myParticleSystemID[i]!)

        if (sys) {
          const type = sys.getEmisionVolumeType()

          if (type === ParticleSystemInfo_EmissionVolumeType.SPHERE) sys.setEmissionVolumeSphereRadius(this.getObject()!.getGeometryInfo().getMajorRadius())
          else if (type === ParticleSystemInfo_EmissionVolumeType.CYLINDER) sys.setEmissionVolumeCylinderRadius(this.getObject()!.getGeometryInfo().getMajorRadius())
        } else {
          // this system not found (it probably died)... stop trying to find it in the future
          this.m_myParticleSystemID[i] = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
        }
      }
    }
  }

  /** Where the rules run elsewhere: this is one of its fires from now on. It stands for itself and burns out by itself, also when the storm is long gone. */
  light(i: number, fire: ParticleSystemID): void {
    if (!this.m_effectsFired) this.m_startingDelayCountdown = 1
    this.m_effectsFired = true
    this.m_myParticleSystemID[i] = fire
  }
  /** Where the rules run elsewhere, in each of their frames: its size, and the fire as wide. */
  grow(): void {
    super.update()
    this.widen()
  }

  doDamageScan(): void {
    const modData = this.getFirestormDynamicGeometryInfoUpdateModuleData()

    const firestorm = this.getObject()!
    const firestormPos = firestorm.getPosition()

    const damageInfo = new DamageInfo()
    damageInfo.in.m_damageType = DamageType.DAMAGE_FLAME
    damageInfo.in.m_deathType = DeathType.DEATH_BURNED
    damageInfo.in.m_sourceID = firestorm.getID()
    damageInfo.in.m_amount = modData.m_damageAmount

    const boundingCircle = firestorm.getGeometryInfo().getBoundingCircleRadius()

    // scan objects around us and do damage to objects we have "passed over"
    if (boundingCircle) {
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
        firestormPos, boundingCircle, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, null)!
      for (let other = iter.first(); other; other = iter.next()) {
        // it's too high above us. skip it.
        if (other.getPosition()!.z > fround(firestorm.getPosition()!.z + modData.m_maxHeightForDamage)) continue

        other.attemptDamage(damageInfo)
      }
      iter.destroy()
    }
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUser(this.m_myParticleSystemID, 4 * MAX_FIRESTORM_SYSTEMS)
    xfer!.xferBool(refTo(this, 'm_effectsFired'))
    xfer!.xferBool(refTo(this, 'm_scorchPlaced'))
    xfer!.xferUnsignedInt(refTo(this, 'm_lastDamageFrame'))
  }
}
