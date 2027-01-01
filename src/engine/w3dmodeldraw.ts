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

// Translated to TypeScript and changed: W3DModelDraw.h and W3DModelDraw.cpp.
//
// The simulation reads bones, muzzles and turrets from here, so all of it runs without a screen too. What only draws is null then (see w3ddisplay.ts).
// References are not counted (see hanim.ts): Add_Ref, Release_Ref and REF_PTR_RELEASE are left out.
// Left out as well: loadAnimations, which is empty, countOnBits, which nobody calls, and what is compiled for debugging only (m_description, getRenderCost, hideGarrisonFlags).
// The functions clear() of ModelConditionInfo, TurretInfo and WeaponBarrelInfo are called by the constructors alone: the fields begin with their values.
//
// Repairs taken over from the reference: a barrel behind the last one is the first, and the list of recoils grows when a weapon fires whose barrels became known after the
// model was set. Not taken over is what the reference draws otherwise: more shadows, headlights that light the ground, a ring under aircraft, no decal on a new model, and
// collision types that add up.

import {
  compareNoCase, Coord3D, Crate, type Drawable, DrawableStatus, DrawModule, type FieldParse, FXList, G, GameClientRandomValue, GameClientRandomValueReal, type HAnimClass,
  type HLodClass,
  type HTreeClass, INI, isNone, KindOfType, MAP_XY_FACTOR, type Matchable, Matrix3D, ModelConditionFlags, ModelConditionFlagType, type Module, ModuleData, MSEC_PER_LOGICFRAME_REAL,
  type MultiIniFieldParse, NAMEKEY, NameKeyType, type ObjectDrawInterface, ObjectStatusTypes, parseStaticGameLODLevel, type ParticleSystemID, type ParticleSystemTemplate, PickType,
  REAL_TO_INT, REAL_TO_INT_FLOOR, type Ref, ref, refTo, type RenderObjClass, RenderObjClass_AnimMode, RenderObjClass_CLASSID_HLOD, type Shadow, Shadow_ShadowTypeInfo, ShadowType,
  SparseMatchFinder, StaticGameLODLevel, StaticNameKey, TerrainDecalType, type TerrainTracksRenderObjClass, TheAnimModeNames, TheWeaponSlotTypeNames, type Thing,
  type ThingTemplate, TimeOfDay, toLower, Vector3, W3DDisplay, Weather, WeaponSlotType, WhichTurretType, type Xfer, XferMode, XferType, realRef } from './all.ts'

const fround = Math.fround

const { WEAPONSLOT_COUNT } = WeaponSlotType
const { MAX_TURRETS } = WhichTurretType
const { ANIM_MODE_MANUAL, ANIM_MODE_LOOP, ANIM_MODE_ONCE, ANIM_MODE_LOOP_BACKWARDS, ANIM_MODE_ONCE_BACKWARDS } = RenderObjClass_AnimMode

const nk = new StaticNameKey('W3DModelDraw')

/** "%s%02d" */
export const numbered = (name: string, i: number): string => name + (i < 10 ? '0' : '') + i

function isValidTimeToCalcLogicStuff(): boolean {
  return isSettling || (G.TheGameLogic !== null && G.TheGameLogic.isInGameLogicUpdate()) || (G.TheGameState !== null && G.TheGameState.isInLoadGame())
}

/** ModelConditionInfo.settle does what the logic would have done long ago. */
let isSettling = false

/** The C++ packs the names of two states into 64 bits. A number holds that exactly as long as there are fewer than 2 to the power of 21 names. */
export type TransitionSig = number
export const NO_TRANSITION: TransitionSig = 0
export const buildTransitionSig = (src: NameKeyType, dst: NameKeyType): TransitionSig => src * 2 ** 32 + dst
export const recoverSrcState = (sig: TransitionSig): NameKeyType => Math.floor(sig / 2 ** 32)
export const recoverDstState = (sig: TransitionSig): NameKeyType => sig % 2 ** 32

// flags that aren't read directly from INI, but set in response to various other situations
const ANIMS_COPIED_FROM_DEFAULT_STATE = 0
const GOT_NONIDLE_ANIMS = 1
const GOT_IDLE_ANIMS = 2

const RANDOMIZE_START_FRAME = 0
const START_FRAME_FIRST = 1
const START_FRAME_LAST = 2
const ADJUST_HEIGHT_BY_CONSTRUCTION_PERCENT = 3
const PRISTINE_BONE_POS_IN_FINAL_FRAME = 4
const MAINTAIN_FRAME_ACROSS_STATES = 5
const RESTART_ANIM_WHEN_COMPLETE = 6
const MAINTAIN_FRAME_ACROSS_STATES2 = 7
const MAINTAIN_FRAME_ACROSS_STATES3 = 8
const MAINTAIN_FRAME_ACROSS_STATES4 = 9

const ACBitsNames = [
  'RANDOMSTART', 'START_FRAME_FIRST', 'START_FRAME_LAST', 'ADJUST_HEIGHT_BY_CONSTRUCTION_PERCENT', 'PRISTINE_BONE_POS_IN_FINAL_FRAME', 'MAINTAIN_FRAME_ACROSS_STATES', 'RESTART_ANIM_WHEN_COMPLETE',
  'MAINTAIN_FRAME_ACROSS_STATES2', 'MAINTAIN_FRAME_ACROSS_STATES3', 'MAINTAIN_FRAME_ACROSS_STATES4', null,
] as const

const ALL_MAINTAIN_FRAME_FLAGS =
  (1 << MAINTAIN_FRAME_ACROSS_STATES) | (1 << MAINTAIN_FRAME_ACROSS_STATES2) | (1 << MAINTAIN_FRAME_ACROSS_STATES3) | (1 << MAINTAIN_FRAME_ACROSS_STATES4)

const isAnyMaintainFrameFlagSet = (flags: number): boolean => (flags & ALL_MAINTAIN_FRAME_FLAGS) !== 0
const isCommonMaintainFrameFlagSet = (a: number, b: number): boolean => (a & ALL_MAINTAIN_FRAME_FLAGS & (b & ALL_MAINTAIN_FRAME_FLAGS)) !== 0
const testFlagBit = (flags: number, bit: number): boolean => (flags & (1 << bit)) !== 0

/** By TerrainDecalType. */
const TerrainDecalTextureName: readonly string[] = ['TERRAIN_DECAL_DEMORALIZED_OBSOLETE', 'EXHorde', 'EXHorde_UP', 'EXHordeB', 'EXHordeB_UP', 'EXJunkCrate', 'EXHordeC_UP', 'EXChemSuit', '', '']

const NO_NEXT_DURATION = 0xffffffff

export class W3DAnimationInfo {
  declare m_name: string
  /** if nonzero, the distance covered by a single loop of the anim */
  declare m_distanceCovered: number
  m_naturalDurationInMsec = -1
  /** if true, we pick another animation at random when this one completes */
  declare m_isIdleAnim: boolean

  constructor(name: string, isIdle: boolean, distanceCovered: number) {
    this.m_name = name
    this.m_isIdleAnim = isIdle
    this.m_distanceCovered = distanceCovered
  }

  clone(): W3DAnimationInfo {
    const r = new W3DAnimationInfo(this.m_name, this.m_isIdleAnim, this.m_distanceCovered)
    r.m_naturalDurationInMsec = this.m_naturalDurationInMsec
    return r
  }

  getAnimHandle(): HAnimClass | null {
    const handle = W3DDisplay.m_assetManager!.Get_HAnim(this.m_name)
    if (handle !== null && this.m_naturalDurationInMsec < 0) {
      this.m_naturalDurationInMsec = fround(fround(fround(handle.Get_Num_Frames()) * 1000) / handle.Get_Frame_Rate())
    }
    return handle
  }

  getName(): string { return this.m_name }
  isIdleAnim(): boolean { return this.m_isIdleAnim }
  getDistanceCovered(): number { return this.m_distanceCovered }
  getNaturalDurationInMsec(): number { return this.m_naturalDurationInMsec }
}

export class ParticleSysBoneInfo {
  boneName = ''
  particleSystemTemplate: ParticleSystemTemplate | null = null
}

export class PristineBoneInfo {
  mtx = new Matrix3D()
  boneIndex = 0

  clone(): PristineBoneInfo {
    const r = new PristineBoneInfo()
    r.mtx.set(this.mtx)
    r.boneIndex = this.boneIndex
    return r
  }
}

export class ModelConditionInfo_HideShowSubObjInfo {
  declare subObjName: string
  declare hide: boolean

  constructor(subObjName = '', hide = false) {
    this.subObjName = subObjName
    this.hide = hide
  }
}

export class ModelConditionInfo_TurretInfo {
  // read from INI
  m_turretAngleNameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_turretPitchNameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_turretArtAngle = 0
  m_turretArtPitch = 0
  // calculated at runtime
  m_turretAngleBone = 0
  m_turretPitchBone = 0
}

export class ModelConditionInfo_WeaponBarrelInfo {
  /** the W3D bone for this barrel (zero == no bone) */
  m_recoilBone = 0
  /** the FX bone for this barrel (zero == no bone) */
  m_fxBone = 0
  /** the muzzle-flash subobj bone for this barrel (zero == none) */
  m_muzzleFlashBone = 0
  /** where the projectile fires from */
  m_projectileOffsetMtx = new Matrix3D(true)

  clone(): ModelConditionInfo_WeaponBarrelInfo {
    const r = new ModelConditionInfo_WeaponBarrelInfo()
    r.m_recoilBone = this.m_recoilBone
    r.m_fxBone = this.m_fxBone
    r.m_muzzleFlashBone = this.m_muzzleFlashBone
    r.m_projectileOffsetMtx.set(this.m_projectileOffsetMtx)
    return r
  }

  setMuzzleFlashHidden(fullObject: RenderObjClass | null, hide: boolean): void {
    if (fullObject) fullObject.Get_Sub_Object_On_Bone(0, this.m_muzzleFlashBone)?.Set_Hidden(hide)
  }
}

const perSlot = <T>(make: () => T): T[] => [make(), make(), make()] // WEAPONSLOT_COUNT
/** As many. There are 28,000 states, and most have nothing of it: they share these, which nobody writes into, until something is read or worked out for them. */
const NO_NAMES = Object.freeze(['', '', '']) as string[]
const NO_BARRELS = Object.freeze([[], [], []].map(barrels => Object.freeze(barrels))) as unknown as ModelConditionInfo_WeaponBarrelInfo[][]
const NO_RECOIL = Object.freeze([false, false, false]) as boolean[]
const NO_BONES = new Map<any, never>()
const copyOf = (names: string[]): string[] => (names === NO_NAMES ? names : [...names])

export class ModelConditionInfo implements Matchable<ModelConditionFlags> {
  m_conditionsYesVec: ModelConditionFlags[] = []
  m_modelName = ''
  m_hideShowVec: ModelConditionInfo_HideShowSubObjInfo[] = []
  m_publicBones: string[] = []
  m_weaponFireFXBoneName = NO_NAMES
  m_weaponRecoilBoneName = NO_NAMES
  m_weaponMuzzleFlashName = NO_NAMES
  m_weaponProjectileLaunchBoneName = NO_NAMES
  m_weaponProjectileHideShowName = NO_NAMES
  m_animations: W3DAnimationInfo[] = []
  m_transitionKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_allowToFinishKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_flags = 0
  /** not read from ini, but used for helping with default states */
  m_iniReadFlags = 0
  m_mode: RenderObjClass_AnimMode = ANIM_MODE_ONCE
  /** Bone names and attached particle systems. */
  m_particleSysBones: ParticleSysBoneInfo[] = []
  m_transitionSig: TransitionSig = NO_TRANSITION
  /** Min speed factor (randomized each time it's played) */
  m_animMinSpeedFactor = 1
  /** Max speed factor (randomized each time it's played) */
  m_animMaxSpeedFactor = 1

  // The C++ calls these mutable: they are found when somebody asks first.
  m_pristineBones: Map<NameKeyType, PristineBoneInfo> = NO_BONES
  /** Not in the C++: what findPristineBonesNamed has found so far. A battle asks thousands of times for the same few. */
  private m_bonesNamed: Map<string, { found: Matrix3D[]; isWhole: boolean }> = NO_BONES
  m_turrets = Array.from({ length: MAX_TURRETS }, () => new ModelConditionInfo_TurretInfo())
  m_weaponBarrelInfoVec = NO_BARRELS
  m_hasRecoilBonesOrMuzzleFlashes = NO_RECOIL
  m_validStuff = 0

  static readonly PRISTINE_BONES_VALID = 0x0001
  static readonly TURRETS_VALID = 0x0002
  static readonly HAS_PROJECTILE_BONES = 0x0004
  static readonly BARRELS_VALID = 0x0008
  static readonly PUBLIC_BONES_VALID = 0x0010

  clone(): ModelConditionInfo {
    const r = new ModelConditionInfo()
    r.m_conditionsYesVec = this.m_conditionsYesVec.map(flags => flags.clone())
    r.m_modelName = this.m_modelName
    r.m_hideShowVec = this.m_hideShowVec.map(it => new ModelConditionInfo_HideShowSubObjInfo(it.subObjName, it.hide))
    r.m_publicBones = [...this.m_publicBones]
    r.m_weaponFireFXBoneName = copyOf(this.m_weaponFireFXBoneName)
    r.m_weaponRecoilBoneName = copyOf(this.m_weaponRecoilBoneName)
    r.m_weaponMuzzleFlashName = copyOf(this.m_weaponMuzzleFlashName)
    r.m_weaponProjectileLaunchBoneName = copyOf(this.m_weaponProjectileLaunchBoneName)
    r.m_weaponProjectileHideShowName = copyOf(this.m_weaponProjectileHideShowName)
    r.m_animations = this.m_animations.map(it => it.clone())
    r.m_transitionKey = this.m_transitionKey
    r.m_allowToFinishKey = this.m_allowToFinishKey
    r.m_flags = this.m_flags
    r.m_iniReadFlags = this.m_iniReadFlags
    r.m_mode = this.m_mode
    r.m_particleSysBones = this.m_particleSysBones.map(it => ({ ...it }))
    r.m_transitionSig = this.m_transitionSig
    r.m_animMinSpeedFactor = this.m_animMinSpeedFactor
    r.m_animMaxSpeedFactor = this.m_animMaxSpeedFactor
    if (this.m_pristineBones.size > 0) r.m_pristineBones = new Map(Array.from(this.m_pristineBones, ([key, info]) => [key, info.clone()]))
    r.m_turrets = this.m_turrets.map(it => ({ ...it }))
    if (this.m_weaponBarrelInfoVec !== NO_BARRELS) {
      r.m_weaponBarrelInfoVec = this.m_weaponBarrelInfoVec.map(barrels => barrels.map(it => it.clone()))
      r.m_hasRecoilBonesOrMuzzleFlashes = [...this.m_hasRecoilBonesOrMuzzleFlashes]
    }
    r.m_validStuff = this.m_validStuff
    r.m_late = this.m_late
    return r
  }

  /** preload any assets for time of day */
  preloadAssets(timeOfDay: TimeOfDay, scale: number): void {
    // load this asset
    if (this.m_modelName !== '') G.TheDisplay!.preloadModelAssets(this.m_modelName)

    // this can be called from the client, which is problematic
    // validateStuff(NULL, getDrawable()->getScale());
  }

