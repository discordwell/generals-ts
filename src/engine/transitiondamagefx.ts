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

// Translated to TypeScript and changed: TransitionDamageFX.cpp and TransitionDamageFX.h.

import {
  BodyDamageType, Coord3D, DAMAGE_MODULE_MAX_FX, type DamageInfo, DamageModule, DamageModuleData, DamageTypeFlags, type Drawable, FXList, FX_DAMAGE_LOC_TYPE_BONE, FX_DAMAGE_LOC_TYPE_COORD, type FieldParse, G,
  GameLogicRandomValue, INI, INVALID_ANGLE, IS_CONDITION_WORSE, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, ParticleSystemID, type ParticleSystemTemplate, type Ref,
  StaticNameKey, type Thing, type Xfer, ref, refTo, stricmp,
} from './all.ts'

const { BODYDAMAGETYPE_COUNT } = BodyDamageType
const { INVALID_PARTICLE_SYSTEM_ID } = ParticleSystemID

const nk = new StaticNameKey('TransitionDamageFX')

/** [ BODYDAMAGETYPE_COUNT ][ DAMAGE_MODULE_MAX_FX ]. Nearly all places of them have nothing, and share one, until something is read for them. */
const table = <T>(nothing: T): T[][] => Array.from({ length: BODYDAMAGETYPE_COUNT }, () => new Array<T>(DAMAGE_MODULE_MAX_FX).fill(nothing))

/** The defaults are those that the constructor of TransitionDamageFXModuleData sets. */
export class FXLocInfo {
  /** location is bone or coord */
  locType: number = FX_DAMAGE_LOC_TYPE_COORD
  /** bone name to use for effect pos */
  boneName = ''
  /** if true, boneName is a prefix and we will do the effect at one of the bones with that prefix */
  randomBone = false
  /** location is a specified point in space */
  loc = new Coord3D(0, 0, 0)
}

export class FXDamageFXListInfo {
  fx: FXList | null = null
  locInfo = new FXLocInfo()
}

export class FXDamageOCLInfo {
  ocl: ObjectCreationList | null = null
  locInfo = new FXLocInfo()
}

export class FXDamageParticleSystemInfo {
  particleSysTemplate: ParticleSystemTemplate | null = null
  locInfo = new FXLocInfo()
}

const NO_FX = Object.freeze(new FXDamageFXListInfo()), NO_OCL = Object.freeze(new FXDamageOCLInfo()), NO_PARTICLES = Object.freeze(new FXDamageParticleSystemInfo())
for (const { locInfo } of [NO_FX, NO_OCL, NO_PARTICLES]) Object.freeze(Object.freeze(locInfo).loc)

/** Parse fx location info ... that is a named bone or a coord3d position */
function parseFXLocInfo(ini: INI, instance: unknown, locInfo: FXLocInfo): void {
  let token = ini.getNextToken(ini.getSepsColon())

  if (stricmp(token, 'bone') === 0) {
    // save bone name and location type
    locInfo.boneName = ini.getNextToken()
    locInfo.locType = FX_DAMAGE_LOC_TYPE_BONE

    // bones are followed by RandomBone:<Yes|No>, if random bone is yes, the bone name is
    // assumed to be a "base bone name" and we will find all the bones with that prefix
    // when picking an effect position.  If it's no, the bone name is assumed to be explicit
    token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'randombone') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the Bool definition
    INI.parseBool(ini, instance, refTo(locInfo, 'randomBone'), null)
  } else if (stricmp(token, 'loc') === 0) {
    // save location and location type
    locInfo.loc.x = INI.scanReal(ini.getNextSubToken('X'))
    locInfo.loc.y = INI.scanReal(ini.getNextSubToken('Y'))
    locInfo.loc.z = INI.scanReal(ini.getNextSubToken('Z'))
    locInfo.locType = FX_DAMAGE_LOC_TYPE_COORD
  } else throw new Error('INI_INVALID_DATA')
}

export class TransitionDamageFXModuleData extends DamageModuleData {
  /** flags used to play or not play the effects */
  m_damageFXTypes = new DamageTypeFlags()
  m_fxList = table(NO_FX)
  m_damageOCLTypes = new DamageTypeFlags()
  m_OCL = table(NO_OCL)
  m_damageParticleTypes = new DamageTypeFlags()
  m_particleSystem = table(NO_PARTICLES)

