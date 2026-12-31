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

// Translated to TypeScript and changed: BoneFXUpdate.cpp and BoneFXUpdate.h.
// Left out: inList, buildNonDupRandomIndexList and MAX_IDX, which nobody uses.

import {
  BONE_FX_MAX_BONES, BodyDamageType, Coord3D, DamageTypeFlags, FXList, type FieldParse, G, GameClientRandomVariable, GameLogicRandomVariable, INI, INVALID_ANGLE, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, ObjectCreationList, type ParticleSystemID, type ParticleSystemTemplate, REAL_TO_INT, type Ref, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, XferMode, XferType, ref,
  refTo, stricmp,
} from './all.ts'

const { BODYDAMAGETYPE_COUNT } = BodyDamageType

const nk = new StaticNameKey('BoneFXUpdate')
const key_BoneFXDamage = new StaticNameKey('BoneFXDamage')

// Of update, which only GameLogic calls, and of what only update calls.
const newPos = new Coord3D()
const nextFrame = ref(0)

/** [ BODYDAMAGETYPE_COUNT ][ BONE_FX_MAX_BONES ] */
const table = <T>(make: () => T): T[][] => Array.from({ length: BODYDAMAGETYPE_COUNT }, () => Array.from({ length: BONE_FX_MAX_BONES }, make))
/** The same with Ints, all -1. The rows are parts of one piece of memory, as in the C++: from the first row on all are saved. */
function frameTable(): Int32Array[] {
  const memory = new Int32Array(BODYDAMAGETYPE_COUNT * BONE_FX_MAX_BONES).fill(-1)
  return Array.from({ length: BODYDAMAGETYPE_COUNT }, (_, i) => memory.subarray(i * BONE_FX_MAX_BONES, (i + 1) * BONE_FX_MAX_BONES))
}

export class BoneLocInfo {
  /** bone name to use for effect pos */
  boneName = ''
}

export class BaseBoneListInfo {
  locInfo = new BoneLocInfo()
  gameClientDelay = new GameClientRandomVariable()
  gameLogicDelay = new GameLogicRandomVariable()
  onlyOnce = true
}

export class BoneFXListInfo extends BaseBoneListInfo {
  fx: FXList | null = null
}

export class BoneOCLInfo extends BaseBoneListInfo {
  ocl: ObjectCreationList | null = null
}

export class BoneParticleSystemInfo extends BaseBoneListInfo {
  particleSysTemplate: ParticleSystemTemplate | null = null
}

/** Parse fx location info ... that is a named bone */
function parseFXLocInfo(ini: INI, _instance: unknown, locInfo: BoneLocInfo): void {
  const token = ini.getNextToken(ini.getSepsColon())
  if (stricmp(token, 'bone') === 0) locInfo.boneName = ini.getNextToken()
  else throw new Error('INI_INVALID_DATA')
}

/** Parse a random delay.  This is a number pair, where the numbers are a min and max time in miliseconds. */
function parseGameClientRandomDelay(ini: INI, instance: unknown, delay: GameClientRandomVariable): void {
  const min = ref(0)
  const max = ref(0)
  INI.parseDurationReal(ini, instance, min, null)
  INI.parseDurationReal(ini, instance, max, null)
  delay.setRange(min.value, max.value, GameClientRandomVariable.DistributionType.UNIFORM)
}

function parseGameLogicRandomDelay(ini: INI, instance: unknown, delay: GameLogicRandomVariable): void {
  const min = ref(0)
  const max = ref(0)
  INI.parseDurationReal(ini, instance, min, null)
  INI.parseDurationReal(ini, instance, max, null)
  delay.setRange(min.value, max.value, GameLogicRandomVariable.DistributionType.UNIFORM)
}

export class BoneFXUpdateModuleData extends UpdateModuleData {
  /** flags used to play or not play the effects */
  m_damageFXTypes = new DamageTypeFlags()
  m_fxList = table(() => new BoneFXListInfo())
  m_damageOCLTypes = new DamageTypeFlags()
  m_OCL = table(() => new BoneOCLInfo())
  m_damageParticleTypes = new DamageTypeFlags()
  m_particleSystem = table(() => new BoneParticleSystemInfo())