  /** Not in the C++: reads the files that validateCachedBones needs. */
  readFiles(scale: number): RenderObjClass | null {
    this.m_animations[0]?.getAnimHandle()
    return this.m_modelName === '' ? null : W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(this.m_modelName, scale, 0)
  }

  addPublicBone(boneName: string): void {
    if (boneName === '' || isNone(boneName)) return

    const tmp = toLower(boneName)
    if (!this.m_publicBones.includes(tmp)) this.m_publicBones.push(tmp)
  }

  matchesMode(night: boolean, snowy: boolean): boolean {
    for (const it of this.m_conditionsYesVec) {
      if (it.test(ModelConditionFlagType.MODELCONDITION_NIGHT) === night && it.test(ModelConditionFlagType.MODELCONDITION_SNOW) === snowy) return true
    }
    return false
  }

  getConditionsYesCount(): number { return this.m_conditionsYesVec.length }
  getNthConditionsYes(i: number): ModelConditionFlags { return this.m_conditionsYesVec[i]! }

  /**
   * Not in the C++, which checks all states of a kind of object when the first one is made, and reads the models of all of them for that: how it looks when it is damaged, in ruins, half built. Here that waits until somebody
   * asks for the state, and comes to the same: it depends on the files and on how large that first one is.
   */
  private m_late: { scale: number; extraPublicBones: readonly string[] } | null = null
  validateLater(scale: number, extraPublicBones: readonly string[]): void {
    const { PUBLIC_BONES_VALID, PRISTINE_BONES_VALID, TURRETS_VALID, BARRELS_VALID } = ModelConditionInfo, all = PUBLIC_BONES_VALID | PRISTINE_BONES_VALID | TURRETS_VALID | BARRELS_VALID
    if ((this.m_validStuff & all) !== all) this.m_late ??= { scale, extraPublicBones }
  }
  settle(): void {
    if (this.m_late === null) return
    const { scale, extraPublicBones } = this.m_late, before = isSettling
    this.m_late = null
    isSettling = true
    this.validateStuff(null, scale, extraPublicBones)
    isSettling = before
  }

  validateStuff(robj: RenderObjClass | null, scale: number, extraPublicBones: readonly string[]): void {
    this.settle()
    // srj sez: hm, this doesn't make sense; I think we really do need to validate transition states.
    if (!(this.m_validStuff & ModelConditionInfo.PUBLIC_BONES_VALID) && isValidTimeToCalcLogicStuff()) {
      for (const bone of extraPublicBones) this.addPublicBone(bone)
      this.m_validStuff |= ModelConditionInfo.PUBLIC_BONES_VALID
    }
    this.validateCachedBones(robj, scale)
    this.validateTurretInfo()
    this.validateWeaponBarrelInfo()
  }

  private validateCachedBones(robj: RenderObjClass | null, scale: number): void {
    if (this.m_validStuff & ModelConditionInfo.PRISTINE_BONES_VALID) return

    this.m_pristineBones = this.m_bonesNamed = NO_BONES
    if (!isValidTimeToCalcLogicStuff()) {
      this.m_validStuff &= ~ModelConditionInfo.PRISTINE_BONES_VALID
      return
    }

    // go ahead and set this here, in case we return early.
    this.m_validStuff |= ModelConditionInfo.PRISTINE_BONES_VALID

    if (robj === null) {
      if (this.m_modelName === '') return

      robj = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(this.m_modelName, scale, 0)
      if (!robj) return
    }

    const originalTransform = robj.Get_Transform().clone() // save the transform
    let hlod: HLodClass | null = null
    let curAnim: HAnimClass | null = null
    const numFrames = ref(0)
    const frame = ref(0)
    const mode = ref(0)
    const mult = ref(1)

    if (robj.Class_ID() === RenderObjClass_CLASSID_HLOD) {
      hlod = robj as HLodClass
      curAnim = hlod.Peek_Animation_And_Info(frame, numFrames, mode, mult)
    }

    // if we have any animations in this state, always choose the first, since the animations
    // vary on a per-client basis.
    const animToUse = this.m_animations.length > 0 ? this.m_animations[0]!.getAnimHandle() : curAnim
    if (animToUse !== null) {
      // make sure we're in frame zero.
      const whichFrame = testFlagBit(this.m_flags, PRISTINE_BONE_POS_IN_FINAL_FRAME) ? animToUse.Get_Num_Frames() - 1 : 0
      robj.Set_Animation_HAnimClass_float_int(animToUse, whichFrame, ANIM_MODE_MANUAL)
    }

    // A fault of the C++: the asset manager has scaled the bones already, so those of a template with a Scale are scaled twice, and the logic fires from there.
    const tmp = new Matrix3D(true)
    tmp.Scale(scale)
    robj.Set_Transform(tmp) // set to identity transform

    this.m_pristineBones = new Map()
    if (G.TheWritableGlobalData) {
      // some of them won't be present in most models, since these are catch-all global bones
      for (const it of G.TheWritableGlobalData.m_standardPublicBones) doSingleBoneName(robj, it, this.m_pristineBones)
    }
    for (const it of this.m_publicBones) doSingleBoneName(robj, it, this.m_pristineBones)

    robj.Set_Transform(originalTransform) // restore previous transform
    if (curAnim !== null) {
      robj.Set_Animation_HAnimClass_float_int(curAnim, frame.value, mode.value)
      hlod!.Set_Animation_Frame_Rate_Multiplier(mult.value)
    }
  }

  private validateWeaponBarrelInfo(): void {
    if (this.m_validStuff & ModelConditionInfo.BARRELS_VALID) return

    if (!isValidTimeToCalcLogicStuff()) return

    this.m_weaponBarrelInfoVec = [[], [], []]
    this.m_hasRecoilBonesOrMuzzleFlashes = [...NO_RECOIL]
    for (let wslot = 0; wslot < WEAPONSLOT_COUNT; ++wslot) {
      const barrels = this.m_weaponBarrelInfoVec[wslot]!

      const fxBoneName = this.m_weaponFireFXBoneName[wslot]!
      const recoilBoneName = this.m_weaponRecoilBoneName[wslot]!
      const mfName = this.m_weaponMuzzleFlashName[wslot]!
      const plbName = this.m_weaponProjectileLaunchBoneName[wslot]!

      if (fxBoneName !== '' || recoilBoneName !== '' || mfName !== '' || plbName !== '') {
        let prevFxBone = 0
        for (let i = 1; i <= 99; ++i) {
          const info = new ModelConditionInfo_WeaponBarrelInfo()

          if (recoilBoneName !== '') this.findPristineBone(NAMEKEY(numbered(recoilBoneName, i)), refTo(info, 'm_recoilBone'))
          if (mfName !== '') this.findPristineBone(NAMEKEY(numbered(mfName, i)), refTo(info, 'm_muzzleFlashBone'))
          if (fxBoneName !== '') {
            this.findPristineBone(NAMEKEY(numbered(fxBoneName, i)), refTo(info, 'm_fxBone'))
            // special case: if we have multiple muzzleflashes, but only one fxbone, use that fxbone for everything.
            if (info.m_fxBone === 0 && info.m_muzzleFlashBone !== 0) info.m_fxBone = prevFxBone
          }

          const plbBoneIndex = ref(0)
          if (plbName !== '') {
            const mtx = this.findPristineBone(NAMEKEY(numbered(plbName, i)), plbBoneIndex)
            if (mtx !== null) info.m_projectileOffsetMtx.set(mtx)
          }

          if (info.m_fxBone === 0 && info.m_recoilBone === 0 && info.m_muzzleFlashBone === 0 && plbBoneIndex.value === 0) break

          barrels.push(info)

          if (info.m_recoilBone !== 0 || info.m_muzzleFlashBone !== 0) this.m_hasRecoilBonesOrMuzzleFlashes[wslot] = true

          prevFxBone = info.m_fxBone
        }

        if (barrels.length === 0) {
          // try the unadorned names
          const info = new ModelConditionInfo_WeaponBarrelInfo()
          if (recoilBoneName !== '') this.findPristineBone(NAMEKEY(recoilBoneName), refTo(info, 'm_recoilBone'))

          if (mfName !== '') this.findPristineBone(NAMEKEY(mfName), refTo(info, 'm_muzzleFlashBone'))

          const plbMtx = plbName === '' ? null : this.findPristineBone(NAMEKEY(plbName), null)
          if (plbMtx !== null) info.m_projectileOffsetMtx.set(plbMtx)

          if (fxBoneName !== '') this.findPristineBone(NAMEKEY(fxBoneName), refTo(info, 'm_fxBone'))

          if (info.m_fxBone !== 0 || info.m_recoilBone !== 0 || info.m_muzzleFlashBone !== 0 || plbMtx !== null) {
            barrels.push(info)
            if (info.m_recoilBone !== 0 || info.m_muzzleFlashBone !== 0) this.m_hasRecoilBonesOrMuzzleFlashes[wslot] = true
          }
        }
      }
    }
    this.m_validStuff |= ModelConditionInfo.BARRELS_VALID
  }

  private validateTurretInfo(): void {
    if (this.m_validStuff & ModelConditionInfo.TURRETS_VALID) return

    for (const tur of this.m_turrets) {
      if (!isValidTimeToCalcLogicStuff() || this.m_modelName === '') {
        tur.m_turretAngleBone = 0
        tur.m_turretPitchBone = 0
        continue
      }

      // A bone that is not found has the number 0.
      if (tur.m_turretAngleNameKey !== NameKeyType.NAMEKEY_INVALID) this.findPristineBone(tur.m_turretAngleNameKey, refTo(tur, 'm_turretAngleBone'))
      else tur.m_turretAngleBone = 0

      if (tur.m_turretPitchNameKey !== NameKeyType.NAMEKEY_INVALID) this.findPristineBone(tur.m_turretPitchNameKey, refTo(tur, 'm_turretPitchBone'))
      else tur.m_turretPitchBone = 0
    }

    if (isValidTimeToCalcLogicStuff()) this.m_validStuff |= ModelConditionInfo.TURRETS_VALID
  }

  /** Gives the matrix that is kept here: copy it. */
  findPristineBone(boneName: NameKeyType, boneIndex: Ref<number> | null): Matrix3D | null {
    const info = this.m_validStuff & ModelConditionInfo.PRISTINE_BONES_VALID && boneName !== NameKeyType.NAMEKEY_INVALID ? this.m_pristineBones.get(boneName) : undefined
    // set it to zero if there is none, some callers rely on this
    if (boneIndex) boneIndex.value = info ? info.boneIndex : 0
    return info ? info.mtx : null
  }

  /** The bones that are called prefix01, prefix02 and so on from this number on, as far as there is one after the other, or with 0 the one that is called like the prefix: at least `count` of them if there are so many. */
  findPristineBonesNamed(prefix: string, startIndex: number, count: number): readonly Matrix3D[] {
    const key = startIndex === 1 ? prefix : `${prefix} ${startIndex}`
    let bones = this.m_bonesNamed.get(key)
    if (!bones) {
      if (this.m_bonesNamed === NO_BONES) this.m_bonesNamed = new Map()
      this.m_bonesNamed.set(key, (bones = { found: [], isWhole: false }))
    }
    const { found } = bones
    while (!bones.isWhole && found.length < count) {
      const i = startIndex + found.length
      // convert to all-lowercase since that's how we filled in the map
      const mtx = i > 99 ? null : this.findPristineBone(NAMEKEY(toLower(i === 0 ? prefix : numbered(prefix, i))), null)
      if (mtx) found.push(mtx)
      bones.isWhole = !mtx || i === 0
    }
    return found
  }

  findPristineBonePos(boneName: NameKeyType, pos: Coord3D): boolean {
    const mtx = this.findPristineBone(boneName, null)
    if (mtx) {
      pos.x = mtx.Get_X_Translation()
      pos.y = mtx.Get_Y_Translation()
      pos.z = mtx.Get_Z_Translation()
      return true
    } else {
      pos.zero()
      return false
    }
  }
}

/** Writes both fields of `info`, the matrix only when the bone is there. */
function findSingleBone(robj: RenderObjClass, boneName: string, info: PristineBoneInfo): boolean {
  if (isNone(boneName) || boneName === '') return false

  info.boneIndex = robj.Get_Bone_Index(boneName)
  if (info.boneIndex !== 0) {
    info.mtx.set(robj.Get_Bone_Transform_int(info.boneIndex))
    return true
  } else {
    return false
  }
}

function findSingleSubObj(robj: RenderObjClass, boneName: string, info: PristineBoneInfo): boolean {
  if (isNone(boneName) || boneName === '') return false

  const childObject = robj.Get_Sub_Object_By_Name(boneName)
  if (childObject) {
    info.mtx.set(childObject.Get_Transform())

    // you'd think this would work, but, it does not. do it the hard way.
    // boneIndex = childObject->Get_Sub_Object_Bone_Index(childObject);

    for (let subObj = 0; subObj < robj.Get_Num_Sub_Objects(); subObj++) {
      if (robj.Get_Sub_Object(subObj) === childObject) info.boneIndex = robj.Get_Sub_Object_Bone_Index_int_int(0, subObj)
    }

    return true
  } else {
    return false
  }
}

function doSingleBoneName(robj: RenderObjClass, boneName: string, map: Map<NameKeyType, PristineBoneInfo>): boolean {
  let foundAsBone = false
  let foundAsSubObj = false

  const info = new PristineBoneInfo()

  const boneNameTmp = toLower(boneName) // convert to all-lowercase to avoid case sens issues later

  if (findSingleBone(robj, boneNameTmp, info)) {
    map.set(NAMEKEY(boneNameTmp), info.clone())
    foundAsBone = true
  }

  for (let i = 1; i <= 99; ++i) {
    const tmp = numbered(boneNameTmp, i)
    if (findSingleBone(robj, tmp, info)) {
      map.set(NAMEKEY(tmp), info.clone())
      foundAsBone = true
    } else {
      break
    }
  }

  if (!foundAsBone) {
    if (findSingleSubObj(robj, boneNameTmp, info)) {
      map.set(NAMEKEY(boneNameTmp), info.clone())
      foundAsSubObj = true
    }

    for (let i = 1; i <= 99; ++i) {
      const tmp = numbered(boneNameTmp, i)
      if (findSingleSubObj(robj, tmp, info)) {
        map.set(NAMEKEY(tmp), info.clone())
        foundAsSubObj = true
      } else {
        break
      }
    }
  }

  return foundAsBone || foundAsSubObj
}

/** scratch: W3DModelDrawModuleData.findBestInfo is asked by the logic all the time */
const bestInfoBits = new ModelConditionFlags()

