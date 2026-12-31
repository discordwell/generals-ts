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

// Translated to TypeScript and changed: StructureToppleUpdate.cpp and StructureToppleUpdate.h.

import {
  type BoneFXUpdate, Coord2D, Coord3D, Cos, type DamageInfo, DamageTypeFlags, type DieModuleInterface, DieMuxData, FXList, type FieldParse, G, GameClientRandomValue, GameLogicRandomValue, GameLogicRandomValueReal, INI,
  INVALID_ANGLE, Matrix3D, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectCreationList, PI, PLAYERMASK_ALL,
  type ParticleSystemTemplate, Sin, StaticNameKey, StructureTopplePhaseType, StructureToppleUpdate_StructureToppleStateType, TheStructureTopplePhaseNames, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime,
  type WeaponTemplate, type Xfer, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('StructureToppleUpdate')
const key_BoneFXUpdate = new StaticNameKey('BoneFXUpdate')

const { STPHASE_INITIAL, STPHASE_DELAY, STPHASE_FINAL, ST_PHASE_COUNT } = StructureTopplePhaseType
const { TOPPLESTATE_STANDING, TOPPLESTATE_WAITINGFORTOPPLESTART, TOPPLESTATE_TOPPLING, TOPPLESTATE_WAITINGFORDONE, TOPPLESTATE_DONE } = StructureToppleUpdate_StructureToppleStateType

const TOPPLE_ACCELERATION_FACTOR = fround(0.02)
/** The crushing weapon won't do any damage until the angle to the ground is less than this value. */
const THETA_CEILING = fround(PI / 6)
/** The spacing between weapon firing locations, perpendicular to the direction the building is falling in. */
const WEAPON_SPACING_PERPENDICULAR = 25
/** The same, parallel to that direction. */
const WEAPON_SPACING_PARALLEL = 25

// Of update, which only GameLogic calls, and of what only update calls.
const update_xfrm = new Matrix3D()
const temp3D = new Coord3D()
const doDamageLine_target = new Coord3D()

export class FXBoneInfo {
  boneName = ''
  particleSystemTemplate: ParticleSystemTemplate | null = null
}

export class AngleFXInfo {
  angle = 0
  fxList: FXList | null = null
}

export class StructureToppleUpdateModuleData extends UpdateModuleData {
  m_dieMuxData = new DieMuxData()
  m_minToppleDelay = 0
  m_maxToppleDelay = 0
  m_structuralIntegrity = fround(0.1)
  m_structuralDecay = 0
  /** flags used to play or not play the effects */
  m_damageFXTypes = new DamageTypeFlags()
  m_toppleStartFXList: FXList | null = null
  m_toppleDelayFXList: FXList | null = null
  m_toppleFXList: FXList | null = null
  m_toppleDoneFXList: FXList | null = null
  m_crushingFXList: FXList | null = null
  m_crushingWeaponName = ''
  m_minToppleBurstDelay = 0
  m_maxToppleBurstDelay = 0
  m_ocls: (ObjectCreationList | null)[][] = Array.from({ length: ST_PHASE_COUNT }, () => [])
  // init to one, so that if these are omitted, we choose exactly one of each.
  m_oclCount: number[] = Array.from({ length: ST_PHASE_COUNT }, () => 1)
  /** Bone names and attached particle systems. Nothing in the C++ fills it. */
  fxbones: FXBoneInfo[] = []
  angleFX: AngleFXInfo[] = []

  constructor() {
    super()
    this.m_damageFXTypes.flip()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
}

function parseOCL(ini: INI, self: StructureToppleUpdateModuleData): void {
  const stphase = INI.scanIndexList(ini.getNextToken(), TheStructureTopplePhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const ocl = G.TheObjectCreationListStore!.findObjectCreationList(token) // could be null! this is OK!
    self.m_ocls[stphase]!.push(ocl)
  }
}

function parseAngleFX(ini: INI, self: StructureToppleUpdateModuleData): void {
  const info = new AngleFXInfo()
  INI.parseReal(ini, self, refTo(info, 'angle'), null)
  info.angle = fround(fround(info.angle * PI) / 180) // convert from degrees to radians.
  INI.parseFXList(ini, self, refTo(info, 'fxList'), null)
  self.angleFX.push(info)
}

const dataFieldParse: readonly FieldParse<StructureToppleUpdateModuleData>[] = [
  ['MinToppleDelay', INI.parseDurationUnsignedInt, null, 'm_minToppleDelay'],
  ['MaxToppleDelay', INI.parseDurationUnsignedInt, null, 'm_maxToppleDelay'],
  ['MinToppleBurstDelay', INI.parseDurationUnsignedInt, null, 'm_minToppleBurstDelay'],
  ['MaxToppleBurstDelay', INI.parseDurationUnsignedInt, null, 'm_maxToppleBurstDelay'],
  ['StructuralIntegrity', INI.parseReal, null, 'm_structuralIntegrity'],
  ['StructuralDecay', INI.parseReal, null, 'm_structuralDecay'],
  ['DamageFXTypes', INI.parseDamageTypeFlags, null, 'm_damageFXTypes'],
  ['TopplingFX', INI.parseFXList, null, 'm_toppleFXList'],
  ['ToppleDelayFX', INI.parseFXList, null, 'm_toppleDelayFXList'],
  ['ToppleStartFX', INI.parseFXList, null, 'm_toppleStartFXList'],
  ['ToppleDoneFX', INI.parseFXList, null, 'm_toppleDoneFXList'],
  ['CrushingFX', INI.parseFXList, null, 'm_crushingFXList'],
  ['CrushingWeaponName', INI.parseAsciiString, null, 'm_crushingWeaponName'],
  ['OCL', parseOCL, null, 0],
  ['AngleFX', parseAngleFX, null, 0],
  [null, null, null, 0],
]

function inList(value: number, count: number, idxList: readonly number[]): boolean {
  for (let j = 0; j < count; ++j) if (idxList[j] === value) return true
  return false
}

function buildNonDupRandomIndexList(range: number, count: number, idxList: number[]): void {
  for (let i = 0; i < count; ++i) {
    let idx: number
    do {
      idx = GameLogicRandomValue(0, range - 1)
    } while (inList(idx, i, idxList))
    idxList[i] = idx
  }
}

/** Topples over a building, which crushes and destroys the stuff that it hits. */
export class StructureToppleUpdate extends UpdateModule implements DieModuleInterface {
  m_toppleFrame = 0
  m_toppleDirection = new Coord2D()
  m_toppleState: StructureToppleUpdate_StructureToppleStateType = TOPPLESTATE_STANDING
  m_toppleVelocity = 0
  /** Need to give it a little nudge in the right direction */
  m_accumulatedAngle = fround(0.001)
  m_structuralIntegrity = 0
  m_lastCrushedLocation = 0
  /** An Int in the C++, which is compared with the frame as an UnsignedInt. */
  m_nextBurstFrame = -1
  m_delayBurstLocation = new Coord3D()
  declare m_buildingHeight: number

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)

    // Get the extent height here, rather than after it dies -- when it switches to dead state
    // the rubble state has a tiny height.
    const building = this.getObject()!
    this.m_buildingHeight = building.getGeometryInfo().getMaxHeightAbovePosition()
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StructureToppleUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStructureToppleUpdateModuleData(): StructureToppleUpdateModuleData {
    return this.getModuleData() as StructureToppleUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StructureToppleUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, StructureToppleUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }
  override getDie(): DieModuleInterface | null { return this }

  beginStructureTopple(damageInfo: DamageInfo): void {
    const d = this.getStructureToppleUpdateModuleData()

    if (d) {
      const now = G.TheGameLogic!.getFrame()
      this.m_toppleFrame = (now + GameLogicRandomValue(d.m_minToppleDelay, d.m_maxToppleDelay)) >>> 0

      const attacker = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID)
      const building = this.getObject()!

      let toppleAngle = 0
      if (attacker === null) {
        toppleAngle = GameLogicRandomValueReal(0, fround(2 * PI))
      } else {
        const attackerPos = attacker.getPosition()!
        const buildingPos = building.getPosition()!

        // Calculate the topple direction to be the opposite of the direction fired from.
        this.m_toppleDirection.x = fround(buildingPos.x - attackerPos.x)
        this.m_toppleDirection.y = fround(buildingPos.y - attackerPos.y)

        // Give it a little randomness...
        toppleAngle = this.m_toppleDirection.toAngle()
        toppleAngle = fround(toppleAngle + GameLogicRandomValueReal(fround(-PI / 8), fround(PI / 8)))
      }
      this.m_toppleDirection.x = Cos(toppleAngle)
      this.m_toppleDirection.y = Sin(toppleAngle)
      G.TheScriptEngine!.adjustToppleDirection(this.getObject(), this.m_toppleDirection)

      const averageRadius = fround(fround(building.getGeometryInfo().getMajorRadius() + building.getGeometryInfo().getMinorRadius()) / 2)
      const explosionRadius = fround(averageRadius * 0.9)

      this.m_delayBurstLocation.x = fround(building.getPosition()!.x + fround(explosionRadius * Cos(toppleAngle)))
      this.m_delayBurstLocation.y = fround(building.getPosition()!.y + fround(explosionRadius * Sin(toppleAngle)))
      this.m_delayBurstLocation.z = G.TheTerrainLogic!.getGroundHeight(this.m_delayBurstLocation.x, this.m_delayBurstLocation.y)

      this.doToppleStartFX(building, damageInfo)
      this.m_nextBurstFrame = (now + GameClientRandomValue(d.m_minToppleBurstDelay, d.m_maxToppleBurstDelay)) | 0

      this.m_toppleState = TOPPLESTATE_WAITINGFORTOPPLESTART

      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
  }

  onDie(damageInfo: DamageInfo): void {
    const d = this.getStructureToppleUpdateModuleData()
    if (!d.m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.markAsDead()

    // Deselect the object for all players.
    G.TheGameLogic!.deselectObject(this.getObject(), PLAYERMASK_ALL, true)

    this.beginStructureTopple(damageInfo)
  }

  override update(): UpdateSleepTime {
    const d = this.getStructureToppleUpdateModuleData()

    if (this.m_toppleState === TOPPLESTATE_STANDING) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

    // We are in the dramatic pause between when the building has lost all its hit points and
    // when it starts toppling over.
    if (this.m_toppleState === TOPPLESTATE_WAITINGFORTOPPLESTART) {
      const now = G.TheGameLogic!.getFrame()
      if (now >= this.m_nextBurstFrame >>> 0) {
        this.doToppleDelayBurstFX()
        // This uses a game client random value because the delay bursts are purely visual and aural effects.
        this.m_nextBurstFrame = (now + GameClientRandomValue(d.m_minToppleBurstDelay, d.m_maxToppleBurstDelay)) | 0
      }
      if (now >= this.m_toppleFrame) {
        this.m_toppleState = TOPPLESTATE_TOPPLING
        this.m_structuralIntegrity = d.m_structuralIntegrity
      }
    }

    // The building is in the process of falling over.
    if (this.m_toppleState === TOPPLESTATE_TOPPLING) {
      const now = G.TheGameLogic!.getFrame()
      const toppleAcceleration = fround(TOPPLE_ACCELERATION_FACTOR * (Sin(this.m_accumulatedAngle) * (1 - this.m_structuralIntegrity)))
      this.m_toppleVelocity = fround(this.m_toppleVelocity + toppleAcceleration)

      // doesn't make sense to have a structural integrity less than zero.
      if (this.m_structuralIntegrity > 0) {
        this.m_structuralIntegrity = fround(this.m_structuralIntegrity * d.m_structuralDecay)
        if (this.m_structuralIntegrity < 0) this.m_structuralIntegrity = 0
      }

      this.doAngleFX(this.m_accumulatedAngle, fround(this.m_accumulatedAngle + this.m_toppleVelocity))

      this.m_accumulatedAngle = fround(this.m_accumulatedAngle + this.m_toppleVelocity)

      this.applyCrushingDamage(fround(fround(PI / 2) - this.m_accumulatedAngle))

      if (this.m_accumulatedAngle >= fround(PI / 2)) {
        this.m_toppleVelocity = fround(this.m_toppleVelocity - fround(this.m_accumulatedAngle - fround(PI / 2)))
        this.m_accumulatedAngle = fround(PI / 2)
        this.m_toppleState = TOPPLESTATE_WAITINGFORDONE

        this.applyCrushingDamage(0)
        this.doPhaseStuff(STPHASE_FINAL, this.getObject()!.getPosition()!)

        if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXObj(d.m_toppleDoneFXList, this.getObject())

        this.m_toppleFrame = G.TheGameLogic!.getFrame()
      }

      if (now >= this.m_nextBurstFrame >>> 0) {
        this.doToppleDelayBurstFX()
        // This uses a game client random value because the delay bursts are purely visual and aural effects.
        this.m_nextBurstFrame = (now + GameClientRandomValue(d.m_minToppleBurstDelay, d.m_maxToppleBurstDelay)) | 0
      }

      const building = this.getObject()!
      update_xfrm.set(building.getTransformMatrix()!)
      update_xfrm.In_Place_Pre_Rotate_X(fround(-this.m_toppleVelocity * this.m_toppleDirection.y))
      update_xfrm.In_Place_Pre_Rotate_Y(fround(this.m_toppleVelocity * this.m_toppleDirection.x))
      building.setTransformMatrix(update_xfrm)
    }

    // The building is now flat on the ground and done with all the crushing and all that.
    if (this.m_toppleState === TOPPLESTATE_WAITINGFORDONE) {
      if (this.m_toppleFrame <= G.TheGameLogic!.getFrame()) {
        const building = this.getObject()!
        const drawable = building.getDrawable()!
        drawable.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
        drawable.setModelConditionState(ModelConditionFlagType.MODELCONDITION_POST_COLLAPSE)

        // Need to update body particle systems, now
        building.getBodyModule()!.updateBodyParticleSystems()

        this.doToppleDoneStuff()

        this.m_toppleState = TOPPLESTATE_DONE

        return UpdateSleepTime.UPDATE_SLEEP_FOREVER
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  doToppleDoneStuff(): void {
    const bfxu = this.getObject()!.findUpdateModule(key_BoneFXUpdate.key()) as BoneFXUpdate | null
    if (bfxu !== null) bfxu.stopAllBoneFX()

    const building = this.getObject()!

    const origAngle = building.getOrientation()
    building.setOrientation(origAngle)

    const toppleAngle = this.m_toppleDirection.toAngle()

    const xfrm = building.getTransformMatrix()!.clone()
    xfrm.In_Place_Pre_Rotate_Z(fround(toppleAngle - origAngle))
    building.setTransformMatrix(xfrm)
  }

  doAngleFX(curAngle: number, newAngle: number): void {
    const d = this.getStructureToppleUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

    for (const it of d.angleFX) {
      if (it.angle > curAngle && it.angle <= newAngle) {
        if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXObj(it.fxList, this.getObject())
      }
    }
  }

  /** theta is the angle of the building with respect to the ground. */
  applyCrushingDamage(theta: number): void {
    const d = this.getStructureToppleUpdateModuleData()
    if (theta > THETA_CEILING) return

    const building = this.getObject()!
    const orientationAngle = building.getOrientation()
    const toppleAngle = this.m_toppleDirection.toAngle()

    // Figure out the width of the projection of the boundary of the building along the topple direction.
    // Do this because the amount of ground that is affected will be different if the building falls
    // in different orientations.
    const angle = fround(orientationAngle - toppleAngle)
    const minorComponent = fround(building.getGeometryInfo().getMinorRadius() * Cos(angle))
    const majorComponent = fround(building.getGeometryInfo().getMajorRadius() * Sin(angle))

    temp3D.x = majorComponent
    temp3D.y = minorComponent
    temp3D.z = 0

    const facingWidth = fround(temp3D.length() / 2)

    // Get the crushing weapon.
    const wt = G.TheWeaponStore!.findWeaponTemplate(d.m_crushingWeaponName)
    if (wt === null) return

    // The furthest away from the base of the building to explode on.
    const maxDistance = fround(this.m_buildingHeight * (1 - Sin(theta)))

    // Fire explosions at regular intervals across the area that the building is currently
    // crushing.  The explosions occur across the face and along the length of the building.
    let jcos: number
    let jsin: number
    let j = this.m_lastCrushedLocation
    for (; j < maxDistance; j = fround(j + WEAPON_SPACING_PERPENDICULAR)) {
      jcos = fround(j * Cos(toppleAngle))
      jsin = fround(j * Sin(toppleAngle))
      this.doDamageLine(building, wt, jcos, jsin, facingWidth, toppleAngle)
    }

    jcos = fround(maxDistance * Cos(toppleAngle))
    jsin = fround(maxDistance * Sin(toppleAngle))
    this.doDamageLine(building, wt, jcos, jsin, facingWidth, toppleAngle)

    this.m_lastCrushedLocation = j
  }

  doDamageLine(building: Object, wt: WeaponTemplate, jcos: number, jsin: number, facingWidth: number, toppleAngle: number): void {
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

    const d = this.getStructureToppleUpdateModuleData()

    const target = doDamageLine_target

    for (let i = -facingWidth; i < facingWidth; i = fround(i + WEAPON_SPACING_PARALLEL)) {
      target.x = fround(fround(building.getPosition()!.x + jcos) + fround(i * Sin(toppleAngle)))
      target.y = fround(fround(building.getPosition()!.y + jsin) + fround(i * Cos(toppleAngle)))
      target.z = G.TheTerrainLogic!.getGroundHeight(target.x, target.y)

      G.TheWeaponStore!.createAndFireTempWeapon(wt, building, target)

      // do the crushing particle effects
      if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXPos(d.m_crushingFXList, target)
    }

    // Make sure there are weapons fired and FX done on the edge of the building.
    target.x = fround(fround(building.getPosition()!.x + jcos) + fround(facingWidth * Sin(toppleAngle)))
    target.y = fround(fround(building.getPosition()!.y + jsin) + fround(facingWidth * Cos(toppleAngle)))
    target.z = G.TheTerrainLogic!.getGroundHeight(target.x, target.y)

    G.TheWeaponStore!.createAndFireTempWeapon(wt, building, target)

    // do the crushing particle effects
    if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXPos(d.m_crushingFXList, target)

    // Do the flying debris for this line.
    target.x = fround(building.getPosition()!.x + jcos)
    target.y = fround(building.getPosition()!.y + jsin)
    target.z = G.TheTerrainLogic!.getGroundHeight(target.x, target.y)

    this.doPhaseStuff(STPHASE_FINAL, target)
  }

  doToppleStartFX(building: Object, _damageInfo: DamageInfo): void {
    const d = this.getStructureToppleUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

    if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXPos(d.m_toppleStartFXList, building.getPosition())

    this.doPhaseStuff(STPHASE_INITIAL, building.getPosition()!)
  }

  doToppleDelayBurstFX(): void {
    const d = this.getStructureToppleUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

    if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) FXList.doFXPos(d.m_toppleDelayFXList, this.m_delayBurstLocation)

    const building = this.getObject()!
    const drawable = building.getDrawable()

    if (lastDamageInfo === null || d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) {
      for (const it of d.fxbones) {
        const sys = G.TheParticleSystemManager!.createParticleSystem(it.particleSystemTemplate)
        if (sys !== null) {
          const pos = new Coord3D()
          if (drawable!.getPristineBonePositions(it.boneName, 0, [pos], null, 1) === 1) {
            // got the bone position...
            sys.setPosition(pos)

            // Attach it to the object...
            sys.attachToDrawable(drawable)
          }
        }
      }
    }

    this.doPhaseStuff(STPHASE_DELAY, this.m_delayBurstLocation)
  }

  /** What it creates can kill another building, which then comes in here too: so the list is a new one each time. */
  doPhaseStuff(stphase: StructureTopplePhaseType, target: Coord3D): void {
    const d = this.getStructureToppleUpdateModuleData()

    const listSize = d.m_ocls[stphase]!.length
    if (listSize > 0) {
      const count = d.m_oclCount[stphase]!
      const idxList: number[] = []
      buildNonDupRandomIndexList(listSize, count, idxList)
      for (let i = 0; i < count; ++i) {
        const ocl = d.m_ocls[stphase]![idxList[i]!]!
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), target, null, INVALID_ANGLE)
      }
    }
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Without m_buildingHeight, as in the C++: a loaded building has the height of its state at that time. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_toppleFrame'))
    xfer.xferCoord2D(this.m_toppleDirection)
    xfer.xferUser_Ref(refTo(this, 'm_toppleState'), XferType.Enum)
    xfer.xferReal(refTo(this, 'm_toppleVelocity'))
    xfer.xferReal(refTo(this, 'm_accumulatedAngle'))
    xfer.xferReal(refTo(this, 'm_structuralIntegrity'))
    xfer.xferReal(refTo(this, 'm_lastCrushedLocation'))
    xfer.xferInt(refTo(this, 'm_nextBurstFrame'))
    xfer.xferCoord3D(this.m_delayBurstLocation)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
