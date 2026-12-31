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

// Translated to TypeScript and changed: SlowDeathBehavior.cpp and SlowDeathBehavior.h.

import {
  Coord3D, DISABLEDMASK_ALL, type DamageInfo, type DieModuleInterface, DieMuxData, type DisabledMaskType, DisabledType, FXList, type FieldParse, G, GameLogicRandomValue, GameLogicRandomValueReal, INI, KindOfType,
  LOGICFRAMES_PER_SECOND, MAKE_MODELCONDITION_MASK, Matrix3D, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, PI, PLAYERMASK_ALL,
  SECONDS_PER_LOGICFRAME_REAL, type SlavedUpdate, SlowDeathBehaviorModuleData_HAS_FX, SlowDeathBehaviorModuleData_HAS_NON_LOD_EFFECTS, SlowDeathBehaviorModuleData_HAS_OCL, SlowDeathBehaviorModuleData_HAS_WEAPON,
  SlowDeathBehavior_BOUNCED, SlowDeathBehavior_FLUNG_INTO_AIR, SlowDeathBehavior_MIDPOINT_EXECUTED, SlowDeathBehavior_SLOW_DEATH_ACTIVATED, SlowDeathPhaseType, StaticNameKey, type Thing, TheSlowDeathPhaseNames,
  UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, WWMath, type WeaponTemplate, type Xfer, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SlowDeathBehavior')
const key_SlavedUpdate = new StaticNameKey('SlavedUpdate')

const { SDPHASE_INITIAL, SDPHASE_MIDPOINT, SDPHASE_FINAL, SD_PHASE_COUNT } = SlowDeathPhaseType

const BEGIN_MIDPOINT_RATIO = fround(0.35)
const END_MIDPOINT_RATIO = fround(0.65)

const EXPLODED_FLAILING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_EXPLODED_FLAILING)
const EXPLODED_BOUNCING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_EXPLODED_BOUNCING)
const PARACHUTING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARACHUTING)

/** Of update, which is not entered again before it is done. */
const update_pos = new Coord3D()

export class SlowDeathBehaviorModuleData extends UpdateModuleData {
  m_dieMuxData = new DieMuxData()
  m_sinkRate = 0
  m_probabilityModifier = 10
  m_modifierBonusPerOverkillPercent = 0
  m_sinkDelay = 0
  m_sinkDelayVariance = 0
  m_destructionAltitude = -10
  m_destructionDelay = 0
  m_destructionDelayVariance = 0
  m_fx: (FXList | null)[][] = Array.from({ length: SD_PHASE_COUNT }, () => [])
  m_ocls: (ObjectCreationList | null)[][] = Array.from({ length: SD_PHASE_COUNT }, () => [])
  m_weapons: (WeaponTemplate | null)[][] = Array.from({ length: SD_PHASE_COUNT }, () => [])
  m_flingForce = 0
  m_flingForceVariance = 0
  m_flingPitch = 0
  m_flingPitchVariance = 0
  /** used to keep track of whether m_fx,m_ocls,m_weapons actually contain anything. */
  m_maskOfLoadedEffects = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
  hasNonLodEffects(): boolean { return (this.m_maskOfLoadedEffects & SlowDeathBehaviorModuleData_HAS_NON_LOD_EFFECTS) !== 0 }
}

function parseFX(ini: INI, self: SlowDeathBehaviorModuleData): void {
  const sdphase = INI.scanIndexList(ini.getNextToken(), TheSlowDeathPhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const fxl = G.TheFXListStore!.findFXList(token) // could be null! this is OK!
    self.m_fx[sdphase]!.push(fxl)
    if (fxl) self.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_FX
  }
}

function parseOCL(ini: INI, self: SlowDeathBehaviorModuleData): void {
  const sdphase = INI.scanIndexList(ini.getNextToken(), TheSlowDeathPhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const ocl = G.TheObjectCreationListStore!.findObjectCreationList(token) // could be null! this is OK!
    self.m_ocls[sdphase]!.push(ocl)
    if (ocl) self.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_OCL
  }
}