export class W3DModelDrawModuleData extends ModuleData {
  m_conditionStates: ModelConditionInfo[] = []
  m_conditionStateMap = new SparseMatchFinder<ModelConditionInfo, ModelConditionFlags>()
  /** The C++'s map goes by rising signatures: getTransitions gives them in that order. */
  m_transitionMap = new Map<TransitionSig, ModelConditionInfo>()
  m_extraPublicBones: string[] = []
  /** if present, leaves tracks using this texture */
  m_trackFile = ''
  m_attachToDrawableBone = ''
  m_attachToDrawableBoneOffset = new Vector3()
  m_defaultState = -1
  /** Hide and show the launch bone geometries according to clip status adjustments. */
  m_projectileBoneFeedbackEnabledSlots = 0
  m_initialRecoil = 2
  m_maxRecoil = 3
  m_recoilDamping = fround(0.4)
  m_recoilSettle = fround(0.065)
  /** minumum game LOD level necessary to use this module. */
  m_minLODRequired: StaticGameLODLevel = StaticGameLODLevel.STATIC_GAME_LOD_LOW
  m_ignoreConditionStates = new ModelConditionFlags()
  m_okToChangeModelColor = false
  /** Should UnderPowered disable type pause animations in this draw module? */
  m_animationsRequirePower = true
  m_attachToDrawableBoneOffsetValid = false
  m_validated = 0
  m_particlesAttachedToAnimatedBones = false
  /** just like it sounds... it sets a property of Drawable, actually */
  m_receivesDynamicLights = true

  override destroy(): void {
    this.m_conditionStateMap.clear()
    super.destroy()
  }

  private getTransitions(): [TransitionSig, ModelConditionInfo][] {
    return [...this.m_transitionMap].sort((a, b) => a[0] - b[0])
  }

  validateStuffForTimeAndWeather(draw: Drawable | null, night: boolean, snowy: boolean): void {
    if (!isValidTimeToCalcLogicStuff()) return

    const NORMAL = 0x0001
    const NIGHT = 0x0002
    const SNOWY = 0x0004
    const NIGHT_SNOWY = 0x0008

    const mode = night ? (snowy ? NIGHT_SNOWY : NIGHT) : snowy ? SNOWY : NORMAL

    if (this.m_validated & mode) return

    this.m_validated |= mode

    for (const info of this.getStatesForTimeAndWeather(night, snowy)) info.validateLater(draw!.getScale(), this.m_extraPublicBones)
  }

  /** The states and transitions that can be seen then. */
  getStatesForTimeAndWeather(night: boolean, snowy: boolean): ModelConditionInfo[] {
    const states = this.m_conditionStates.filter(c => c.matchesMode(false, false) || c.matchesMode(night, snowy))

    for (const [sig, transition] of this.getTransitions()) {
      // here's the tricky part: only want to load the anims for this one if there is at least one
      // source AND at least one dest state that matches the current mode
      const src = recoverSrcState(sig)
      const dst = recoverDstState(sig)

      let a = false
      let b = false
      for (const c of this.m_conditionStates) {
        if (!a && c.m_transitionKey === src && c.matchesMode(night, snowy)) a = true

        if (!b && c.m_transitionKey === dst && c.matchesMode(night, snowy)) b = true
      }
      // srj sez: hm, this doesn't make sense; I think we really do need to validate transition states.
      if (a && b) states.push(transition)
    }
    return states
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  getBestModelNameForWB(c: ModelConditionFlags): string {
    const info = this.findBestInfo(c)
    if (info) return info.m_modelName
    return ''
  }

  findBestInfo(c: ModelConditionFlags): ModelConditionInfo | null {
    const bits = bestInfoBits.assign(c)
    bits.clear_BitFlags(this.m_ignoreConditionStates)
    return this.m_conditionStateMap.findBestInfo(this.m_conditionStates, bits)
  }

  preloadAssets(timeOfDay: TimeOfDay, scale: number): void {
    for (const it of this.m_conditionStates) it.preloadAssets(timeOfDay, scale)
  }

  /** Gives the vector that is kept here: do not change it. */
  getAttachToDrawableBoneOffset(draw: Drawable | null): Vector3 | null {
    if (this.m_attachToDrawableBone === '') {
      return null
    } else {
      if (!this.m_attachToDrawableBoneOffsetValid) {
        // must use pristine bone here since the result is used by logic
        const boneMtx = new Matrix3D()
        if (draw!.getPristineBonePositions(this.m_attachToDrawableBone, 0, null, [boneMtx], 1) === 1) boneMtx.Get_Translation(this.m_attachToDrawableBoneOffset)
        else this.m_attachToDrawableBoneOffset.Set(0, 0, 0)
        this.m_attachToDrawableBoneOffsetValid = true
      }
      return this.m_attachToDrawableBoneOffset
    }
  }

  // ugh, hack
  override getAsW3DModelDrawModuleData(): W3DModelDrawModuleData { return this }
  override getMinimumRequiredGameLOD(): StaticGameLODLevel { return this.m_minLODRequired }

  static parseConditionState(ini: INI, self: W3DModelDrawModuleData, _store: unknown, cst: number): void {
    let info = new ModelConditionInfo()
    switch (cst) {
      case PARSE_DEFAULT: {
        if (self.m_defaultState >= 0) throw new Error('INI_INVALID_DATA: you may have only one default state')
        else if (ini.getNextTokenOrNull() !== null) throw new Error('INI_INVALID_DATA: unknown keyword')
        else {
          if (self.m_conditionStates.length > 0) throw new Error('INI_INVALID_DATA: when using DefaultConditionState, it must be the first state listed')

          // note, this is size(), not size()-1, since we haven't actually modified the list yet
          self.m_defaultState = self.m_conditionStates.length

          // add an empty conditionstateflag set
          info.m_conditionsYesVec = [new ModelConditionFlags()]
        }
        break
      }

      case PARSE_TRANSITION: {
        const firstNm = toLower(ini.getNextToken())
        const secondNm = toLower(ini.getNextToken())
        const firstKey = NAMEKEY(firstNm)
        const secondKey = NAMEKEY(secondNm)

        if (firstKey === secondKey) throw new Error('INI_INVALID_DATA: You may not declare a transition between two identical states')

        if (self.m_defaultState >= 0) {
          info = self.m_conditionStates[self.m_defaultState]!.clone()
          info.m_iniReadFlags |= 1 << ANIMS_COPIED_FROM_DEFAULT_STATE
          info.m_transitionKey = NameKeyType.NAMEKEY_INVALID
          info.m_allowToFinishKey = NameKeyType.NAMEKEY_INVALID
        }

        info.m_transitionSig = buildTransitionSig(firstKey, secondKey)
        break
      }

      case PARSE_ALIAS: {
        if (self.m_conditionStates.length === 0) throw new Error('INI_INVALID_DATA: AliasConditionState must refer to the previous state')

        const prevState = self.m_conditionStates[self.m_conditionStates.length - 1]!

        const conditionsYes = new ModelConditionFlags()
        conditionsYes.parse(ini, null)

        if (conditionsYes.anyIntersectionWith(self.m_ignoreConditionStates)) {
          throw new Error('INI_INVALID_DATA: You should not specify bits in a state once they are used in IgnoreConditionStates')
        }

        if (doesStateExist(self.m_conditionStates, conditionsYes)) throw new Error('INI_INVALID_DATA: duplicate condition states are not currently allowed')

        if (!conditionsYes.any() && self.m_defaultState >= 0) {
          throw new Error('INI_INVALID_DATA: you may not specify both a Default state and a Conditions=None state')
        }

        prevState.m_conditionsYesVec.push(conditionsYes)

        // yes, return, NOT break!
        return
      }

      case PARSE_NORMAL: {
        if (self.m_defaultState >= 0) {
          info = self.m_conditionStates[self.m_defaultState]!.clone()
          info.m_iniReadFlags |= 1 << ANIMS_COPIED_FROM_DEFAULT_STATE
          info.m_conditionsYesVec = []
        }

        const conditionsYes = new ModelConditionFlags()
        conditionsYes.parse(ini, null)

        if (conditionsYes.anyIntersectionWith(self.m_ignoreConditionStates)) {
          throw new Error('INI_INVALID_DATA: You should not specify bits in a state once they are used in IgnoreConditionStates')
        }

        // it doesn't actually NEED to be first, but it does need to be present, and this is the simplest way to enforce...
        if (self.m_defaultState < 0 && self.m_conditionStates.length === 0 && conditionsYes.any()) {
          throw new Error('INI_INVALID_DATA: when not using DefaultConditionState, the first ConditionState must be for NONE')
        }

        if (!conditionsYes.any() && self.m_defaultState >= 0) {
          throw new Error('INI_INVALID_DATA: you may not specify both a Default state and a Conditions=None state')
        }

        if (doesStateExist(self.m_conditionStates, conditionsYes)) throw new Error('INI_INVALID_DATA: duplicate condition states are not currently allowed')

        info.m_conditionsYesVec = [conditionsYes]
        break
      }
    }

    ini.initFromINI(info, myFieldParse)

    if (info.m_modelName === '') throw new Error('INI_INVALID_DATA: you must specify a model name')
    else if (isNone(info.m_modelName)) info.m_modelName = ''

    if (testFlagBit(info.m_iniReadFlags, GOT_IDLE_ANIMS) && testFlagBit(info.m_iniReadFlags, GOT_NONIDLE_ANIMS)) {
      throw new Error('INI_INVALID_DATA: you should not specify both Animations and IdleAnimations for the same state')
    }

    if (testFlagBit(info.m_iniReadFlags, GOT_IDLE_ANIMS) && info.m_mode !== ANIM_MODE_ONCE && info.m_mode !== ANIM_MODE_ONCE_BACKWARDS) {
      throw new Error('INI_INVALID_DATA: Idle Anims should always use ONCE or ONCE_BACKWARDS')
    }

    info.m_validStuff &= ~ModelConditionInfo.HAS_PROJECTILE_BONES
    for (let wslot = 0; wslot < WEAPONSLOT_COUNT; ++wslot) {
      if (info.m_weaponProjectileLaunchBoneName[wslot] !== '') {
        info.m_validStuff |= ModelConditionInfo.HAS_PROJECTILE_BONES
        break
      }
    }

    if (cst === PARSE_TRANSITION) {
      if (testFlagBit(info.m_iniReadFlags, GOT_IDLE_ANIMS)) throw new Error('INI_INVALID_DATA: Transition States should not specify Idle anims')

      if (info.m_mode !== ANIM_MODE_ONCE && info.m_mode !== ANIM_MODE_ONCE_BACKWARDS) {
        throw new Error('INI_INVALID_DATA: Transition States should always use ONCE or ONCE_BACKWARDS')
      }

      if (info.m_transitionKey !== NameKeyType.NAMEKEY_INVALID || info.m_allowToFinishKey !== NameKeyType.NAMEKEY_INVALID) {
        throw new Error('INI_INVALID_DATA: Transition States must not have transition keys or m_allowToFinishKey')
      }

      self.m_transitionMap.set(info.m_transitionSig, info)
    } else {
      self.m_conditionStates.push(info)
    }
  }

  override crc(x: Xfer | null): void {
    this.xfer(x)
  }

  override xfer(x: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    x!.xferVersion(version, currentVersion)

    for (const info of this.m_conditionStates) {
      info.settle()
      x!.xferByte(refTo(info, 'm_validStuff'))
      if (info.m_validStuff) {
        for (const [, bone] of [...info.m_pristineBones].sort((a, b) => a[0] - b[0])) {
          x!.xferInt(refTo(bone, 'boneIndex'))
          x!.xferUser(bone.mtx.Row, 48)
        }
        for (const tur of info.m_turrets) {
          x!.xferInt(refTo(tur, 'm_turretAngleBone'))
          x!.xferInt(refTo(tur, 'm_turretPitchBone'))
        }
        for (const barrels of info.m_weaponBarrelInfoVec) {
          for (const barrel of barrels) x!.xferUser(barrel.m_projectileOffsetMtx.Row, 48)
        }
      }
    }
  }

  override loadPostProcess(): void {}
}

const PARSE_NORMAL = 0
const PARSE_DEFAULT = 1
const PARSE_TRANSITION = 2
const PARSE_ALIAS = 3

function parseAsciiStringLC(ini: INI, _instance: unknown, asciiString: Ref<string>): void {
  asciiString.value = toLower(ini.getNextAsciiString())
}

const dataFieldParse: readonly FieldParse<W3DModelDrawModuleData>[] = [
  ['InitialRecoilSpeed', INI.parseVelocityReal, null, 'm_initialRecoil'],
  ['MaxRecoilDistance', INI.parseReal, null, 'm_maxRecoil'],
  ['RecoilDamping', INI.parseReal, null, 'm_recoilDamping'],
  ['RecoilSettleSpeed', INI.parseVelocityReal, null, 'm_recoilSettle'],
  ['OkToChangeModelColor', INI.parseBool, null, 'm_okToChangeModelColor'],
  ['AnimationsRequirePower', INI.parseBool, null, 'm_animationsRequirePower'],
  ['ParticlesAttachedToAnimatedBones', INI.parseBool, null, 'm_particlesAttachedToAnimatedBones'],
  ['MinLODRequired', parseStaticGameLODLevel, null, 'm_minLODRequired'],
  ['ProjectileBoneFeedbackEnabledSlots', INI.parseBitString32, TheWeaponSlotTypeNames, 'm_projectileBoneFeedbackEnabledSlots'],
  ['DefaultConditionState', W3DModelDrawModuleData.parseConditionState, PARSE_DEFAULT, 0],
  ['ConditionState', W3DModelDrawModuleData.parseConditionState, PARSE_NORMAL, 0],
  ['AliasConditionState', W3DModelDrawModuleData.parseConditionState, PARSE_ALIAS, 0],
  ['TransitionState', W3DModelDrawModuleData.parseConditionState, PARSE_TRANSITION, 0],
  ['TrackMarks', parseAsciiStringLC, null, 'm_trackFile'],
  ['ExtraPublicBone', INI.parseAsciiStringVectorAppend, null, 'm_extraPublicBones'],
  ['AttachToBoneInAnotherModule', parseAsciiStringLC, null, 'm_attachToDrawableBone'],
  ['IgnoreConditionStates', ModelConditionFlags.parseFromINI, null, 'm_ignoreConditionStates'],
  ['ReceivesDynamicLights', INI.parseBool, null, 'm_receivesDynamicLights'],
  [null, null, null, 0],
]

const ANIM_NORMAL = 0
const ANIM_IDLE = 1

function parseAnimation(ini: INI, self: ModelConditionInfo, _store: unknown, animType: number): void {
  const animName = toLower(ini.getNextAsciiString())

  const distanceCoveredToken = ini.getNextTokenOrNull()
  const distanceCovered = distanceCoveredToken !== null ? INI.scanReal(distanceCoveredToken) : 0

  const timesToRepeatToken = ini.getNextTokenOrNull()
  let timesToRepeat = timesToRepeatToken !== null ? INI.scanInt(timesToRepeatToken) : 1
  if (timesToRepeat < 1) timesToRepeat = 1

  const animInfo = new W3DAnimationInfo(animName, animType === ANIM_IDLE, distanceCovered)

  if (testFlagBit(self.m_iniReadFlags, ANIMS_COPIED_FROM_DEFAULT_STATE)) {
    self.m_iniReadFlags &= ~((1 << ANIMS_COPIED_FROM_DEFAULT_STATE) | (1 << GOT_IDLE_ANIMS) | (1 << GOT_NONIDLE_ANIMS))
    self.m_animations = []
  }

  if (animInfo.isIdleAnim()) self.m_iniReadFlags |= 1 << GOT_IDLE_ANIMS
  else self.m_iniReadFlags |= 1 << GOT_NONIDLE_ANIMS

  if (animName !== '' && !isNone(animName)) while (timesToRepeat--) self.m_animations.push(animInfo.clone())
}

/** `userData` is null for Show. */
function parseShowHideSubObject(ini: INI, _instance: unknown, store: Ref<ModelConditionInfo_HideShowSubObjInfo[]>, userData: unknown): void {
  const vec = store.value
  let subObjName = toLower(ini.getNextAsciiString())

  // handle "None"
  if (isNone(subObjName)) {
    vec.length = 0
    return
  }

  while (subObjName !== '') {
    let found = false
    for (const it of vec) {
      if (compareNoCase(it.subObjName, subObjName) === 0) {
        it.hide = userData !== null
        found = true
      }
    }

    if (!found) vec.push(new ModelConditionInfo_HideShowSubObjInfo(subObjName, userData !== null))
    subObjName = toLower(ini.getNextAsciiString())
  }
}

function parseWeaponBoneName(ini: INI, self: ModelConditionInfo | null, store: Ref<string[]>): void {
  const arr = (store.value = [...store.value])

  const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
  arr[wslot] = toLower(ini.getNextAsciiString())
  if (isNone(arr[wslot])) arr[wslot] = ''

  if (self) self.addPublicBone(arr[wslot])
}

function parseParticleSysBone(ini: INI, self: ModelConditionInfo): void {
  const info = new ParticleSysBoneInfo()
  info.boneName = toLower(ini.getNextAsciiString())
  INI.parseParticleSystemTemplate(ini, self, refTo(info, 'particleSystemTemplate'), null)
  self.m_particleSysBones.push(info)
}

function parseRealRange(ini: INI, self: ModelConditionInfo): void {
  self.m_animMinSpeedFactor = INI.scanReal(ini.getNextToken())
  self.m_animMaxSpeedFactor = INI.scanReal(ini.getNextToken())
}

function parseLowercaseNameKey(ini: INI, _instance: unknown, key: Ref<NameKeyType>): void {
  key.value = NAMEKEY(toLower(ini.getNextToken()))
}

function parseBoneNameKey(ini: INI, self: ModelConditionInfo | null, key: Ref<NameKeyType>): void {
  const tmp = toLower(ini.getNextToken())

  if (self) self.addPublicBone(tmp)

  if (tmp === '' || isNone(tmp)) key.value = NameKeyType.NAMEKEY_INVALID
  else key.value = NAMEKEY(tmp)
}

function doesStateExist(v: readonly ModelConditionInfo[], f: ModelConditionFlags): boolean {
  for (const it of v) {
    for (let i = it.getConditionsYesCount() - 1; i >= 0; --i) if (f.equals(it.getNthConditionsYes(i))) return true
  }
  return false
}

const myFieldParse: readonly FieldParse<ModelConditionInfo>[] = [
  ['Model', parseAsciiStringLC, null, 'm_modelName'],
  ['Turret', parseBoneNameKey, null, 'm_turrets.0.m_turretAngleNameKey'],
  ['TurretArtAngle', INI.parseAngleReal, null, 'm_turrets.0.m_turretArtAngle'],
  ['TurretPitch', parseBoneNameKey, null, 'm_turrets.0.m_turretPitchNameKey'],
  ['TurretArtPitch', INI.parseAngleReal, null, 'm_turrets.0.m_turretArtPitch'],
  ['AltTurret', parseBoneNameKey, null, 'm_turrets.1.m_turretAngleNameKey'],
  ['AltTurretArtAngle', INI.parseAngleReal, null, 'm_turrets.1.m_turretArtAngle'],
  ['AltTurretPitch', parseBoneNameKey, null, 'm_turrets.1.m_turretPitchNameKey'],
  ['AltTurretArtPitch', INI.parseAngleReal, null, 'm_turrets.1.m_turretArtPitch'],
  ['ShowSubObject', parseShowHideSubObject, null, 'm_hideShowVec'],
  ['HideSubObject', parseShowHideSubObject, 1, 'm_hideShowVec'],
  ['WeaponFireFXBone', parseWeaponBoneName, null, 'm_weaponFireFXBoneName'],
  ['WeaponRecoilBone', parseWeaponBoneName, null, 'm_weaponRecoilBoneName'],
  ['WeaponMuzzleFlash', parseWeaponBoneName, null, 'm_weaponMuzzleFlashName'],
  ['WeaponLaunchBone', parseWeaponBoneName, null, 'm_weaponProjectileLaunchBoneName'],
  ['WeaponHideShowBone', parseWeaponBoneName, null, 'm_weaponProjectileHideShowName'],
  ['Animation', parseAnimation, ANIM_NORMAL, 'm_animations'],
  ['IdleAnimation', parseAnimation, ANIM_IDLE, 'm_animations'],
  ['AnimationMode', INI.parseIndexList, TheAnimModeNames, 'm_mode'],
  ['TransitionKey', parseLowercaseNameKey, null, 'm_transitionKey'],
  ['WaitForStateToFinishIfPossible', parseLowercaseNameKey, null, 'm_allowToFinishKey'],
  ['Flags', INI.parseBitString32, ACBitsNames, 'm_flags'],
  ['ParticleSysBone', parseParticleSysBone, null, 0],
  ['AnimationSpeedFactorRange', parseRealRange, null, 0],
  [null, null, null, 0],
]

export const W3DModelDraw_WeaponRecoilInfo_RecoilState = { IDLE: 0, RECOIL_START: 1, RECOIL: 2, SETTLE: 3 } as const
export type W3DModelDraw_WeaponRecoilInfo_RecoilState = (typeof W3DModelDraw_WeaponRecoilInfo_RecoilState)[keyof typeof W3DModelDraw_WeaponRecoilInfo_RecoilState]
const { IDLE, RECOIL_START, RECOIL, SETTLE } = W3DModelDraw_WeaponRecoilInfo_RecoilState

export class W3DModelDraw_WeaponRecoilInfo {
  /** what state this gun is in */
  m_state: W3DModelDraw_WeaponRecoilInfo_RecoilState = IDLE
  /** how far the gun barrel has recoiled */
  m_shift = 0
  /** how fast the gun barrel is recoiling */
  m_recoilRate = 0
  /** Not in the C++: the model whose muzzle flash is hidden already. */
  m_flashHiddenIn: RenderObjClass | null = null