  constructor() {
    super()
    this.m_damageFXTypes.flip()
    this.m_damageOCLTypes.flip()
    this.m_damageParticleTypes.flip()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  /** In the form of: <BodyDamageState>FXList<index> = Bone:<BoneName> OnlyOnce:<Yes|No> <Min delay> <Max delay> FXList:<FXListName> */
  static parseFXList(ini: INI, instance: unknown, store: Ref<BoneFXListInfo>, _userData: unknown): void {
    const info = store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "OnlyOnce:" token
    let token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'onlyonce') !== 0) throw new Error('INI_INVALID_DATA')

    INI.parseBool(ini, instance, refTo(info, 'onlyOnce'), null)

    parseGameLogicRandomDelay(ini, instance, info.gameLogicDelay)

    // make sure we have an "FXList:" token
    token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'fxlist') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the fx list name
    INI.parseFXList(ini, instance, refTo(info, 'fx'), null)
  }

  /** In the form of: <BodyDamageState>OCL<index> = Bone:<BoneName> OnlyOnce:<Yes|No> <Min delay> <Max delay> OCL:<OCLName> */
  static parseObjectCreationList(ini: INI, instance: unknown, store: Ref<BoneOCLInfo>, _userData: unknown): void {
    const info = store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "OnlyOnce:" token
    let token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'onlyonce') !== 0) throw new Error('INI_INVALID_DATA')

    INI.parseBool(ini, instance, refTo(info, 'onlyOnce'), null)

    parseGameLogicRandomDelay(ini, instance, info.gameLogicDelay)

    // make sure we have an "OCL:" token
    token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'ocl') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the ocl name
    INI.parseObjectCreationList(ini, instance, refTo(info, 'ocl'), null)
  }

  /** In the form of: <BodyDamageState>ParticleSystem<index> = <Bone:BoneName> OnlyOnce:<Yes|No> <Min delay> <Max delay> PSys:<PSysName> */
  static parseParticleSystem(ini: INI, instance: unknown, store: Ref<BoneParticleSystemInfo>, _userData: unknown): void {
    const info = store.value

    // parse the location bone or location
    parseFXLocInfo(ini, instance, info.locInfo)

    // make sure we have an "OnlyOnce:" token
    let token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'onlyonce') !== 0) throw new Error('INI_INVALID_DATA')

    INI.parseBool(ini, instance, refTo(info, 'onlyOnce'), null)

    parseGameClientRandomDelay(ini, instance, info.gameClientDelay)

    // make sure we have an "PSys:" token
    token = ini.getNextToken(ini.getSepsColon())
    if (stricmp(token, 'psys') !== 0) throw new Error('INI_INVALID_DATA')

    // parse the particle system name
    INI.parseParticleSystemTemplate(ini, instance, refTo(info, 'particleSysTemplate'), null)
  }
}