function parseWeapon(ini: INI, self: SlowDeathBehaviorModuleData): void {
  const sdphase = INI.scanIndexList(ini.getNextToken(), TheSlowDeathPhaseNames)
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const wt = G.TheWeaponStore!.findWeaponTemplate(token) // could be null! this is OK!
    self.m_weapons[sdphase]!.push(wt)
    if (wt) self.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_WEAPON
  }
}

const dataFieldParse: readonly FieldParse<SlowDeathBehaviorModuleData>[] = [
  ['SinkRate', INI.parseVelocityReal, null, 'm_sinkRate'],
  ['ProbabilityModifier', INI.parseInt, null, 'm_probabilityModifier'],
  ['ModifierBonusPerOverkillPercent', INI.parsePercentToReal, null, 'm_modifierBonusPerOverkillPercent'],
  ['SinkDelay', INI.parseDurationUnsignedInt, null, 'm_sinkDelay'],
  ['SinkDelayVariance', INI.parseDurationUnsignedInt, null, 'm_sinkDelayVariance'],
  ['DestructionDelay', INI.parseDurationUnsignedInt, null, 'm_destructionDelay'],
  ['DestructionDelayVariance', INI.parseDurationUnsignedInt, null, 'm_destructionDelayVariance'],
  ['DestructionAltitude', INI.parseReal, null, 'm_destructionAltitude'],
  ['FX', parseFX, null, 0],
  ['OCL', parseOCL, null, 0],
  ['Weapon', parseWeapon, null, 0],
  ['FlingForce', INI.parseReal, null, 'm_flingForce'],
  ['FlingForceVariance', INI.parseReal, null, 'm_flingForceVariance'],
  ['FlingPitch', INI.parseAngleReal, null, 'm_flingPitch'],
  ['FlingPitchVariance', INI.parseAngleReal, null, 'm_flingPitchVariance'],
  [null, null, null, 0],
]

export abstract class SlowDeathBehaviorInterface {
  abstract beginSlowDeath(damageInfo: DamageInfo | null): void
  abstract getProbabilityModifier(damageInfo: DamageInfo | null): number
  abstract isDieApplicable(damageInfo: DamageInfo | null): boolean
}

function calcRandomForce(minMag: number, maxMag: number, minPitch: number, maxPitch: number, force: Coord3D): void {
  const angle = GameLogicRandomValueReal(-PI, PI)
  const pitch = GameLogicRandomValueReal(minPitch, maxPitch)
  const mag = GameLogicRandomValueReal(minMag, maxMag)

  const mtx = new Matrix3D(true)
  mtx.Scale(mag)
  mtx.Rotate_Z(angle)
  mtx.Rotate_Y(-pitch)

  const v = mtx.Get_X_Vector()

  force.x = v.X
  force.y = v.Y
  force.z = v.Z
}