  constructor() {
    super()
    this.m_damageFXTypes.flip()
    this.m_damageOCLTypes.flip()
    this.m_damageParticleTypes.flip()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DamageModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  /** In the form of: FXListSlot = <<Bone:BoneName BoneRandom:<Yes|No>> | <Loc: X:x Y:y Z:z>> FXList:FXListName */
  static parseFXList(ini: INI, instance: unknown, store: Ref<FXDamageFXListInfo>, _userData: unknown): void {
    const info = store.value === NO_FX ? (store.value = new FXDamageFXListInfo()) : store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "FXList:" token
    const token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'fxlist') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the fx list name
    INI.parseFXList(ini, instance, refTo(info, 'fx'), null)
  }

  /** In the form of: OCLSlot = <<Bone:BoneName BoneRandom:<Yes|No>> | <Loc: X:x Y:y Z:z>> OCL:OCLName */
  static parseObjectCreationList(ini: INI, instance: unknown, store: Ref<FXDamageOCLInfo>, _userData: unknown): void {
    const info = store.value === NO_OCL ? (store.value = new FXDamageOCLInfo()) : store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "OCL:" token
    const token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'ocl') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the ocl name
    INI.parseObjectCreationList(ini, instance, refTo(info, 'ocl'), null)
  }

  /** In the form of: ParticleSlot = <<Bone:BoneName BoneRandom:<Yes|No>> | <Loc: X:x Y:y Z:z>> PSys:PSysName */
  static parseParticleSystem(ini: INI, instance: unknown, store: Ref<FXDamageParticleSystemInfo>, _userData: unknown): void {
    const info = store.value === NO_PARTICLES ? (store.value = new FXDamageParticleSystemInfo()) : store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "PSys:" token
    const token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'psys') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the particle system name
    INI.parseParticleSystemTemplate(ini, instance, refTo(info, 'particleSysTemplate'), null)
  }
}