const dataFieldParse: readonly FieldParse<BoneFXUpdateModuleData>[] = [
  ['DamageFXTypes', INI.parseDamageTypeFlags, null, 'm_damageFXTypes'],
  ['DamageOCLTypes', INI.parseDamageTypeFlags, null, 'm_damageOCLTypes'],
  ['DamageParticleTypes', INI.parseDamageTypeFlags, null, 'm_damageParticleTypes'],
  ['PristineFXList1', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.0'],
  ['PristineFXList2', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.1'],
  ['PristineFXList3', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.2'],
  ['PristineFXList4', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.3'],
  ['PristineFXList5', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.4'],
  ['PristineFXList6', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.5'],
  ['PristineFXList7', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.6'],
  ['PristineFXList8', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.0.7'],
  ['DamagedFXList1', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.0'],
  ['DamagedFXList2', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.1'],
  ['DamagedFXList3', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.2'],
  ['DamagedFXList4', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.3'],
  ['DamagedFXList5', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.4'],
  ['DamagedFXList6', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.5'],
  ['DamagedFXList7', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.6'],
  ['DamagedFXList8', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.1.7'],
  ['ReallyDamagedFXList1', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.0'],
  ['ReallyDamagedFXList2', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.1'],
  ['ReallyDamagedFXList3', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.2'],
  ['ReallyDamagedFXList4', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.3'],
  ['ReallyDamagedFXList5', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.4'],
  ['ReallyDamagedFXList6', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.5'],
  ['ReallyDamagedFXList7', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.6'],
  ['ReallyDamagedFXList8', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.2.7'],
  ['RubbleFXList1', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.0'],
  ['RubbleFXList2', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.1'],
  ['RubbleFXList3', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.2'],
  ['RubbleFXList4', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.3'],
  ['RubbleFXList5', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.4'],
  ['RubbleFXList6', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.5'],
  ['RubbleFXList7', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.6'],
  ['RubbleFXList8', BoneFXUpdateModuleData.parseFXList, null, 'm_fxList.3.7'],
  ['PristineOCL1', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.0'],
  ['PristineOCL2', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.1'],
  ['PristineOCL3', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.2'],
  ['PristineOCL4', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.3'],
  ['PristineOCL5', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.4'],
  ['PristineOCL6', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.5'],
  ['PristineOCL7', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.6'],
  ['PristineOCL8', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.0.7'],
  ['DamagedOCL1', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.0'],
  ['DamagedOCL2', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.1'],
  ['DamagedOCL3', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.2'],
  ['DamagedOCL4', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.3'],
  ['DamagedOCL5', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.4'],
  ['DamagedOCL6', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.5'],
  ['DamagedOCL7', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.6'],
  ['DamagedOCL8', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.1.7'],
  ['ReallyDamagedOCL1', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.0'],
  ['ReallyDamagedOCL2', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.1'],
  ['ReallyDamagedOCL3', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.2'],
  ['ReallyDamagedOCL4', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.3'],
  ['ReallyDamagedOCL5', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.4'],
  ['ReallyDamagedOCL6', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.5'],
  ['ReallyDamagedOCL7', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.6'],
  ['ReallyDamagedOCL8', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.2.7'],
  ['RubbleOCL1', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.0'],
  ['RubbleOCL2', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.1'],
  ['RubbleOCL3', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.2'],
  ['RubbleOCL4', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.3'],
  ['RubbleOCL5', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.4'],
  ['RubbleOCL6', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.5'],
  ['RubbleOCL7', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.6'],
  ['RubbleOCL8', BoneFXUpdateModuleData.parseObjectCreationList, null, 'm_OCL.3.7'],
  ['PristineParticleSystem1', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.0'],
  ['PristineParticleSystem2', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.1'],
  ['PristineParticleSystem3', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.2'],
  ['PristineParticleSystem4', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.3'],
  ['PristineParticleSystem5', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.4'],
  ['PristineParticleSystem6', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.5'],
  ['PristineParticleSystem7', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.6'],
  ['PristineParticleSystem8', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.0.7'],
  ['DamagedParticleSystem1', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.0'],
  ['DamagedParticleSystem2', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.1'],
  ['DamagedParticleSystem3', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.2'],
  ['DamagedParticleSystem4', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.3'],
  ['DamagedParticleSystem5', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.4'],
  ['DamagedParticleSystem6', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.5'],
  ['DamagedParticleSystem7', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.6'],
  ['DamagedParticleSystem8', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.1.7'],
  ['ReallyDamagedParticleSystem1', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.0'],
  ['ReallyDamagedParticleSystem2', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.1'],
  ['ReallyDamagedParticleSystem3', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.2'],
  ['ReallyDamagedParticleSystem4', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.3'],
  ['ReallyDamagedParticleSystem5', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.4'],
  ['ReallyDamagedParticleSystem6', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.5'],
  ['ReallyDamagedParticleSystem7', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.6'],
  ['ReallyDamagedParticleSystem8', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.2.7'],
  ['RubbleParticleSystem1', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.0'],
  ['RubbleParticleSystem2', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.1'],
  ['RubbleParticleSystem3', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.2'],
  ['RubbleParticleSystem4', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.3'],
  ['RubbleParticleSystem5', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.4'],
  ['RubbleParticleSystem6', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.5'],
  ['RubbleParticleSystem7', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.6'],
  ['RubbleParticleSystem8', BoneFXUpdateModuleData.parseParticleSystem, null, 'm_particleSystem.3.7'],
  [null, null, null, 0],
]

/** Coord3D [ BODYDAMAGETYPE_COUNT ][ BONE_FX_MAX_BONES ] as it lies in memory. */
function xferPositions(xfer: Xfer, positions: Coord3D[][]): void {
  const memory = new Float32Array(positions.flat().flatMap(p => [p.x, p.y, p.z]))
  xfer.xferUser(memory, memory.byteLength)
  if (xfer.getXferMode() === XferMode.XFER_LOAD) positions.flat().forEach((p, i) => p.set(new Coord3D(memory[3 * i], memory[3 * i + 1], memory[3 * i + 2])))
}

/** Fires off FX lists, object creation lists and particle systems at bones, at random intervals. */
export class BoneFXUpdate extends UpdateModule {
  /** we keep a record of attached particle system so we can detach and kill them when we want to */
  m_particleSystemIDs: ParticleSystemID[] = []
  m_nextFXFrame = frameTable()
  m_nextOCLFrame = frameTable()
  m_nextParticleSystemFrame = frameTable()
  m_FXBonePositions = table(() => new Coord3D())
  m_OCLBonePositions = table(() => new Coord3D())
  m_PSBonePositions = table(() => new Coord3D())
  m_curBodyState: BodyDamageType = BodyDamageType.BODY_PRISTINE
  /** Of each state, 0 or 1. */
  m_bonesResolved = new Uint8Array(BODYDAMAGETYPE_COUNT)
  m_active = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    this.killRunningParticleSystems()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new BoneFXUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getBoneFXUpdateModuleData(): BoneFXUpdateModuleData {
    return this.getModuleData() as BoneFXUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BoneFXUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, BoneFXUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {
    const bfxd = this.getObject()!.findDamageModule(key_BoneFXDamage.key())
    if (bfxd === null) throw new Error('INI_INVALID_DATA')
  }

  // An effect can hurt the building itself, and m_curBodyState changes with that. So it is read anew each time, as in the C++.
  override update(): UpdateSleepTime {
    const d = this.getBoneFXUpdateModuleData()
    const now = G.TheGameLogic!.getFrame() | 0

    if (!this.m_active) {
      this.initTimes()
      this.m_active = true
    }

    for (let i = 0; i < BONE_FX_MAX_BONES; ++i) {
      // Check to see if its time to fire off any cool stuff.
      if (this.m_nextFXFrame[this.m_curBodyState][i] !== -1 && this.m_nextFXFrame[this.m_curBodyState][i] <= now) {
        this.doFXListAtBone(d.m_fxList[this.m_curBodyState][i].fx, this.m_FXBonePositions[this.m_curBodyState][i])
        this.computeNextLogicFXTime(d.m_fxList[this.m_curBodyState][i], nextFrame)
        this.m_nextFXFrame[this.m_curBodyState][i] = nextFrame.value
      }
      if (this.m_nextOCLFrame[this.m_curBodyState][i] !== -1 && this.m_nextOCLFrame[this.m_curBodyState][i] <= now) {
        this.doOCLAtBone(d.m_OCL[this.m_curBodyState][i].ocl, this.m_OCLBonePositions[this.m_curBodyState][i])
        this.computeNextLogicFXTime(d.m_OCL[this.m_curBodyState][i], nextFrame)
        this.m_nextOCLFrame[this.m_curBodyState][i] = nextFrame.value
      }
      if (this.m_nextParticleSystemFrame[this.m_curBodyState][i] !== -1 && this.m_nextParticleSystemFrame[this.m_curBodyState][i] <= now) {
        this.doParticleSystemAtBone(d.m_particleSystem[this.m_curBodyState][i].particleSysTemplate, this.m_PSBonePositions[this.m_curBodyState][i])
        this.computeNextClientFXTime(d.m_particleSystem[this.m_curBodyState][i], nextFrame)
        this.m_nextParticleSystemFrame[this.m_curBodyState][i] = nextFrame.value
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  initTimes(): void {
    const d = this.getBoneFXUpdateModuleData()
    const now = G.TheGameLogic!.getFrame() | 0

    for (let i = 0; i < BONE_FX_MAX_BONES; ++i) {
      if (d.m_fxList[this.m_curBodyState][i].locInfo.boneName !== '') {
        this.m_nextFXFrame[this.m_curBodyState][i] = (now + REAL_TO_INT(d.m_fxList[this.m_curBodyState][i].gameLogicDelay.getValue())) | 0
      } else {
        this.m_nextFXFrame[this.m_curBodyState][i] = -1
      }
      if (d.m_OCL[this.m_curBodyState][i].locInfo.boneName !== '') {
        this.m_nextOCLFrame[this.m_curBodyState][i] = (now + REAL_TO_INT(d.m_OCL[this.m_curBodyState][i].gameLogicDelay.getValue())) | 0
      } else {
        this.m_nextOCLFrame[this.m_curBodyState][i] = -1
      }
      if (d.m_particleSystem[this.m_curBodyState][i].locInfo.boneName !== '') {
        this.m_nextParticleSystemFrame[this.m_curBodyState][i] = (now + REAL_TO_INT(d.m_particleSystem[this.m_curBodyState][i].gameClientDelay.getValue())) | 0
      } else {
        this.m_nextParticleSystemFrame[this.m_curBodyState][i] = -1
      }
    }
  }

  changeBodyDamageState(_oldState: BodyDamageType, newState: BodyDamageType): void {
    this.m_curBodyState = newState
    this.killRunningParticleSystems()
    this.initTimes()
  }

  doFXListAtBone(fxList: FXList | null, bonePosition: Coord3D): void {
    if (!this.m_bonesResolved[this.m_curBodyState]) this.resolveBoneLocations()

    // if we are restricted by the damage type executing effect, bail out of here
    const d = this.getBoneFXUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()
    if (lastDamageInfo && !d.m_damageFXTypes.test(lastDamageInfo.in.m_damageType)) return

    // the bonePosition variable will have been made right by the call to
    // resolveBoneLocations.  Either that or it was correct to begin with.
    const building = this.getObject()!

    // Convert the bone's position relative to the origin of the building to the current
    // bone position in the world.
    building.convertBonePosToWorldPos(bonePosition, null, newPos, null)

    // execute the fx list at the calculated bone position.
    FXList.doFXPos(fxList, newPos, null)
  }

  doOCLAtBone(ocl: ObjectCreationList | null, bonePosition: Coord3D): void {
    if (!this.m_bonesResolved[this.m_curBodyState]) this.resolveBoneLocations()

    // if we are restricted by the damage type executing effect, bail out of here
    const d = this.getBoneFXUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()
    if (lastDamageInfo && !d.m_damageOCLTypes.test(lastDamageInfo.in.m_damageType)) return

    // the bonePosition variable will have been made right by the call to
    // resolveBoneLocations.  Either that or it was correct to begin with.
    const building = this.getObject()!

    building.convertBonePosToWorldPos(bonePosition, null, newPos, null)

    ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, building, newPos, null, INVALID_ANGLE)
  }

  doParticleSystemAtBone(particleSystemTemplate: ParticleSystemTemplate | null, bonePosition: Coord3D): void {
    if (!this.m_bonesResolved[this.m_curBodyState]) this.resolveBoneLocations()

    // if we are restricted by the damage type executing effect, bail out of here
    const d = this.getBoneFXUpdateModuleData()
    const lastDamageInfo = this.getObject()!.getBodyModule()!.getLastDamageInfo()
    if (lastDamageInfo && !d.m_damageParticleTypes.test(lastDamageInfo.in.m_damageType)) return

    const building = this.getObject()!

    const psys = G.TheParticleSystemManager!.createParticleSystem(particleSystemTemplate)
    if (psys !== null) {
      this.m_particleSystemIDs.push(psys.getSystemID())
      psys.setPosition(bonePosition)
      psys.attachToObject(building)
      const drawable = building.getDrawable()
      if (drawable && drawable.isDrawableEffectivelyHidden()) psys.stop()
    }
  }

  computeNextClientFXTime(info: BaseBoneListInfo, nextFrame: Ref<number>): void {
    if (info.onlyOnce) {
      nextFrame.value = -1
      return
    }
    nextFrame.value = (G.TheGameLogic!.getFrame() + REAL_TO_INT(info.gameClientDelay.getValue())) | 0
  }

  computeNextLogicFXTime(info: BaseBoneListInfo, nextFrame: Ref<number>): void {
    if (info.onlyOnce) {
      nextFrame.value = -1
      return
    }
    nextFrame.value = (G.TheGameLogic!.getFrame() + REAL_TO_INT(info.gameLogicDelay.getValue())) | 0
  }

  killRunningParticleSystems(): void {
    for (const it of this.m_particleSystemIDs) {
      const sys = G.TheParticleSystemManager!.findParticleSystem(it)
      if (sys) sys.destroy_ParticleSystem()
    }

    this.m_particleSystemIDs.length = 0
  }

  /** This function is going to suck lots of time, should only be called once. */
  resolveBoneLocations(): void {
    const d = this.getBoneFXUpdateModuleData()
    const building = this.getObject()
    if (building === null) return

    const drawable = building.getDrawable()

    if (d === null) return

    for (let i = 0; i < BONE_FX_MAX_BONES; ++i) {
      if (d.m_fxList[this.m_curBodyState][i].locInfo.boneName !== '') {
        const info = d.m_fxList[this.m_curBodyState][i]
        drawable!.getPristineBonePositions(info.locInfo.boneName, 0, [this.m_FXBonePositions[this.m_curBodyState][i]], null, 1)
      }

      if (d.m_OCL[this.m_curBodyState][i].locInfo.boneName !== '') {
        const info = d.m_OCL[this.m_curBodyState][i]
        drawable!.getPristineBonePositions(info.locInfo.boneName, 0, [this.m_OCLBonePositions[this.m_curBodyState][i]], null, 1)
      }

      if (d.m_particleSystem[this.m_curBodyState][i].locInfo.boneName !== '') {
        const info = d.m_particleSystem[this.m_curBodyState][i]
        drawable!.getPristineBonePositions(info.locInfo.boneName, 0, [this.m_PSBonePositions[this.m_curBodyState][i]], null, 1)
      }
    }
    this.m_bonesResolved[this.m_curBodyState] = 1
  }

  stopAllBoneFX(): void {
    for (let i = 0; i < BODYDAMAGETYPE_COUNT; ++i) {
      for (let j = 0; j < BONE_FX_MAX_BONES; ++j) {
        this.m_nextFXFrame[i][j] = -1
        this.m_nextOCLFrame[i][j] = -1
        this.m_nextParticleSystemFrame[i][j] = -1
      }
    }
    this.killRunningParticleSystems()
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    // particle system vector count and data
    const particleSystemCount = ref(this.m_particleSystemIDs.length & 0xffff)
    xfer!.xferUnsignedShort(particleSystemCount)
    const systemID = ref<ParticleSystemID>(0)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_particleSystemIDs) {
        systemID.value = it
        xfer!.xferUser_Ref(systemID, XferType.Enum)
      }
    } else {
      // the list should be emtpy right now
      if (this.m_particleSystemIDs.length !== 0) throw new Error('SC_INVALID_DATA')

      // read all data
      for (let i = 0; i < particleSystemCount.value; ++i) {
        xfer!.xferUser_Ref(systemID, XferType.Enum)
        this.m_particleSystemIDs.push(systemID.value)
      }
    }

    const INTS = 4 * BODYDAMAGETYPE_COUNT * BONE_FX_MAX_BONES
    xfer!.xferUser(this.m_nextFXFrame[0], INTS)
    xfer!.xferUser(this.m_nextOCLFrame[0], INTS)
    xfer!.xferUser(this.m_nextParticleSystemFrame[0], INTS)

    xferPositions(xfer!, this.m_FXBonePositions)
    xferPositions(xfer!, this.m_OCLBonePositions)
    xferPositions(xfer!, this.m_PSBonePositions)

    xfer!.xferUser_Ref(refTo(this, 'm_curBodyState'), XferType.Enum)
    xfer!.xferUser(this.m_bonesResolved, BODYDAMAGETYPE_COUNT)
    xfer!.xferBool(refTo(this, 'm_active'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
