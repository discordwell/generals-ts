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

// Translated to TypeScript and changed: StructureCollapseUpdate.cpp and StructureCollapseUpdate.h.
// Left out: applyCrushingDamage, doDamageLine, doCollapseStartFX and doCollapseDelayBurstFX, which the header declares and no file defines.

import {
  type BoneFXUpdate, type Coord3D, type DamageInfo, type DieModuleInterface, DieMuxData, FXList, type FieldParse, G, GameClientRandomValueReal, GameLogicRandomValue, INI, Matrix3D, ModelConditionFlagType,
  type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, PLAYERMASK_ALL, StaticNameKey, StructureCollapsePhaseType,
  StructureCollapseUpdate_StructureCollapseStateType, TheStructureCollapsePhaseNames, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, type Xfer, XferType, ref, refTo,
  INVALID_ANGLE, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('StructureCollapseUpdate')
const key_BoneFXUpdate = new StaticNameKey('BoneFXUpdate')

const { SCPHASE_INITIAL, SCPHASE_DELAY, SCPHASE_BURST, SCPHASE_FINAL, SC_PHASE_COUNT } = StructureCollapsePhaseType
const { COLLAPSESTATE_STANDING, COLLAPSESTATE_WAITINGFORCOLLAPSESTART, COLLAPSESTATE_COLLAPSING, COLLAPSESTATE_DONE } = StructureCollapseUpdate_StructureCollapseStateType

/** Of update, which only GameLogic calls. */
const shudder = new Vector3()
const newInstMatrix = new Matrix3D()

export class StructureCollapseUpdateModuleData extends UpdateModuleData {
  m_dieMuxData = new DieMuxData()
  m_minCollapseDelay = 0
  m_maxCollapseDelay = 0
  m_minBurstDelay = 9999
  /** The C++ does not set it. */
  m_maxBurstDelay = 0
  m_bigBurstFrequency = 0
  m_collapseDamping = 0
  m_maxShudder = 0
  m_ocls: (ObjectCreationList | null)[][] = Array.from({ length: SC_PHASE_COUNT }, () => [])
  m_fxs: (FXList | null)[][] = Array.from({ length: SC_PHASE_COUNT }, () => [])
  // init to one, so that if these are omitted, we choose exactly one of each.
  m_oclCount: number[] = Array.from({ length: SC_PHASE_COUNT }, () => 1)
  m_fxCount: number[] = Array.from({ length: SC_PHASE_COUNT }, () => 1)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
}

function parseFX(ini: INI, self: StructureCollapseUpdateModuleData): void {
  const scphase = INI.scanIndexList(ini.getNextToken(), TheStructureCollapsePhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const fxl = G.TheFXListStore!.findFXList(token) // could be null! this is OK!
    self.m_fxs[scphase]!.push(fxl)
  }
}

function parseOCL(ini: INI, self: StructureCollapseUpdateModuleData): void {
  const stphase = INI.scanIndexList(ini.getNextToken(), TheStructureCollapsePhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const ocl = G.TheObjectCreationListStore!.findObjectCreationList(token) // could be null! this is OK!
    self.m_ocls[stphase]!.push(ocl)
  }
}

const dataFieldParse: readonly FieldParse<StructureCollapseUpdateModuleData>[] = [
  ['MinCollapseDelay', INI.parseDurationUnsignedInt, null, 'm_minCollapseDelay'],
  ['MaxCollapseDelay', INI.parseDurationUnsignedInt, null, 'm_maxCollapseDelay'],
  ['MinBurstDelay', INI.parseDurationUnsignedInt, null, 'm_minBurstDelay'],
  ['MaxBurstDelay', INI.parseDurationUnsignedInt, null, 'm_maxBurstDelay'],
  ['CollapseDamping', INI.parseReal, null, 'm_collapseDamping'],
  ['MaxShudder', INI.parseReal, null, 'm_maxShudder'],
  ['BigBurstFrequency', INI.parseInt, null, 'm_bigBurstFrequency'],
  ['OCL', parseOCL, null, 0],
  ['FXList', parseFX, null, 0],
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

/** Collapses a building. */
export class StructureCollapseUpdate extends UpdateModule implements DieModuleInterface {
  m_collapseFrame = 0
  m_burstFrame = 0
  m_collapseState: StructureCollapseUpdate_StructureCollapseStateType = COLLAPSESTATE_STANDING
  m_collapseVelocity = 0
  m_currentHeight = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StructureCollapseUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStructureCollapseUpdateModuleData(): StructureCollapseUpdateModuleData {
    return this.getModuleData() as StructureCollapseUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StructureCollapseUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, StructureCollapseUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }
  override getDie(): DieModuleInterface | null { return this }

  beginStructureCollapse(_damageInfo: DamageInfo): void {
    const d = this.getStructureCollapseUpdateModuleData()

    const building = this.getObject()!
    const now = G.TheGameLogic!.getFrame()
    // This has to use a game logic random value since the bursts can spawn debris, and debris is sync'd.
    this.m_collapseFrame = (now + GameLogicRandomValue(d.m_minCollapseDelay, d.m_maxCollapseDelay)) >>> 0

    this.doPhaseStuff(SCPHASE_INITIAL, building.getPosition()!)

    this.m_collapseState = COLLAPSESTATE_WAITINGFORCOLLAPSESTART
    this.m_currentHeight = 0

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  onDie(damageInfo: DamageInfo): void {
    const d = this.getStructureCollapseUpdateModuleData()
    if (!d.m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.markAsDead()

    // deselect this object for all players.
    G.TheGameLogic!.deselectObject(this.getObject(), PLAYERMASK_ALL, true)

    this.beginStructureCollapse(damageInfo)
  }

  override update(): UpdateSleepTime {
    const d = this.getStructureCollapseUpdateModuleData()

    if (this.m_collapseState === COLLAPSESTATE_STANDING) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    // We are in the dramatic pause between when the building has lost all its hit points and
    // when it starts toppling over.
    if (this.m_collapseState === COLLAPSESTATE_WAITINGFORCOLLAPSESTART) {
      const now = G.TheGameLogic!.getFrame()
      const building = this.getObject()!

      const currentPosition = building.getPosition()!
      // y is drawn before x (docs/order.md).
      const shudderY = GameClientRandomValueReal(-d.m_maxShudder, d.m_maxShudder)
      const shudderX = GameClientRandomValueReal(-d.m_maxShudder, d.m_maxShudder)
      shudder.Set(shudderX, shudderY, 0)

      newInstMatrix.set(building.getDrawable()!.getInstanceMatrix()!)
      newInstMatrix.Set_Translation(shudder)

      building.getDrawable()!.setInstanceMatrix(newInstMatrix)

      if (now >= this.m_collapseFrame) {
        this.m_collapseState = COLLAPSESTATE_COLLAPSING
        this.doPhaseStuff(SCPHASE_BURST, currentPosition)
        // This has to use a game logic random value since the bursts can spawn debris, and debris is sync'd.
        this.m_burstFrame = (now + GameLogicRandomValue(d.m_minBurstDelay, d.m_maxBurstDelay)) >>> 0
      }
    }

    // The building is in the process of falling over.
    if (this.m_collapseState === COLLAPSESTATE_COLLAPSING) {
      const building = this.getObject()!
      const now = G.TheGameLogic!.getFrame()
      this.m_currentHeight = fround(this.m_currentHeight - this.m_collapseVelocity)
      this.m_collapseVelocity = fround(this.m_collapseVelocity - G.TheWritableGlobalData!.m_gravity * (1 - d.m_collapseDamping))

      const currentPosition = building.getPosition()!
      const shudderY = GameClientRandomValueReal(-d.m_maxShudder, d.m_maxShudder)
      const shudderX = GameClientRandomValueReal(-d.m_maxShudder, d.m_maxShudder)
      shudder.Set(shudderX, shudderY, this.m_currentHeight)
      newInstMatrix.set(building.getDrawable()!.getInstanceMatrix()!)
      newInstMatrix.Set_Translation(shudder)

      building.getDrawable()!.setInstanceMatrix(newInstMatrix)

      if (now >= this.m_burstFrame) {
        if (GameLogicRandomValue(1, d.m_bigBurstFrequency) === 1) this.doPhaseStuff(SCPHASE_BURST, currentPosition)
        else this.doPhaseStuff(SCPHASE_DELAY, currentPosition)
        // This has to use a game logic random value since the bursts can spawn debris, and debris is sync'd.
        this.m_burstFrame = (this.m_burstFrame + GameLogicRandomValue(d.m_minBurstDelay, d.m_maxBurstDelay)) >>> 0
      }

      if (fround(this.m_currentHeight + building.getTemplate()!.getTemplateGeometryInfo().getMaxHeightAbovePosition()) <= 0) {
        this.m_collapseState = COLLAPSESTATE_DONE
        this.doPhaseStuff(SCPHASE_FINAL, building.getPosition()!)
        const drawable = building.getDrawable()!

        this.doCollapseDoneStuff()

        drawable.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RUBBLE)
        drawable.setModelConditionState(ModelConditionFlagType.MODELCONDITION_POST_COLLAPSE)
        building.setOrientation(building.getOrientation())

        // Need to update body particle systems, now
        building.getBodyModule()!.updateBodyParticleSystems()

        shudder.Set(0, 0, 0)
        newInstMatrix.set(building.getDrawable()!.getInstanceMatrix()!)
        newInstMatrix.Set_Translation(shudder)
        building.getDrawable()!.setInstanceMatrix(newInstMatrix)

        return UpdateSleepTime.UPDATE_SLEEP_FOREVER
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** What it creates can kill another building, which then comes in here too: so the list is a new one each time. */
  doPhaseStuff(scphase: StructureCollapsePhaseType, target: Coord3D): void {
    const d = this.getStructureCollapseUpdateModuleData()
    const idxList: number[] = []

    let listSize = d.m_fxs[scphase]!.length
    if (listSize > 0) {
      const count = d.m_fxCount[scphase]!
      buildNonDupRandomIndexList(listSize, count, idxList)
      for (let i = 0; i < count; ++i) {
        const fxl = d.m_fxs[scphase]![idxList[i]!]!
        FXList.doFXPos(fxl, target)
      }
    }

    listSize = d.m_ocls[scphase]!.length
    if (listSize > 0) {
      const count = d.m_oclCount[scphase]!
      buildNonDupRandomIndexList(listSize, count, idxList)
      for (let i = 0; i < count; ++i) {
        const ocl = d.m_ocls[scphase]![idxList[i]!]!
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, this.getObject(), target, null, RTS.GENERALS ? INVALID_ANGLE : this.getObject()!.getOrientation())
      }
    }
  }

  doCollapseDoneStuff(): void {
    const bfxu = this.getObject()!.findUpdateModule(key_BoneFXUpdate.key()) as BoneFXUpdate | null
    if (bfxu !== null) bfxu.stopAllBoneFX()
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_collapseFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_burstFrame'))
    xfer.xferUser_Ref(refTo(this, 'm_collapseState'), XferType.Enum)
    xfer.xferReal(refTo(this, 'm_collapseVelocity'))
    xfer.xferReal(refTo(this, 'm_currentHeight'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