  clear(): void {
    this.m_state = IDLE
    this.m_shift = 0
    this.m_recoilRate = 0
    this.m_flashHiddenIn = null
  }
}

export class W3DModelDraw_ParticleSysTrackerType {
  declare id: ParticleSystemID
  declare boneIndex: number

  constructor(id: ParticleSystemID, boneIndex: number) {
    this.id = id
    this.boneIndex = boneIndex
  }
}

function isAnimationComplete(r: RenderObjClass | null): boolean {
  if (r && r.Class_ID() === RenderObjClass_CLASSID_HLOD) return (r as HLodClass).Is_Animation_Complete()

  return true
}

/**
 * Utility function to make it easier to recursively hide all objects connected to a certain bone.
 * We will hide all objects connected to bones which are children of boneIdx
 */
function doHideShowBoneSubObjs(state: boolean, numSubObjects: number, boneIdx: number, fullObject: RenderObjClass, htree: HTreeClass): void {
  for (let i = 0; i < numSubObjects; i++) {
    let is_child = false
    let parentBoneIndex = fullObject.Get_Sub_Object_Bone_Index_int_int(0, i)

    while (parentBoneIndex !== 0) {
      parentBoneIndex = htree.Get_Parent_Index(parentBoneIndex)

      if (parentBoneIndex === boneIdx) {
        is_child = true
        break
      }
    }

    if (is_child) fullObject.Get_Sub_Object(i)!.Set_Hidden(state)
  }
}

function turretNamesDiffer(a: ModelConditionInfo, b: ModelConditionInfo): boolean {
  if (!(a.m_validStuff & ModelConditionInfo.TURRETS_VALID) || !(b.m_validStuff & ModelConditionInfo.TURRETS_VALID)) return true
  for (let i = 0; i < MAX_TURRETS; ++i) {
    if (
      a.m_turrets[i]!.m_turretAngleNameKey !== b.m_turrets[i]!.m_turretAngleNameKey ||
      a.m_turrets[i]!.m_turretPitchNameKey !== b.m_turrets[i]!.m_turretPitchNameKey
    ) return true
  }

  return false
}

function shadowInfoFromTemplate(tmplate: ThingTemplate): Shadow_ShadowTypeInfo {
  const shadowInfo = new Shadow_ShadowTypeInfo()
  shadowInfo.m_ShadowName = tmplate.getShadowTextureName()
  shadowInfo.m_type = tmplate.getShadowType()
  shadowInfo.m_sizeX = tmplate.getShadowSizeX()
  shadowInfo.m_sizeY = tmplate.getShadowSizeY()
  shadowInfo.m_offsetX = tmplate.getShadowOffsetX()
  shadowInfo.m_offsetY = tmplate.getShadowOffsetY()
  return shadowInfo
}

const MAX_BONE_GET = 64

// scratch, each for the one function that names it
const tmpMtx = Array.from({ length: MAX_BONE_GET }, () => new Matrix3D())
const doDrawModule_scaledTransform = new Matrix3D()
const doDrawModule_mtx = new Matrix3D()
const reactToTransformChange_mtx = new Matrix3D()
const adjustTransformMtx_tmp = new Vector3()
const turretXfrm = new Matrix3D()
const turretAngle = realRef()
const turretPitch = realRef()
const gunXfrm = new Matrix3D()
const boneTransform = new Matrix3D()
const particlePos = new Coord3D()

/** The default draw module: one W3D model that changes with the state of its object. */
export class W3DModelDraw extends DrawModule implements ObjectDrawInterface {
  m_curState: ModelConditionInfo | null = null
  m_nextState: ModelConditionInfo | null = null
  m_nextStateAnimLoopDuration = NO_NEXT_DURATION
  m_hexColor = 0
  /** the index of the currently playing anim in cur state (if any) */
  m_whichAnimInCurState = -1
  /** Not in the C++: how many shots its thing has fired, for whoever draws men that move by themselves (src/browser/cratelook.ts). */
  m_shots = 0
  m_weaponRecoilInfoVec = perSlot((): W3DModelDraw_WeaponRecoilInfo[] => [])
  m_needRecalcBoneParticleSystems = false
  m_fullyObscuredByShroud = false
  /** cached state of shadow.  Used to determine if shadows should be enabled via options screen. */
  m_shadowEnabled = true
  /** W3D Render object for this drawable */
  m_renderObject: RenderObjClass | null = null
  /** Updates/Renders shadows of this object */
  m_shadow: Shadow | null = null
  m_terrainDecal: Shadow | null = null
  /** This is rendered under object */
  m_trackRenderObject: TerrainTracksRenderObjClass | null = null
  /** Not in the C++: Crate.tracks hears where it goes. */
  m_pressesTracks = false
  /** The ID numbers of the particle systems currently running. */
  m_particleSystemIDs: W3DModelDraw_ParticleSysTrackerType[] = []
  m_subObjectVec: ModelConditionInfo_HideShowSubObjInfo[] = []
  m_hideHeadlights = true
  /** The parts of m_renderObject that hideAllHeadlights found, and for how many parts that holds. */
  private m_headlights: RenderObjClass[] = []
  private m_headlightsOf: RenderObjClass | null = null
  private m_headlightsCount = 0
  m_pauseAnimation = false
  m_animationMode: number = ANIM_MODE_LOOP

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const TheGlobalData = G.TheWritableGlobalData!
    // only validate the current time-of-day and weather conditions by default.
    this.getW3DModelDrawModuleData().validateStuffForTimeAndWeather(
      this.getDrawable(), TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, TheGlobalData.m_weather === Weather.WEATHER_SNOWY)

    const emptyFlags = new ModelConditionFlags()
    const info = this.findBestInfo(emptyFlags)
    if (!info) throw new Error('INI_INVALID_DATA: all draw modules must have an IDLE state')

    const draw = this.getDrawable()

    if (draw) {
      const obj = draw.getObject()
      if (obj) {
        if (TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) this.m_hexColor = obj.getNightIndicatorColor()
        else this.m_hexColor = obj.getIndicatorColor()
      }

      // THE VAST MAJORITY OF THESE SHOULD BE TRUE
      if (!this.getW3DModelDrawModuleData().m_receivesDynamicLights) draw.setReceivesDynamicLights(false)
    }

    this.setModelState(info, true)
  }

  override destroy(): void {
    if (this.m_trackRenderObject && G.TheTerrainTracksRenderObjClassSystem) {
      G.TheTerrainTracksRenderObjClassSystem.unbindTrack(this.m_trackRenderObject)
      this.m_trackRenderObject = null
    }

    this.nukeCurrentRender(null)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DModelDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DModelDrawModuleData(): W3DModelDrawModuleData { return this.getModuleData() as W3DModelDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DModelDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DModelDrawModuleData.buildFieldParse)
    return data
  }

  override onDrawableBoundToObject(): void {
    const TheGlobalData = G.TheWritableGlobalData!
    this.getW3DModelDrawModuleData().validateStuffForTimeAndWeather(
      this.getDrawable(), TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, TheGlobalData.m_weather === Weather.WEATHER_SNOWY)
  }

  override getObjectDrawInterface(): ObjectDrawInterface { return this }

  getRenderObject(): RenderObjClass | null { return this.m_renderObject }

  override reactToGeometryChange(): void {}

  /** if you were waiting for something before you drew, it's ready now */
  notifyDrawModuleDependencyCleared(): void {}

  onRenderObjRecreated(): void {}

  getFullyObscuredByShroud(): boolean { return this.m_fullyObscuredByShroud }

  showSubObject(name: string, show: boolean): void {
    if (name !== '') {
      let found = false
      for (const it of this.m_subObjectVec) {
        if (compareNoCase(it.subObjName, name) === 0) {
          it.hide = !show
          found = true
        }
      }

      if (!found) this.m_subObjectVec.push(new ModelConditionInfo_HideShowSubObjInfo(name, !show))
    }
  }

  doStartOrStopParticleSys(): void {
    const hidden = this.getDrawable()!.isDrawableEffectivelyHidden() || this.m_fullyObscuredByShroud

    for (const it of this.m_particleSystemIDs) {
      const sys = G.TheParticleSystemManager!.findParticleSystem(it.id)
      if (sys !== null) {
        // this can be NULL
        if (hidden) sys.stop()
        else sys.start()
      }
    }
  }

  setHidden(hidden: boolean): void {
    if (this.m_renderObject) this.m_renderObject.Set_Hidden(hidden)

    if (this.m_shadow) this.m_shadow.enableShadowRender(!hidden)

    this.m_shadowEnabled = hidden
    this.getDrawable()!.m_hasShadows = null

    if (this.m_terrainDecal) this.m_terrainDecal.enableShadowRender(!hidden)

    if (this.m_trackRenderObject && hidden) {
      const pos = this.getDrawable()!.getPosition()
      this.m_trackRenderObject.addCapEdgeToTrack(pos.x, pos.y)
    }
    if (hidden && this.m_pressesTracks) Crate.tracks?.lift(this)

    this.doStartOrStopParticleSys()
  }

  /** frees all shadow resources used by this module - used by Options screen. */
  override releaseShadows(): void {
    this.getDrawable()!.forgetReach()
    if (this.m_shadow) this.m_shadow.release()
    this.m_shadow = null
  }