/** Counts down a lifetime and destroys the object when it reaches zero. */
export class SlowDeathBehavior extends UpdateModule implements DieModuleInterface, SlowDeathBehaviorInterface {
  /** Frame to be sunken into the ground on */
  m_sinkFrame = 0
  /** The midpoint is between .35 through life and .65 through life */
  m_midpointFrame = 0
  m_destructionFrame = 0
  /** used to speedup deaths when needed to improve game performance. */
  m_acceleratedTimeScale = 1
  m_flags = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    if (this.getSlowDeathBehaviorModuleData().m_probabilityModifier < 1) throw new Error('INI_INVALID_DATA: ProbabilityModifer must be >= 1.')

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SlowDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSlowDeathBehaviorModuleData(): SlowDeathBehaviorModuleData { return this.getModuleData() as SlowDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SlowDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, SlowDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }
  override getDie(): DieModuleInterface | null { return this }
  override getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null { return this }
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_ALL }
  isDieApplicable(damageInfo: DamageInfo | null): boolean { return this.getSlowDeathBehaviorModuleData().m_dieMuxData.isDieApplicable(this.getObject(), damageInfo) }

  isSlowDeathActivated(): boolean { return (this.m_flags & (1 << SlowDeathBehavior_SLOW_DEATH_ACTIVATED)) !== 0 }
  getDestructionFrame(): number { return this.m_destructionFrame }

  getProbabilityModifier(damageInfo: DamageInfo | null): number {
    // Calculating how far past dead we were allows us to pick more spectacular deaths when
    // severly killed, and more sedate ones when only slightly killed.
    // eg ( 200 hp max, had 10 left, took 50 damage, 40 overkill, (40/200) * 100 = 20 overkill %)
    const overkillDamage = toInt(fround(damageInfo!.out.m_actualDamageDealt - damageInfo!.out.m_actualDamageClipped))
    const overkillPercent = fround(fround(overkillDamage) / this.getObject()!.getBodyModule()!.getMaxHealth())
    // Debris has no health, and what is no number becomes the smallest one.
    const overkillModifier = toInt(fround(overkillPercent * this.getSlowDeathBehaviorModuleData().m_modifierBonusPerOverkillPercent))

    return Math.max((this.getSlowDeathBehaviorModuleData().m_probabilityModifier + overkillModifier) | 0, 1)
  }

  beginSlowDeath(damageInfo: DamageInfo | null): void {
    if (this.isSlowDeathActivated()) return

    const d = this.getSlowDeathBehaviorModuleData()
    const obj = this.getObject()!

    if (d.m_sinkRate && obj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
      const draw = obj.getDrawable()
      if (draw) {
        // this object sinks slowly after it dies so don't draw a
        // floating shadow decal on the ground above it.
        draw.setShadowsEnabled(false)
        draw.setTerrainDecalFadeTarget(0, fround(-0.2))
      }
    }

    // Ask game detail manager if we need to speedup all deaths to improve performance
    const timeScale = G.TheGameLODManager!.getSlowDeathScale()
    this.m_acceleratedTimeScale = 1 // assume normal death speed.

    if (timeScale === 0 && !d.hasNonLodEffects()) {
      // Deaths happen instantly so just delete the object and return
      G.TheGameLogic!.destroyObject(obj)
      return
    }
    // timescale is some non-zero value so we may need to speed up death
    if (obj.isKindOf(KindOfType.KINDOF_HULK) && G.TheGameLogic!.getHulkMaxLifetimeOverride() !== -1) {
      // Scripts don't want hulks around, so start sinking immediately!
      this.m_sinkFrame = 1
      this.m_midpointFrame = Math.trunc(LOGICFRAMES_PER_SECOND / 2) + 1
      this.m_destructionFrame = LOGICFRAMES_PER_SECOND + 1
      this.m_acceleratedTimeScale = 1
    } else {
      this.m_sinkFrame = fround(timeScale * fround((d.m_sinkDelay + GameLogicRandomValue(0, d.m_sinkDelayVariance)) >>> 0)) >>> 0
      this.m_destructionFrame = fround(timeScale * fround((d.m_destructionDelay + GameLogicRandomValue(0, d.m_destructionDelayVariance)) >>> 0)) >>> 0
      this.m_midpointFrame = GameLogicRandomValue(fround(BEGIN_MIDPOINT_RATIO * fround(this.m_destructionFrame)) | 0, fround(END_MIDPOINT_RATIO * fround(this.m_destructionFrame)) | 0) >>> 0
      this.m_acceleratedTimeScale = timeScale
    }

    const now = G.TheGameLogic!.getFrame()

    if (d.m_flingForce > 0) {
      // Just in case this is a stingersoldier or other HELD object, lets set them free so they will fly
      // with their own physics during slow death
      if (obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        const slave = obj.findUpdateModule(key_SlavedUpdate.key()) as SlavedUpdate | null
        if (slave) slave.onSlaverDie(null)
      }

      const physics = obj.getPhysics()
      if (physics) {
        // make sure we are at least a bit above the ground
        const MIN_ALTITUDE = 1
        const altitude = obj.getHeightAboveTerrain()
        if (altitude < MIN_ALTITUDE) {
          const pos = obj.getPosition()!.clone()
          pos.z = fround(pos.z + MIN_ALTITUDE)
          obj.setPosition(pos)
        }

        const force = new Coord3D()
        calcRandomForce(d.m_flingForce, fround(d.m_flingForce + d.m_flingForceVariance), d.m_flingPitch, fround(d.m_flingPitch + d.m_flingPitchVariance), force)
        physics.setAllowToFall(true)
        physics.applyForce(force)
        physics.setExtraBounciness(-1) // we don't want this guy to bounce at all
        physics.setExtraFriction(fround(-3 * SECONDS_PER_LOGICFRAME_REAL)) // reduce his ground friction a bit
        physics.setAllowBouncing(true)
        const orientation = WWMath.Atan2(force.y, force.x)
        physics.setAngles(orientation, 0, 0)
        obj.getDrawable()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_EXPLODED_FLAILING)
        this.m_flags |= 1 << SlowDeathBehavior_FLUNG_INTO_AIR
      }
      this.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_NONE)
    } else {
      // we don't need to wake up immediately, but only when the first of these
      // counters wants to trigger....
      let whenToWakeTime = this.m_sinkFrame
      if (whenToWakeTime > this.m_destructionFrame) whenToWakeTime = this.m_destructionFrame
      if (whenToWakeTime > this.m_midpointFrame) whenToWakeTime = this.m_midpointFrame
      this.setWakeFrame(obj, UPDATE_SLEEP(whenToWakeTime | 0))
    }
    this.m_sinkFrame = (this.m_sinkFrame + now) >>> 0
    this.m_destructionFrame = (this.m_destructionFrame + now) >>> 0
    this.m_midpointFrame = (this.m_midpointFrame + now) >>> 0

    this.m_flags |= 1 << SlowDeathBehavior_SLOW_DEATH_ACTIVATED

    this.doPhaseStuff(SDPHASE_INITIAL)
  }

  doPhaseStuff(sdphase: SlowDeathPhaseType): void {
    const d = this.getSlowDeathBehaviorModuleData()

    if (!d.m_maskOfLoadedEffects) return // has no ocl, fx, or weapons.

    const fx = d.m_fx[sdphase]!
    if (fx.length > 0) {
      const idx = GameLogicRandomValue(0, fx.length - 1)
      FXList.doFXObj(fx[idx]!, this.getObject(), null)
    }

    const ocls = d.m_ocls[sdphase]!
    if (ocls.length > 0) {
      const idx = GameLogicRandomValue(0, ocls.length - 1)
      ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(ocls[idx]!, this.getObject(), null)
    }

    const weapons = d.m_weapons[sdphase]!
    if (weapons.length > 0) {
      const idx = GameLogicRandomValue(0, weapons.length - 1)
      const wt = weapons[idx]!
      if (wt) G.TheWeaponStore!.createAndFireTempWeapon(wt, this.getObject(), this.getObject()!.getPosition())
    }
  }

  override update(): UpdateSleepTime {
    const d = this.getSlowDeathBehaviorModuleData()
    const obj = this.getObject()!

    const timeScale = G.TheGameLODManager!.getSlowDeathScale()

    // Check if we have normal time scale but LODManager is requeseting acceleration
    if (timeScale !== 1 && this.m_acceleratedTimeScale === 1 && !d.hasNonLodEffects()) {
      // speed of deaths has been increased since beginning of death
      // so adjust it to current levels.
      if (timeScale === 0) {
        // instant death
        G.TheGameLogic!.destroyObject(obj)
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }

      this.m_sinkFrame = fround(fround(this.m_sinkFrame) * timeScale) >>> 0
      this.m_midpointFrame = fround(fround(this.m_midpointFrame) * timeScale) >>> 0
      this.m_destructionFrame = fround(fround(this.m_destructionFrame) * timeScale) >>> 0
      this.m_acceleratedTimeScale = timeScale
    }

    const now = G.TheGameLogic!.getFrame()

    if ((this.m_flags & (1 << SlowDeathBehavior_FLUNG_INTO_AIR)) !== 0 && (this.m_flags & (1 << SlowDeathBehavior_BOUNCED)) === 0) {
      this.m_sinkFrame = (this.m_sinkFrame + 1) >>> 0
      this.m_midpointFrame = (this.m_midpointFrame + 1) >>> 0
      this.m_destructionFrame = (this.m_destructionFrame + 1) >>> 0
      if (!obj.isAboveTerrain()) {
        obj.clearAndSetModelConditionFlags(EXPLODED_FLAILING, EXPLODED_BOUNCING)
        this.m_flags |= 1 << SlowDeathBehavior_BOUNCED
      }

      // Here we want to make sure we die if we collide with a tree on the way down
      const phys = obj.getPhysics()
      if (phys) {
        const treeID = phys.getLastCollidee()
        const tree = G.TheGameLogic!.findObjectByID(treeID)
        if (tree && tree.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
          obj.setDisabled(DisabledType.DISABLED_HELD)
          obj.clearModelConditionFlags(EXPLODED_FLAILING)
          obj.clearModelConditionFlags(EXPLODED_BOUNCING)
          obj.setModelConditionFlags(PARACHUTING) // looks like he is snagged in a tree
          obj.setPositionZ(fround(obj.getPosition()!.z - fround(d.m_sinkRate * 50))) // make him sink faster
          if (!obj.isAboveTerrain()) G.TheGameLogic!.destroyObject(obj)
        }
      }
    }

    if (now >= this.m_sinkFrame && d.m_sinkRate > 0) {
      // disable Physics (if any) so that we can control the sink...
      obj.setDisabled(DisabledType.DISABLED_HELD)
      update_pos.set(obj.getPosition()!)
      update_pos.z = fround(update_pos.z - fround(d.m_sinkRate / this.m_acceleratedTimeScale))
      obj.setPosition(update_pos)
    }

    if (now >= this.m_midpointFrame && (this.m_flags & (1 << SlowDeathBehavior_MIDPOINT_EXECUTED)) === 0) {
      this.doPhaseStuff(SDPHASE_MIDPOINT)
      this.m_flags |= 1 << SlowDeathBehavior_MIDPOINT_EXECUTED
    }

    if (now >= this.m_destructionFrame) {
      this.doPhaseStuff(SDPHASE_FINAL)
      G.TheGameLogic!.destroyObject(obj)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDie(damageInfo: DamageInfo | null): void {
    const obj = this.getObject()!

    if (!this.isDieApplicable(damageInfo)) return

    const ai = obj.getAIUpdateInterface()
    if (ai) {
      // has another AI already handled us. (hopefully another SlowDeathBehavior)
      if (ai.isAiInDeadState()) return
      ai.markAsDead()
    }

    // deselect this unit for all players.
    G.TheGameLogic!.deselectObject(obj, PLAYERMASK_ALL, true)

    let total = 0
    for (const update of obj.getBehaviorModules()) {
      const sdu = update.getSlowDeathBehaviorInterface()
      if (sdu !== null && sdu.isDieApplicable(damageInfo)) total += sdu.getProbabilityModifier(damageInfo)
    }

    // this returns a value from 1...total, inclusive
    let roll = GameLogicRandomValue(1, total)

    for (const update of obj.getBehaviorModules()) {
      const sdu = update.getSlowDeathBehaviorInterface()
      if (sdu !== null && sdu.isDieApplicable(damageInfo)) {
        roll -= sdu.getProbabilityModifier(damageInfo)
        if (roll <= 0) {
          sdu.beginSlowDeath(damageInfo)
          return
        }
      }
    }
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_sinkFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_midpointFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_destructionFrame'))
    xfer!.xferReal(refTo(this, 'm_acceleratedTimeScale'))
    xfer!.xferUnsignedInt(refTo(this, 'm_flags'))
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