const dataFieldParse: readonly FieldParse<TransitionDamageFXModuleData>[] = [
  ['DamageFXTypes', INI.parseDamageTypeFlags, null, 'm_damageFXTypes'],
  ['DamageOCLTypes', INI.parseDamageTypeFlags, null, 'm_damageOCLTypes'],
  ['DamageParticleTypes', INI.parseDamageTypeFlags, null, 'm_damageParticleTypes'],
  ['DamagedFXList1', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.0'],
  ['DamagedFXList2', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.1'],
  ['DamagedFXList3', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.2'],
  ['DamagedFXList4', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.3'],
  ['DamagedFXList5', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.4'],
  ['DamagedFXList6', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.5'],
  ['DamagedFXList7', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.6'],
  ['DamagedFXList8', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.7'],
  ['DamagedFXList9', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.8'],
  ['DamagedFXList10', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.9'],
  ['DamagedFXList11', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.10'],
  ['DamagedFXList12', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.1.11'],
  ['ReallyDamagedFXList1', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.0'],
  ['ReallyDamagedFXList2', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.1'],
  ['ReallyDamagedFXList3', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.2'],
  ['ReallyDamagedFXList4', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.3'],
  ['ReallyDamagedFXList5', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.4'],
  ['ReallyDamagedFXList6', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.5'],
  ['ReallyDamagedFXList7', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.6'],
  ['ReallyDamagedFXList8', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.7'],
  ['ReallyDamagedFXList9', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.8'],
  ['ReallyDamagedFXList10', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.9'],
  ['ReallyDamagedFXList11', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.10'],
  ['ReallyDamagedFXList12', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.2.11'],
  ['RubbleFXList1', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.0'],
  ['RubbleFXList2', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.1'],
  ['RubbleFXList3', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.2'],
  ['RubbleFXList4', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.3'],
  ['RubbleFXList5', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.4'],
  ['RubbleFXList6', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.5'],
  ['RubbleFXList7', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.6'],
  ['RubbleFXList8', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.7'],
  ['RubbleFXList9', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.8'],
  ['RubbleFXList10', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.9'],
  ['RubbleFXList11', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.10'],
  ['RubbleFXList12', TransitionDamageFXModuleData.parseFXList, null, 'm_fxList.3.11'],
  ['DamagedOCL1', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.0'],
  ['DamagedOCL2', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.1'],
  ['DamagedOCL3', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.2'],
  ['DamagedOCL4', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.3'],
  ['DamagedOCL5', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.4'],
  ['DamagedOCL6', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.5'],
  ['DamagedOCL7', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.6'],
  ['DamagedOCL8', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.7'],
  ['DamagedOCL9', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.8'],
  ['DamagedOCL10', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.9'],
  ['DamagedOCL11', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.10'],
  ['DamagedOCL12', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.1.11'],
  ['ReallyDamagedOCL1', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.0'],
  ['ReallyDamagedOCL2', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.1'],
  ['ReallyDamagedOCL3', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.2'],
  ['ReallyDamagedOCL4', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.3'],
  ['ReallyDamagedOCL5', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.4'],
  ['ReallyDamagedOCL6', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.5'],
  ['ReallyDamagedOCL7', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.6'],
  ['ReallyDamagedOCL8', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.7'],
  ['ReallyDamagedOCL9', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.8'],
  ['ReallyDamagedOCL10', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.9'],
  ['ReallyDamagedOCL11', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.10'],
  ['ReallyDamagedOCL12', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.2.11'],
  ['RubbleOCL1', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.0'],
  ['RubbleOCL2', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.1'],
  ['RubbleOCL3', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.2'],
  ['RubbleOCL4', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.3'],
  ['RubbleOCL5', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.4'],
  ['RubbleOCL6', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.5'],
  ['RubbleOCL7', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.6'],
  ['RubbleOCL8', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.7'],
  ['RubbleOCL9', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.8'],
  ['RubbleOCL10', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.9'],
  ['RubbleOCL11', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.10'],
  ['RubbleOCL12', TransitionDamageFXModuleData.parseObjectCreationList, null, 'm_OCL.3.11'],
  ['DamagedParticleSystem1', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.0'],
  ['DamagedParticleSystem2', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.1'],
  ['DamagedParticleSystem3', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.2'],
  ['DamagedParticleSystem4', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.3'],
  ['DamagedParticleSystem5', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.4'],
  ['DamagedParticleSystem6', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.5'],
  ['DamagedParticleSystem7', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.6'],
  ['DamagedParticleSystem8', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.7'],
  ['DamagedParticleSystem9', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.8'],
  ['DamagedParticleSystem10', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.9'],
  ['DamagedParticleSystem11', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.10'],
  ['DamagedParticleSystem12', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.1.11'],
  ['ReallyDamagedParticleSystem1', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.0'],
  ['ReallyDamagedParticleSystem2', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.1'],
  ['ReallyDamagedParticleSystem3', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.2'],
  ['ReallyDamagedParticleSystem4', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.3'],
  ['ReallyDamagedParticleSystem5', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.4'],
  ['ReallyDamagedParticleSystem6', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.5'],
  ['ReallyDamagedParticleSystem7', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.6'],
  ['ReallyDamagedParticleSystem8', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.7'],
  ['ReallyDamagedParticleSystem9', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.8'],
  ['ReallyDamagedParticleSystem10', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.9'],
  ['ReallyDamagedParticleSystem11', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.10'],
  ['ReallyDamagedParticleSystem12', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.2.11'],
  ['RubbleParticleSystem1', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.0'],
  ['RubbleParticleSystem2', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.1'],
  ['RubbleParticleSystem3', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.2'],
  ['RubbleParticleSystem4', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.3'],
  ['RubbleParticleSystem5', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.4'],
  ['RubbleParticleSystem6', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.5'],
  ['RubbleParticleSystem7', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.6'],
  ['RubbleParticleSystem8', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.7'],
  ['RubbleParticleSystem9', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.8'],
  ['RubbleParticleSystem10', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.9'],
  ['RubbleParticleSystem11', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.10'],
  ['RubbleParticleSystem12', TransitionDamageFXModuleData.parseParticleSystem, null, 'm_particleSystem.3.11'],
  [null, null, null, 0],
]

const MAX_BONES = 32
/** Of getLocalEffectPos, which calls nothing that comes back here. */
const positions = Array.from({ length: MAX_BONES }, () => new Coord3D())

/**
 * Given an FXLoc info struct, `result` becomes the effect position that we are supposed to use.
 * The position is local to the object
 */
function getLocalEffectPos(locInfo: FXLocInfo, draw: Drawable | null, result: Coord3D): void {
  if (locInfo.locType === FX_DAMAGE_LOC_TYPE_BONE && draw) {
    if (!locInfo.randomBone) {
      // get the bone position
      const count = draw.getPristineBonePositions(locInfo.boneName, 0, positions, null, 1)

      // sanity, if bone not found revert back to location defined in struct (which is 0,0,0)
      result.set(count === 0 ? locInfo.loc : positions[0])
    } else {
      // get the bone positions
      const boneCount = draw.getPristineBonePositions(locInfo.boneName, 1, positions, null, MAX_BONES)

      // sanity, if bone not found revert back to location defined in struct (which is 0,0,0)
      if (boneCount === 0) {
        result.set(locInfo.loc)
        return
      }

      // pick one of the bone positions
      const pick = GameLogicRandomValue(0, boneCount - 1)
      result.set(positions[pick])
    }
  } else result.set(locInfo.loc)
}

/** Damage module capable of launching various effects on damage transitions */
export class TransitionDamageFX extends DamageModule {
  /**
   * we keep a record of attached particle system so we can detach and kill them when we want to.
   * The rows are parts of one piece of memory, as in the C++: from the first row on all are saved.
   */
  declare m_particleSystemID: Uint32Array[]

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const memory = new Uint32Array(BODYDAMAGETYPE_COUNT * DAMAGE_MODULE_MAX_FX).fill(INVALID_PARTICLE_SYSTEM_ID)
    this.m_particleSystemID = Array.from({ length: BODYDAMAGETYPE_COUNT }, (_, i) => memory.subarray(i * DAMAGE_MODULE_MAX_FX, (i + 1) * DAMAGE_MODULE_MAX_FX))
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new TransitionDamageFX(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getTransitionDamageFXModuleData(): TransitionDamageFXModuleData {
    return this.getModuleData() as TransitionDamageFXModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TransitionDamageFXModuleData()
    if (ini) ini.initFromINIMultiProc(data, TransitionDamageFXModuleData.buildFieldParse)
    return data
  }

  override onDamage(_damageInfo: DamageInfo | null): void {}
  override onHealing(_damageInfo: DamageInfo | null): void {}

  /** Switching damage states */
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    const draw = this.getObject()!.getDrawable()
    const modData = this.getTransitionDamageFXModuleData()

    // get the source of the damage if present
    const damageSource = damageInfo ? G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID) : null

    // remove any particle systems that might be emitting from our old state
    for (let i = 0; i < DAMAGE_MODULE_MAX_FX; i++) {
      if (this.m_particleSystemID[oldState][i] !== INVALID_PARTICLE_SYSTEM_ID) {
        G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_particleSystemID[oldState][i])
        this.m_particleSystemID[oldState][i] = INVALID_PARTICLE_SYSTEM_ID
      }
    }

    // when we are transitioning to a "worse" state we will play a set of effects for that
    // new state to make the transition
    if (IS_CONDITION_WORSE(newState, oldState)) {
      // Not shared: what an effect creates can hurt others, and so come here again.
      const pos = new Coord3D()

      // if we are restricted by the damage type executing effect, bail out of here
      const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()

      for (let i = 0; i < DAMAGE_MODULE_MAX_FX; i++) {
        // play fx list for our new state
        const fxInfo = modData.m_fxList[newState][i]
        if (fxInfo.fx) {
          if (lastDamageInfo === null || modData.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) {
            getLocalEffectPos(fxInfo.locInfo, draw, pos)
            this.getObject()!.convertBonePosToWorldPos(pos, null, pos, null)
            FXList.doFXPos(fxInfo.fx, pos)
          }
        }

        // do any object creation list for our new state
        const oclInfo = modData.m_OCL[newState][i]
        if (oclInfo.ocl) {
          if (lastDamageInfo === null || modData.m_damageOCLTypes.test(lastDamageInfo.in.m_damageType)) {
            getLocalEffectPos(oclInfo.locInfo, draw, pos)
            this.getObject()!.convertBonePosToWorldPos(pos, null, pos, null)
            // Without a source the C++ hands over a wild pointer. Lists that make debris and other objects never read it. Those that shoot at it crash, and do nothing here.
            ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(oclInfo.ocl, this.getObject(), pos, damageSource ? damageSource.getPosition() : null, INVALID_ANGLE)
          }
        }

        // get the template of the system to create
        const psInfo = modData.m_particleSystem[newState][i]
        const pSystemT = psInfo.particleSysTemplate
        if (pSystemT) {
          if (lastDamageInfo === null || modData.m_damageParticleTypes.test(lastDamageInfo.in.m_damageType)) {
            // Where to play the effect. This may draw one of the logic's numbers, so it comes before the client is asked for a system.
            getLocalEffectPos(psInfo.locInfo, draw, pos)

            // create a new particle system based on the template provided
            const pSystem = G.TheParticleSystemManager!.createParticleSystem(pSystemT)
            if (pSystem) {
              // set position on system given any bone position provided, the bone position is
              // local to the object and that's what we want for the particle system ... the
              // transormation into world space using the object position is taken care of in
              // the particle system attachToObject method
              pSystem.setPosition(pos)

              // attach to object
              pSystem.attachToObject(this.getObject())

              // save the id of this particle system so we can remove it later if it still exists
              this.m_particleSystemID[newState][i] = pSystem.getSystemID()
            }
          }
        }
      }
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    // particle systems ids
    xfer!.xferUser(this.m_particleSystemID[0], 4 * BODYDAMAGETYPE_COUNT * DAMAGE_MODULE_MAX_FX)
  }
}