  /** create shadow resources if not already present. Used by Options screen. */
  override allocateShadows(): void {
    this.getDrawable()!.forgetReach()
    const tmplate = this.getDrawable()!.getTemplate()!

    // Check if we don't already have a shadow but need one for this type of model.
    if (this.m_shadow === null && this.m_renderObject && G.TheW3DShadowManager && tmplate.getShadowType() !== ShadowType.SHADOW_NONE) {
      this.m_shadow = G.TheW3DShadowManager.addShadow(this.m_renderObject, shadowInfoFromTemplate(tmplate))
      if (this.m_shadow) {
        this.m_shadow.enableShadowInvisible(this.m_fullyObscuredByShroud)
        if (this.m_renderObject.Is_Hidden() || !this.m_shadowEnabled) this.m_shadow.enableShadowRender(false)
        this.getDrawable()!.m_hasShadows = null
      }
    }
  }

  override setShadowsEnabled(enable: boolean): void {
    if (this.m_shadow) this.m_shadow.enableShadowRender(enable)
    this.m_shadowEnabled = enable
  }

  override setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (this.m_fullyObscuredByShroud !== fullyObscured) {
      this.m_fullyObscuredByShroud = fullyObscured

      if (this.m_shadow) this.m_shadow.enableShadowInvisible(this.m_fullyObscuredByShroud)
      if (this.m_terrainDecal) this.m_terrainDecal.enableShadowInvisible(this.m_fullyObscuredByShroud)

      this.doStartOrStopParticleSys()
    }
  }

  adjustAnimSpeedToMovementSpeed(): void {
    // if the cur animation has a "distance covered" number, try to throttle
    // the animation rate to match our actual speed.
    const dist = this.getCurAnimDistanceCovered()
    if (dist > 0) {
      const obj = this.getDrawable()!.getObject()
      if (obj) {
        const physics = obj.getPhysics()
        if (physics) {
          const speed = physics.getVelocityMagnitude() // in dist/frame
          if (speed > 0) {
            // if distance-covered is specified for this anim, adjust the frame rate
            // so it appears to sync with our unit speed
            const desiredDurationInMsec = fround(fround(dist / speed) * MSEC_PER_LOGICFRAME_REAL)
            this.setCurAnimDurationInMsec(desiredDurationInMsec)
          }
        }
      }
    }
  }

  adjustTransformMtx(mtx: Matrix3D): void {
    const d = this.getW3DModelDrawModuleData()

    const offset = d.getAttachToDrawableBoneOffset(this.getDrawable())
    if (offset) {
      const tmp = adjustTransformMtx_tmp
      Matrix3D.Rotate_Vector(mtx, offset, tmp)
      mtx.Adjust_X_Translation(tmp.X)
      mtx.Adjust_Y_Translation(tmp.Y)
      mtx.Adjust_Z_Translation(tmp.Z)
    }

    if (testFlagBit(this.m_curState!.m_flags, ADJUST_HEIGHT_BY_CONSTRUCTION_PERCENT)) {
      const obj = this.getDrawable()!.getObject()
      if (obj) {
        const pct = obj.getConstructionPercent()
        if (pct >= 0) {
          const height = obj.getGeometryInfo().getMaxHeightAbovePosition()
          mtx.Translate_Z(fround(-height + fround(fround(height * pct) / 100)))
        }
      }
    }
  }

  /** Not in the C++: whether doDrawModule does nothing for it that src/rust/lent.ts does not know, who draws it from a row. */
  movesAlone(): boolean {
    const { m_curState: state, m_renderObject: robj } = this, data = this.getW3DModelDrawModuleData()
    return state !== null && robj !== null && !testFlagBit(state.m_flags, ADJUST_HEIGHT_BY_CONSTRUCTION_PERCENT) && !(data.m_particlesAttachedToAnimatedBones && this.m_particleSystemIDs.length > 0)
  }
  /** Whether it has to be asked in the next picture what its barrels do: one is pushed back or comes forward again, or its flash is still to be seen. Thousands are asked in each frame, so nothing is made for it. */
  isRecoiling(): boolean {
    const { m_curState: state, m_renderObject: robj, m_weaponRecoilInfoVec } = this
    if (!state) return false
    for (let slot = 0; slot < WEAPONSLOT_COUNT; slot++) {
      if (!state.m_hasRecoilBonesOrMuzzleFlashes[slot]) continue
      const recoils = m_weaponRecoilInfoVec[slot]!, barrels = state.m_weaponBarrelInfoVec[slot]!
      for (let at = 0; at < recoils.length; at++) {
        const recoil = recoils[at]!
        if (recoil.m_state !== IDLE || (at < barrels.length && barrels[at]!.m_muzzleFlashBone !== 0 && recoil.m_flashHiddenIn !== robj)) return true
      }
    }
    return false
  }
  /** How far the barrel with this bone is pushed back now, or null if no barrel has it */
  getRecoil(bone: number): number | null {
    const barrels = this.m_curState!.m_weaponBarrelInfoVec
    for (let slot = 0; slot < WEAPONSLOT_COUNT; slot++) {
      for (let at = 0; at < barrels[slot]!.length; at++) if (barrels[slot]![at]!.m_recoilBone === bone) return this.m_weaponRecoilInfoVec[slot]![at]?.m_shift ?? 0
    }
    return null
  }
  /** Whether behind the end of its movement comes another one. */
  hasMoreToShow(): boolean {
    const animation = this.m_curState?.m_animations[this.m_whichAnimInCurState]
    return this.m_nextState !== null || (animation !== undefined && (animation.isIdleAnim() || testFlagBit(this.m_curState!.m_flags, RESTART_ANIM_WHEN_COMPLETE)))
  }
  /** A part of doDrawModule: its movement is over, and the next one begins. */
  goOn(): void {
    if (isAnimationComplete(this.m_renderObject)) {
      if (this.m_curState !== null && this.m_nextState !== null) {
        const nextState = this.m_nextState
        const nextDuration = this.m_nextStateAnimLoopDuration
        this.m_nextState = null
        this.m_nextStateAnimLoopDuration = NO_NEXT_DURATION
        this.setModelState(nextState)
        if (nextDuration !== NO_NEXT_DURATION) this.setAnimationLoopDuration(nextDuration)
      }

      if (this.m_renderObject && this.m_curState !== null && this.m_whichAnimInCurState !== -1) {
        // state hasn't changed, if it's been awhile, switch the idle anim
        // (yes, that's right: pass curState for prevState)
        if (this.m_curState.m_animations[this.m_whichAnimInCurState]!.isIdleAnim()) this.adjustAnimation(this.m_curState, -1)
        else if (testFlagBit(this.m_curState.m_flags, RESTART_ANIM_WHEN_COMPLETE)) this.adjustAnimation(this.m_curState, -1)
      }
    }
  }
  /** Somebody asks for a bone of it, and who draws it has not told the model yet how it stands. */
  private bringModel(): void {
    const draw = this.getDrawable()
    if (draw?.isLent()) Crate.lender!.bring(draw)
  }

  /** the draw method */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    // update whether or not we should be animating.
    this.setPauseAnimation(!this.getDrawable()!.getShouldAnimate(this.getW3DModelDrawModuleData().m_animationsRequirePower))

    if (this.getDrawable()!.getInstanceScale() !== 1) {
      // do custom scaling of the W3D model.
      const scaledTransform = doDrawModule_scaledTransform.set(transformMtx!)
      scaledTransform.Scale(this.getDrawable()!.getInstanceScale())
      transformMtx = scaledTransform
      if (this.m_renderObject) this.m_renderObject.Set_ObjectScale(this.getDrawable()!.getInstanceScale())
    }

    this.goOn()

    this.adjustAnimSpeedToMovementSpeed()

    // set our position in the render object to our position of the drawable
    if (this.m_renderObject) {
      const mtx = doDrawModule_mtx.set(transformMtx!)
      this.adjustTransformMtx(mtx)
      this.m_renderObject.Set_Transform(mtx)
    }

    this.handleClientTurretPositioning()
    this.recalcBonesForClientParticleSystems()

    // it repositions particle systems to stay in sync with animated bones
    if (this.getW3DModelDrawModuleData().m_particlesAttachedToAnimatedBones) this.updateBonesForClientParticleSystems()

    this.handleClientRecoil()
  }

  findTransitionForSig(sig: TransitionSig): ModelConditionInfo | null {
    return this.getW3DModelDrawModuleData().m_transitionMap.get(sig) ?? null
  }

  getCurrentAnimFraction(): number {
    if (
      this.m_curState !== null && isAnyMaintainFrameFlagSet(this.m_curState.m_flags) && this.m_renderObject !== null && this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD
    ) {
      const framenum = ref(0)
      const numFrames = ref(0)

      const hlod = this.m_renderObject as HLodClass
      hlod.Peek_Animation_And_Info(framenum, numFrames, ref(0), ref(0))
      if (framenum.value < 0) return 0
      else if (framenum.value >= numFrames.value) return 1
      else return fround(framenum.value / fround(numFrames.value - 1))
    } else {
      return -1
    }
  }

  adjustAnimation(prevState: ModelConditionInfo | null, prevAnimFraction: number): void {
    const curState = this.m_curState
    if (!curState) return

    // if the current state has m_animations associated, do the right thing
    const numAnims = curState.m_animations.length
    if (numAnims > 0) {
      if (numAnims === 1) {
        this.m_whichAnimInCurState = 0
      } else if (prevState === curState) {
        // select an idle anim different than the currently playing one
        const animToAvoid = this.m_whichAnimInCurState
        while (this.m_whichAnimInCurState === animToAvoid) this.m_whichAnimInCurState = GameClientRandomValue(0, numAnims - 1)
      } else {
        this.m_whichAnimInCurState = GameClientRandomValue(0, numAnims - 1)
      }

      const animInfo = curState.m_animations[this.m_whichAnimInCurState]!

      const animHandle = animInfo.getAnimHandle()
      if (this.m_renderObject && animHandle) {
        let startFrame = 0
        if (curState.m_mode === ANIM_MODE_ONCE_BACKWARDS || curState.m_mode === ANIM_MODE_LOOP_BACKWARDS) startFrame = animHandle.Get_Num_Frames() - 1

        if (testFlagBit(curState.m_flags, RANDOMIZE_START_FRAME)) startFrame = GameClientRandomValue(0, animHandle.Get_Num_Frames() - 1)
        else if (testFlagBit(curState.m_flags, START_FRAME_FIRST)) startFrame = 0
        else if (testFlagBit(curState.m_flags, START_FRAME_LAST)) startFrame = animHandle.Get_Num_Frames() - 1
        // order is important here: MAINTAIN_FRAME_ACROSS_STATES is overridden by the other bits, above.
        else if (
          isAnyMaintainFrameFlagSet(curState.m_flags) && prevState && prevState !== curState && isAnyMaintainFrameFlagSet(prevState.m_flags) &&
          isCommonMaintainFrameFlagSet(curState.m_flags, prevState.m_flags) && prevAnimFraction >= 0
        ) {
          // -1 for the fraction 0, as in the C++
          startFrame = REAL_TO_INT(fround(fround(prevAnimFraction * fround(animHandle.Get_Num_Frames())) - 1))
        }

        this.m_renderObject.Set_Animation_HAnimClass_float_int(animHandle, startFrame, curState.m_mode)

        if (this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD) {
          const factor = GameClientRandomValueReal(curState.m_animMinSpeedFactor, curState.m_animMaxSpeedFactor)
          ;(this.m_renderObject as HLodClass).Set_Animation_Frame_Rate_Multiplier(factor)
        }
      }
    } else {
      this.m_whichAnimInCurState = -1
    }
  }

  setCurAnimDurationInMsec(desiredDurationInMsec: number): boolean {
    if (this.m_renderObject && this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD) {
      const hlod = this.m_renderObject as HLodClass
      const anim = hlod.Peek_Animation()
      if (anim) {
        const naturalDurationInMsec = fround(fround(fround(anim.Get_Num_Frames()) * 1000) / anim.Get_Frame_Rate())
        if (naturalDurationInMsec > 0 && desiredDurationInMsec > 0) {
          const multiplier = fround(naturalDurationInMsec / desiredDurationInMsec)
          hlod.Set_Animation_Frame_Rate_Multiplier(multiplier)
          return true
        }
      }
    }

    return false
  }

  getCurAnimDistanceCovered(): number {
    if (this.m_curState !== null && this.m_whichAnimInCurState >= 0) return this.m_curState.m_animations[this.m_whichAnimInCurState]!.getDistanceCovered()
    return 0
  }

  doHideShowSubObjs(vec: readonly ModelConditionInfo_HideShowSubObjInfo[]): void {
    if (!this.m_renderObject) return

    this.hideShowEach(vec)

    // This is really important as it allows a person to override modelcondition show/hide objects. Used by the A10 strike
    // September 2002 -- now used by the UpgradeSubObject system.
    if (this.m_subObjectVec.length > 0) this.updateSubObjects()
  }

  /** The loop that stands in the C++ both in doHideShowSubObjs and in updateSubObjects. */
  private hideShowEach(vec: readonly ModelConditionInfo_HideShowSubObjInfo[]): void {
    for (const recoils of this.m_weaponRecoilInfoVec) for (const recoil of recoils) recoil.m_flashHiddenIn = null
    const renderObject = this.m_renderObject!
    for (const it of vec) {
      const objIndex = ref(0)
      const subObj = renderObject.Get_Sub_Object_By_Name(it.subObjName, objIndex)
      if (subObj !== null) {
        subObj.Set_Hidden(it.hide)

        const htree = renderObject.Get_HTree()
        if (htree) {
          // get the bone of this subobject so we can hide all other child objects that use this bone
          // as a parent.
          const boneIdx = renderObject.Get_Sub_Object_Bone_Index_int_int(0, objIndex.value)
          doHideShowBoneSubObjs(it.hide, renderObject.Get_Num_Sub_Objects(), boneIdx, renderObject, htree)
        }
      }
    }
  }

  stopClientParticleSystems(): void {
    for (const it of this.m_particleSystemIDs) {
      const sys = G.TheParticleSystemManager!.findParticleSystem(it.id)
      // this can be NULL
      if (sys !== null) sys.destroy_ParticleSystem()
    }
    this.m_particleSystemIDs = []
  }

  // DANGER WARNING READ ME
  //
  // The next four functions must not EVER do ANYTHING which can in any way, shape, or form
  // affect GameLogic in any way; if it does, net desyncs will occur and we
  // will all lose our jobs. This must remain pure-client-only, and ensure
  // that nothing it does can be detected, even in read-only form, by GameLogic!

  handleClientTurretPositioning(): void {
    if (!this.m_curState || !(this.m_curState.m_validStuff & ModelConditionInfo.TURRETS_VALID)) return

    for (let tslot = 0; tslot < MAX_TURRETS; ++tslot) {
      const tur = this.m_curState.m_turrets[tslot]!
      turretAngle.value = 0
      turretPitch.value = 0
      if (tur.m_turretAngleBone || tur.m_turretPitchBone) {
        const obj = this.getDrawable()!.getObject()
        if (obj) {
          const ai = obj.getAIUpdateInterface()
          if (ai) ai.getTurretRotAndPitch(tslot as WhichTurretType, turretAngle, turretPitch)
        }

        // do turret, if any
        if (tur.m_turretAngleBone !== 0) {
          turretXfrm.Make_Identity()
          turretXfrm.Rotate_Z(fround(turretAngle.value + tur.m_turretArtAngle))
          if (this.m_renderObject) {
            this.m_renderObject.Capture_Bone(tur.m_turretAngleBone)
            this.m_renderObject.Control_Bone(tur.m_turretAngleBone, turretXfrm)
          }
        }

        // do turret pitch, if any
        if (tur.m_turretPitchBone !== 0) {
          turretXfrm.Make_Identity()
          turretXfrm.Rotate_Y(-fround(turretPitch.value + tur.m_turretArtPitch))
          if (this.m_renderObject) {
            this.m_renderObject.Capture_Bone(tur.m_turretPitchBone)
            this.m_renderObject.Control_Bone(tur.m_turretPitchBone, turretXfrm)
          }
        }
      }
    }
  }

  /**
   * Note that, strictly speaking this code is WRONG, since it assumes it will get called every frame,
   * but in fact, will only get called every frame that it is visible. In practice, this isn't a big problem, but...
   */
  handleClientRecoil(): void {
    const d = this.getW3DModelDrawModuleData()
    if (!this.m_curState || !(this.m_curState.m_validStuff & ModelConditionInfo.BARRELS_VALID)) return

    // do recoil, if any
    for (let wslot = 0; wslot < WEAPONSLOT_COUNT; ++wslot) {
      if (!this.m_curState.m_hasRecoilBonesOrMuzzleFlashes[wslot]) continue

      const barrels = this.m_curState.m_weaponBarrelInfoVec[wslot]!
      const recoils = this.m_weaponRecoilInfoVec[wslot]!
      // As in handleWeaponFireFX: still empty if the barrels were validated after the state was set. Without this a muzzle flash would stay to be seen.
      while (recoils.length < barrels.length) recoils.push(new W3DModelDraw_WeaponRecoilInfo())
      for (let i = 0; i < barrels.length; ++i) {
        const barrel = barrels[i]!
        const recoil = recoils[i]!
        if (barrel.m_muzzleFlashBone !== 0) {
          const isHidden = recoil.m_state !== RECOIL_START
          if (!isHidden || recoil.m_flashHiddenIn !== this.m_renderObject) {
            barrel.setMuzzleFlashHidden(this.m_renderObject, isHidden)
            recoil.m_flashHiddenIn = isHidden ? this.m_renderObject : null
          }
        }

        const TINY_RECOIL = fround(0.01)
        if (barrel.m_recoilBone !== 0) {
          switch (recoil.m_state) {
            case IDLE:
              // nothing
              break

            case RECOIL_START:
            case RECOIL:
              recoil.m_shift = fround(recoil.m_shift + recoil.m_recoilRate)
              recoil.m_recoilRate = fround(recoil.m_recoilRate * d.m_recoilDamping) // recoil decelerates
              if (recoil.m_shift >= d.m_maxRecoil) {
                recoil.m_shift = d.m_maxRecoil
                recoil.m_state = SETTLE
              } else if (Math.abs(recoil.m_recoilRate) < TINY_RECOIL) {
                recoil.m_state = SETTLE
              }
              break

            case SETTLE:
              recoil.m_shift = fround(recoil.m_shift - d.m_recoilSettle)
              if (recoil.m_shift <= 0) {
                recoil.m_shift = 0
                recoil.m_state = IDLE
              }
              break
          }

          gunXfrm.Make_Identity()
          gunXfrm.Translate_X(-recoil.m_shift)

          if (this.m_renderObject) {
            this.m_renderObject.Capture_Bone(barrel.m_recoilBone)
            this.m_renderObject.Control_Bone(barrel.m_recoilBone, gunXfrm)
          }
        } else {
          recoil.m_state = IDLE
        }
      }
    }
  }

  recalcBonesForClientParticleSystems(): void {
    if (this.m_needRecalcBoneParticleSystems) {
      const drawable = this.getDrawable()
      if (drawable !== null) {
        if (this.m_curState !== null && drawable.testDrawableStatus(DrawableStatus.DRAWABLE_STATUS_NO_STATE_PARTICLES) === false) {
          for (const it of this.m_curState.m_particleSysBones) {
            const sys = G.TheParticleSystemManager!.createParticleSystem(it.particleSystemTemplate)
            if (sys !== null) {
              const pos = new Coord3D()
              let rotation = 0

              const boneIndex = this.m_renderObject ? this.m_renderObject.Get_Bone_Index(it.boneName) : 0
              if (boneIndex !== 0) {
                const renderObject = this.m_renderObject!
                // ugh... kill the mtx so we get it in modelspace, not world space
                const originalTransform = renderObject.Get_Transform().clone() // save the transform
                const tmp = new Matrix3D(true)
                tmp.Scale(drawable.getScale())
                renderObject.Set_Transform(tmp) // set to identity transform

                const bone = renderObject.Get_Bone_Transform_int(boneIndex)
                pos.x = bone.Get_X_Translation()
                pos.y = bone.Get_Y_Translation()
                pos.z = bone.Get_Z_Translation()
                rotation = bone.Get_Z_Rotation()

                renderObject.Set_Transform(originalTransform) // restore it
              }

              // got the bone position...
              sys.setPosition(pos)

              // and the direction, so that the system is oriented like the bone is
              sys.rotateLocalTransformZ(rotation)

              // Attatch it to the object...
              sys.attachToDrawable(drawable)

              // important: mark it as do-not-save, since we'll just re-create it when we reload.
              sys.setSaveable(false)

              if (drawable.isDrawableEffectivelyHidden() || this.m_fullyObscuredByShroud) sys.stop() // don't start the systems for drawables that are hidden.

              // store the particle system id so we can kill it later.
              this.m_particleSystemIDs.push(new W3DModelDraw_ParticleSysTrackerType(sys.getSystemID(), boneIndex))
            }
          }
        }
      }
      this.m_needRecalcBoneParticleSystems = false
    }
  }

  /** this will reposition particle systems on the fly ML */
  updateBonesForClientParticleSystems(): boolean {
    if (this.getDrawable() !== null && this.m_curState !== null && this.m_renderObject !== null) {
      for (const it of this.m_particleSystemIDs) {
        const sys = G.TheParticleSystemManager!.findParticleSystem(it.id)
        const boneIndex = it.boneIndex
        if (sys !== null && boneIndex !== 0) {
          boneTransform.set(this.m_renderObject.Get_Bone_Transform_int(boneIndex)) // just a little worried about state changes

          particlePos.x = boneTransform.Get_X_Translation()
          particlePos.y = boneTransform.Get_Y_Translation()
          particlePos.z = boneTransform.Get_Z_Translation()

          sys.setPosition(particlePos)

          const orientation = boneTransform.Get_Z_Rotation()
          sys.rotateLocalTransformZ(orientation)

          sys.setLocalTransform(boneTransform)
          sys.setSkipParentXfrm(true)
        }
      }
    }

    return true
  }

  override setTerrainDecal(type: TerrainDecalType): void {
    if (this.m_terrainDecal) this.m_terrainDecal.release()

    this.m_terrainDecal = null

    // turning off decals on this object. (or bad value.)
    if (type === TerrainDecalType.TERRAIN_DECAL_NONE || type >= TerrainDecalType.TERRAIN_DECAL_MAX) return

    const tmplate = this.getDrawable()!.getTemplate()!

    // create a new terrain decal
    const decalInfo = new Shadow_ShadowTypeInfo()
    decalInfo.m_type = ShadowType.SHADOW_ALPHA_DECAL

    if (type === TerrainDecalType.TERRAIN_DECAL_SHADOW_TEXTURE) decalInfo.m_ShadowName = tmplate.getShadowTextureName()
    else decalInfo.m_ShadowName = TerrainDecalTextureName[type]!
    decalInfo.m_sizeX = tmplate.getShadowSizeX()
    decalInfo.m_sizeY = tmplate.getShadowSizeY()
    decalInfo.m_offsetX = tmplate.getShadowOffsetX()
    decalInfo.m_offsetY = tmplate.getShadowOffsetY()
    if (G.TheProjectedShadowManager) this.m_terrainDecal = G.TheProjectedShadowManager.addDecal(this.m_renderObject, decalInfo)
    if (this.m_terrainDecal) {
      this.m_terrainDecal.enableShadowInvisible(this.m_fullyObscuredByShroud)
      this.m_terrainDecal.enableShadowRender(this.m_shadowEnabled)
    }
  }

  override setTerrainDecalSize(x: number, y: number): void {
    if (this.m_terrainDecal) this.m_terrainDecal.setSize(x, y)
  }

  override setTerrainDecalOpacity(o: number): void {
    if (this.m_terrainDecal) this.m_terrainDecal.setOpacity(REAL_TO_INT(fround(255 * o)))
  }

  nukeCurrentRender(xform: Matrix3D | null): void {
    // this needs to be "dirtied" so that the new pausing of the animation will be triggered.
    this.m_pauseAnimation = false

    // changing geometry, so we need to remove shadow if present
    if (this.m_shadow) this.m_shadow.release()
    this.m_shadow = null

    if (this.m_terrainDecal) this.m_terrainDecal.release()
    this.m_terrainDecal = null

    // remove existing render object from the scene
    if (this.m_renderObject) {
      // save the transform for the new model
      if (xform) xform.set(this.m_renderObject.Get_Transform())
      if (W3DDisplay.m_3DScene !== null) W3DDisplay.m_3DScene.Remove_Render_Object(this.m_renderObject)
      this.m_renderObject.Leader = null
      this.m_renderObject = null
    } else {
      if (xform) xform.set(this.getDrawable()!.getTransformMatrix())
    }
  }

  /** Hides all subobjects which are headlights.  Used to disable lights on models during the day. */
  hideAllHeadlights(hide: boolean): void {
    const { m_renderObject } = this
    if (!m_renderObject) return
    // Each change of state comes here, and the names of the parts stay.
    const count = m_renderObject.Get_Num_Sub_Objects()
    if (this.m_headlightsOf !== m_renderObject || this.m_headlightsCount !== count) {
      this.m_headlightsOf = m_renderObject
      this.m_headlightsCount = count
      this.m_headlights = []
      for (let subObj = 0; subObj < count; subObj++) {
        const test = m_renderObject.Get_Sub_Object(subObj)!
        if (test.Get_Name().includes('HEADLIGHT')) this.m_headlights.push(test)
      }
    }
    for (const headlight of this.m_headlights) headlight.Set_Hidden(hide)
  }

  static hideAllMuzzleFlashes(state: ModelConditionInfo | null, renderObject: RenderObjClass | null): void {
    if (!state || !renderObject) return

    if (!(state.m_validStuff & ModelConditionInfo.BARRELS_VALID)) return

    for (let wslot = 0; wslot < WEAPONSLOT_COUNT; ++wslot) {
      if (!state.m_hasRecoilBonesOrMuzzleFlashes[wslot]) continue

      for (const it of state.m_weaponBarrelInfoVec[wslot]!) if (it.m_muzzleFlashBone !== 0) it.setMuzzleFlashHidden(renderObject, true)
    }
  }

  /**
   * Change the model for this drawable. If color is non-zero, it will also apply team color to the model.
   * `inConstructor`: there the C++ calls this class's own onRenderObjRecreated, which is empty, and not the heir's.
   */
  setModelState(newState: ModelConditionInfo, inConstructor = false): void {
    let nextState: ModelConditionInfo | null = null
    if (this.m_curState !== null) {
      // if the requested state is the current state (and nothing is pending),
      // or if the requested state is pending, just punt.
      //
      // note that if the requested state matches the current state AND
      // we also have a pending state, then we nuke both of 'em. This sounds
      // weird, but is deliberate: nextState and newState will always be "real" states (or null),
      // leaving us these possibilities:
      //
      // -- curState is a transition state
      //		--in this case, new state should take precedence (unless there's a wait-to-finish marking,
      //		which would be handled by the else clause)
      //
      // -- curState is a real state, nextState is a real state with a wait-to-finish clause
      //		-- if curState == newState, presume that we should restart curState, thus punting thepending nextState
      //		-- if curState != newState, presume we should switch to it, thus punting curState and nextState
      //
      // -- curState is a real state, nextState is a real state without a wait-to-finish clause
      //		-- should be impossible!

      if ((this.m_curState === newState && this.m_nextState === null) || this.m_nextState === newState) {
        // I don't think he'll be interested...
        // he's already got one, you see
        return
      }
      newState.settle()
      // check for allow-to-finish implicit transitions
      if (
        newState !== this.m_curState && newState.m_allowToFinishKey !== NameKeyType.NAMEKEY_INVALID && newState.m_allowToFinishKey === this.m_curState.m_transitionKey &&
        this.m_renderObject && !isAnimationComplete(this.m_renderObject)
      ) {
        this.m_nextState = newState
        this.m_nextStateAnimLoopDuration = NO_NEXT_DURATION
        return
      }
      // check for a normal->normal state transition
      else if (newState !== this.m_curState && this.m_curState.m_transitionKey !== NameKeyType.NAMEKEY_INVALID && newState.m_transitionKey !== NameKeyType.NAMEKEY_INVALID) {
        const sig = buildTransitionSig(this.m_curState.m_transitionKey, newState.m_transitionKey)
        const transState = this.findTransitionForSig(sig)
        if (transState !== null) {
          nextState = newState
          newState = transState
        }
      }
    }

    // Not in the C++, which looks at a state in a step of the logic or not at all: of a thing that was made elsewhere, or that shows a state which is not for this hour and weather, nobody knew the barrels and turrets then. So the fire stayed at
    // the muzzle of the living and the dead, and a gun neither turned nor flashed.
    const draw = this.getDrawable()!
    newState.validateLater(draw.getScale(), this.getW3DModelDrawModuleData().m_extraPublicBones)
    newState.settle()

    // get this here, before we change anything... we'll need it to pass to adjustAnimation (srj)
    const prevAnimFraction = this.getCurrentAnimFraction()

    //
    // Set up any particle effects for the new model.  Also stop the old ones, note that we
    // will never allow the placement of new ones if the status bit is set that tells us
    // we should not automatically create particle systems for the model condition states
    //
    if (draw.testDrawableStatus(DrawableStatus.DRAWABLE_STATUS_NO_STATE_PARTICLES) === false) this.m_needRecalcBoneParticleSystems = true

    // always stop particle systems now
    this.stopClientParticleSystems()

    // and always hide muzzle flashes, in case modelstate and model have crossed at the same time
    W3DModelDraw.hideAllMuzzleFlashes(newState, this.m_renderObject)

    // note that different states might use the same model; for these, don't go thru the
    // expense of creating a new render-object. (exception: if color is changing, or subobjs are changing,
    // or a few other things...)
    if (this.m_curState === null || newState.m_modelName !== this.m_curState.m_modelName || turretNamesDiffer(newState, this.m_curState)) {
      const transform = new Matrix3D()
      this.nukeCurrentRender(transform)

      // create a new render object and set into drawable
      if (newState.m_modelName === '') this.m_renderObject = null
      else this.m_renderObject = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(newState.m_modelName, draw.getScale(), this.m_hexColor)

      newState.validateStuff(this.m_renderObject, draw.getScale(), this.getW3DModelDrawModuleData().m_extraPublicBones)
      this.rebuildWeaponRecoilInfo(newState)
      this.doHideShowSubObjs(newState.m_hideShowVec)

      const tmplate = draw.getTemplate()!

      // set up tracks, if not already set.
      if (
        this.m_renderObject && G.TheWritableGlobalData!.m_makeTrackMarks && !this.m_trackRenderObject && G.TheTerrainTracksRenderObjClassSystem !== null &&
        this.getW3DModelDrawModuleData().m_trackFile !== ''
      ) {
        this.m_trackRenderObject = G.TheTerrainTracksRenderObjClassSystem.bindTrack(this.m_renderObject, MAP_XY_FACTOR, this.getW3DModelDrawModuleData().m_trackFile)
        if (this.m_trackRenderObject) {
          this.m_trackRenderObject.setOwnerDrawable(draw)
          draw.m_leavesTracks = true
        }
      }
      // The crate has room for the tracks of everybody.
      if (Crate.tracks && this.m_renderObject && G.TheWritableGlobalData!.m_makeTrackMarks) this.m_pressesTracks = this.getW3DModelDrawModuleData().m_trackFile !== ''
      if (this.m_pressesTracks) draw.m_leavesTracks = true

      // set up shadows
      if (this.m_renderObject && G.TheW3DShadowManager && tmplate.getShadowType() !== ShadowType.SHADOW_NONE) {
        this.m_shadow = G.TheW3DShadowManager.addShadow(this.m_renderObject, shadowInfoFromTemplate(tmplate), draw)
        if (this.m_shadow) {
          this.m_shadow.enableShadowInvisible(this.m_fullyObscuredByShroud)
          this.m_shadow.enableShadowRender(this.m_shadowEnabled)
          draw.m_hasShadows = null
        }
      }

      if (this.m_renderObject) {
        // set collision type for render object.  Used by WW3D2 collision code.
        if (tmplate.isKindOf(KindOfType.KINDOF_SELECTABLE)) this.m_renderObject.Set_Collision_Type(PickType.PICK_TYPE_SELECTABLE)

        if (tmplate.isKindOf(KindOfType.KINDOF_SHRUBBERY)) this.m_renderObject.Set_Collision_Type(PickType.PICK_TYPE_SHRUBBERY)
        if (tmplate.isKindOf(KindOfType.KINDOF_MINE)) this.m_renderObject.Set_Collision_Type(PickType.PICK_TYPE_MINES)
        if (tmplate.isKindOf(KindOfType.KINDOF_FORCEATTACKABLE)) this.m_renderObject.Set_Collision_Type(PickType.PICK_TYPE_FORCEATTACKABLE)
        if (tmplate.isKindOf(KindOfType.KINDOF_CLICK_THROUGH)) this.m_renderObject.Set_Collision_Type(0)

        const obj = draw.getObject()
        if (obj) {
          // for non bridge objects we adjust some collision types
          if (obj.isKindOf(KindOfType.KINDOF_BRIDGE) === false && obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) === false) {
            // A dead building, -- don't allow the user to click on rubble! Treat it as a location instead.
            if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE) && draw.getModelConditionFlags().test(ModelConditionFlagType.MODELCONDITION_RUBBLE)) this.m_renderObject.Set_Collision_Type(0)
            // A dead object, -- don't allow the user to click on rubble/hulks! Treat it as a location instead.
            else if (obj.isEffectivelyDead()) this.m_renderObject.Set_Collision_Type(0)
          }
        }

        this.m_renderObject.Leader = draw
        draw.forgetReach()
        // add render object to our scene
        if (W3DDisplay.m_3DScene !== null) W3DDisplay.m_3DScene.Add_Render_Object(this.m_renderObject)

        // tie in our drawable as the user data pointer in the render object
        this.m_renderObject.Set_User_Data(draw.getDrawableInfo())

        this.setTerrainDecal(draw.getTerrainDecalType())

        // We created a new render object so we need to preserve the visibility state
        // of the previous render object.
        if (draw.isDrawableEffectivelyHidden()) {
          this.m_renderObject.Set_Hidden(true)
          if (this.m_shadow) this.m_shadow.enableShadowRender(false)
          this.m_shadowEnabled = false
          draw.m_hasShadows = null
        }

        //
        // set the transform for the new model to that we saved before, we do this so that the
        // model transition is smooth and will immediately appear at the same orientation and location
        // as the previous one
        //
        this.m_renderObject.Set_Transform(transform)
        if (!inConstructor) this.onRenderObjRecreated()
      }
    } else {
      newState.validateStuff(this.m_renderObject, draw.getScale(), this.getW3DModelDrawModuleData().m_extraPublicBones)
      this.rebuildWeaponRecoilInfo(newState)

      this.doHideShowSubObjs(newState.m_hideShowVec)
    }
    this.hideAllHeadlights(this.m_hideHeadlights)

    const prevState = this.m_curState // save, to pass to adjustAnimation (could be null)
    this.m_curState = newState
    this.m_nextState = nextState
    this.m_nextStateAnimLoopDuration = NO_NEXT_DURATION
    this.adjustAnimation(prevState, prevAnimFraction)
  }

  replaceModelConditionState(c: ModelConditionFlags): void {
    this.m_hideHeadlights = c.test(ModelConditionFlagType.MODELCONDITION_NIGHT) ? false : true

    const info = this.findBestInfo(c)
    if (info) this.setModelState(info)

    this.hideAllHeadlights(this.m_hideHeadlights)
  }

  /** Change the selectability of the model. */
  setSelectable(selectable: boolean): void {
    // set collision type for render object.  Used by WW3D2 collision code.
    if (this.m_renderObject) {
      let current = this.m_renderObject.Get_Collision_Type()
      if (selectable) current |= PickType.PICK_TYPE_SELECTABLE
      else current &= ~PickType.PICK_TYPE_SELECTABLE
      this.m_renderObject.Set_Collision_Type(current)
    }
  }

  replaceIndicatorColor(color: number): void {
    if (!this.getW3DModelDrawModuleData().m_okToChangeModelColor) return

    if (this.getRenderObject()) {
      const newColor = color === 0 ? 0 : color | 0xff000000
      if (newColor !== this.m_hexColor) {
        this.m_hexColor = newColor

        this.m_renderObject!.Validate_Transform() // In a large battle it can lag behind, and without a state it cannot follow.

        // set these to NULL to force a regen of everything in setModelState.
        const tmp = this.m_curState!
        this.m_curState = null
        this.m_nextState = null
        this.m_nextStateAnimLoopDuration = NO_NEXT_DURATION
        this.setModelState(tmp)
      }
    }
  }

  private m_inOwnColor: RenderObjClass | null = null
  /** Not in the C++: the crate that draws puts the color of a player in. Before the engine draws it for once, as it does with what the camera is tied to, it gets a model that has it. */
  inOwnColor(): void {
    const color = this.m_hexColor, manager = W3DDisplay.m_assetManager!
    if (!Crate.rows || !this.m_renderObject || this.m_inOwnColor === this.m_renderObject || (color & 0xffffff) === 0) return
    manager.m_isForEngine = true
    this.replaceIndicatorColor(0)
    this.replaceIndicatorColor(color)
    manager.m_isForEngine = false
    this.m_inOwnColor = this.m_renderObject
  }

  // this method must ONLY be called from the client, NEVER From the logic, not even indirectly.
  clientOnly_getRenderObjInfo(pos: Coord3D | null, boundingSphereRadius: Ref<number> | null, transform: Matrix3D | null): boolean {
    if (!this.m_renderObject) return false

    const objPos = this.m_renderObject.Get_Position() // get position of object
    pos!.x = objPos.X
    pos!.y = objPos.Y
    pos!.z = objPos.Z

    transform!.set(this.m_renderObject.Get_Transform())
    boundingSphereRadius!.value = this.m_renderObject.Get_Bounding_Sphere().Radius

    return true
  }

  getProjectileLaunchOffset(
    condition: ModelConditionFlags, wslot: WeaponSlotType, specificBarrelToUse: number, launchPos: Matrix3D | null, tur: WhichTurretType, turretRotPos: Coord3D | null,
    turretPitchPos: Coord3D | null = null,
  ): boolean {
    // Note, this recalcs the state every time, rather than using m_curState,
    // because m_curState could be a transition state, and we really need
    // to get the pristine bone(s) for the state that logic believes to be current,
    // not the one the client might currently be using...
    const stateToUse = this.findBestInfo(condition)
    if (!stateToUse) return false

    const d = this.getW3DModelDrawModuleData()
    stateToUse.validateStuff(null, this.getDrawable()!.getScale(), d.m_extraPublicBones)

    const wbvec = stateToUse.m_weaponBarrelInfoVec[wslot]!
    if (wbvec.length === 0) {
      // Can't find the launch pos, but they might still want the other info they asked for
      launchPos = null
    } else {
      if (specificBarrelToUse < 0 || specificBarrelToUse >= wbvec.length) specificBarrelToUse = 0

      if (launchPos) {
        launchPos.set(wbvec[specificBarrelToUse]!.m_projectileOffsetMtx)

        if (tur !== WhichTurretType.TURRET_INVALID) {
          launchPos.Pre_Rotate_Z(stateToUse.m_turrets[tur]!.m_turretArtAngle)
          launchPos.Pre_Rotate_Y(-stateToUse.m_turrets[tur]!.m_turretArtPitch)
        }
      }
    }

    if (turretRotPos) turretRotPos.zero()
    if (turretPitchPos) turretPitchPos.zero()

    if (tur !== WhichTurretType.TURRET_INVALID) {
      const offset = d.getAttachToDrawableBoneOffset(this.getDrawable())
      const turInfo = stateToUse.m_turrets[tur]!
      if (turretRotPos) {
        if (turInfo.m_turretAngleNameKey !== NameKeyType.NAMEKEY_INVALID) stateToUse.findPristineBonePos(turInfo.m_turretAngleNameKey, turretRotPos)
        if (offset) {
          turretRotPos.x = fround(turretRotPos.x + offset.X)
          turretRotPos.y = fround(turretRotPos.y + offset.Y)
          turretRotPos.z = fround(turretRotPos.z + offset.Z)
        }
      }
      if (turretPitchPos) {
        if (turInfo.m_turretPitchNameKey !== NameKeyType.NAMEKEY_INVALID) stateToUse.findPristineBonePos(turInfo.m_turretPitchNameKey, turretPitchPos)
        if (offset) {
          turretPitchPos.x = fround(turretPitchPos.x + offset.X)
          turretPitchPos.y = fround(turretPitchPos.y + offset.Y)
          turretPitchPos.z = fround(turretPitchPos.z + offset.Z)
        }
      }
    }
    return launchPos !== null // return if LaunchPos is valid or not
  }

  getPristineBonePositionsForConditionState(
    condition: ModelConditionFlags, boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number,
  ): number {
    // Note, this recalcs the state every time: see getProjectileLaunchOffset.
    const stateToUse = this.findBestInfo(condition)
    if (!stateToUse) return 0

    // we must call this every time we set m_nextState, to ensure cached bones are happy
    stateToUse.validateStuff(
      // if the state is the current state, pass in the current render object
      // so that we don't have to re-create it!
      stateToUse === this.m_curState ? this.m_renderObject : null,
      this.getDrawable()!.getScale(),
      this.getW3DModelDrawModuleData().m_extraPublicBones)

    if (maxBones > MAX_BONE_GET) maxBones = MAX_BONE_GET

    const bones = stateToUse.findPristineBonesNamed(boneNamePrefix!, startIndex, maxBones)
    const posCount = Math.min(bones.length, maxBones)
    if (transforms) {
      for (let i = 0; i < posCount; ++i) transforms[i]!.set(bones[i]!)
      // Behind the last bone stands the object's own.
      if (posCount < maxBones && startIndex + posCount <= (startIndex === 0 ? 0 : 99)) {
        const obj = this.getDrawable()!.getObject()
        if (obj) transforms[posCount]!.set(obj.getTransformMatrix())
        else transforms[posCount]!.Make_Identity()
      }
    }
    if (positions) copyPositions(bones, positions, posCount)

    return posCount
  }

  // (gth) C&C3 Added this accessor for a bone transform in the render object
  // this method must ONLY be called from the client, NEVER From the logic, not even indirectly.
  clientOnly_getRenderObjBoneTransform(boneName: string, set_tm: Matrix3D | null): boolean {
    this.bringModel()
    if (!this.m_renderObject) return false

    const idx = this.m_renderObject.Get_Bone_Index(boneName)
    if (idx === 0) {
      set_tm!.Make_Identity()
      return false
    } else {
      set_tm!.set(this.m_renderObject.Get_Bone_Transform_int(idx))
      return true
    }
  }

  getCurrentWorldspaceClientBonePositions(boneName: string | null, transform: Matrix3D): boolean {
    this.bringModel()
    if (!this.m_renderObject) return false

    const boneIndex = this.m_renderObject.Get_Bone_Index(boneName!)
    if (boneIndex === 0) return false

    transform.set(this.m_renderObject.Get_Bone_Transform_int(boneIndex))
    return true
  }

  getCurrentBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number {
    if (maxBones > MAX_BONE_GET) maxBones = MAX_BONE_GET

    if (transforms === null) transforms = tmpMtx

    if (!this.m_renderObject) return 0

    // ugh... kill the mtx so we get it in modelspace, not world space
    const inverse = new Matrix3D()
    this.m_renderObject.Get_Transform().Get_Orthogonal_Inverse(inverse)
    inverse.Scale(this.getDrawable()!.getScale())

    let posCount = 0
    const endIndex = startIndex === 0 ? 0 : 99
    for (let i = startIndex; i <= endIndex; ++i) {
      const boneIndex = this.m_renderObject.Get_Bone_Index(i === 0 ? boneNamePrefix! : numbered(boneNamePrefix!, i))
      if (boneIndex === 0) break

      transforms[posCount]!.set(this.m_renderObject.Get_Bone_Transform_int(boneIndex))
      transforms[posCount]!.preMul(inverse)

      ++posCount
      if (posCount >= maxBones) break
    }

    if (positions) copyPositions(transforms, positions, posCount)

    return posCount
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    this.followPlace()
    this.leaveTracks()
  }
  override getSceneObject(): RenderObjClass | null { return this.m_renderObject }
  override restShadows(shadow: boolean, mark: boolean): void {
    this.m_shadow?.rest(shadow)
    this.m_terrainDecal?.rest(mark)
  }
  override placesAtDraw(): boolean { return true }
  override canLag(): boolean { return this.getW3DModelDrawModuleData().m_attachToDrawableBone === '' }
  /** set the position of our render object */
  override followPlace(): void {
    if (!this.m_renderObject) return
    const mtx = reactToTransformChange_mtx.set(this.getDrawable()!.getTransformMatrix())
    this.adjustTransformMtx(mtx)
    this.m_renderObject.Set_Transform(mtx)
  }
  override leaveTracks(): void {
    if (!this.m_trackRenderObject && !this.m_pressesTracks) return
    const obj = this.getDrawable()!.getObject()
    const pos = this.getDrawable()!.getPosition()

    if (this.m_fullyObscuredByShroud || obj!.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) === true) {
      this.m_trackRenderObject?.addCapEdgeToTrack(pos.x, pos.y)
      Crate.tracks?.lift(this)
    } else {
      const isAbove = obj !== null && obj.isSignificantlyAboveTerrain()
      if (isAbove) this.m_trackRenderObject?.setAirborne()
      this.m_trackRenderObject?.addEdgeToTrack(pos.x, pos.y)
      if (isAbove) Crate.tracks?.lift(this)
      else if (this.m_pressesTracks && G.TheWritableGlobalData!.m_makeTrackMarks) Crate.tracks?.leave(this, this.getW3DModelDrawModuleData().m_trackFile)
    }
  }

  findBestInfo(c: ModelConditionFlags): ModelConditionInfo | null {
    return this.getW3DModelDrawModuleData().findBestInfo(c)
  }

  getBarrelCount(wslot: WeaponSlotType): number {
    return this.m_curState && this.m_curState.m_validStuff & ModelConditionInfo.BARRELS_VALID ? this.m_curState.m_weaponBarrelInfoVec[wslot]!.length : 0
  }

  handleWeaponFireFX(wslot: WeaponSlotType, specificBarrelToUse: number, fxl: FXList | null, weaponSpeed: number, victimPos: Coord3D | null, damageRadius: number): boolean {
    this.bringModel()
    this.m_shots++
    if (!this.m_curState || !(this.m_curState.m_validStuff & ModelConditionInfo.BARRELS_VALID)) return false

    const wbvec = this.m_curState.m_weaponBarrelInfoVec[wslot]!
    // don't do this... some other module of our drawable may have handled it.
    // just return false and let the caller sort it out.
    if (wbvec.length === 0) return false

    let handled = false

    if (specificBarrelToUse < 0 || specificBarrelToUse >= wbvec.length) specificBarrelToUse = 0

    const info = wbvec[specificBarrelToUse]!

    if (fxl) {
      if (info.m_fxBone && this.m_renderObject) {
        const logicObject = this.getDrawable()!.getObject()
        if (!this.m_renderObject.Is_Hidden() || logicObject === null) {
          // I can ask the drawable's bone position if I am not hidden (if I have no object I have no choice)
          const mtx = this.m_renderObject.Get_Bone_Transform_int(info.m_fxBone).clone()
          const pos = new Coord3D(mtx.Get_X_Translation(), mtx.Get_Y_Translation(), mtx.Get_Z_Translation())
          FXList.doFXPos(fxl, pos, mtx, weaponSpeed, victimPos, damageRadius)
        } else {
          // Else, I should just use my logic position for the effect placement.
          // Things in transports regularly fire from inside (hidden), so this is not weird.
          const mtx = logicObject.getTransformMatrix()
          const pos = logicObject.getPosition().clone()
          FXList.doFXPos(fxl, pos, mtx, weaponSpeed, victimPos, damageRadius)
        }

        handled = true
      }
    }

    if (info.m_recoilBone || info.m_muzzleFlashBone) {
      // The recoil list is sized when the model state is set. If that happened before the shared barrel info of the state was validated, it is still empty here.
      for (let s = 0; s < WEAPONSLOT_COUNT; ++s) {
        const rvec = this.m_weaponRecoilInfoVec[s]!
        while (rvec.length < this.m_curState.m_weaponBarrelInfoVec[s]!.length) rvec.push(new W3DModelDraw_WeaponRecoilInfo())
      }
      const recoil = this.m_weaponRecoilInfoVec[wslot]![specificBarrelToUse]!
      recoil.m_state = RECOIL_START
      recoil.m_flashHiddenIn = null
      recoil.m_recoilRate = this.getW3DModelDrawModuleData().m_initialRecoil
      if (info.m_muzzleFlashBone !== 0) info.setMuzzleFlashHidden(this.m_renderObject, false)
    }

    return handled
  }

  /**
   * This call says, "I want the current animation (if any) to take n frames to complete a single cycle".
   * If it's a looping anim, each loop will take n frames. someday, we may want to add the option to insert
   * "pad" frames at the start and/or end, but for now, we always just "stretch" the animation to fit.
   * Note that you must call this AFTER setting the condition codes.
   */
  setAnimationLoopDuration(numFrames: number): void {
    this.m_nextStateAnimLoopDuration = NO_NEXT_DURATION
    const desiredDurationInMsec = Math.ceil(fround(fround(numFrames) * MSEC_PER_LOGICFRAME_REAL))
    this.setCurAnimDurationInMsec(desiredDurationInMsec)
  }

  /**
   * similar to the above, but assumes that the current state is a "ONCE",
   * and is smart about transition states... if there is a transition state
   * "inbetween", it is included in the completion time.
   */
  setAnimationCompletionTime(numFrames: number): void {
    if (
      this.m_curState !== null && this.m_curState.m_transitionSig !== NO_TRANSITION && this.m_curState.m_animations.length > 0 &&
      this.m_nextState !== null && this.m_nextState.m_transitionSig === NO_TRANSITION && this.m_nextState.m_animations.length > 0
    ) {
      // we have a transition; split up the time suitably.
      // note that this is just a guess, and assumes that the states
      // have only one anim each (or, if multiple, that they are
      // all pretty close in natural duration)
      const t1 = this.m_curState.m_animations[0]!.getNaturalDurationInMsec()
      const t2 = this.m_nextState.m_animations[0]!.getNaturalDurationInMsec()
      const transTime = REAL_TO_INT_FLOOR(fround(fround(fround(numFrames) * t1) / fround(t1 + t2))) >>> 0
      this.setAnimationLoopDuration(transTime)
      this.m_nextStateAnimLoopDuration = (numFrames - transTime) >>> 0
    } else {
      this.setAnimationLoopDuration(numFrames)
    }
  }

  /** Manually set a drawable's current animation to specific frame. */
  setAnimationFrame(frame: number): void {
    if (this.m_renderObject && this.m_whichAnimInCurState >= 0) {
      const animInfo = this.m_curState!.m_animations[this.m_whichAnimInCurState]!
      const animHandle = animInfo.getAnimHandle()
      this.m_renderObject.Set_Animation_HAnimClass_float_int(animHandle, frame)
    }
  }

  /** This call is used to pause or resume an animation. */
  setPauseAnimation(pauseAnim: boolean): void {
    if (this.m_pauseAnimation === pauseAnim) return

    this.m_pauseAnimation = pauseAnim

    if (this.m_renderObject && this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD) {
      const framenum = ref(0)
      const mode = ref(0)

      const hlod = this.m_renderObject as HLodClass
      const anim = hlod.Peek_Animation_And_Info(framenum, ref(0), mode, ref(0))
      if (anim) {
        if (this.m_pauseAnimation) {
          this.m_animationMode = mode.value
          hlod.Set_Animation_HAnimClass_float_int(anim, framenum.value, ANIM_MODE_MANUAL)
        } else {
          hlod.Set_Animation_HAnimClass_float_int(anim, framenum.value, this.m_animationMode)
        }
      }
    }
  }

  rebuildWeaponRecoilInfo(state: ModelConditionInfo): void {
    for (let wslot = 0; wslot < WEAPONSLOT_COUNT; ++wslot) {
      const recoils = this.m_weaponRecoilInfoVec[wslot]!
      const ncount = state.m_weaponBarrelInfoVec[wslot]!.length
      if (recoils.length > ncount) recoils.length = ncount
      while (recoils.length < ncount) recoils.push(new W3DModelDraw_WeaponRecoilInfo())

      for (const it of recoils) it.clear()
    }
  }

  /** Preload any assets for the time of day requested */
  override preloadAssets(timeOfDay: TimeOfDay): void {
    const modData = this.getW3DModelDrawModuleData()

    if (modData) modData.preloadAssets(timeOfDay, this.getDrawable()!.getScale())
  }

  override isVisible(): boolean {
    return this.m_renderObject !== null && !!this.m_renderObject.Is_Really_Visible()
  }

  /** This will do the show/hide work if ProjectileBoneFeedbackEnabled is set. */
  updateProjectileClipStatus(shotsRemaining: number, maxShots: number, slot: WeaponSlotType): void {
    if ((this.getW3DModelDrawModuleData().m_projectileBoneFeedbackEnabledSlots & (1 << slot)) === 0) return // Only if specified.

    this.doHideShowProjectileObjects(shotsRemaining, maxShots, slot) // Means effectively, show m of n.
  }

  /** This will do visual feedback on Supplies carried */
  updateDrawModuleSupplyStatus(maxSupply: number, currentSupply: number): void {
    // This level only cares if you have anything or not
    if (currentSupply > 0) this.getDrawable()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_CARRYING)
    else this.getDrawable()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_CARRYING)
  }

  /** Means effectively, show m of n. */
  doHideShowProjectileObjects(showCount: number, maxCount: number, slot: WeaponSlotType): void {
    // Loop through the projectile bones, and start hiding off the front.  That is, 8,9 means to hide the first only.
    if (maxCount < showCount) return
    const hideCount = (maxCount - showCount) | 0

    const showHideVector: ModelConditionInfo_HideShowSubObjInfo[] = []
    if (this.m_curState!.m_weaponProjectileHideShowName[slot] === '') {
      for (let projectileIndex = 0; projectileIndex < maxCount; projectileIndex++) {
        const subObjName = numbered(this.m_curState!.m_weaponProjectileLaunchBoneName[slot]!, projectileIndex + 1)
        showHideVector.push(new ModelConditionInfo_HideShowSubObjInfo(subObjName, projectileIndex + 1 <= hideCount))
      }
    } else {
      showHideVector.push(new ModelConditionInfo_HideShowSubObjInfo(this.m_curState!.m_weaponProjectileHideShowName[slot], 0 < hideCount))
    }

    // Rather than duplicate recursive utility stuff, I will build a vector like those used by the main ShowHide setting
    this.doHideShowSubObjs(showHideVector)
  }

  updateSubObjects(): void {
    if (!this.m_renderObject) return

    this.hideShowEach(this.m_subObjectVec)
  }

  /**
   * Version Info:
   * 1: Initial version
   * 2: Added animation frame (CBD)
   */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // weapon recoil info vectors
    const weaponRecoilInfo = new W3DModelDraw_WeaponRecoilInfo()
    const xferRecoil = (): void => {
      xfer!.xferUser_Ref(refTo(weaponRecoilInfo, 'm_state'), XferType.Enum)
      xfer!.xferReal(refTo(weaponRecoilInfo, 'm_shift'))
      xfer!.xferReal(refTo(weaponRecoilInfo, 'm_recoilRate'))
    }
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      // count of data here
      const recoilInfoCount = ref(this.m_weaponRecoilInfoVec[i]!.length & 0xff)
      xfer!.xferUnsignedByte(recoilInfoCount)
      if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
        for (const it of this.m_weaponRecoilInfoVec[i]!) {
          Object.assign(weaponRecoilInfo, it)
          xferRecoil()
        }
      } else {
        // clear this list before loading
        this.m_weaponRecoilInfoVec[i] = []

        // read each data item
        for (let j = 0; j < recoilInfoCount.value; ++j) {
          xferRecoil()

          // stuff it in the vector
          this.m_weaponRecoilInfoVec[i]!.push(Object.assign(new W3DModelDraw_WeaponRecoilInfo(), weaponRecoilInfo))
        }
      }
    }

    // sub object vector
    const subObjectCount = ref(this.m_subObjectVec.length & 0xff)
    xfer!.xferUnsignedByte(subObjectCount)
    const hideShowSubObjInfo = new ModelConditionInfo_HideShowSubObjInfo()
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_subObjectVec) {
        // sub object name
        hideShowSubObjInfo.subObjName = it.subObjName
        xfer!.xferAsciiString(refTo(hideShowSubObjInfo, 'subObjName'))

        // hide
        hideShowSubObjInfo.hide = it.hide
        xfer!.xferBool(refTo(hideShowSubObjInfo, 'hide'))
      }
    } else {
      // the vector must be emtpy
      this.m_subObjectVec = []

      // read each data item
      for (let i = 0; i < subObjectCount.value; ++i) {
        // name
        xfer!.xferAsciiString(refTo(hideShowSubObjInfo, 'subObjName'))

        // hide
        xfer!.xferBool(refTo(hideShowSubObjInfo, 'hide'))

        // stuff in vector
        this.m_subObjectVec.push(new ModelConditionInfo_HideShowSubObjInfo(hideShowSubObjInfo.subObjName, hideShowSubObjInfo.hide))
      }
    }

    // animation
    if (version.value >= 2) {
      if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
        // srj sez: don't save info for transition states, since we can't really
        // restore them effectively.
        if (this.m_renderObject && this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD && this.m_curState && this.m_curState.m_transitionSig === NO_TRANSITION) {
          // cast to HLod
          const hlod = this.m_renderObject as HLodClass

          // get animation info
          const mode = ref(0)
          const frame = ref(0)
          const anim = hlod.Peek_Animation_And_Info(frame, ref(0), mode, ref(0))

          // animation data is present
          const present = ref(anim ? true : false)
          xfer!.xferBool(present)

          // if animation data is present
          if (anim) {
            // xfer mode
            xfer!.xferInt(mode)

            //
            // xfer frame as a fraction (this will allow the animations to change
            // in future patches but will still be mostly correct)
            //
            const percent = ref(fround(frame.value / fround(anim.Get_Num_Frames() - 1)))
            xfer!.xferReal(percent)
          }
        } else {
          // animation data is *NOT* present
          const present = ref(false)
          xfer!.xferBool(present)
        }
      } else {
        // read animation present flag
        const present = ref(false)
        xfer!.xferBool(present)

        if (present.value) {
          // read mode
          xfer!.xferInt(ref(0)) // note, this will be ignored

          // read percent
          const percent = ref(0)
          xfer!.xferReal(percent)

          //
          // cast render object to HLod, if this is no longer possible we have read the
          // data already and can just ignore it
          //
          if (this.m_renderObject && this.m_renderObject.Class_ID() === RenderObjClass_CLASSID_HLOD) {
            const hlod = this.m_renderObject as HLodClass

            // get anim
            const anim = hlod.Peek_Animation()

            // set animation data
            if (anim) {
              // figure out frame number given percent written in file and total frames on anim
              const frame = fround(percent.value * fround(anim.Get_Num_Frames() - 1))

              const curMode = ref(0)
              hlod.Peek_Animation_And_Info(ref(0), ref(0), curMode, ref(0))

              // srj sez: do not change the animation mode. it's too risky, since if you change (say) a nonlooping
              // to a looping, something might break since it could rely on that anim terminating.

              // set animation data
              hlod.Set_Animation_HAnimClass_float_int(anim, frame, curMode.value)
            }
          }
        }
      }
    }

    // when loading, update the sub objects if we have any
    if (xfer!.getXferMode() === XferMode.XFER_LOAD && this.m_subObjectVec.length > 0) this.updateSubObjects()
  }
}

function copyPositions(transforms: readonly Matrix3D[], positions: readonly Coord3D[], posCount: number): void {
  for (let i = 0; i < posCount; ++i) {
    positions[i]!.x = transforms[i]!.Get_X_Translation()
    positions[i]!.y = transforms[i]!.Get_Y_Translation()
    positions[i]!.z = transforms[i]!.Get_Z_Translation()
  }
}
