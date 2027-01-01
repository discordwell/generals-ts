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

// Translated to TypeScript and changed: Drawable.cpp and Drawable.h.

import {
  ASLEEP, Crate, LENT, REMEMBERED, STANDS, D3D8, RenderObjClass, Anim2D, type Anim2DTemplate, type AudioEventInfo, type AudioEventRTS, AudioPriority, BodyDamageType, type ClientUpdateModule, Coord3D, Cos, DEF_ATTACK_FRAMES, DEF_DECAY_FRAMES,
  DEF_SUSTAIN_FRAMES, DRAWABLE_FRAMES_PER_FLASH, DisabledType, type DisplayString, type DrawModule, DrawableID, DrawableIconType, DrawableInfo, DrawableStatus, Drawable_FadingMode,
  DynamicAudioEventInfo, DynamicAudioEventRTS, FOREVER, type FXList, FormationID, G, GameClientRandomValue, GameClientRandomValueReal, type GameFont, GameMakeColor,
  type GeometryInfo, ICoord2D, INVALID_OPACITY, IRegion2D, type Image, KindOfType, LOGICFRAMES_PER_SECOND, type Locomotor, LocomotorAppearance, MAKE_MODELCONDITION_MASK, Matrix3D,
  ModelConditionFlagType, ModelConditionFlags, type Module, ModuleType, NO_HOTKEY_SQUAD, NUM_HOTKEY_SQUADS, type NameKeyType, type Object, ObjectID, ObjectScriptStatusBit, ObjectShroudStatus,
  ObjectStatusTypes, PI, PhysicsTurningType, REAL_TO_INT_CEIL, REAL_TO_UNSIGNEDBYTE, RGBColor, type Ref, Relationship, SECONDS_PER_LOGICFRAME_REAL, SUSTAIN_INDEFINITELY,
  ScriptEngine_TFade, Sin, Snapshot, SoundType, StaticNameKey, StealthLookType, type StickyBombUpdate, TerrainDecalType, Thing, type ThingTemplate, TimeOfDay,
  TintEnvelope_EnvelopeStatesEnum, TintStatus, Vector3, type View, WWMath, WeaponBonusConditionType, WeaponSetType, type WeaponSlotType, type WhichTurretType, type Xfer, XferMode,
  XferType, compareNoCase, format, ref, refTo, sqr, stricmp, toInt, RTS, partScale, sizeOfLine, sizeOfPart,
  isNetworkGame, type DamageType, isBlow, checkNumber
} from './all.ts'

const fround = Math.fround

const {
  ICON_INVALID, ICON_FIRST, ICON_DEFAULT_HEAL, ICON_STRUCTURE_HEAL, ICON_VEHICLE_HEAL, ICON_BOMB_TIMED, ICON_BOMB_REMOTE, ICON_DISABLED, ICON_BATTLEPLAN_BOMBARD,
  ICON_BATTLEPLAN_HOLDTHELINE, ICON_BATTLEPLAN_SEARCHANDDESTROY, ICON_EMOTICON, ICON_ENTHUSIASTIC, ICON_ENTHUSIASTIC_SUBLIMINAL, ICON_CARBOMB, MAX_ICONS,
} = DrawableIconType
const { ENVELOPE_STATE_REST, ENVELOPE_STATE_ATTACK, ENVELOPE_STATE_DECAY, ENVELOPE_STATE_SUSTAIN } = TintEnvelope_EnvelopeStatesEnum
const { FADING_NONE, FADING_IN, FADING_OUT } = Drawable_FadingMode
const { MODULETYPE_DRAW, MODULETYPE_CLIENT_UPDATE, FIRST_DRAWABLE_MODULE_TYPE, NUM_DRAWABLE_MODULE_TYPES } = ModuleType
const { DRAWABLE_STATUS_NONE, DRAWABLE_STATUS_DRAWS_IN_MIRROR, DRAWABLE_STATUS_SHADOWS, DRAWABLE_STATUS_TINT_COLOR_LOCKED } = DrawableStatus
const { TINT_STATUS_DISABLED, TINT_STATUS_IRRADIATED, TINT_STATUS_GAINING_SUBDUAL_DAMAGE, TINT_STATUS_FRENZY } = TintStatus
const { TERRAIN_DECAL_NONE, TERRAIN_DECAL_SHADOW_TEXTURE } = TerrainDecalType
const {
  STEALTHLOOK_NONE, STEALTHLOOK_VISIBLE_FRIENDLY, STEALTHLOOK_DISGUISED_ENEMY, STEALTHLOOK_VISIBLE_DETECTED, STEALTHLOOK_VISIBLE_FRIENDLY_DETECTED, STEALTHLOOK_INVISIBLE,
} = StealthLookType
const { BODY_PRISTINE, BODY_DAMAGED, BODY_REALLYDAMAGED, BODY_RUBBLE } = BodyDamageType
const { MODELCONDITION_INVALID, MODELCONDITION_DAMAGED, MODELCONDITION_REALLY_DAMAGED, MODELCONDITION_RUBBLE, MODELCONDITION_NIGHT } = ModelConditionFlagType
const { DISABLED_HACKED, DISABLED_PARALYZED, DISABLED_EMP, DISABLED_SUBDUED, DISABLED_UNMANNED, DISABLED_UNDERPOWERED, DISABLED_HELD } = DisabledType
const { XFER_SAVE, XFER_LOAD } = XferMode

const VERY_TRANSPARENT_MATERIAL_PASS_OPACITY = fround(0.001)
const MATERIAL_PASS_OPACITY_FADE_SCALAR = fround(0.8)

const TheDrawableIconNames = [
  'DefaultHeal',
  'StructureHeal',
  'VehicleHeal',
  'Demoralized_OBSOLETE',
  'BombTimed',
  'BombRemote',
  'Disabled',
  'BattlePlanIcon_Bombard',
  'BattlePlanIcon_HoldTheLine',
  'BattlePlanIcon_SeekAndDestroy',
  'Emoticon',
  'Enthusiastic',
  'Subliminal',
  'CarBomb',
  null,
] as const

const HEALING_ICON_DISPLAY_TIME = LOGICFRAMES_PER_SECOND * 3
const DARK_GRAY_DISABLED_COLOR = new RGBColor(-0.5, -0.5, -0.5)
const SUBDUAL_DAMAGE_COLOR = new RGBColor(fround(-0.2), fround(-0.2), fround(0.8))
const FRENZY_COLOR = new RGBColor(fround(0.2), fround(-0.2), fround(-0.2))
const FRENZY_COLOR_INFANTRY = new RGBColor(0, fround(-0.7), fround(-0.7))
const FADE_RATE_EPSILON = fround(0.001)
const TINY = fround(1e-20)
/** The code tries to be below the health bar, but that puts it square under passenger pips. */
const BOMB_ICON_EXTRA_OFFSET = 5
/** higher numbers add smaller angles, make it more "smooth" */
const WHEEL_SMOOTHNESS = 10

/** Which kinds of objects have a StickyBombUpdate. */
const stickyBombs = new WeakMap<ThingTemplate, boolean>()
const key_StickyBombUpdate = new StaticNameKey('StickyBombUpdate')

const DAMAGED_STATES = MAKE_MODELCONDITION_MASK(MODELCONDITION_DAMAGED, MODELCONDITION_REALLY_DAMAGED, MODELCONDITION_RUBBLE)
const TheDamageMap = [MODELCONDITION_INVALID, MODELCONDITION_DAMAGED, MODELCONDITION_REALLY_DAMAGED, MODELCONDITION_RUBBLE] as const
const emptyFlags = new ModelConditionFlags()

// Scratch objects.
const newDamage = new ModelConditionFlags()
const clearFlags = new ModelConditionFlags()
const setFlags = new ModelConditionFlags()
const oldFlags = new ModelConditionFlags()
const tintColor = new RGBColor()
const flashColor = new RGBColor()
const delta = new Vector3()
const scale3 = new Vector3()
const vectorMemory = new Float32Array(3)
const soundVector = new Coord3D()
const perp = new Coord3D()
const normal = new Coord3D()
const v = new Coord3D()
const up = new Coord3D()
const prp = new Coord3D()
const p = new Coord3D()
const screen = new ICoord2D()
const healthBoxWidthRef = ref(0)
const healthBoxHeightRef = ref(0)
const numTotalRef = ref(0)
const numFullRef = ref(0)
const widthRef = ref(0)
const heightRef = ref(0)
const healthBarRegionStorage = new IRegion2D()
/** A drawable that carries another one draws it in the middle of its own draw(), so each level has a matrix of its own. */
const transforms: Matrix3D[] = []
let drawDepth = 0

let marker: DynamicAudioEventInfo | null = null
/**
 * Returns a special DynamicAudioEventInfo which can be used to mark a sound as "no sound". E.g. if m_customSoundAmbientInfo equals the value returned from
 * this function, we know it really means don't allow an ambient sound to be attached.
 */
function getNoSoundMarker(): DynamicAudioEventInfo {
  return (marker ??= new DynamicAudioEventInfo())
}

export class DrawableIconInfo {
  m_icon: (Anim2D | null)[] = new Array<Anim2D | null>(MAX_ICONS).fill(null)
  m_keepTillFrame: number[] = new Array<number>(MAX_ICONS).fill(0)

  destroy(): void {
    this.clear()
  }

  clear(): void {
    for (let i = 0; i < MAX_ICONS; ++i) {
      this.m_icon[i]?.destroy()
      this.m_icon[i] = null
      this.m_keepTillFrame[i] = 0
    }
  }

  killIcon(t: DrawableIconType): void {
    if (this.m_icon[t]) {
      this.m_icon[t].destroy()
      this.m_icon[t] = null
      this.m_keepTillFrame[t] = 0
    }
  }
}

export class TWheelInfo {
  /** Height offsets for tires due to suspension sway */
  m_frontLeftHeightOffset: number = 0
  m_frontRightHeightOffset: number = 0
  m_rearLeftHeightOffset: number = 0
  m_rearRightHeightOffset: number = 0
  /** 0 = straight, >0 left, <0 right. */
  m_wheelAngle: number = 0
  m_framesAirborneCounter: number = 0
  /** How many frames it was in the air. */
  m_framesAirborne: number = 0

  set(that: TWheelInfo): this {
    this.m_frontLeftHeightOffset = that.m_frontLeftHeightOffset
    this.m_frontRightHeightOffset = that.m_frontRightHeightOffset
    this.m_rearLeftHeightOffset = that.m_rearLeftHeightOffset
    this.m_rearRightHeightOffset = that.m_rearRightHeightOffset
    this.m_wheelAngle = that.m_wheelAngle
    this.m_framesAirborneCounter = that.m_framesAirborneCounter
    this.m_framesAirborne = that.m_framesAirborne
    return this
  }
}
const newInfo = new TWheelInfo()

export class DrawableLocoInfo {
  /** pitch of the entire drawable */
  m_pitch: number = 0
  m_pitchRate: number = 0
  m_roll: number = 0
  m_rollRate: number = 0
  m_yaw: number = 0
  /** pitch of the drawable due to impact/acceleration */
  m_accelerationPitch: number = 0
  m_accelerationPitchRate: number = 0
  m_accelerationRoll: number = 0
  m_accelerationRollRate: number = 0
  /** fake Z velocity */
  m_overlapZVel: number = 0
  /** current height (additional) */
  m_overlapZ: number = 0
  m_wobble: number = 1
  /** for the swimmy soft hover of a helicopter */
  m_yawModulator: number = 0
  m_pitchModulator: number = 0
  /** Wheel offset & angle info for a wheeled type locomotor. */
  m_wheelInfo: TWheelInfo = new TWheelInfo()

  destroy(): void {}
}

function drawableIconIndexToName(iconIndex: DrawableIconType): string {
  return TheDrawableIconNames[iconIndex as 0]
}

function drawableIconNameToIndex(iconName: string): DrawableIconType {
  for (let i: number = ICON_FIRST; i < MAX_ICONS; ++i) if (stricmp(TheDrawableIconNames[i]!, iconName) === 0) return i as DrawableIconType

  return ICON_INVALID
}

/** The font of the caption and of the percentage of a building under construction. */
function getCaptionFont(): GameFont | null {
  return G.TheFontLibrary!.getFont(
    G.TheInGameUI!.getDrawableCaptionFontName(),
    G.TheGlobalLanguageData!.adjustFontSize(G.TheInGameUI!.getDrawableCaptionPointSize()),
    G.TheInGameUI!.isDrawableCaptionBold(),
  )
}

function xferVector3(xfer: Xfer, vector: Vector3): void {
  vectorMemory[0] = vector.X
  vectorMemory[1] = vector.Y
  vectorMemory[2] = vector.Z
  xfer.xferUser(vectorMemory, 12)
  vector.Set(vectorMemory[0]!, vectorMemory[1]!, vectorMemory[2]!)
}

/**
 * TintEnvelope handles the fading of the tint color up, down stable etc... It assumes that 0,0,0 is the color for the AT REST state, used as decay target, and
 * works like an ADSR envelope, except that SUSTAIN and RELEASE are randomly (or never) triggered, externally.
 */
export class TintEnvelope extends Snapshot {
  /** step amount to make tint turn on slow or fast */
  m_attackRate: Vector3 = new Vector3()
  /** step amount to make tint turn off slow or fast */
  m_decayRate: Vector3 = new Vector3()
  /** what color we are headed toward during attack */
  m_peakColor: Vector3 = new Vector3()
  /** how we are colored, now */
  m_currentColor: Vector3 = new Vector3()
  m_sustainCounter: number = 0
  /** a randomly switchable SUSTAIN state, release is compliment */
  m_envState: number = ENVELOPE_STATE_REST
  /** set TRUE if this has any effect (has a non 0,0,0 color). */
  m_affect: boolean = false

  /** operator= */
  set(that: TintEnvelope): this {
    this.m_attackRate.set(that.m_attackRate)
    this.m_decayRate.set(that.m_decayRate)
    this.m_peakColor.set(that.m_peakColor)
    this.m_currentColor.set(that.m_currentColor)
    this.m_sustainCounter = that.m_sustainCounter
    this.m_envState = that.m_envState
    this.m_affect = that.m_affect
    return this
  }

  play(peak: RGBColor | null, atackFrames: number = DEF_ATTACK_FRAMES, decayFrames: number = DEF_DECAY_FRAMES, sustainAtPeak: number = DEF_SUSTAIN_FRAMES): void {
    this.setPeakColor(peak)

    this.setAttackFrames(atackFrames)
    this.setDecayFrames(decayFrames)

    this.m_envState = ENVELOPE_STATE_ATTACK
    this.m_sustainCounter = sustainAtPeak
    this.m_affect = true

    Vector3.Subtract(this.m_currentColor, this.m_peakColor, delta)

    if (delta.Length() <= FADE_RATE_EPSILON) this.m_envState = ENVELOPE_STATE_SUSTAIN // we are practically already at this color
  }

  release(): void { this.m_envState = ENVELOPE_STATE_DECAY }
  /** goes away now! */
  rest(): void { this.m_envState = ENVELOPE_STATE_REST }
  isEffective(): boolean { return this.m_affect }
  /** Whether its next update makes another color. */
  isMoving(): boolean { return this.m_envState !== ENVELOPE_STATE_REST && !(this.m_envState === ENVELOPE_STATE_SUSTAIN && this.m_sustainCounter === SUSTAIN_INDEFINITELY) }
  getColor(): Vector3 { return this.m_currentColor }

  setPeakColor(peak: RGBColor | null): void { this.m_peakColor.Set(peak!.red, peak!.green, peak!.blue) }

  setAttackFrames(frames: number): void {
    const recipFrames = fround(1 / fround(1 > frames ? 1 : frames))
    this.m_attackRate.Set_Vector3(this.m_currentColor)
    Vector3.Subtract(this.m_peakColor, this.m_attackRate, this.m_attackRate)
    scale3.Set(recipFrames, recipFrames, recipFrames)
    this.m_attackRate.Scale(scale3)
  }

  setDecayFrames(frames: number): void {
    const recipFrames = fround(-1 / fround(1 > frames ? 1 : frames))
    this.m_decayRate.Set_Vector3(this.m_peakColor)
    scale3.Set(recipFrames, recipFrames, recipFrames)
    this.m_decayRate.Scale(scale3)
  }

  /** does all the work */
  update(): void {
    switch (this.m_envState) {
      case ENVELOPE_STATE_REST: { // most likely case
        this.m_currentColor.Set(0, 0, 0)
        this.m_affect = false
        break
      }
      case ENVELOPE_STATE_DECAY: { // much more likely than attack
        const now = this.m_currentColor.Length(), less = this.m_decayRate.Length()
        if (less > now || now <= FADE_RATE_EPSILON) { // we are at rest
          this.m_envState = ENVELOPE_STATE_REST
          this.m_affect = false
        } else {
          // The C++ adds the decayRate. That of another colour than the current one takes too much of red, green or blue, and the rest shines in a colour that nobody has chosen.
          const left = (now - less) / now
          scale3.Set(left, left, left)
          this.m_currentColor.Scale(scale3)
          this.m_affect = true
        }
        break
      }
      case ENVELOPE_STATE_ATTACK: {
        Vector3.Subtract(this.m_currentColor, this.m_peakColor, delta)

        if (this.m_attackRate.Length() > delta.Length() || delta.Length() <= FADE_RATE_EPSILON) { // we are at the peak
          if (this.m_sustainCounter) {
            this.m_envState = ENVELOPE_STATE_SUSTAIN
          } else {
            this.m_envState = ENVELOPE_STATE_DECAY
          }
        } else {
          Vector3.Add(this.m_attackRate, this.m_currentColor, this.m_currentColor) // Add the attackRate to the current color
          this.m_affect = true
        }

        break
      }
      case ENVELOPE_STATE_SUSTAIN: {
        if (this.m_sustainCounter > 0) --this.m_sustainCounter
        else this.release()

        break
      }
      default: {
        // do nothing, we are sustaining until externally triggered to release (decay)
        break
      }
    }
  }

  override crc(xfer: Xfer | null): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    xferVector3(xfer!, this.m_attackRate)
    xferVector3(xfer!, this.m_decayRate)
    xferVector3(xfer!, this.m_peakColor)
    xferVector3(xfer!, this.m_currentColor)
    xfer!.xferUnsignedInt(refTo(this, 'm_sustainCounter'))
    xfer!.xferBool(refTo(this, 'm_affect'))
    xfer!.xferByte(refTo(this, 'm_envState'))
  }

  override loadPostProcess(): void {}
}

/** So far its springs move a model from the place of its drawable */
const SWAY = 5
const anchor = new Matrix3D(true)
/** What is drawn on the screen from here on goes with this object. */
function tellAnchor(draw: Drawable, obj: Object): void {
  obj.getHealthBoxPosition(p)
  anchor.Row[3] = p.x
  anchor.Row[7] = p.y
  anchor.Row[11] = p.z
  D3D8.Moves!(draw.getNumber(), anchor.Row, -1)
}

/** Compute the health bar region based on the health of the object and the zoom level of the camera */
export function computeHealthRegion(draw: Drawable | null, region: IRegion2D): boolean {
  // sanity
  if (draw === null) return false

  const obj = draw.getObject()
  if (obj === null) return false

  obj.getHealthBoxPosition(p)
  G.TheFramePacer?.follow(draw, p)
  const screenCenter = screen
  if (!G.TheTacticalView!.worldToScreen(p, screenCenter)) return false

  if (!obj.getHealthBoxDimensions(healthBoxHeightRef, healthBoxWidthRef)) return false
  let healthBoxWidth = healthBoxWidthRef.value
  let healthBoxHeight = healthBoxHeightRef.value

  // scale the health bars according to the zoom
  const zoom = G.TheTacticalView!.getZoom()
  const widthScale = fround(fround(1 / zoom) * partScale())
  const heightScale = 1

  healthBoxWidth = fround(healthBoxWidth * widthScale)
  healthBoxHeight = fround(healthBoxHeight * heightScale)

  // do this so health bar doesn't get too skinny or fat after scaling
  healthBoxHeight = sizeOfPart(3)

  // figure out the final region for the health box
  region.lo.x = toInt(fround(fround(screenCenter.x) - fround(healthBoxWidth * fround(0.45))))
  region.lo.y = toInt(fround(fround(screenCenter.y) - fround(healthBoxHeight * 0.5)))
  region.hi.x = toInt(fround(fround(region.lo.x) + healthBoxWidth))
  region.hi.y = toInt(fround(fround(region.lo.y) + healthBoxHeight))

  return true
}

/**
 * A Drawable is a graphical entity which is generally associated with a GameLogic object. Drawables are managed by TheGameClient. In other words, they are the
 * graphical side of a logical object, whereas GameLogic objects encapsulate behaviors and physics.
 */
export class Drawable extends Thing implements Snapshot {
  /** used for selection flash, works WITH m_colorTintEnvelope. Both are lazily allocated. */
  m_selectionFlashEnvelope: TintEnvelope | null = null
  /** house color flashing, etc... works WITH m_selectionFlashEnvelope */
  m_colorTintEnvelope: TintEnvelope | null = null
  m_terrainDecalType: TerrainDecalType = TERRAIN_DECAL_NONE
  /** opacity level. 1.0f == Solid/Opaque. */
  m_explicitOpacity: number = 0
  /** <<minimum>> opacity due to stealth. pulse is between opaque and this */
  m_stealthOpacity: number = 0
  /** opacity actually used to render with, after the pulse and stuff. */
  m_effectiveStealthOpacity: number = 0
  m_decalOpacityFadeTarget: number = 0
  m_decalOpacityFadeRate: number = 0
  m_decalOpacity: number = 0
  /** object (if any) that this drawable represents */
  m_object: Object | null = null
  m_id: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  m_nextDrawable: Drawable | null = null
  m_prevDrawable: Drawable | null = null
  /** If not NULL, info about the ambient sound to attach to this object */
  m_customSoundAmbientInfo: DynamicAudioEventInfo | null = null
  /** status bits (see DrawableStatus enum) */
  m_status: number = 0
  /** tint color status bits (see TintStatus enum) */
  m_tintStatus: number = 0
  m_prevTintStatus: number = 0
  m_fadeMode: Drawable_FadingMode = FADING_NONE
  /** for how many frames have i been fading */
  m_timeElapsedFade: number = 0
  m_timeToFade: number = 0
  /** Last frame the local player saw this drawable "OBJECTSHROUD_CLEAR" */
  m_shroudClearFrame: number = 0
  /** lazily allocated */
  m_locoInfo: DrawableLocoInfo | null = null
  /** sound module for ambient sound (lazily allocated) */
  m_ambientSound: DynamicAudioEventRTS | null = null
  /** Without the NULL at the end. A list that the C++ has not allocated is null. */
  m_modules: (Module[] | null)[] = [null, null]
  m_stealthLook: StealthLookType = STEALTHLOOK_NONE
  m_flashCount: number = 0
  m_flashColor: number = 0
  /** The instance matrix that holds the initial/default position & orientation */
  m_instance: Matrix3D = new Matrix3D()
  m_instanceScale: number = 0
  m_drawableInfo: DrawableInfo = new DrawableInfo()
  m_conditionState: ModelConditionFlags = new ModelConditionFlags()
  /** last construct percent used to make the string */
  m_lastConstructDisplayed: number = 0
  m_constructDisplayString: DisplayString | null = null
  m_captionDisplayString: DisplayString | null = null
  m_groupNumber: DisplayString | null = null
  /** if nonzero, Drawable should destroy itself at this frame */
  m_expirationDate: number = 0
  /** lazily allocated! */
  m_iconInfo: DrawableIconInfo | null = null
  /** drawable gets rendered again in hardware with an extra material layer */
  m_secondMaterialPassOpacity: number = 0
  /** Our own, for the picture alone: goes up with each blow. */
  m_hits: number = 0
  m_selected: number = 0
  /** drawable is "hidden" or not (overrides stealth effects) */
  m_hidden: boolean = false
  m_hiddenByStealth: boolean = false
  /** If true, instance matrix can be skipped */
  m_instanceIsIdentity: boolean = false
  /** drawable is hidden by shroud/fog */
  m_drawableFullyObscuredByShroud: boolean = false
  m_ambientSoundEnabled: boolean = false
  m_ambientSoundEnabledFromScript: boolean = false
  m_receivesDynamicLights: boolean = false
  /** Where and at which frame it was drawn last, for FramePacer. */
  m_drawnTransform: Matrix3D | null = null
  m_drawnBefore: Matrix3D | null = null
  m_drawnOlder: Matrix3D | null = null
  m_drawnFrame: number = 0xffffffff
  m_drawnModels: Matrix3D[] = []
  /** From its place to where the picture shows it. */
  m_shownOffset: Coord3D | null = null
  /** if true, must call replaceModelConditionState() before drawing or accessing drawmodule info */
  m_isModelDirty: boolean = false
  /** Not in the C++: its row in GameClient.m_table. */
  m_row = -1
  /** Not in the C++: its object has moved since it was put there. Drawable.lag */
  m_isLagging = false
  /** With ?rust: the logic says what has become of it only now and then, since nobody sees it (src/rust/eyes.ts). Until it is awake again nothing here is done for it. */
  setLent(is: boolean, stands = false): void {
    if (this.m_row < 0) return // It has gone, and its modules with it.
    G.TheGameClient!.m_table.asleep[this.m_row] = !is ? 0 : stands ? STANDS : LENT
    if (!is) for (const module of this.getDrawModulesNonDirty()) module.restShadows(false, false)
  }
  isAsleep(): boolean {
    const state = G.TheGameClient!.m_table.asleep[this.m_row]
    return state === ASLEEP || state === REMEMBERED
  }
  isLent(): boolean { return G.TheGameClient!.m_table.asleep[this.m_row]! >= LENT }
  /** It may look otherwise from now on: whoever draws it elsewhere asks. */
  touch(): void { if (this.m_row >= 0) G.TheGameClient!.m_table.touched[this.m_row] = 1 }
  /** What Crate.lender knows of it */
  m_lease: unknown = null
  setAsleep(is: boolean): void {
    if (this.m_row < 0) return
    G.TheGameClient!.m_table.asleep[this.m_row] = !is ? 0 : this.isKindOf(KindOfType.KINDOF_IMMOBILE) ? REMEMBERED : ASLEEP
    for (const module of this.getDrawModulesNonDirty()) module.restShadows(is, is)
  }
  private m_canLag: boolean | null = null
  private m_isCatchingUp = false
  private m_isDrawnNext = false
  /** Not in the C++: what setShadowsEnabled has said last to the draw modules, or null after one of them has decided otherwise. */
  m_hasShadows: boolean | null = null
  /** One of its draw modules leaves tracks on the ground. */
  m_leavesTracks = false
  /** One of them is a beam, a stream of shots, a rope: it is seen far from where it stands. */
  m_isLong = false
  /** Not in the C++: of all draw modules together. Every weapon tells its ammunition in every frame, and hardly a model shows it. */
  m_projectileBoneFeedbackEnabledSlots = 0

  static s_staticImagesInited: boolean = false
  static s_veterancyImage: (Image | null)[] = [null, null, null, null]
  static s_fullAmmo: Image | null = null
  static s_emptyAmmo: Image | null = null
  static s_fullContainer: Image | null = null
  static s_emptyContainer: Image | null = null
  static s_animationTemplates: (Anim2DTemplate | null)[] | null = null
  static s_modelLockCount: number = 0

  constructor(thingTemplate: ThingTemplate | null, statusBits: DrawableStatus = DRAWABLE_STATUS_NONE) {
    super(thingTemplate)

    // assign status bits before anything else can be done
    this.m_status = statusBits

    // register drawable with the GameClient ... do this first before we start doing anything
    // complex that uses any of the drawable data so that we have and ID!!  It's ok to initialize
    // members of the drawable before this registration happens
    G.TheGameClient!.registerDrawable(this)

    this.m_lastConstructDisplayed = -1

    // Fix for the building percent
    this.m_constructDisplayString = G.TheDisplayStringManager!.newDisplayString()
    this.m_constructDisplayString!.setFont(getCaptionFont())

    this.m_ambientSoundEnabled = true
    this.m_ambientSoundEnabledFromScript = true

    this.m_explicitOpacity = 1
    this.m_stealthOpacity = 1
    this.m_effectiveStealthOpacity = 1

    // sanity
    if (thingTemplate === null) return

    this.m_instance.Make_Identity()
    this.m_instanceIsIdentity = true

    this.m_instanceScale = thingTemplate.getAssetScale()

    this.setModelDirty(true)

    this.m_receivesDynamicLights = true // a good default... overridden by one of my draw modules if at all

    // allocate any modules we need to, we should keep
    // this at or near the end of the drawable construction so that we have
    // all the valid data about the thing when we create the module

    // Filter out drawable modules which have been disabled because of game LOD.
    const drawMI = thingTemplate.getDrawModuleInfo()
    const drawModules: Module[] = (this.m_modules[MODULETYPE_DRAW - FIRST_DRAWABLE_MODULE_TYPE] = [])
    for (let modIdx = 0; modIdx < drawMI.getCount(); ++modIdx) {
      const newModData = drawMI.getNthData(modIdx)!
      // The logic finds the bones of weapons and doors in these modules.
      if (!isNetworkGame() && G.TheWritableGlobalData!.m_useDrawModuleLOD && newModData.getMinimumRequiredGameLOD() > G.TheGameLODManager!.getStaticLODLevel()) continue
      drawModules.push(G.TheModuleFactory!.newModule(this, drawMI.getNthName(modIdx), newModData, MODULETYPE_DRAW)!)
      this.m_projectileBoneFeedbackEnabledSlots |= newModData.getAsW3DModelDrawModuleData()?.m_projectileBoneFeedbackEnabledSlots ?? 0
      this.m_isLong ||= (drawModules.at(-1) as DrawModule).isLong()
    }

    const cuMI = thingTemplate.getClientUpdateModuleInfo()
    if (cuMI.getCount()) {
      // since most things don't have CU modules, we allow this to be null!
      const clientUpdateModules: Module[] = (this.m_modules[MODULETYPE_CLIENT_UPDATE - FIRST_DRAWABLE_MODULE_TYPE] = [])
      for (let modIdx = 0; modIdx < cuMI.getCount(); ++modIdx) {
        const newModData = cuMI.getNthData(modIdx)

        /// @todo srj -- this is evil, we shouldn't look at the module name directly!
        if (thingTemplate.isKindOf(KindOfType.KINDOF_SHRUBBERY) && !G.TheWritableGlobalData!.m_useTreeSway && compareNoCase(cuMI.getNthName(modIdx), 'SwayClientUpdate') === 0) continue

        clientUpdateModules.push(G.TheModuleFactory!.newModule(this, cuMI.getNthName(modIdx), newModData, MODULETYPE_CLIENT_UPDATE)!)
      }
    }

    // allow for inter-Module resolution
    for (let i = 0; i < NUM_DRAWABLE_MODULE_TYPES; ++i) {
      for (const m of this.m_modules[i] ?? []) m.onObjectCreated()
    }

    this.m_groupNumber = null
    this.m_captionDisplayString = null
    this.m_drawableInfo.m_drawable = this

    this.m_iconInfo = null // lazily allocate!
    this.m_selectionFlashEnvelope = null // lazily allocate!
    this.m_colorTintEnvelope = null // lazily allocate!

    Drawable.initStaticImages()

    // If we are inside GameLogic::startNewGame(), then starting the ambient sound will be taken care of by Drawable::onLevelStart(). It's important that we
    // wait until then, because we may have a customized ambient sound which we'll only learn about after the constructor is finished. By the same token, when
    // loading from save, we may learn in xfer() that the ambient sound is disabled or customized. stopAmbientSound() won't stop a sound which is in the middle
    // of playing, so we can't "take it back" later.
    if (G.TheGameLogic !== null && !G.TheGameLogic.isLoadingMap() && G.TheGameState !== null && !G.TheGameState.isInLoadGame()) {
      this.startAmbientSound()
    }
  }

  override destroy(): void {
    if (this.m_constructDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_constructDisplayString)
    this.m_constructDisplayString = null

    if (this.m_captionDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_captionDisplayString)
    this.m_captionDisplayString = null

    this.m_groupNumber = null

    // delete any modules callbacks
    for (let i = 0; i < NUM_DRAWABLE_MODULE_TYPES; ++i) {
      const modules = this.m_modules[i]
      if (modules) {
        for (const m of modules.slice()) {
          m.destroy()
          modules.length = 0 // The C++ writes NULL over the first one, where every walk ends: other modules may call findModule from their dtor!
        }
      }
      this.m_modules[i] = null
    }

    this.stopAmbientSound()
    if (this.m_ambientSound) {
      this.m_ambientSound.destroy()
      this.m_ambientSound = null
    }

    this.clearCustomSoundAmbient_bool(false)

    /// @todo this is nasty, we need a real general effects system
    // remove any entries that might be present from the ray effect system
    G.TheGameClient!.removeFromRayEffects(this)

    // reset object to NULL so we never mistaken grab "dead" objects
    this.m_object = null

    // delete any icons present
    this.m_iconInfo?.destroy()

    this.m_selectionFlashEnvelope?.destroy()

    this.m_colorTintEnvelope?.destroy()

    if (this.m_locoInfo) {
      this.m_locoInfo.destroy()
      this.m_locoInfo = null
    }

    super.destroy()
  }

  static initStaticImages(): void {
    if (Drawable.s_staticImagesInited) return

    Drawable.s_veterancyImage[0] = null
    Drawable.s_veterancyImage[1] = G.TheMappedImageCollection!.findImageByName('SCVeter1')
    Drawable.s_veterancyImage[2] = G.TheMappedImageCollection!.findImageByName('SCVeter2')
    Drawable.s_veterancyImage[3] = G.TheMappedImageCollection!.findImageByName('SCVeter3')

    Drawable.s_fullAmmo = G.TheMappedImageCollection!.findImageByName('SCPAmmoFull')
    Drawable.s_emptyAmmo = G.TheMappedImageCollection!.findImageByName('SCPAmmoEmpty')
    Drawable.s_fullContainer = G.TheMappedImageCollection!.findImageByName('SCPPipFull')
    Drawable.s_emptyContainer = G.TheMappedImageCollection!.findImageByName('SCPPipEmpty')

    const templates = (Drawable.s_animationTemplates = new Array<Anim2DTemplate | null>(MAX_ICONS).fill(null))

    templates[ICON_DEFAULT_HEAL] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_DEFAULT_HEAL])
    templates[ICON_STRUCTURE_HEAL] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_STRUCTURE_HEAL])
    templates[ICON_VEHICLE_HEAL] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_VEHICLE_HEAL])
    templates[ICON_BOMB_TIMED] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_BOMB_TIMED])
    templates[ICON_BOMB_REMOTE] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_BOMB_REMOTE])
    templates[ICON_DISABLED] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_DISABLED])
    templates[ICON_BATTLEPLAN_BOMBARD] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_BATTLEPLAN_BOMBARD])
    templates[ICON_BATTLEPLAN_HOLDTHELINE] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_BATTLEPLAN_HOLDTHELINE])
    templates[ICON_BATTLEPLAN_SEARCHANDDESTROY] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_BATTLEPLAN_SEARCHANDDESTROY])
    templates[ICON_EMOTICON] = null // Emoticons can be anything, so we'll need to handle it dynamically.
    templates[ICON_ENTHUSIASTIC] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_ENTHUSIASTIC])
    templates[ICON_ENTHUSIASTIC_SUBLIMINAL] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_ENTHUSIASTIC_SUBLIMINAL])
    templates[ICON_CARBOMB] = G.TheAnim2DCollection!.findTemplate(TheDrawableIconNames[ICON_CARBOMB])

    Drawable.s_staticImagesInited = true
  }

  /** The program ends after this in the C++. Here another engine may follow, which has to look its images up again. */
  static killStaticImages(): void {
    if (Drawable.s_animationTemplates) {
      Drawable.s_animationTemplates = null
      Drawable.s_staticImagesInited = false
    }
  }

  saturateRGB(color: RGBColor, factor: number): void {
    color.red = fround(color.red * factor)
    color.green = fround(color.green * factor)
    color.blue = fround(color.blue * factor)

    const halfFactor = fround(factor * 0.5)

    color.red = fround(color.red - halfFactor)
    color.green = fround(color.green - halfFactor)
    color.blue = fround(color.blue - halfFactor)
  }

  /** return the next drawable in the global list */
  getNextDrawable(): Drawable | null { return this.m_nextDrawable }
  getPrevDrawable(): Drawable | null { return this.m_prevDrawable }

  setTintStatus(statusBits: TintStatus): void {
    this.m_tintStatus |= statusBits
    this.touch()
  }
  clearTintStatus(statusBits: TintStatus): void { this.m_tintStatus &= ~statusBits }
  testTintStatus(statusBits: TintStatus): boolean { return (this.m_tintStatus & statusBits) !== 0 }
  getColorTintEnvelope(): TintEnvelope | null { return this.m_colorTintEnvelope }
  setColorTintEnvelope(source: TintEnvelope): void { if (this.m_colorTintEnvelope) this.m_colorTintEnvelope.set(source) }

  getObject(): Object | null { return this.m_object }
  getDrawableInfo(): DrawableInfo { return this.m_drawableInfo }

  /** Not necessarily the 'get' reflection of setDrawableHidden, since drawables can spontaneously hide via stealth. (srj) */
  isDrawableEffectivelyHidden(): boolean { return this.m_hidden || this.m_hiddenByStealth }

  getStealthLook(): StealthLookType { return this.m_stealthLook }

  /** since most things don't have CU modules, we allow this to be null! */
  getClientUpdateModules(): ClientUpdateModule[] | null { return this.getModuleList(MODULETYPE_CLIENT_UPDATE) as ClientUpdateModule[] | null }

  setDrawableStatus(bit: DrawableStatus): void { this.m_status |= bit }
  clearDrawableStatus(bit: DrawableStatus): void { this.m_status &= ~bit }
  testDrawableStatus(bit: DrawableStatus): boolean { return (this.m_status & bit) !== 0 }

  setShroudClearFrame(frame: number): void { this.m_shroudClearFrame = frame }
  getShroudClearFrame(): number { return this.m_shroudClearFrame }

  getFullyObscuredByShroud(): boolean { return this.m_drawableFullyObscuredByShroud }
  getDrawsInMirror(): boolean { return (this.m_status & DRAWABLE_STATUS_DRAWS_IN_MIRROR) !== 0 || this.isKindOf(KindOfType.KINDOF_CAN_CAST_REFLECTIONS) }

  /** Return true if drawable has been marked as "selected" */
  isSelected(): boolean { return this.m_selected !== 0 }

  getInstanceMatrix(): Matrix3D { return this.m_instance }
  isInstanceIdentity(): boolean { return this.m_instanceIsIdentity }
  /** get scale that will be applied to instance matrix */
  getInstanceScale(): number { return this.m_instanceScale }
  setInstanceScale(value: number): void {
    this.m_instanceScale = value
    this.forgetReach()
  }

  getAmbientSoundEnabledFromScript(): boolean { return this.m_ambientSoundEnabledFromScript }

  getModelConditionFlags(): ModelConditionFlags { return this.m_conditionState }

  // NOTE: avoid repeated calls to the set and clear for the condition state as they
  // reconstruct and load models which is expensive ... wrap up all our bit flags to
  // set and clear into one function call
  clearModelConditionState(a: ModelConditionFlagType): void { this.clearAndSetModelConditionState(a, MODELCONDITION_INVALID) }
  setModelConditionState(a: ModelConditionFlagType): void { this.clearAndSetModelConditionState(MODELCONDITION_INVALID, a) }
  clearModelConditionFlags(clr: ModelConditionFlags): void { this.clearAndSetModelConditionFlags(clr, emptyFlags) }
  setModelConditionFlags(set: ModelConditionFlags): void { this.clearAndSetModelConditionFlags(emptyFlags, set) }

  getWheelInfo(): TWheelInfo | null { return this.m_locoInfo ? this.m_locoInfo.m_wheelInfo : null }

  getExpirationDate(): number { return this.m_expirationDate }
  setExpirationDate(frame: number): void { this.m_expirationDate = frame }

  getTerrainDecalType(): TerrainDecalType { return this.m_terrainDecalType }

  /** set alpha/opacity value used to override defaults when drawing. */
  setDrawableOpacity(value: number): void { this.m_explicitOpacity = value }
  /** Not the 'get' inverse of setDrawableOpacity, since stealthing can also affect the effective opacity! */
  getEffectiveOpacity(): number { return fround(this.m_explicitOpacity * this.m_effectiveStealthOpacity) }

  /** Our own: his thing has lost so much health by this. */
  noteHit(type: DamageType, amount: number): void {
    if (amount > 0 && isBlow(type)) this.m_hits++
  }

  // this is for the add'l pass fx which operates completely independently of the stealth opacity effects. Draw() does the fading every frame.
  getSecondMaterialPassOpacity(): number { return this.m_secondMaterialPassOpacity }
  setSecondMaterialPassOpacity(op: number): void { this.m_secondMaterialPassOpacity = op }

  setFlashCount(count: number): void {
    this.m_flashCount = count
    this.touch()
  }
  setFlashColor(color: number): void { this.m_flashColor = color }

  killIcon(t: DrawableIconType): void { if (this.m_iconInfo) this.m_iconInfo.killIcon(t) }
  hasIconInfo(): boolean { return this.m_iconInfo !== null }

  getReceivesDynamicLights(): boolean { return this.m_receivesDynamicLights }
  setReceivesDynamicLights(set: boolean): void { this.m_receivesDynamicLights = set }

  friend_getStealthOpacity(): number { return this.m_stealthOpacity }
  friend_getExplicitOpacity(): number { return this.m_explicitOpacity }
  friend_getEffectiveStealthOpacity(): number { return this.m_effectiveStealthOpacity }

  override asDrawableMeth(): Drawable | null { return this }

  getModuleList(i: ModuleType): Module[] | null { return this.m_modules[i - FIRST_DRAWABLE_MODULE_TYPE]! }

  isVisible(): boolean {
    for (const dm of this.getDrawModules()) {
      if (dm.isVisible()) {
        return true
      }
    }
    return false
  }

  getShouldAnimate(considerPower: boolean): boolean {
    const obj = this.getObject()

    if (obj) {
      if (considerPower && obj.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNPOWERED)) return false

      if (obj.isDisabled()) {
        if (
          !obj.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD) &&
          // mal sez: helicopters just look goofy if they stop animating, so keep animating them, anyway
          (obj.isDisabledByType(DISABLED_HACKED) ||
            obj.isDisabledByType(DISABLED_PARALYZED) ||
            obj.isDisabledByType(DISABLED_EMP) ||
            obj.isDisabledByType(DISABLED_SUBDUED) ||
            // srj sez: unmanned things also should not animate. (eg, gattling tanks,
            // which have a slight barrel animation even when at rest). if this causes
            // a problem, we will need to fix gattling tanks in another way.
            obj.isDisabledByType(DISABLED_UNMANNED))
        ) {
          return false
        }

        if (considerPower && obj.isDisabledByType(DISABLED_UNDERPOWERED)) {
          // We only pause animations if this draw module says so
          // By checking for the others first, we prevent underpower from allowing a True on an addition disable type
          return false
        }
      }
    }

    return true
  }

  /**
   * It is not drawn, since it stands beside the picture (w3dview.ts), and raises no dust until it is drawn again: nobody sees it, and only so many puffs fly at a time.
   * In the original it is drawn there too, which puts an end to the dust of whoever stands still.
   */
  calm(): void { for (const dm of this.getDrawModules()) dm.calm() }

  /** this method must ONLY be called from the client, NEVER From the logic, not even indirectly. */
  clientOnly_getFirstRenderObjInfo(pos: Coord3D | null, boundingSphereRadius: Ref<number> | null, transform: Matrix3D | null): boolean {
    const dm = this.getDrawModules()[0]
    const di = dm ? dm.getObjectDrawInterface() : null
    if (di) {
      return di.clientOnly_getRenderObjInfo(pos, boundingSphereRadius, transform)
    }
    return false
  }

  getProjectileLaunchOffset(wslot: WeaponSlotType, specificBarrelToUse: number, launchPos: Matrix3D | null, tur: WhichTurretType, turretRotPos: Coord3D | null, turretPitchPos: Coord3D | null = null): boolean {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di && di.getProjectileLaunchOffset(this.m_conditionState, wslot, specificBarrelToUse, launchPos, tur, turretRotPos, turretPitchPos)) return true
    }
    return false
  }

  /**
   * This call says, "I want the current animation (if any) to take n frames to complete a single cycle". If it's a looping anim, each loop will take n frames.
   * Note that you must call this AFTER setting the condition codes.
   */
  setAnimationLoopDuration(numFrames: number): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.setAnimationLoopDuration(numFrames)
    }
  }

  /**
   * similar to the above, but assumes that the current state is a "ONCE", and is smart about transition states... if there is a transition state "inbetween",
   * it is included in the completion time.
   */
  setAnimationCompletionTime(numFrames: number): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.setAnimationCompletionTime(numFrames)
    }
  }

  /** Kris: Manually set a drawable's current animation to specific frame. */
  setAnimationFrame(frame: number): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.setAnimationFrame(frame)
    }
  }

  updateSubObjects(): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.updateSubObjects()
    }
  }

  showSubObject(name: string, show: boolean): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) {
        di.showSubObject(name, show)
      }
    }
  }

  /**
   * Find the bone(s) with the given name and return their positions and/or transforms in the given arrays. We look for a bone named "boneNamePrefixQQ", where QQ
   * is 01, 02, 03, etc, starting at the value of "startIndex". Want to look for just a specific boneName with no numeric suffix? just pass zero (0) for
   * startIndex. We copy up to 'maxBones' into the array(s), and return the total count found.
   *
   * NOTE: this returns the positions and transform for the "ideal" model... that is, at its default rotation and scale, located at (0,0,0).
   */
  getPristineBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number {
    let count = 0
    const modules = this.getDrawModules()
    for (let i = 0; i < modules.length && maxBones > 0; i++) {
      const di = modules[i]!.getObjectDrawInterface()
      if (di) {
        const subcount = di.getPristineBonePositionsForConditionState(this.m_conditionState, boneNamePrefix, startIndex, positions, transforms, maxBones)

        if (subcount > 0) {
          count += subcount
          maxBones -= subcount
          if (i === modules.length - 1) break
          if (positions) positions = positions.slice(subcount)
          if (transforms) transforms = transforms.slice(subcount)
        }
      }
    }
    return count
  }

  getCurrentClientBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number {
    let count = 0
    for (const dm of this.getDrawModules()) {
      if (maxBones <= 0) break

      const di = dm.getObjectDrawInterface()
      if (di) {
        const subcount = di.getCurrentBonePositions(boneNamePrefix, startIndex, positions, transforms, maxBones)

        if (subcount > 0) {
          count += subcount
          if (positions) positions = positions.slice(subcount)
          if (transforms) transforms = transforms.slice(subcount)
          maxBones -= subcount
        }
      }
    }
    return count
  }

  /** this is a special-purpose call for W3DModelDraw. (srj) */
  getCurrentWorldspaceClientBonePositions(boneName: string | null, transform: Matrix3D): boolean {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di && di.getCurrentWorldspaceClientBonePositions(boneName, transform)) return true
    }
    return false
  }

  setTerrainDecal(type: TerrainDecalType): void {
    if (this.m_terrainDecalType === type) return

    this.m_terrainDecalType = type

    const dm = this.getDrawModules()

    // Only the first draw module gets a decal to prevent stacking.
    // Should be okay as long as we keep the primary object in the
    // first module.
    if (dm[0]) dm[0].setTerrainDecal(type)
  }

  setTerrainDecalSize(x: number, y: number): void {
    const dm = this.getDrawModules()

    if (dm[0]) dm[0].setTerrainDecalSize(x, y)
  }

  setTerrainDecalFadeTarget(target: number, rate: number = fround(0.1)): void {
    if (this.m_decalOpacityFadeTarget !== target) {
      this.m_decalOpacityFadeTarget = target
      this.m_decalOpacityFadeRate = rate
    }
  }

  setShadowsEnabled(enable: boolean): void {
    if (this.isLent()) Crate.lender!.end(this)
    this.m_hasShadows = enable
    // set status bit
    if (enable) this.setDrawableStatus(DRAWABLE_STATUS_SHADOWS)
    else this.clearDrawableStatus(DRAWABLE_STATUS_SHADOWS)

    for (const dm of this.getDrawModules()) {
      dm.setShadowsEnabled(enable)
    }
  }

  /** frees all shadow resources used by this module - used by Options screen. */
  releaseShadows(): void {
    if (this.isLent()) Crate.lender!.end(this)
    for (const dm of this.getDrawModules()) {
      dm.releaseShadows()
    }
  }

  /** create shadow resources if not already present. Used by Options screen. */
  allocateShadows(): void {
    if (this.isLent()) Crate.lender!.end(this)
    for (const dm of this.getDrawModules()) {
      dm.allocateShadows()
    }
  }

  setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (this.m_drawableFullyObscuredByShroud !== fullyObscured) {
      this.touch()
      for (const dm of this.getDrawModules()) {
        dm.setFullyObscuredByShroud(fullyObscured)
      }
      this.m_drawableFullyObscuredByShroud = fullyObscured
    }
  }

  /** Set drawable's "selected" status, if not already set. *ONLY* the InGameUI should do the actual drawable selection and de-selection. */
  friend_setSelected(): void {
    if (this.isSelected() === false) {
      this.m_selected = 1
      this.onSelected()
    }
  }

  /** Clear drawable's "selected" status, if not already clear. */
  friend_clearSelected(): void {
    if (this.isSelected()) {
      this.m_selected = 0
    }
  }

  /** Flash the drawable with the color */
  colorFlash(color: RGBColor | null, decayFrames: number = DEF_DECAY_FRAMES, attackFrames: number = 0, sustainAtPeak: number = 0): void {
    this.touch()
    if (this.m_colorTintEnvelope === null) this.m_colorTintEnvelope = new TintEnvelope()

    if (color) {
      this.m_colorTintEnvelope.play(color, attackFrames, decayFrames, sustainAtPeak)
    } else {
      const white = tintColor
      white.setFromInt(0xffffffff)
      this.m_colorTintEnvelope.play(white)
    }

    // make sure the tint color is unlocked so we "fade back down" to normal
    this.clearDrawableStatus(DRAWABLE_STATUS_TINT_COLOR_LOCKED)
  }

  /** Tint a drawable a specified color */
  colorTint(color: RGBColor | null): void {
    if (color) {
      // set the color via color flash
      this.colorFlash(color, 0, 0, 1)

      // lock the tint color so the flash never "fades back down". Nobody asks for this bit, so it does.
      this.setDrawableStatus(DRAWABLE_STATUS_TINT_COLOR_LOCKED)
    } else {
      if (this.m_colorTintEnvelope === null) this.m_colorTintEnvelope = new TintEnvelope()

      // remove the tint applied to the object
      this.m_colorTintEnvelope.rest()

      // set the tint as unlocked so we can flash and stuff again
      this.clearDrawableStatus(DRAWABLE_STATUS_TINT_COLOR_LOCKED)
    }
  }

  /** Gathering point for all things besides actual selection that must happen on selection */
  onSelected(): void {
    this.flashAsSelected() // much simpler

    const obj = this.getObject()
    if (obj) {
      const contain = obj.getContain()
      if (contain) {
        contain.clientVisibleContainedFlashAsSelected()
      }
    }
  }

  /** get FX color value to add to ALL LIGHTS when drawing */
  getTintColor(): Vector3 | null {
    if (this.m_colorTintEnvelope) {
      if (this.m_colorTintEnvelope.isEffective()) {
        return this.m_colorTintEnvelope.getColor()
      }
    }

    return null
  }

  /** get SELECTION color value to add to ALL LIGHTS when drawing */
  getSelectionColor(): Vector3 | null {
    if (this.m_selectionFlashEnvelope) {
      if (this.m_selectionFlashEnvelope.isEffective()) {
        return this.m_selectionFlashEnvelope.getColor()
      }
    }

    return null
  }

  /** fades the object out gradually...how gradually is determined by number of frames */
  fadeOut(frames: number): void {
    this.touch()
    this.setDrawableOpacity(1)
    this.m_fadeMode = FADING_OUT
    this.m_timeToFade = frames
    this.m_timeElapsedFade = 0
  }

  /** fades the object in gradually...how gradually is determined by number of frames */
  fadeIn(frames: number): void {
    this.touch()
    this.setDrawableOpacity(0)
    this.m_fadeMode = FADING_IN
    this.m_timeToFade = frames
    this.m_timeElapsedFade = 0
  }

  getScale(): number {
    return this.m_instanceScale
  }

  reactToBodyDamageStateChange(newState: BodyDamageType): void {
    newDamage.clear()
    const damage = TheDamageMap[newState as 0]
    if (damage !== MODELCONDITION_INVALID) newDamage.set(damage)

    this.clearAndSetModelConditionFlags(DAMAGED_STATES, newDamage)

    // When loading map, ambient sound starting is handled by onLevelStart(), so that we can
    // correctly react to customizations
    if (!G.TheGameLogic!.isLoadingMap()) this.startAmbientSound_BodyDamageType_TimeOfDay_Bool(newState, G.TheWritableGlobalData!.m_timeOfDay)
  }

  setEffectiveOpacity(pulseFactor: number, explicitOpacity: number = -1): void {
    if (explicitOpacity !== -1) {
      const atLeast0 = 0 > explicitOpacity ? 0 : explicitOpacity
      this.m_stealthOpacity = 1 < atLeast0 ? 1 : atLeast0
    }

    const atLeast0 = 0 > pulseFactor ? 0 : pulseFactor
    const pf = 1 < atLeast0 ? 1 : atLeast0

    const pulseMargin = fround(1 - this.m_stealthOpacity)
    const pulseAmount = fround(pulseMargin * pf)

    this.m_effectiveStealthOpacity = fround(this.m_stealthOpacity + pulseAmount)
  }

  imitateStealthLook(otherDraw: Drawable): void {
    this.m_stealthOpacity = otherDraw.friend_getStealthOpacity()
    this.m_explicitOpacity = otherDraw.friend_getExplicitOpacity()
    this.m_effectiveStealthOpacity = otherDraw.friend_getEffectiveStealthOpacity()
    this.m_hidden = otherDraw.isDrawableEffectivelyHidden()
    this.m_hiddenByStealth = otherDraw.isDrawableEffectivelyHidden()
    this.m_stealthLook = otherDraw.getStealthLook()
    this.m_secondMaterialPassOpacity = otherDraw.getSecondMaterialPassOpacity()
  }

  /** Whether the shroud hides it from this player. A part of GameClient::update */
  updateShroud(playerIndex: number): void {
    const object = this.getObject()
    if (!object) return
    let ss = object.getShroudedStatus(playerIndex)
    if (ss >= ObjectShroudStatus.OBJECTSHROUD_FOGGED && this.getShroudClearFrame() !== 0) {
      let limit = 2 * LOGICFRAMES_PER_SECOND
      if (object.isEffectivelyDead()) {
        // extend the time, so we can see the dead plane blow up & crash.
        limit += 3 * LOGICFRAMES_PER_SECOND
      }
      if (G.TheGameLogic!.getFrame() < (limit + this.getShroudClearFrame()) >>> 0) {
        // It's been less than 2 seconds since we could see them clear, so keep showing them.
        ss = ObjectShroudStatus.OBJECTSHROUD_CLEAR
      }
    }
    this.setFullyObscuredByShroud(ss >= ObjectShroudStatus.OBJECTSHROUD_FOGGED)
  }

  /** update is called once per frame */
  updateDrawable(): void {
    const now = G.TheGameLogic!.getFrame()
    const obj = this.getObject()

    const clientUpdateModules = this.getClientUpdateModules()
    if (clientUpdateModules) for (const cu of clientUpdateModules) cu.clientUpdate()

    // handle fading in or out
    if (this.m_fadeMode !== FADING_NONE) {
      const numer = fround(this.m_fadeMode === FADING_IN ? this.m_timeElapsedFade : (this.m_timeToFade - this.m_timeElapsedFade) >>> 0)

      this.setDrawableOpacity(fround(numer / fround(this.m_timeToFade)))
      ++this.m_timeElapsedFade

      if (this.m_timeElapsedFade > this.m_timeToFade) this.m_fadeMode = FADING_NONE
    }

    if (this.getTerrainDecalType() !== TERRAIN_DECAL_NONE) {
      const dm = this.getDrawModules()[0]

      if (dm) {
        if (this.m_decalOpacityFadeRate !== 0) {
          // LERP
          dm.setTerrainDecalOpacity(this.m_decalOpacity)
          this.m_decalOpacity = fround(this.m_decalOpacity + this.m_decalOpacityFadeRate)
        }

        if (this.m_decalOpacityFadeRate < 0 && this.m_decalOpacity <= 0) {
          this.m_decalOpacityFadeRate = 0
          this.m_decalOpacity = 0
          this.setTerrainDecal(TERRAIN_DECAL_NONE)
        } else if (this.m_decalOpacityFadeRate > 0 && this.m_decalOpacity >= 1) {
          this.m_decalOpacity = 1
          this.m_decalOpacityFadeRate = 0
          dm.setTerrainDecalOpacity(this.m_decalOpacity)
        }
      }
    } else this.m_decalOpacity = 0

    if (this.m_expirationDate !== 0 && now >= this.m_expirationDate) {
      G.TheGameClient!.destroyDrawable(this)
      return
    }

    if (this.m_flashCount > 0) {
      if (G.TheGameClient!.getFrame() % DRAWABLE_FRAMES_PER_FLASH === 0) {
        const tmp = tintColor
        tmp.setFromInt(this.m_flashColor)
        this.colorFlash(tmp)
        this.m_flashCount--
      }
      // Not in the C++, where whoever was dark without power, or tinted otherwise, has no tint any more behind the flashing.
      this.m_prevTintStatus = 0
    } else {
      // Lets figure out whether we should be changing colors right about now
      // we'll use an ifelseif ladder since we are scanning bits
      if (this.m_prevTintStatus !== this.m_tintStatus) { // edge test
        if (this.m_colorTintEnvelope === null) this.m_colorTintEnvelope = new TintEnvelope()

        if (this.testTintStatus(TINT_STATUS_DISABLED)) { // Disabled has precendence, so it goes first
          this.m_colorTintEnvelope.play(DARK_GRAY_DISABLED_COLOR, 30, 30, SUSTAIN_INDEFINITELY)
        } else if (this.testTintStatus(TINT_STATUS_GAINING_SUBDUAL_DAMAGE)) {
          this.m_colorTintEnvelope.play(SUBDUAL_DAMAGE_COLOR, 150, 150, SUSTAIN_INDEFINITELY)
        } else if (this.testTintStatus(TINT_STATUS_FRENZY)) {
          this.m_colorTintEnvelope.play(this.isKindOf(KindOfType.KINDOF_INFANTRY) ? FRENZY_COLOR_INFANTRY : FRENZY_COLOR, 30, 30, SUSTAIN_INDEFINITELY)
        } else {
          // NO TINTING SHOULD BE PRESENT
          this.m_colorTintEnvelope.release() // head on back to normal, now
        }
      }

      this.m_prevTintStatus = this.m_tintStatus // for next frame
    }

    if (obj) {
      if (!obj.isEffectivelyDead()) this.clearTintStatus(TINT_STATUS_IRRADIATED) // so the res glow stops when not exposed
    }

    if (this.m_colorTintEnvelope) this.m_colorTintEnvelope.update() // defector fx, disable fx, etc...

    if (this.m_selectionFlashEnvelope) this.m_selectionFlashEnvelope.update() // selection flashing

    // If we have an ambient sound, and we aren't currently playing it, attempt to play it now.
    // However, if the attached sound is a one-shot (non-looping) sound, don't restart it -- only
    // start it ONCE. Looping sounds need to keep being restarted, because MilesAudioManager will
    // kill the sound if it gets out of range.
    if (
      this.m_ambientSound &&
      this.m_ambientSoundEnabled &&
      this.m_ambientSoundEnabledFromScript &&
      this.m_ambientSound.m_event.getEventName() !== '' &&
      !this.m_ambientSound.m_event.isCurrentlyPlaying()
    ) {
      let eventInfo = this.m_ambientSound.m_event.getAudioEventInfo()

      if (eventInfo === null && G.TheAudio !== null) {
        // We'll need this in a second anyway so cache it
        G.TheAudio.getInfoForAudioEvent(this.m_ambientSound.m_event)
        eventInfo = this.m_ambientSound.m_event.getAudioEventInfo()
      }

      if (RTS.GENERALS || eventInfo === null || eventInfo.isPermanentSound()) {
        this.startAmbientSound()
      }
    }
  }

  /** Called just after the level loads. Only called for NEW games, not save games. */
  onLevelStart(): void {
    // Make sure the current ambient sound is playing if it should be playing. Needed because
    // the call to startAmbientSound in the constructor is too early to
    // actually start the sound if the constructor is called during level load.
    if (
      this.m_ambientSoundEnabled &&
      this.m_ambientSoundEnabledFromScript &&
      (this.m_ambientSound === null || (this.m_ambientSound.m_event.getEventName() !== '' && !this.m_ambientSound.m_event.isCurrentlyPlaying()))
    ) {
      // Unlike the check in the update() function, we want to do this for looping & one-shot sounds equally
      this.startAmbientSound()
    }
  }

  /** drawable takes care of the details if you spec no color */
  flashAsSelected(color: RGBColor | null = null): void {
    this.touch()
    if (this.m_selectionFlashEnvelope === null) this.m_selectionFlashEnvelope = new TintEnvelope()

    if (color) {
      this.m_selectionFlashEnvelope.play(color, 0, 4)
    } else {
      const obj = this.getObject()
      if (obj) {
        const tempColor = flashColor
        if (G.TheWritableGlobalData!.m_selectionFlashHouseColor) tempColor.setFromInt(obj.getIndicatorColor())
        else tempColor.setFromInt(0xffffffff) // white

        const saturation = G.TheWritableGlobalData!.m_selectionFlashSaturationFactor
        this.saturateRGB(tempColor, saturation)
        this.m_selectionFlashEnvelope.play(tempColor, 0, 4)
      }
    }
  }

  applyPhysicsXform(mtx: Matrix3D | null): void {
    const obj = this.getObject()

    if (!obj || obj.isDisabledByType(DISABLED_HELD) || !G.TheWritableGlobalData!.m_showClientPhysics) {
      return
    }

    let frozen = G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    frozen = frozen || G.TheScriptEngine!.isTimeFrozenScript()
    if (frozen) return
    const info = physicsXformInfo
    info.m_totalPitch = info.m_totalRoll = info.m_totalYaw = info.m_totalZ = 0
    if (this.calcPhysicsXform(info)) {
      mtx!.Translate(0, 0, info.m_totalZ)
      mtx!.Rotate_Y(info.m_totalPitch)
      mtx!.Rotate_X(-info.m_totalRoll)
      mtx!.Rotate_Z(info.m_totalYaw)
    }
  }

  calcPhysicsXform(info: Drawable_PhysicsXformInfo): boolean {
    const obj = this.getObject()
    const ai = obj ? obj.getAIUpdateInterface() : null
    let hasPhysicsXform = false
    if (ai) {
      const locomotor = ai.getCurLocomotor()
      if (locomotor) {
        switch (locomotor.getAppearance()) {
          case LocomotorAppearance.LOCO_WHEELS_FOUR:
            this.calcPhysicsXformWheels(locomotor, info)
            hasPhysicsXform = true
            break
          case LocomotorAppearance.LOCO_MOTORCYCLE:
            this.calcPhysicsXformMotorcycle(locomotor, info)
            hasPhysicsXform = true
            break
          case LocomotorAppearance.LOCO_TREADS:
            this.calcPhysicsXformTreads(locomotor, info)
            hasPhysicsXform = true
            break
          case LocomotorAppearance.LOCO_HOVER:
          case LocomotorAppearance.LOCO_WINGS:
            this.calcPhysicsXformHoverOrWings(locomotor, info)
            hasPhysicsXform = true
            break
          case LocomotorAppearance.LOCO_THRUST:
            this.calcPhysicsXformThrust(locomotor, info)
            hasPhysicsXform = true
            break
        }
      }
    }

    if (hasPhysicsXform) {
      // HOTFIX: Ensure that we are not passing denormalized values back to caller
      // @todo remove hotfix
      if (info.m_totalPitch > -TINY && info.m_totalPitch < TINY) info.m_totalPitch = 0
      if (info.m_totalRoll > -TINY && info.m_totalRoll < TINY) info.m_totalRoll = 0
      if (info.m_totalYaw > -TINY && info.m_totalYaw < TINY) info.m_totalYaw = 0
      if (info.m_totalZ > -TINY && info.m_totalZ < TINY) info.m_totalZ = 0
    }

    return hasPhysicsXform
  }

  calcPhysicsXformThrust(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void {
    if (this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
    const locoInfo = this.m_locoInfo

    const THRUST_ROLL = locomotor!.getThrustRoll()
    const WOBBLE_RATE = locomotor!.getWobbleRate()
    const MAX_WOBBLE = locomotor!.getMaxWobble()
    const MIN_WOBBLE = locomotor!.getMinWobble()

    // this is a kind of quick thrust implementation cause we need scud missiles to wobble *now*,
    // we deal with just adjusting pitch, yaw, and roll just a little bit

    if (WOBBLE_RATE) {
      if (locoInfo.m_wobble >= 1) {
        if (locoInfo.m_pitch < fround(MAX_WOBBLE - fround(WOBBLE_RATE * 2))) {
          locoInfo.m_pitch = fround(locoInfo.m_pitch + WOBBLE_RATE)
          locoInfo.m_yaw = fround(locoInfo.m_yaw + WOBBLE_RATE)
        } else {
          locoInfo.m_pitch = fround(locoInfo.m_pitch + fround(WOBBLE_RATE / 2))
          locoInfo.m_yaw = fround(locoInfo.m_yaw + fround(WOBBLE_RATE / 2))
        }

        if (locoInfo.m_pitch >= MAX_WOBBLE) locoInfo.m_wobble = -1
      } else {
        if (locoInfo.m_pitch >= fround(MIN_WOBBLE + fround(WOBBLE_RATE * 2))) {
          locoInfo.m_pitch = fround(locoInfo.m_pitch - WOBBLE_RATE)
          locoInfo.m_yaw = fround(locoInfo.m_yaw - WOBBLE_RATE)
        } else {
          locoInfo.m_pitch = fround(locoInfo.m_pitch - fround(WOBBLE_RATE / 2))
          locoInfo.m_yaw = fround(locoInfo.m_yaw - fround(WOBBLE_RATE / 2))
        }
        if (locoInfo.m_pitch <= MIN_WOBBLE) locoInfo.m_wobble = 1
      }

      info.m_totalPitch = locoInfo.m_pitch
      info.m_totalYaw = locoInfo.m_yaw
    }

    if (THRUST_ROLL) {
      locoInfo.m_roll = fround(locoInfo.m_roll + THRUST_ROLL)
      info.m_totalRoll = locoInfo.m_roll
    }
  }

  calcPhysicsXformHoverOrWings(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void {
    if (this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
    const locoInfo = this.m_locoInfo

    const ACCEL_PITCH_LIMIT = locomotor!.getAccelPitchLimit()
    const DECEL_PITCH_LIMIT = locomotor!.getDecelPitchLimit()
    const PITCH_STIFFNESS = locomotor!.getPitchStiffness()
    const ROLL_STIFFNESS = locomotor!.getRollStiffness()
    const PITCH_DAMPING = locomotor!.getPitchDamping()
    const ROLL_DAMPING = locomotor!.getRollDamping()
    const Z_VEL_PITCH_COEFF = locomotor!.getPitchByZVelCoef()
    const FORWARD_VEL_COEFF = locomotor!.getForwardVelCoef()
    const LATERAL_VEL_COEFF = locomotor!.getLateralVelCoef()
    const FORWARD_ACCEL_COEFF = locomotor!.getForwardAccelCoef()
    const LATERAL_ACCEL_COEFF = locomotor!.getLateralAccelCoef()
    const UNIFORM_AXIAL_DAMPING = locomotor!.getUniformAxialDamping()

    // get object from logic
    const obj = this.getObject()
    if (obj === null) return

    const ai = obj.getAIUpdateInterface()
    if (ai === null) return

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    // get our position and direction vector
    const dir = this.getUnitDirectionVector2D()
    const accel = physics.getAcceleration()
    const vel = physics.getVelocity()

    locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_pitch) + fround(-PITCH_DAMPING * locoInfo.m_pitchRate))) // spring/damper
    locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_roll) + fround(-ROLL_DAMPING * locoInfo.m_rollRate))) // spring/damper

    locoInfo.m_pitch = fround(locoInfo.m_pitch + fround(locoInfo.m_pitchRate * UNIFORM_AXIAL_DAMPING))
    locoInfo.m_roll = fround(locoInfo.m_roll + fround(locoInfo.m_rollRate * UNIFORM_AXIAL_DAMPING))

    // process chassis acceleration dynamics - damp back towards zero

    locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_accelerationPitch) + fround(-PITCH_DAMPING * locoInfo.m_accelerationPitchRate))) // spring/damper
    locoInfo.m_accelerationPitch = fround(locoInfo.m_accelerationPitch + locoInfo.m_accelerationPitchRate)

    locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_accelerationRoll) + fround(-ROLL_DAMPING * locoInfo.m_accelerationRollRate))) // spring/damper
    locoInfo.m_accelerationRoll = fround(locoInfo.m_accelerationRoll + locoInfo.m_accelerationRollRate)

    // compute total pitch and roll of tank
    info.m_totalPitch = fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch)
    info.m_totalRoll = fround(locoInfo.m_roll + locoInfo.m_accelerationRoll)

    if (physics.isMotive()) {
      if (Z_VEL_PITCH_COEFF !== 0) {
        const TINY_DZ = fround(0.001)
        if (Math.abs(vel.z) > TINY_DZ) {
          const pitch = WWMath.Atan2(vel.z, WWMath.Sqrt(fround(sqr(vel.x) + sqr(vel.y))))
          locoInfo.m_pitch = fround(locoInfo.m_pitch - fround(Z_VEL_PITCH_COEFF * pitch))
        }
      }

      // cause the chassis to pitch & roll in reaction to current speed
      const forwardVel = fround(fround(dir.x * vel.x) + fround(dir.y * vel.y))
      locoInfo.m_pitch = fround(locoInfo.m_pitch + -fround(FORWARD_VEL_COEFF * forwardVel))

      const lateralVel = fround(fround(-dir.y * vel.x) + fround(dir.x * vel.y))
      locoInfo.m_roll = fround(locoInfo.m_roll + -fround(LATERAL_VEL_COEFF * lateralVel))

      // cause the chassis to pitch & roll in reaction to acceleration/deceleration
      const forwardAccel = fround(fround(dir.x * accel.x) + fround(dir.y * accel.y))
      locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + -fround(FORWARD_ACCEL_COEFF * forwardAccel))

      const lateralAccel = fround(fround(-dir.y * accel.x) + fround(dir.x * accel.y))
      locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + -fround(LATERAL_ACCEL_COEFF * lateralAccel))
    }

    // limit acceleration pitch and roll

    if (locoInfo.m_accelerationPitch > DECEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationPitch < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = -ACCEL_PITCH_LIMIT

    if (locoInfo.m_accelerationRoll > DECEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationRoll < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = -ACCEL_PITCH_LIMIT

    const RUDDER_CORRECTION_DEGREE = locomotor!.getRudderCorrectionDegree()
    const RUDDER_CORRECTION_RATE = locomotor!.getRudderCorrectionRate()
    const ELEVATOR_CORRECTION_DEGREE = locomotor!.getElevatorCorrectionDegree()
    const ELEVATOR_CORRECTION_RATE = locomotor!.getElevatorCorrectionRate()

    locoInfo.m_yawModulator = fround(locoInfo.m_yawModulator + RUDDER_CORRECTION_RATE)
    info.m_totalYaw = fround(RUDDER_CORRECTION_DEGREE * Sin(locoInfo.m_yawModulator))
    locoInfo.m_pitchModulator = fround(locoInfo.m_pitchModulator + ELEVATOR_CORRECTION_RATE)
    info.m_totalPitch = fround(info.m_totalPitch + fround(ELEVATOR_CORRECTION_DEGREE * Cos(locoInfo.m_pitchModulator)))

    info.m_totalZ = 0
  }

  calcPhysicsXformTreads(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void {
    if (this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
    const locoInfo = this.m_locoInfo

    const OVERLAP_SHRINK_FACTOR = fround(0.8)
    const FLATTENED_OBJECT_HEIGHT = 0.5
    const LEAVE_OVERLAP_PITCH_KICK = fround(PI / 128)
    const OVERLAP_ROUGH_VIBRATION_FACTOR = 5
    const MAX_ROUGH_VIBRATION = 0.5
    const ACCEL_PITCH_LIMIT = locomotor!.getAccelPitchLimit()
    const DECEL_PITCH_LIMIT = locomotor!.getDecelPitchLimit()
    const PITCH_STIFFNESS = locomotor!.getPitchStiffness()
    const ROLL_STIFFNESS = locomotor!.getRollStiffness()
    const PITCH_DAMPING = locomotor!.getPitchDamping()
    const ROLL_DAMPING = locomotor!.getRollDamping()
    const FORWARD_ACCEL_COEFF = locomotor!.getForwardAccelCoef()
    const LATERAL_ACCEL_COEFF = locomotor!.getLateralAccelCoef()
    const UNIFORM_AXIAL_DAMPING = locomotor!.getUniformAxialDamping()

    // get object from logic
    const obj = this.getObject()
    if (obj === null) return

    const ai = obj.getAIUpdateInterface()
    if (ai === null) return

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    // get our position and direction vector
    const pos = this.getPosition()
    const dir = this.getUnitDirectionVector2D()
    const accel = physics.getAcceleration()
    const vel = physics.getVelocity()

    // compute perpendicular (2d)
    perp.x = -dir.y
    perp.y = dir.x
    perp.z = 0

    // find pitch and roll of terrain under chassis
    G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer(), normal)

    // override surface normal if we are overlapping another object - crushing it
    let overlapZ = 0

    // get object we are currently overlapping, if any
    let overlapped = G.TheGameLogic!.findObjectByID(physics.getCurrentOverlap())
    if (overlapped && overlapped.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
      overlapped = null // We just smash through shrubbery.  jba.
    }

    if (overlapped) {
      const overPos = overlapped.getPosition()
      const dx = fround(overPos.x - pos.x)
      const dy = fround(overPos.y - pos.y)
      const centerDistSqr = fround(sqr(dx) + sqr(dy))

      // compute maximum distance between objects, if their edges just touched
      const ourSize = this.getDrawableGeometryInfo().getBoundingCircleRadius()
      const otherSize = overlapped.getGeometryInfo().getBoundingCircleRadius()
      let maxCenterDist = fround(otherSize + ourSize)

      // shrink the overlap distance a bit to avoid floating
      maxCenterDist = fround(maxCenterDist * OVERLAP_SHRINK_FACTOR)
      if (centerDistSqr < sqr(maxCenterDist)) {
        const centerDist = WWMath.Sqrtf(centerDistSqr)
        let amount = fround(1 - fround(centerDist / maxCenterDist))
        if (amount < 0) amount = 0
        else if (amount > 1) amount = 1

        // rough vibrations proportional to speed when we drive over something
        let rough = fround(fround(fround(vel.x * vel.x) + fround(vel.y * vel.y)) * OVERLAP_ROUGH_VIBRATION_FACTOR)
        if (rough > MAX_ROUGH_VIBRATION) rough = MAX_ROUGH_VIBRATION

        let height = overlapped.getGeometryInfo().getMaxHeightAbovePosition()

        // do not "go up" flattened crushed things
        let flat = false
        if (
          overlapped.isKindOf(KindOfType.KINDOF_LOW_OVERLAPPABLE) ||
          overlapped.isKindOf(KindOfType.KINDOF_INFANTRY) ||
          (overlapped.getBodyModule()!.getFrontCrushed() && overlapped.getBodyModule()!.getBackCrushed())
        ) {
          flat = true
          height = FLATTENED_OBJECT_HEIGHT
        }

        if (amount < FLATTENED_OBJECT_HEIGHT && flat === false) {
          overlapZ = fround(fround(height * 2) * amount)

          // compute vector along "surface"
          // not proportional to actual geometry to avoid overlay steep inclines, etc
          v.x = fround(dx / centerDist)
          v.y = fround(dy / centerDist)
          v.z = fround(0.2)

          up.x = GameClientRandomValueReal(-rough, rough)
          up.y = GameClientRandomValueReal(-rough, rough)
          up.z = 1
          up.normalize()

          Coord3D.crossProduct(v, up, prp)
          Coord3D.crossProduct(prp, v, normal)

          // compute unit normal
          normal.normalize()
        } else {
          // sitting on top of object
          overlapZ = height

          normal.x = GameClientRandomValueReal(-rough, rough)
          normal.y = GameClientRandomValueReal(-rough, rough)
          normal.z = 1
          normal.normalize()
        }
      }
    } else { // no overlap this frame
      // if we had an overlap last frame, and we're now in the air, give a
      // kick to the pitch for effect
      if (physics.getPreviousOverlap() !== ObjectID.INVALID_ID && locoInfo.m_overlapZ > 0) locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + LEAVE_OVERLAP_PITCH_KICK)
    }

    let dot = fround(fround(normal.x * dir.x) + fround(normal.y * dir.y))
    const groundPitch = fround(dot * fround(PI / 2))

    dot = fround(fround(normal.x * perp.x) + fround(normal.y * perp.y))
    const groundRoll = fround(dot * fround(PI / 2))

    // process chassis suspension dynamics - damp back towards groundPitch

    // the ground can only push back if we're touching it
    if (overlapped || locoInfo.m_overlapZ <= 0) {
      locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(fround(-PITCH_STIFFNESS * fround(locoInfo.m_pitch - groundPitch)) + fround(-PITCH_DAMPING * locoInfo.m_pitchRate))) // spring/damper
      if (locoInfo.m_pitchRate > 0) locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate * 0.5)

      locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(-ROLL_STIFFNESS * fround(locoInfo.m_roll - groundRoll)) + fround(-ROLL_DAMPING * locoInfo.m_rollRate))) // spring/damper
    }

    locoInfo.m_pitch = fround(locoInfo.m_pitch + fround(locoInfo.m_pitchRate * UNIFORM_AXIAL_DAMPING))
    locoInfo.m_roll = fround(locoInfo.m_roll + fround(locoInfo.m_rollRate * UNIFORM_AXIAL_DAMPING))

    // process chassis recoil dynamics - damp back towards zero

    locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_accelerationPitch) + fround(-PITCH_DAMPING * locoInfo.m_accelerationPitchRate))) // spring/damper
    locoInfo.m_accelerationPitch = fround(locoInfo.m_accelerationPitch + locoInfo.m_accelerationPitchRate)

    locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_accelerationRoll) + fround(-ROLL_DAMPING * locoInfo.m_accelerationRollRate))) // spring/damper
    locoInfo.m_accelerationRoll = fround(locoInfo.m_accelerationRoll + locoInfo.m_accelerationRollRate)

    // compute total pitch and roll of tank
    info.m_totalPitch = fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch)
    info.m_totalRoll = fround(locoInfo.m_roll + locoInfo.m_accelerationRoll)

    if (physics.isMotive()) {
      // cause the chassis to pitch & roll in reaction to acceleration/deceleration
      const forwardAccel = fround(fround(dir.x * accel.x) + fround(dir.y * accel.y))
      locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + -fround(FORWARD_ACCEL_COEFF * forwardAccel))

      const lateralAccel = fround(fround(-dir.y * accel.x) + fround(dir.x * accel.y))
      locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + -fround(LATERAL_ACCEL_COEFF * lateralAccel))
    }

    // limit recoil pitch and roll

    if (locoInfo.m_accelerationPitch > DECEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationPitch < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = -ACCEL_PITCH_LIMIT

    if (locoInfo.m_accelerationRoll > DECEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationRoll < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = -ACCEL_PITCH_LIMIT

    // adjust z
    if (overlapZ > locoInfo.m_overlapZ) {
      locoInfo.m_overlapZ = overlapZ
      /// @todo Z needs to accelerate/decelerate, not be directly set (MSB)
      locoInfo.m_overlapZVel = 0
    }

    const ztmp = fround(locoInfo.m_overlapZ / 2)

    // do fake Z physics
    if (locoInfo.m_overlapZ > 0) {
      locoInfo.m_overlapZVel = fround(locoInfo.m_overlapZVel - fround(0.2))
      locoInfo.m_overlapZ = fround(locoInfo.m_overlapZ + locoInfo.m_overlapZVel)
    }

    if (locoInfo.m_overlapZ <= 0) {
      locoInfo.m_overlapZ = 0
      locoInfo.m_overlapZVel = 0
    }
    info.m_totalZ = ztmp
  }

  calcPhysicsXformWheels(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void {
    if (this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
    const locoInfo = this.m_locoInfo
    const wheelInfo = locoInfo.m_wheelInfo

    const ACCEL_PITCH_LIMIT = locomotor!.getAccelPitchLimit()
    const DECEL_PITCH_LIMIT = locomotor!.getDecelPitchLimit()
    const BOUNCE_ANGLE_KICK = locomotor!.getBounceKick()
    const PITCH_STIFFNESS = locomotor!.getPitchStiffness()
    const ROLL_STIFFNESS = locomotor!.getRollStiffness()
    const PITCH_DAMPING = locomotor!.getPitchDamping()
    const ROLL_DAMPING = locomotor!.getRollDamping()
    const FORWARD_ACCEL_COEFF = locomotor!.getForwardAccelCoef()
    const LATERAL_ACCEL_COEFF = locomotor!.getLateralAccelCoef()
    const UNIFORM_AXIAL_DAMPING = locomotor!.getUniformAxialDamping()

    const MAX_SUSPENSION_EXTENSION = locomotor!.getMaxWheelExtension()
    const WHEEL_ANGLE = locomotor!.getWheelTurnAngle()

    const DO_WHEELS = locomotor!.hasSuspension()

    // get object from logic
    const obj = this.getObject()
    if (obj === null) return

    const ai = obj.getAIUpdateInterface()
    if (ai === null) return

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    // get our position and direction vector
    const pos = this.getPosition()
    const dir = this.getUnitDirectionVector2D()
    const accel = physics.getAcceleration()

    // compute perpendicular (2d)
    perp.x = -dir.y
    perp.y = dir.x
    perp.z = 0

    // find pitch and roll of terrain under chassis
    const hheight = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer(), normal)

    let dot = fround(fround(normal.x * dir.x) + fround(normal.y * dir.y))
    const groundPitch = fround(dot * fround(PI / 2))

    dot = fround(fround(normal.x * perp.x) + fround(normal.y * perp.y))
    const groundRoll = fround(dot * fround(PI / 2))

    const airborne = obj.isSignificantlyAboveTerrain()

    if (airborne) {
      if (DO_WHEELS) {
        // Wheels extend when airborne.
        wheelInfo.m_framesAirborne = 0
        wheelInfo.m_framesAirborneCounter++
        if (fround(pos.z - hheight) > -MAX_SUSPENSION_EXTENSION) {
          wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(MAX_SUSPENSION_EXTENSION - wheelInfo.m_rearLeftHeightOffset) / 2))
          wheelInfo.m_rearRightHeightOffset = fround(wheelInfo.m_rearRightHeightOffset + fround(fround(MAX_SUSPENSION_EXTENSION - wheelInfo.m_rearRightHeightOffset) / 2))
        } else {
          wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(0 - wheelInfo.m_rearLeftHeightOffset) / 2))
          wheelInfo.m_rearRightHeightOffset = fround(wheelInfo.m_rearRightHeightOffset + fround(fround(0 - wheelInfo.m_rearRightHeightOffset) / 2))
        }
      }
      // Calculate suspension info.
      const length = obj.getGeometryInfo().getMajorRadius()
      const width = obj.getGeometryInfo().getMinorRadius()
      const pitchHeight = fround(length * Sin(fround(fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch) - groundPitch)))
      const rollHeight = fround(width * Sin(fround(fround(locoInfo.m_roll + locoInfo.m_accelerationRoll) - groundRoll)))
      info.m_totalZ = fround(fround(Math.abs(pitchHeight) / 4) + fround(Math.abs(rollHeight) / 4))
      return // maintain the same orientation while we fly through the air.
    }

    // Bouncy.
    const curSpeed = physics.getVelocityMagnitude()
    const maxSpeed = ai.getCurLocomotorSpeed()
    if (!airborne && curSpeed > fround(maxSpeed / 10)) {
      const factor = fround(curSpeed / maxSpeed)
      if (
        Math.abs(locoInfo.m_pitchRate) < fround(fround(factor * BOUNCE_ANGLE_KICK) / 4) &&
        Math.abs(locoInfo.m_rollRate) < fround(fround(factor * BOUNCE_ANGLE_KICK) / 8)
      ) {
        // do the bouncy.
        switch (GameClientRandomValue(0, 3)) {
          case 0:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate - fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate - fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 1:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate - fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 2:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate - fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 3:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
        }
      }
    }

    // process chassis suspension dynamics - damp back towards groundPitch

    // the ground can only push back if we're touching it
    if (!airborne) {
      locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(fround(-PITCH_STIFFNESS * fround(locoInfo.m_pitch - groundPitch)) + fround(-PITCH_DAMPING * locoInfo.m_pitchRate))) // spring/damper
      if (locoInfo.m_pitchRate > 0) locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate * 0.5)

      locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(-ROLL_STIFFNESS * fround(locoInfo.m_roll - groundRoll)) + fround(-ROLL_DAMPING * locoInfo.m_rollRate))) // spring/damper
    }

    locoInfo.m_pitch = fround(locoInfo.m_pitch + fround(locoInfo.m_pitchRate * UNIFORM_AXIAL_DAMPING))
    locoInfo.m_roll = fround(locoInfo.m_roll + fround(locoInfo.m_rollRate * UNIFORM_AXIAL_DAMPING))

    // process chassis acceleration dynamics - damp back towards zero

    locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_accelerationPitch) + fround(-PITCH_DAMPING * locoInfo.m_accelerationPitchRate))) // spring/damper
    locoInfo.m_accelerationPitch = fround(locoInfo.m_accelerationPitch + locoInfo.m_accelerationPitchRate)

    locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_accelerationRoll) + fround(-ROLL_DAMPING * locoInfo.m_accelerationRollRate))) // spring/damper
    locoInfo.m_accelerationRoll = fround(locoInfo.m_accelerationRoll + locoInfo.m_accelerationRollRate)

    // compute total pitch and roll of tank
    info.m_totalPitch = fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch)
    info.m_totalRoll = fround(locoInfo.m_roll + locoInfo.m_accelerationRoll)

    if (physics.isMotive()) {
      // cause the chassis to pitch & roll in reaction to acceleration/deceleration
      const forwardAccel = fround(fround(dir.x * accel.x) + fround(dir.y * accel.y))
      locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + -fround(FORWARD_ACCEL_COEFF * forwardAccel))

      const lateralAccel = fround(fround(-dir.y * accel.x) + fround(dir.x * accel.y))
      locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + -fround(LATERAL_ACCEL_COEFF * lateralAccel))
    }

    // limit acceleration pitch and roll

    if (locoInfo.m_accelerationPitch > DECEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationPitch < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = -ACCEL_PITCH_LIMIT

    if (locoInfo.m_accelerationRoll > DECEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationRoll < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = -ACCEL_PITCH_LIMIT

    info.m_totalZ = 0

    // Calculate suspension info.
    const length = obj.getGeometryInfo().getMajorRadius()
    const width = obj.getGeometryInfo().getMinorRadius()
    const pitchHeight = fround(length * Sin(fround(info.m_totalPitch - groundPitch)))
    const rollHeight = fround(width * Sin(fround(info.m_totalRoll - groundRoll)))
    if (DO_WHEELS) {
      // calculate each wheel position
      wheelInfo.m_framesAirborne = wheelInfo.m_framesAirborneCounter
      wheelInfo.m_framesAirborneCounter = 0
      newInfo.set(wheelInfo)
      const rotation = physics.getTurning()
      if (rotation === PhysicsTurningType.TURN_NEGATIVE) {
        newInfo.m_wheelAngle = -WHEEL_ANGLE
      } else if (rotation === PhysicsTurningType.TURN_POSITIVE) {
        newInfo.m_wheelAngle = WHEEL_ANGLE
      } else {
        newInfo.m_wheelAngle = 0
      }
      if (physics.getForwardSpeed2D() < 0) {
        // if we're moving backwards, the wheels rotate in the opposite direction.
        newInfo.m_wheelAngle = -newInfo.m_wheelAngle
      }

      // we're going to add the angle to the current wheel rotation ... but we're going to
      // divide that number to add small angles.  This allows for "smoother" wheel turning
      // transitions ... and when the AI has things move in a straight line, since it's
      // constantly telling the object to go left, go straight, go right, go straight,
      // etc, this smaller angle we'll be adding covers the constant wheel shifting
      // left and right when moving in a relatively straight line
      wheelInfo.m_wheelAngle = fround(wheelInfo.m_wheelAngle + fround(fround(newInfo.m_wheelAngle - wheelInfo.m_wheelAngle) / WHEEL_SMOOTHNESS))

      const SPRING_FACTOR = fround(0.9)
      if (pitchHeight < 0) { // Front raising up
        newInfo.m_frontLeftHeightOffset = fround(SPRING_FACTOR * fround(fround(pitchHeight / 3) + fround(pitchHeight / 2)))
        newInfo.m_frontRightHeightOffset = fround(SPRING_FACTOR * fround(fround(pitchHeight / 3) + fround(pitchHeight / 2)))
        newInfo.m_rearLeftHeightOffset = fround(fround(-pitchHeight / 2) + fround(pitchHeight / 4))
        newInfo.m_rearRightHeightOffset = fround(fround(-pitchHeight / 2) + fround(pitchHeight / 4))
      } else { // Back rasing up.
        newInfo.m_frontLeftHeightOffset = fround(fround(-pitchHeight / 4) + fround(pitchHeight / 2))
        newInfo.m_frontRightHeightOffset = fround(fround(-pitchHeight / 4) + fround(pitchHeight / 2))
        newInfo.m_rearLeftHeightOffset = fround(SPRING_FACTOR * fround(fround(-pitchHeight / 2) + fround(-pitchHeight / 3)))
        newInfo.m_rearRightHeightOffset = fround(SPRING_FACTOR * fround(fround(-pitchHeight / 2) + fround(-pitchHeight / 3)))
      }
      if (rollHeight > 0) { // Right raising up
        newInfo.m_frontRightHeightOffset = fround(newInfo.m_frontRightHeightOffset + fround(-SPRING_FACTOR * fround(fround(rollHeight / 3) + fround(rollHeight / 2))))
        newInfo.m_rearRightHeightOffset = fround(newInfo.m_rearRightHeightOffset + fround(-SPRING_FACTOR * fround(fround(rollHeight / 3) + fround(rollHeight / 2))))
        newInfo.m_rearLeftHeightOffset = fround(newInfo.m_rearLeftHeightOffset + fround(fround(rollHeight / 2) - fround(rollHeight / 4)))
        newInfo.m_frontLeftHeightOffset = fround(newInfo.m_frontLeftHeightOffset + fround(fround(rollHeight / 2) - fround(rollHeight / 4)))
      } else { // Left rasing up.
        newInfo.m_frontRightHeightOffset = fround(newInfo.m_frontRightHeightOffset + fround(fround(-rollHeight / 2) + fround(rollHeight / 4)))
        newInfo.m_rearRightHeightOffset = fround(newInfo.m_rearRightHeightOffset + fround(fround(-rollHeight / 2) + fround(rollHeight / 4)))
        newInfo.m_rearLeftHeightOffset = fround(newInfo.m_rearLeftHeightOffset + fround(SPRING_FACTOR * fround(fround(rollHeight / 3) + fround(rollHeight / 2))))
        newInfo.m_frontLeftHeightOffset = fround(newInfo.m_frontLeftHeightOffset + fround(SPRING_FACTOR * fround(fround(rollHeight / 3) + fround(rollHeight / 2))))
      }
      if (newInfo.m_frontLeftHeightOffset < wheelInfo.m_frontLeftHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_frontLeftHeightOffset = fround(wheelInfo.m_frontLeftHeightOffset + fround(fround(newInfo.m_frontLeftHeightOffset - wheelInfo.m_frontLeftHeightOffset) / 2))
      } else {
        wheelInfo.m_frontLeftHeightOffset = newInfo.m_frontLeftHeightOffset
      }
      if (newInfo.m_frontRightHeightOffset < wheelInfo.m_frontRightHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_frontRightHeightOffset = fround(wheelInfo.m_frontRightHeightOffset + fround(fround(newInfo.m_frontRightHeightOffset - wheelInfo.m_frontRightHeightOffset) / 2))
      } else {
        wheelInfo.m_frontRightHeightOffset = newInfo.m_frontRightHeightOffset
      }
      if (newInfo.m_rearLeftHeightOffset < wheelInfo.m_rearLeftHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(newInfo.m_rearLeftHeightOffset - wheelInfo.m_rearLeftHeightOffset) / 2))
      } else {
        wheelInfo.m_rearLeftHeightOffset = newInfo.m_rearLeftHeightOffset
      }
      if (newInfo.m_rearRightHeightOffset < wheelInfo.m_rearRightHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_rearRightHeightOffset = fround(wheelInfo.m_rearRightHeightOffset + fround(fround(newInfo.m_rearRightHeightOffset - wheelInfo.m_rearRightHeightOffset) / 2))
      } else {
        wheelInfo.m_rearRightHeightOffset = newInfo.m_rearRightHeightOffset
      }
      if (wheelInfo.m_frontLeftHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_frontLeftHeightOffset = MAX_SUSPENSION_EXTENSION
      }
      if (wheelInfo.m_frontRightHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_frontRightHeightOffset = MAX_SUSPENSION_EXTENSION
      }
      if (wheelInfo.m_rearLeftHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_rearLeftHeightOffset = MAX_SUSPENSION_EXTENSION
      }
      if (wheelInfo.m_rearRightHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_rearRightHeightOffset = MAX_SUSPENSION_EXTENSION
      }
    }
    // If we are > 22 degrees, need to raise height;
    let divisor = 4
    const pitch = Math.abs(fround(info.m_totalPitch - groundPitch))

    if (pitch > fround(PI / 8)) {
      divisor = fround(fround(fround(fround(4 * PI) / 8) + fround(1 * fround(pitch - fround(PI / 8)))) / pitch)
    }
    info.m_totalZ = fround(info.m_totalZ + fround(Math.abs(pitchHeight) / divisor))
    info.m_totalZ = fround(info.m_totalZ + fround(Math.abs(rollHeight) / divisor))
  }

  calcPhysicsXformMotorcycle(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void {
    if (this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
    const locoInfo = this.m_locoInfo
    const wheelInfo = locoInfo.m_wheelInfo

    const ACCEL_PITCH_LIMIT = locomotor!.getAccelPitchLimit()
    const DECEL_PITCH_LIMIT = locomotor!.getDecelPitchLimit()
    const BOUNCE_ANGLE_KICK = locomotor!.getBounceKick()
    const PITCH_STIFFNESS = locomotor!.getPitchStiffness()
    const ROLL_STIFFNESS = locomotor!.getRollStiffness()
    const PITCH_DAMPING = locomotor!.getPitchDamping()
    const ROLL_DAMPING = locomotor!.getRollDamping()
    const FORWARD_ACCEL_COEFF = locomotor!.getForwardAccelCoef()
    const LATERAL_ACCEL_COEFF = locomotor!.getLateralAccelCoef()
    const UNIFORM_AXIAL_DAMPING = locomotor!.getUniformAxialDamping()

    const MAX_SUSPENSION_EXTENSION = locomotor!.getMaxWheelExtension()
    const WHEEL_ANGLE = locomotor!.getWheelTurnAngle()

    const DO_WHEELS = locomotor!.hasSuspension()

    // get object from logic
    const obj = this.getObject()
    if (obj === null) return

    const ai = obj.getAIUpdateInterface()
    if (ai === null) return

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    // get our position and direction vector
    const pos = this.getPosition()
    const dir = this.getUnitDirectionVector2D()
    const accel = physics.getAcceleration()

    // compute perpendicular (2d)
    perp.x = -dir.y
    perp.y = dir.x
    perp.z = 0

    // find pitch and roll of terrain under chassis
    const hheight = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer(), normal)

    let dot = fround(fround(normal.x * dir.x) + fround(normal.y * dir.y))
    const groundPitch = fround(dot * fround(PI / 2))

    dot = fround(fround(normal.x * perp.x) + fround(normal.y * perp.y))
    const groundRoll = fround(dot * fround(PI / 2))

    const airborne = obj.isSignificantlyAboveTerrain()

    if (airborne) {
      if (DO_WHEELS) {
        // Wheels extend when airborne.
        wheelInfo.m_framesAirborne = 0
        wheelInfo.m_framesAirborneCounter++
        if (fround(pos.z - hheight) > -MAX_SUSPENSION_EXTENSION) {
          wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(MAX_SUSPENSION_EXTENSION - wheelInfo.m_rearLeftHeightOffset) / 2))
          wheelInfo.m_rearRightHeightOffset = wheelInfo.m_rearLeftHeightOffset
        } else {
          wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(0 - wheelInfo.m_rearLeftHeightOffset) / 2))
          wheelInfo.m_rearRightHeightOffset = wheelInfo.m_rearLeftHeightOffset
        }
      }
      // Calculate suspension info.
      const length = obj.getGeometryInfo().getMajorRadius()
      const pitchHeight = fround(length * Sin(fround(fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch) - groundPitch)))
      info.m_totalZ = fround(Math.abs(pitchHeight) / 4)
    }

    // Bouncy.
    const curSpeed = physics.getVelocityMagnitude()
    const maxSpeed = ai.getCurLocomotorSpeed()
    if (!airborne && curSpeed > fround(maxSpeed / 10)) {
      const factor = fround(curSpeed / maxSpeed)
      if (
        Math.abs(locoInfo.m_pitchRate) < fround(fround(factor * BOUNCE_ANGLE_KICK) / 4) &&
        Math.abs(locoInfo.m_rollRate) < fround(fround(factor * BOUNCE_ANGLE_KICK) / 8)
      ) {
        // do the bouncy.
        switch (GameClientRandomValue(0, 3)) {
          case 0:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate - fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate - fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 1:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate - fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 2:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate - fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
          case 3:
            locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(BOUNCE_ANGLE_KICK * factor))
            locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(BOUNCE_ANGLE_KICK * factor) / 2))
            break
        }
      }
    }

    // process chassis suspension dynamics - damp back towards groundPitch

    // the ground can only push back if we're touching it
    if (!airborne) {
      locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(fround(-PITCH_STIFFNESS * fround(locoInfo.m_pitch - groundPitch)) + fround(-PITCH_DAMPING * locoInfo.m_pitchRate))) // spring/damper
      locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(-ROLL_STIFFNESS * fround(locoInfo.m_roll - groundRoll)) + fround(-ROLL_DAMPING * locoInfo.m_rollRate))) // spring/damper
    } else {
      // Autolevel
      locoInfo.m_pitchRate = fround(locoInfo.m_pitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_pitch) + fround(-PITCH_DAMPING * locoInfo.m_pitchRate))) // spring/damper
      locoInfo.m_rollRate = fround(locoInfo.m_rollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_roll) + fround(-ROLL_DAMPING * locoInfo.m_rollRate))) // spring/damper
    }

    locoInfo.m_pitch = fround(locoInfo.m_pitch + fround(locoInfo.m_pitchRate * UNIFORM_AXIAL_DAMPING))
    locoInfo.m_roll = fround(locoInfo.m_roll + fround(locoInfo.m_rollRate * UNIFORM_AXIAL_DAMPING))

    // process chassis acceleration dynamics - damp back towards zero

    locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + fround(fround(-PITCH_STIFFNESS * locoInfo.m_accelerationPitch) + fround(-PITCH_DAMPING * locoInfo.m_accelerationPitchRate))) // spring/damper
    locoInfo.m_accelerationPitch = fround(locoInfo.m_accelerationPitch + locoInfo.m_accelerationPitchRate)

    locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + fround(fround(-ROLL_STIFFNESS * locoInfo.m_accelerationRoll) + fround(-ROLL_DAMPING * locoInfo.m_accelerationRollRate))) // spring/damper
    locoInfo.m_accelerationRoll = fround(locoInfo.m_accelerationRoll + locoInfo.m_accelerationRollRate)

    // compute total pitch and roll of tank
    info.m_totalPitch = fround(locoInfo.m_pitch + locoInfo.m_accelerationPitch)

    // Meant to clamp the roll of motorcycles, but no number is above 0.5 and below -0.5, so they never roll.
    const unclampedRoll = fround(locoInfo.m_roll + locoInfo.m_accelerationRoll)
    info.m_totalRoll = unclampedRoll > 0.5 && unclampedRoll < -0.5 ? unclampedRoll : 0

    if (physics.isMotive()) {
      // cause the chassis to pitch & roll in reaction to acceleration/deceleration
      const forwardAccel = fround(fround(dir.x * accel.x) + fround(dir.y * accel.y))
      locoInfo.m_accelerationPitchRate = fround(locoInfo.m_accelerationPitchRate + -fround(FORWARD_ACCEL_COEFF * forwardAccel))

      const lateralAccel = fround(fround(-dir.y * accel.x) + fround(dir.x * accel.y))
      locoInfo.m_accelerationRollRate = fround(locoInfo.m_accelerationRollRate + -fround(LATERAL_ACCEL_COEFF * lateralAccel))
    }

    // limit acceleration pitch and roll

    if (locoInfo.m_accelerationPitch > DECEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationPitch < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationPitch = -ACCEL_PITCH_LIMIT

    if (locoInfo.m_accelerationRoll > DECEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = DECEL_PITCH_LIMIT
    else if (locoInfo.m_accelerationRoll < -ACCEL_PITCH_LIMIT) locoInfo.m_accelerationRoll = -ACCEL_PITCH_LIMIT

    info.m_totalZ = 0

    // Calculate suspension info.
    const length = obj.getGeometryInfo().getMajorRadius()
    const width = obj.getGeometryInfo().getMinorRadius()
    const pitchHeight = fround(length * Sin(fround(info.m_totalPitch - groundPitch)))
    const rollHeight = fround(width * Sin(fround(info.m_totalRoll - groundRoll)))
    if (DO_WHEELS) {
      // calculate each wheel position
      wheelInfo.m_framesAirborne = wheelInfo.m_framesAirborneCounter
      wheelInfo.m_framesAirborneCounter = 0
      newInfo.set(wheelInfo)
      const rotation = physics.getTurning()
      if (rotation === PhysicsTurningType.TURN_NEGATIVE) {
        newInfo.m_wheelAngle = -WHEEL_ANGLE
      } else if (rotation === PhysicsTurningType.TURN_POSITIVE) {
        newInfo.m_wheelAngle = WHEEL_ANGLE
      } else {
        newInfo.m_wheelAngle = 0
      }
      if (physics.getForwardSpeed2D() < 0) {
        // if we're moving backwards, the wheels rotate in the opposite direction.
        newInfo.m_wheelAngle = -newInfo.m_wheelAngle
      }

      // See calcPhysicsXformWheels for why only a part of the angle is added.
      wheelInfo.m_wheelAngle = fround(wheelInfo.m_wheelAngle + fround(fround(newInfo.m_wheelAngle - wheelInfo.m_wheelAngle) / WHEEL_SMOOTHNESS))

      const SPRING_FACTOR = fround(0.9)
      if (pitchHeight < 0) {
        // Front raising up
        newInfo.m_frontLeftHeightOffset = fround(SPRING_FACTOR * fround(fround(pitchHeight / 3) + fround(pitchHeight / 2)))
        newInfo.m_rearLeftHeightOffset = fround(fround(-pitchHeight / 2) + fround(pitchHeight / 4))
        newInfo.m_frontRightHeightOffset = newInfo.m_frontLeftHeightOffset
        newInfo.m_rearRightHeightOffset = newInfo.m_rearLeftHeightOffset
      } else {
        // Back raising up.
        newInfo.m_frontLeftHeightOffset = fround(fround(-pitchHeight / 4) + fround(pitchHeight / 2))
        newInfo.m_rearLeftHeightOffset = fround(SPRING_FACTOR * fround(fround(-pitchHeight / 2) + fround(-pitchHeight / 3)))
        newInfo.m_frontRightHeightOffset = newInfo.m_frontLeftHeightOffset
        newInfo.m_rearRightHeightOffset = newInfo.m_rearLeftHeightOffset
      }
      if (newInfo.m_frontLeftHeightOffset < wheelInfo.m_frontLeftHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_frontLeftHeightOffset = fround(wheelInfo.m_frontLeftHeightOffset + fround(fround(newInfo.m_frontLeftHeightOffset - wheelInfo.m_frontLeftHeightOffset) / 2))
        wheelInfo.m_frontRightHeightOffset = wheelInfo.m_frontLeftHeightOffset
      } else {
        wheelInfo.m_frontLeftHeightOffset = newInfo.m_frontLeftHeightOffset
        wheelInfo.m_frontRightHeightOffset = newInfo.m_frontLeftHeightOffset
      }
      if (newInfo.m_rearLeftHeightOffset < wheelInfo.m_rearLeftHeightOffset) {
        // If it's going down, dampen the movement a bit
        wheelInfo.m_rearLeftHeightOffset = fround(wheelInfo.m_rearLeftHeightOffset + fround(fround(newInfo.m_rearLeftHeightOffset - wheelInfo.m_rearLeftHeightOffset) / 2))
        wheelInfo.m_rearRightHeightOffset = wheelInfo.m_rearLeftHeightOffset
      } else {
        wheelInfo.m_rearLeftHeightOffset = newInfo.m_rearLeftHeightOffset
        wheelInfo.m_rearRightHeightOffset = newInfo.m_rearLeftHeightOffset
      }
      if (wheelInfo.m_frontLeftHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_frontLeftHeightOffset = MAX_SUSPENSION_EXTENSION
        wheelInfo.m_frontRightHeightOffset = MAX_SUSPENSION_EXTENSION
      }
      if (wheelInfo.m_rearLeftHeightOffset < MAX_SUSPENSION_EXTENSION) {
        wheelInfo.m_rearLeftHeightOffset = MAX_SUSPENSION_EXTENSION
        wheelInfo.m_rearRightHeightOffset = MAX_SUSPENSION_EXTENSION
      }
    }
    // If we are > 22 degrees, need to raise height;
    let divisor = 4
    const pitch = Math.abs(fround(info.m_totalPitch - groundPitch))

    if (pitch > fround(PI / 8)) {
      divisor = fround(fround(fround(fround(4 * PI) / 8) + fround(1 * fround(pitch - fround(PI / 8)))) / pitch)
    }

    if (!airborne) {
      info.m_totalZ = fround(info.m_totalZ + fround(Math.abs(pitchHeight) / divisor))
      info.m_totalZ = fround(info.m_totalZ + fround(Math.abs(rollHeight) / divisor))
    }
  }

  /** decodes the current previous damage type and sets the ambient sound set from that. */
  getAmbientSoundByDamage(dt: BodyDamageType): AudioEventRTS {
    switch (dt) {
      case BODY_DAMAGED:
        return this.getTemplate()!.getSoundAmbientDamaged()
      case BODY_REALLYDAMAGED:
        return this.getTemplate()!.getSoundAmbientReallyDamaged()
      case BODY_RUBBLE:
        return this.getTemplate()!.getSoundAmbientRubble()
      case BODY_PRISTINE:
      default:
        return this.getTemplate()!.getSoundAmbient()
    }
  }

  setStealthLook(look: StealthLookType): void {
    this.touch()
    if (look !== this.m_stealthLook) {
      this.m_stealthOpacity = 1 // assume not transparent
      switch (look) {
        case STEALTHLOOK_NONE:
          this.m_hiddenByStealth = false
          this.m_secondMaterialPassOpacity = 0
          break

        case STEALTHLOOK_VISIBLE_FRIENDLY:
        case STEALTHLOOK_VISIBLE_FRIENDLY_DETECTED: {
          let opacity = G.TheWritableGlobalData!.m_stealthFriendlyOpacity

          const obj = this.getObject()
          if (obj) {
            // Try to get the stealthupdate module and see if the opacity value is overriden.
            const stealth = obj.getStealth()
            if (stealth) {
              if (stealth.isDisguised()) {
                // Disguised objects drive the opacity level directly, hence the break.
                this.m_hiddenByStealth = false
                break
              } else {
                const friendlyOpacity = stealth.getFriendlyOpacity()
                if (friendlyOpacity !== INVALID_OPACITY) {
                  opacity = friendlyOpacity
                }
              }
            }
          }

          this.m_stealthOpacity = opacity // make as partially transparent as this while pulsing
          this.m_hiddenByStealth = false

          // hack for now: we don't want the heat-vision on mines but no good way to do that. (srj)
          if (look === STEALTHLOOK_VISIBLE_FRIENDLY_DETECTED && !this.isKindOf(KindOfType.KINDOF_MINE)) this.m_secondMaterialPassOpacity = 1
          else this.m_secondMaterialPassOpacity = 0

          break
        }

        case STEALTHLOOK_DISGUISED_ENEMY:
          this.m_hiddenByStealth = false
          this.m_secondMaterialPassOpacity = 0
          break

        // this is for the non-controllingplayer that can see me anyway
        case STEALTHLOOK_VISIBLE_DETECTED:
          this.m_hiddenByStealth = false // let the scene omit the first drawing pass
          if (this.isKindOf(KindOfType.KINDOF_MINE)) this.m_secondMaterialPassOpacity = 0
          else this.m_secondMaterialPassOpacity = 1 // Draw() will fade until it is set to 1 again
          break

        case STEALTHLOOK_INVISIBLE:
          this.m_hiddenByStealth = true
          this.m_secondMaterialPassOpacity = 0
          break
      }
      this.m_stealthLook = look
      this.updateHiddenStatus()
    }
  }

  /** default draw is to just call the database defined draw */
  draw(view: View | null): void {
    if (!this.adjustLook()) return // my, that was easy

    if (this.m_isLagging) this.catchUp(true)
    // call the database defined draw action method
    const transformMtx = (transforms[drawDepth++] ??= new Matrix3D())
    transformMtx.set(this.getTransformMatrix())
    if (!this.isInstanceIdentity()) {
      transformMtx.postMul(this.getInstanceMatrix())
    }

    this.applyPhysicsXform(transformMtx)

    for (const dm of this.getDrawModules()) {
      dm.doDrawModule(transformMtx)
    }
    drawDepth--
  }

  /** A part of draw, for whoever draws it elsewhere (src/rust/lent.ts): what fades by itself with each picture, and whether it has a shadow. False if it is not to be seen. */
  adjustLook(): boolean {
    if (this.testTintStatus(TINT_STATUS_FRENZY) === false) {
      if (this.getObject() && this.getObject()!.isEffectivelyDead()) this.m_secondMaterialPassOpacity = 0 // dead folks don't stealth anyway
      // keep fading any add'l material unless something has set it to zero
      else if (this.m_secondMaterialPassOpacity > VERY_TRANSPARENT_MATERIAL_PASS_OPACITY) this.m_secondMaterialPassOpacity = fround(this.m_secondMaterialPassOpacity * MATERIAL_PASS_OPACITY_FADE_SCALAR)
      else this.m_secondMaterialPassOpacity = 0
    }

    if (this.m_hidden || this.m_hiddenByStealth || this.getFullyObscuredByShroud()) return false

    const hasShadows = this.m_stealthLook !== STEALTHLOOK_VISIBLE_DETECTED
    if (this.m_hasShadows !== hasShadows && this.getObject() && !this.getObject()!.isEffectivelyDead()) this.setShadowsEnabled(hasShadows)
    return true
  }
  /** Whether updateDrawable and adjustLook have something to do for it in each frame: it flashes, fades, or its tint comes or goes. */
  isRestless(): boolean {
    return this.m_flashCount !== 0 || this.m_prevTintStatus !== this.m_tintStatus || this.m_fadeMode !== FADING_NONE || this.m_secondMaterialPassOpacity !== 0 || (this.m_terrainDecalType !== TERRAIN_DECAL_NONE && this.m_decalOpacityFadeRate !== 0) ||
      (this.m_colorTintEnvelope?.isMoving() ?? false) || (this.m_selectionFlashEnvelope?.isMoving() ?? false) || this.m_hasShadows !== (this.m_stealthLook !== STEALTHLOOK_VISIBLE_DETECTED)
  }

  drawsAnyUIText(): boolean {
    if (!this.isSelected()) return false

    const obj = this.getObject()
    if (!obj || !obj.isLocallyControlled()) return false

    const owner = obj.getControllingPlayer()!
    const groupNum = owner.getSquadNumberForObject(obj)

    if (groupNum > NO_HOTKEY_SQUAD && groupNum < NUM_HOTKEY_SQUADS) return true
    else this.m_groupNumber = null

    if (obj.getFormationID() !== FormationID.NO_FORMATION_ID) return true

    return false
  }

  /**
   * This is called as part of the "post draw" phase when drawable a drawable. It is there that we should overlay on the screen any 2D elements for purposes of
   * user interface information (such as a heatlh bar, veterency levels, etc.)
   */
  drawIconUI(): void {
    if (G.TheGameLogic!.getDrawIconUI() && G.TheScriptEngine!.getFade() === ScriptEngine_TFade.FADE_NONE) {
      const obj = this.getObject()

      // we only draw icons drawables with objects, so one bail here
      if (!obj) return
      if (!this.hasIconUI(obj)) return
      if (D3D8.Moves) tellAnchor(this, obj)

      let healthBarRegion: IRegion2D | null = null
      if (computeHealthRegion(this, healthBarRegionStorage)) healthBarRegion = healthBarRegionStorage // both data and a PointerAsFlag for logic in the methods below

      // Icons that can be drawn on dead things
      this.drawHealthBar(healthBarRegion)
      this.drawEmoticon(healthBarRegion)

      this.drawCaption(healthBarRegion)
      this.drawConstructPercent(healthBarRegion)

      // All Icons Below only draw on ALIVE things, so  bail here
      if (obj.isEffectivelyDead() || obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) return // object explicitly wants nothing to do with these icons, so...
      this.drawHealing(healthBarRegion) // call so dead things can kill their healing icons
      this.drawBombed(healthBarRegion)

      // Disabled for multiplay!
      // drawBattlePlans( healthBarRegion );

      if (this.drawsAnyUIText()) G.TheGameClient!.addTextBearingDrawable(this)

      this.drawEnthusiastic(healthBarRegion)
      this.drawDisabled(healthBarRegion)

      this.drawAmmo(healthBarRegion)
      this.drawContained(healthBarRegion)

      // Moved this to last so that it shows up over contained and ammo icons.
      this.drawVeterancy(healthBarRegion)
    }
  }
  /** For D3D8.Moves, once it has been asked for: what is drawn on the screen beside it. */
  private m_number = 0
  getNumber(): number { return (this.m_number ||= ++RenderObjClass.Last_Number) }

  /** Not in the C++: where its health bar is or would be, for whoever writes beside it (src/rust/match/signs.ts). Null when that is not on the screen. */
  placeOfHealthBar(): IRegion2D | null {
    if (D3D8.Moves) tellAnchor(this, this.getObject()!)
    return computeHealthRegion(this, healthBarRegionStorage) ? healthBarRegionStorage : null
  }

  /** Whether any of the functions that drawIconUI calls has something to draw or to take away. Of hundreds of objects few have, and the others need no place for it on the screen. */
  private hasIconUI(obj: Object): boolean {
    if (this.m_iconInfo !== null || this.m_captionDisplayString !== null || this.m_constructDisplayString !== null) return true
    if (this.isSelected() || (G.TheInGameUI && G.TheInGameUI.getMousedOverDrawableID() === this.getID())) return true
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || obj.isDisabled()) return true
    if (obj.getExperienceTracker() !== null && Drawable.s_veterancyImage[obj.getVeterancyLevel()]) return true
    if (obj.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB) || obj.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ENTHUSIASTIC)) return true
    const body = obj.getBodyModule()!
    if (body.getHealth() !== body.getMaxHealth() && (G.TheGameLogic!.getFrame() - body.getLastHealingTimestamp()) >>> 0 <= HEALING_ICON_DISPLAY_TIME) return true
    const template = obj.getTemplate()!
    let isBomb = stickyBombs.get(template)
    if (isBomb === undefined) stickyBombs.set(template, (isBomb = obj.findUpdateModule(key_StickyBombUpdate.key()) !== null))
    return isBomb
  }

  /** lazily allocates, if necessary */
  getIconInfo(): DrawableIconInfo {
    if (this.m_iconInfo === null) this.m_iconInfo = new DrawableIconInfo()
    return this.m_iconInfo
  }

  clearEmoticon(): void {
    if (!this.hasIconInfo()) return

    this.killIcon(ICON_EMOTICON)
  }

  /** For now, you can only have one emoticon at a time. Changing it will clear the previous one. */
  setEmoticon(name: string, duration: number): void {
    // A duration of -1 means FOREVER
    this.clearEmoticon()
    const animTemplate = G.TheAnim2DCollection!.findTemplate(name)
    if (animTemplate) {
      if (this.getIconInfo().m_icon[ICON_EMOTICON] === null) {
        this.getIconInfo().m_icon[ICON_EMOTICON] = new Anim2D(animTemplate, G.TheAnim2DCollection)
        this.getIconInfo().m_keepTillFrame[ICON_EMOTICON] = duration >= 0 ? (G.TheGameLogic!.getFrame() + duration) >>> 0 : FOREVER
      }
    }
  }

  drawEmoticon(healthBarRegion: IRegion2D | null): void {
    if (this.hasIconInfo() && this.getIconInfo().m_icon[ICON_EMOTICON]) {
      const icon = this.getIconInfo().m_icon[ICON_EMOTICON]!
      const now = G.TheGameLogic!.getFrame()
      if (healthBarRegion && this.getIconInfo().m_keepTillFrame[ICON_EMOTICON]! >= now) {
        // Draw the emoticon.
        const barWidth = (healthBarRegion.hi.x - healthBarRegion.lo.x) | 0
        const frameWidth = sizeOfPart(icon.getCurrentFrameWidth())
        const frameHeight = sizeOfPart(icon.getCurrentFrameHeight())

        // given our scaled width and height we need to find the top left point to draw the image at
        screen.x = toInt(fround(fround(fround(healthBarRegion.lo.x) + fround(fround(barWidth) * 0.5)) - fround(fround(frameWidth) * 0.5)))
        screen.y = (healthBarRegion.hi.y - frameHeight) | 0
        icon.draw_Int_Int_Int_Int(screen.x, screen.y, frameWidth, frameHeight)
      } else {
        // Get rid of the emoticon.
        this.clearEmoticon()
      }
    }
  }

  drawAmmo(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    if (
      !(
        G.TheWritableGlobalData!.m_showObjectHealth &&
        (this.isSelected() || (G.TheInGameUI && G.TheInGameUI.getMousedOverDrawableID() === this.getID())) &&
        obj.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer()
      )
    ) {
      return
    }

    if (!obj.getAmmoPipShowingInfo(numTotalRef, numFullRef)) return
    const numTotal = numTotalRef.value
    const numFull = numFullRef.value

    if (!Drawable.s_fullAmmo || !Drawable.s_emptyAmmo) return

    const scale = partScale()

    const boxWidth = toInt(fround(fround(Drawable.s_emptyAmmo.getImageWidth()) * scale))
    const boxHeight = toInt(fround(fround(Drawable.s_emptyAmmo.getImageHeight()) * scale))
    const SPACING = sizeOfLine(1)

    const screenCenter = screen
    const pos = p
    const offset = G.TheWritableGlobalData!.m_ammoPipWorldOffset
    pos.set(obj.getPosition())
    pos.x = fround(pos.x + offset.x)
    pos.y = fround(pos.y + offset.y)
    pos.z = fround(pos.z + fround(offset.z + obj.getGeometryInfo().getMaxHeightAbovePosition()))
    if (!G.TheTacticalView!.worldToScreen(pos, screenCenter)) return
    if (!healthBarRegion) return // The original reads through the null pointer here.

    const bounding = obj.getGeometryInfo().getBoundingSphereRadius()
    // **CHANGING CODE: Left justify with health bar min
    let posx = healthBarRegion.lo.x
    const posy = (screenCenter.y + toInt(fround(G.TheWritableGlobalData!.m_ammoPipScreenOffset.y * bounding))) | 0
    for (let i = 0; i < numTotal; ++i) {
      G.TheDisplay!.drawImage(i < numFull ? Drawable.s_fullAmmo : Drawable.s_emptyAmmo, posx, posy + 1, posx + boxWidth, posy + 1 + boxHeight)
      posx += boxWidth + SPACING
    }
  }

  drawContained(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    const container = obj.getContain()
    if (!container) return

    if (
      !(
        G.TheWritableGlobalData!.m_showObjectHealth &&
        (this.isSelected() || (G.TheInGameUI && G.TheInGameUI.getMousedOverDrawableID() === this.getID())) &&
        obj.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer()
      )
    ) {
      return
    }

    if (!container.getContainerPipsToShow(numTotalRef, numFullRef)) return
    const numTotal = numTotalRef.value
    const numFull = numFullRef.value

    // if empty, don't show nothin'
    if (numFull === 0) return

    let numInfantry = 0
    const contained = container.getContainedItemsList()
    if (contained) {
      for (const it of contained) {
        if (it!.isKindOf(KindOfType.KINDOF_INFANTRY)) ++numInfantry
      }
    }

    const scale = partScale()
    const boxWidth = toInt(fround(fround(Drawable.s_emptyContainer!.getImageWidth()) * scale))
    const boxHeight = toInt(fround(fround(Drawable.s_emptyContainer!.getImageHeight()) * scale))
    const SPACING = sizeOfLine(1)

    const screenCenter = screen
    const pos = p
    const offset = G.TheWritableGlobalData!.m_containerPipWorldOffset
    pos.set(obj.getPosition())
    pos.x = fround(pos.x + offset.x)
    pos.y = fround(pos.y + offset.y)
    pos.z = fround(pos.z + fround(offset.z + obj.getGeometryInfo().getMaxHeightAbovePosition()))
    if (!G.TheTacticalView!.worldToScreen(pos, screenCenter)) return
    if (!healthBarRegion) return // As in drawAmmo.

    const bounding = obj.getGeometryInfo().getBoundingSphereRadius()

    // **CHANGING CODE: Left justify with health bar min
    let posx = healthBarRegion.lo.x
    const posy = (screenCenter.y + toInt(fround(G.TheWritableGlobalData!.m_containerPipScreenOffset.y * bounding))) | 0

    for (let i = 0; i < numTotal; ++i) {
      const INFANTRY_COLOR = GameMakeColor(0, 255, 0, 255)
      const NON_INFANTRY_COLOR = GameMakeColor(0, 0, 255, 255)
      if (i < numFull) G.TheDisplay!.drawImage(Drawable.s_fullContainer, posx, posy, posx + boxWidth, posy + boxHeight, i < numInfantry ? INFANTRY_COLOR : NON_INFANTRY_COLOR)
      else G.TheDisplay!.drawImage(Drawable.s_emptyContainer, posx, posy + 1, posx + boxWidth, posy + 1 + boxHeight)
      posx += boxWidth + SPACING
    }
  }

  /** The icon of this kind, made when it is not there yet: what the C++ writes out at each place. */
  private makeIcon(t: DrawableIconType): Anim2D {
    return (this.getIconInfo().m_icon[t] ??= new Anim2D(Drawable.s_animationTemplates![t]!, G.TheAnim2DCollection))
  }

  /**
   * draw the group number of this unit. This gets called by GameClient now: it caches a list of us drawables during Drawablepostdraw(), then our group numbers
   * get spit out last, so they draw in front
   */
  drawUIText(): void {
    let healthBarRegion: IRegion2D | null = null
    if (computeHealthRegion(this, healthBarRegionStorage)) healthBarRegion = healthBarRegionStorage // both data and a PointerAsFlag for logic in the methods below

    if (!healthBarRegion) return

    const obj = this.getObject()!
    const group = G.TheDrawGroupInfo!

    const owner = obj.getControllingPlayer()!
    const groupNum = owner.getSquadNumberForObject(obj)

    const color = group.m_usePlayerColor ? owner.getPlayerColor() : group.m_colorForText

    if (groupNum > NO_HOTKEY_SQUAD && groupNum < NUM_HOTKEY_SQUADS) {
      let xPos = healthBarRegion.lo.x
      let yPos = healthBarRegion.lo.y

      if (group.m_usingPixelOffsetX) {
        xPos = (xPos + sizeOfPart(group.m_pixelOffsetX)) | 0
      } else {
        xPos = toInt(fround(fround(xPos) + fround(fround(healthBarRegion.width()) * group.m_percentOffsetX)))
      }

      if (group.m_usingPixelOffsetY) {
        yPos = (yPos + sizeOfPart(group.m_pixelOffsetY)) | 0
      } else {
        yPos = toInt(fround(fround(yPos) + fround(fround(healthBarRegion.width()) * group.m_percentOffsetY)))
      }

      this.m_groupNumber = G.TheDisplayStringManager!.getGroupNumeralString(groupNum)

      this.m_groupNumber!.draw_Int_Int_Color_Color_Int_Int(xPos, yPos, color, group.m_colorForTextDropShadow, group.m_dropShadowOffsetX, group.m_dropShadowOffsetY)
    }

    if (obj.getFormationID() !== FormationID.NO_FORMATION_ID) {
      // draw an F, here
      const screenCenter = screen
      obj.getHealthBoxPosition(p)
      G.TheFramePacer?.follow(this, p)
      if (!G.TheTacticalView!.worldToScreen(p, screenCenter)) return

      if (!obj.getHealthBoxDimensions(healthBoxHeightRef, healthBoxWidthRef)) return
      const healthBoxWidth = healthBoxWidthRef.value

      const scale = fround(fround(fround(1.3) / G.TheTacticalView!.getZoom()) * partScale())
      screenCenter.x = toInt(fround(fround(screenCenter.x) + fround(fround(fround(healthBoxWidth * scale) * 0.5) + sizeOfPart(10))))

      const formationMarker = G.TheDisplayStringManager!.getFormationLetterString()
      if (formationMarker) formationMarker.draw_Int_Int_Color_Color_Int_Int(screenCenter.x, screenCenter.y, color, group.m_colorForTextDropShadow, group.m_dropShadowOffsetX, group.m_dropShadowOffsetY)
    }
  }

  drawHealing(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    // we do show show icons for things that explicitly forbid it
    if (obj.isKindOf(KindOfType.KINDOF_NO_HEAL_ICON) || obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return

    // see if healing has been done to us recently
    let showHealing = false
    const body = obj.getBodyModule()!
    if (body.getHealth() !== body.getMaxHealth()) {
      if (
        G.TheGameLogic!.getFrame() > HEALING_ICON_DISPLAY_TIME && // because so many things init health early in game
        (G.TheGameLogic!.getFrame() - body.getLastHealingTimestamp()) >>> 0 <= HEALING_ICON_DISPLAY_TIME
      ) {
        showHealing = true
      }
    }

    // based on our own kind of we have certain icons to display at a size scale
    let typeIndex: DrawableIconType
    if (this.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      typeIndex = ICON_STRUCTURE_HEAL
    } else if (this.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      typeIndex = ICON_VEHICLE_HEAL
    } else {
      typeIndex = ICON_DEFAULT_HEAL
    }

    // if we are to show healing make sure we have the animation for it allocated, otherwise
    // free any animation we may have allocated back to the animation memory pool
    if (showHealing) {
      if (healthBarRegion !== null) {
        const icon = this.makeIcon(typeIndex)

        // we are going to draw the healing icon relative to the size of the health bar region
        // since that region takes into account hit point size and zoom factor of the camera too
        const barWidth = (healthBarRegion.hi.x - healthBarRegion.lo.x) | 0

        const frameWidth = sizeOfPart(icon.getCurrentFrameWidth())
        const frameHeight = sizeOfPart(icon.getCurrentFrameHeight())

        // given our scaled width and height we need to find the top left point to draw the image at
        screen.x = toInt(fround(fround(fround(healthBarRegion.lo.x) + fround(fround(barWidth) * 0.75)) - fround(fround(frameWidth) * 0.5)))
        screen.y = (healthBarRegion.lo.y - frameHeight) | 0
        icon.draw_Int_Int_Int_Int(screen.x, screen.y, frameWidth, frameHeight)
      }
    } else {
      this.killIcon(typeIndex)
    }
  }

  /** This enthusiastic effect is TEMPORARY for the multiplayer test */
  drawEnthusiastic(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    // if we are to show effect make sure we have the animation for it allocated, otherwise
    // free any animation we may have allocated back to the animation memory pool
    //
    // only display if have enthusiasm

    if (obj.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ENTHUSIASTIC) === true && healthBarRegion !== null) {
      let iconIndex: DrawableIconType = ICON_ENTHUSIASTIC

      if (obj.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_SUBLIMINAL) === true) iconIndex = ICON_ENTHUSIASTIC_SUBLIMINAL // unless...

      const icon = this.makeIcon(iconIndex)

      // we are going to draw the healing icon relative to the size of the health bar region
      // since that region takes into account hit point size and zoom factor of the camera too
      const barWidth = (healthBarRegion.hi.x - healthBarRegion.lo.x) | 0 // used for position

      // based on our own kind of we have certain icons to display at a size scale
      let scale: number
      if (this.isKindOf(KindOfType.KINDOF_STRUCTURE) || this.isKindOf(KindOfType.KINDOF_HUGE_VEHICLE)) scale = 1
      else if (this.isKindOf(KindOfType.KINDOF_VEHICLE)) scale = 0.75
      else scale = 0.5

      scale = fround(scale * partScale())
      const frameWidth = toInt(fround(fround(icon.getCurrentFrameWidth()) * scale))
      const frameHeight = toInt(fround(fround(icon.getCurrentFrameHeight()) * scale))

      // given our scaled width and height we need to find the bottom left point to draw the image at
      screen.x = toInt(fround(fround(fround(healthBarRegion.lo.x) + fround(fround(barWidth) * 0.25)) - fround(fround(frameWidth) * 0.5)))
      screen.y = toInt(healthBarRegion.hi.y + (RTS.GENERALS ? 0 : frameHeight * 0.25))
      icon.draw_Int_Int_Int_Int(screen.x, screen.y, frameWidth, frameHeight)
    } else {
      this.killIcon(ICON_ENTHUSIASTIC)
      this.killIcon(ICON_ENTHUSIASTIC_SUBLIMINAL)
    }
  }

  drawBombed(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    const now = G.TheGameLogic!.getFrame()

    if (obj.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB) && obj.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer()) {
      const icon = this.makeIcon(ICON_CARBOMB)

      // we are going to draw the healing icon relative to the size of the health bar region
      // since that region takes into account hit point size and zoom factor of the camera too
      if (healthBarRegion) {
        placeBombIcon(icon, healthBarRegion, 0.5)

        icon.draw_Int_Int_Int_Int(screen.x, screen.y, widthRef.value, heightRef.value)
        this.getIconInfo().m_keepTillFrame[ICON_CARBOMB] = FOREVER
      }
    } else {
      this.killIcon(ICON_CARBOMB)
    }

    // Bombed?
    const update = obj.findUpdateModule(key_StickyBombUpdate.key()) as StickyBombUpdate | null
    if (update) {
      // This case is tricky. The object that is bombed doesn't know it... but the bomb itself does.
      // So what we do is get it's target, then determine if the target has the icon or not.
      const target = update.getTargetObject()
      if (target) {
        if (update.isTimedBomb()) {
          // Timed bomb
          const info = this.getIconInfo()
          if (!info.m_icon[ICON_BOMB_TIMED]) {
            // The C++ overwrites an icon of a remote bomb without deleting it.
            info.m_icon[ICON_BOMB_REMOTE] = new Anim2D(Drawable.s_animationTemplates![ICON_BOMB_REMOTE]!, G.TheAnim2DCollection)
            const timed = (info.m_icon[ICON_BOMB_TIMED] = new Anim2D(Drawable.s_animationTemplates![ICON_BOMB_TIMED]!, G.TheAnim2DCollection))

            // Because this is a counter icon, we need to calculate which frame to
            // start the animation from. We ASK the anim how long it is. (srj)
            const dieFrame = update.getDetonationFrame()
            let seconds = REAL_TO_INT_CEIL(fround(fround((dieFrame - now) >>> 0) * SECONDS_PER_LOGICFRAME_REAL)) >>> 0

            const numFrames = timed.getAnimTemplate()!.getNumFrames()
            // this anim goes from "N" seconds down to zero, so the max seconds we can use is N-1.
            if (seconds > (numFrames - 1) >>> 0) seconds = (numFrames - 1) >>> 0

            timed.setMinFrame((numFrames - seconds - 1) & 0xffff)
            timed.reset()
          }

          // we are going to draw the healing icon relative to the size of the health bar region
          // since that region takes into account hit point size and zoom factor of the camera too
          if (healthBarRegion) {
            placeBombIcon(info.m_icon[ICON_BOMB_TIMED]!, healthBarRegion, fround(0.65))

            info.m_icon[ICON_BOMB_REMOTE]!.draw_Int_Int_Int_Int(screen.x, screen.y, widthRef.value, heightRef.value)
            info.m_keepTillFrame[ICON_BOMB_REMOTE] = (now + 1) >>> 0
            info.m_icon[ICON_BOMB_TIMED]!.draw_Int_Int_Int_Int(screen.x, screen.y, widthRef.value, heightRef.value)
            info.m_keepTillFrame[ICON_BOMB_TIMED] = (now + 1) >>> 0
          }
        } else {
          // Remote charge
          const icon = this.makeIcon(ICON_BOMB_REMOTE)

          // we are going to draw the healing icon relative to the size of the health bar region
          // since that region takes into account hit point size and zoom factor of the camera too
          if (healthBarRegion) {
            placeBombIcon(icon, healthBarRegion, fround(0.65))

            icon.draw_Int_Int_Int_Int(screen.x, screen.y, widthRef.value, heightRef.value)
            this.getIconInfo().m_keepTillFrame[ICON_BOMB_REMOTE] = (now + 1) >>> 0
          }
        }
      }
    }

    if (this.hasIconInfo()) {
      if (this.getIconInfo().m_keepTillFrame[ICON_BOMB_TIMED]! <= now) {
        this.killIcon(ICON_BOMB_TIMED)
      }
      if (this.getIconInfo().m_keepTillFrame[ICON_BOMB_REMOTE]! <= now) {
        this.killIcon(ICON_BOMB_REMOTE)
      }
    }
  }

  /** Draw any icon information that needs to be drawn */
  drawDisabled(healthBarRegion: IRegion2D | null): void {
    const obj = this.getObject()!

    // Disabled Emoticon /Lightning
    if (
      obj.isDisabledByType(DISABLED_HACKED) ||
      obj.isDisabledByType(DISABLED_PARALYZED) ||
      obj.isDisabledByType(DISABLED_EMP) ||
      obj.isDisabledByType(DISABLED_SUBDUED) ||
      obj.isDisabledByType(DISABLED_UNDERPOWERED)
    ) {
      // create icon if necessary
      const icon = this.makeIcon(ICON_DISABLED)

      // draw the icon
      if (healthBarRegion) {
        const barHeight = (healthBarRegion.hi.y - healthBarRegion.lo.y) | 0

        const frameWidth = sizeOfPart(icon.getCurrentFrameWidth())
        const frameHeight = sizeOfPart(icon.getCurrentFrameHeight())

        // given our scaled width and height we need to find the top left point to draw the image at
        screen.x = healthBarRegion.lo.x
        screen.y = (healthBarRegion.hi.y - (frameHeight + barHeight)) | 0
        icon.draw_Int_Int_Int_Int(screen.x, screen.y, frameWidth, frameHeight)
      }
    } else {
      // delete icon if necessary
      this.killIcon(ICON_DISABLED)
    }
  }

  /** Draw construction percent for drawables that have objects that are "under construction" */
  drawConstructPercent(healthBarRegion: IRegion2D | null): void {
    // this data is in an attached object
    const obj = this.getObject()

    if (obj === null || !obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) {
      // no object, or we are now complete get rid of the string if we have one
      if (this.m_constructDisplayString) {
        G.TheDisplayStringManager!.freeDisplayString(this.m_constructDisplayString)
        this.m_constructDisplayString = null
      }
      return
    }

    // construction is partially complete, allocate a display string if we need one
    if (this.m_constructDisplayString === null) this.m_constructDisplayString = G.TheDisplayStringManager!.newDisplayString()

    // set the string if the value has changed
    if (this.m_lastConstructDisplayed !== obj.getConstructionPercent()) {
      const buffer = format(G.TheGameText!.fetch('CONTROLBAR:UnderConstructionDesc'), obj.getConstructionPercent())
      this.m_constructDisplayString!.setText(buffer)

      // record this percent as our last displayed so we don't un-necessarily rebuild the string
      this.m_lastConstructDisplayed = obj.getConstructionPercent()
    }

    // get center position in drawable
    const pos = p
    screen.zero()
    this.getDrawableGeometryInfo().getCenterPosition(this.getPosition(), pos)

    // convert drawable center position to screen coords
    G.TheTacticalView!.worldToScreen(pos, screen)

    if (screen.x < 1) return

    // draw the text
    const color = GameMakeColor(255, 255, 255, 255)
    const dropColor = GameMakeColor(0, 0, 0, 255)
    screen.x = (screen.x - toInt(this.m_constructDisplayString!.getWidth() / 2)) | 0
    this.m_constructDisplayString!.draw(screen.x, screen.y, color, dropColor)
  }

  /** Draw caption */
  drawCaption(healthBarRegion: IRegion2D | null): void {
    if (!this.m_captionDisplayString) return

    // get center position in drawable
    const pos = p
    screen.zero()
    this.getDrawableGeometryInfo().getCenterPosition(this.getPosition(), pos)

    // convert drawable center position to screen coords
    G.TheTacticalView!.worldToScreen(pos, screen)
    screen.x = (screen.x - toInt(this.m_captionDisplayString.getWidth() / 2)) | 0

    // draw background
    this.m_captionDisplayString.getSize(widthRef, heightRef)
    const width = widthRef.value
    const height = heightRef.value
    const xPos = (screen.x - 1) | 0
    const yPos = (screen.y - 1) | 0

    G.TheDisplay!.drawFillRect(xPos, yPos, width + 2, height + 2, GameMakeColor(0, 0, 0, 125))
    G.TheDisplay!.drawOpenRect(xPos, yPos, width + 2, height + 2, 1, GameMakeColor(20, 20, 20, 255))

    // draw the text
    const color = G.TheInGameUI!.getDrawableCaptionColor()
    const dropColor = GameMakeColor(0, 0, 0, 255)
    this.m_captionDisplayString.draw(screen.x, screen.y, color, dropColor)
  }

  /** Draw any veterency markers that should be displayed */
  drawVeterancy(healthBarRegion: IRegion2D | null): void {
    // get object from drawble
    const obj = this.getObject()!

    if (obj.getExperienceTracker() === null) {
      // Only objects with experience trackers can possibly have veterancy.
      return
    }

    const level = obj.getVeterancyLevel()
    const image = Drawable.s_veterancyImage[level]
    if (!image) return

    const objScale = partScale()
    const scale = fround(fround(fround(1.3) / G.TheTacticalView!.getZoom()) * objScale)

    const vetBoxWidth = fround(fround(image.getImageWidth()) * objScale)
    const vetBoxHeight = fround(fround(image.getImageHeight()) * objScale)

    // take the center position of the object, go down to it's bottom extent, and project
    // that point to the screen, that will be the "center" of our veterancy box

    const screenCenter = screen
    obj.getHealthBoxPosition(p)
    G.TheFramePacer?.follow(this, p)
    if (!G.TheTacticalView!.worldToScreen(p, screenCenter)) return

    if (!obj.getHealthBoxDimensions(healthBoxHeightRef, healthBoxWidthRef)) return
    const healthBoxWidth = healthBoxWidthRef.value

    screenCenter.x = toInt(fround(fround(screenCenter.x) + fround(fround(healthBoxWidth * scale) * 0.5)))

    // draw the image
    G.TheDisplay!.drawImage(
      image,
      screenCenter.x + 1,
      screenCenter.y + 1,
      toInt(fround(fround(screenCenter.x + 1) + vetBoxWidth)),
      toInt(fround(fround(screenCenter.y + 1) + vetBoxHeight)),
    )
  }

  /** Draw health bar information for drawable */
  drawHealthBar(healthBarRegion: IRegion2D | null): void {
    if (!healthBarRegion) return

    // only draw health for selected drawbles and drawables that have been moused over
    // by the cursor
    if (G.TheWritableGlobalData!.m_showObjectHealth && (this.isSelected() || (G.TheInGameUI && G.TheInGameUI.getMousedOverDrawableID() === this.getID()))) {
      const obj = this.getObject()

      // if no object, nothing to do
      if (obj === null) return

      if (obj.isKindOf(KindOfType.KINDOF_FORCEATTACKABLE)) {
        // Currently (Nov 2002), everything that is forceattackable are civ fences, and they all have a
        // single hit point and they aren't selectable. However, a bug is when you force attack it, it shows
        // the healthbar. Well, this stops it.
        return
      }

      // get body module of object
      const body = obj.getBodyModule()!

      // get the health and max health
      const health = body.getHealth()
      const maxHealth = body.getMaxHealth()

      // if no max health or health at all we will draw nothing
      if (maxHealth === 0 || health === 0) return

      // what is our health ratio
      const healthRatio = fround(health / maxHealth)

      // what color will we use for the health bar based on our ratio, this makes it
      // slowly go from green to red, (or from blue to cyan if under construction, or disabled)

      let color: number
      let outlineColor: number
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || (obj.isDisabled() && !obj.isDisabledByType(DISABLED_HELD))) {
        color = GameMakeColor(0, REAL_TO_UNSIGNEDBYTE(fround(healthRatio * 255)), 255, 255) // blue to cyan
        outlineColor = GameMakeColor(0, REAL_TO_UNSIGNEDBYTE(fround(healthRatio * 128)), 128, 255) // dark blue to dark cyan
      } else { // red to green
        const inColor = tintColor
        const outColor = flashColor
        inColor.blue = 0 // health bars do not display blue...
        outColor.blue = 0 // health bars do not display blue...

        if (healthRatio >= 0.5) {
          inColor.red = fround(1 - fround(fround(healthRatio - 0.5) / 0.5))
          inColor.green = 1
        } else {
          inColor.red = 1
          inColor.green = fround(1 - fround(fround(0.5 - healthRatio) / 0.5))
        }

        outColor.red = fround(inColor.red * 0.5)
        outColor.green = fround(inColor.green * 0.5)

        if (this.m_conditionState.test(MODELCONDITION_REALLY_DAMAGED) === true) { // average the above color with red
          inColor.red = fround(fround(1 + inColor.red) * 0.5)
          inColor.green = fround(inColor.green * 0.5)
        } else if (this.m_conditionState.test(MODELCONDITION_DAMAGED) === false) { // average the above color with green
          inColor.green = fround(fround(1 + inColor.green) * 0.5)
          inColor.red = fround(inColor.red * 0.5)
        }

        color = GameMakeColor(REAL_TO_UNSIGNEDBYTE(255 * inColor.red), REAL_TO_UNSIGNEDBYTE(255 * inColor.green), REAL_TO_UNSIGNEDBYTE(255 * inColor.blue), 255)
        outlineColor = GameMakeColor(REAL_TO_UNSIGNEDBYTE(255 * outColor.red), REAL_TO_UNSIGNEDBYTE(255 * outColor.green), REAL_TO_UNSIGNEDBYTE(255 * outColor.blue), 255)
      }

      const healthBoxWidth = fround((healthBarRegion.hi.x - healthBarRegion.lo.x) | 0)

      const healthBoxHeight = fround(Math.max(3, (healthBarRegion.hi.y - healthBarRegion.lo.y) | 0))
      const healthBoxOutlineSize = 1
      const rim = sizeOfLine(healthBoxOutlineSize)

      // draw the health box outline
      G.TheDisplay!.drawOpenRect(healthBarRegion.lo.x, healthBarRegion.lo.y, toInt(healthBoxWidth), toInt(healthBoxHeight), healthBoxOutlineSize, outlineColor)

      // draw a filled bar for the health
      G.TheDisplay!.drawFillRect(healthBarRegion.lo.x + rim, healthBarRegion.lo.y + rim, toInt(fround(fround(healthBoxWidth - 2 * rim) * healthRatio)), toInt(fround(healthBoxHeight - 2 * rim)), color)
    }
  }

  clearAndSetModelConditionState(clr: ModelConditionFlagType, set: ModelConditionFlagType): void {
    const c = clearFlags
    const s = setFlags
    c.clear()
    s.clear()
    if (clr !== MODELCONDITION_INVALID) c.set(clr)
    if (set !== MODELCONDITION_INVALID) s.set(set)
    this.clearAndSetModelConditionFlags(c, s)
  }

  getDrawModulesNonDirty(): DrawModule[] {
    return this.getModuleList(MODULETYPE_DRAW) as DrawModule[]
  }

  getDrawModules(): DrawModule[] {
    const dm = this.getModuleList(MODULETYPE_DRAW) as DrawModule[]
    if (this.m_isModelDirty) {
      if (Drawable.s_modelLockCount > 0) {
        // this shouldn't happen, but if it does, just return the current (dirty) scenario.
        // we must NOT update the condition state, as someone is relying on the current
        // list of W3D render objects not being munged. (srj)
      } else {
        for (const dm2 of dm) {
          const di = dm2.getObjectDrawInterface()
          if (di) di.replaceModelConditionState(this.m_conditionState)
        }
        this.setModelDirty(false)
      }
    }
    return dm
  }
  private setModelDirty(isDirty: boolean): void {
    this.m_isModelDirty = isDirty
    if (this.m_row >= 0) G.TheGameClient!.m_table.dirty[this.m_row] = isDirty ? 1 : 0
  }

  clearAndSetModelConditionFlags(clr: ModelConditionFlags, set: ModelConditionFlags): void {
    oldFlags.assign(this.m_conditionState)

    this.m_conditionState.clearAndSet(clr, set)

    if (this.m_conditionState.equals(oldFlags)) return

    this.setModelDirty(true)
  }

  replaceModelConditionFlags(flags: ModelConditionFlags, forceReplace: boolean = false): void {
    // this is a no-op if the new flags are the same as our existing flags (unless we
    // have the forceReplace parameter set, in which case we will force the setting of the
    // new flags)
    if (forceReplace === false && this.m_conditionState.equals(flags)) return

    this.m_conditionState.assign(flags)
    // when forcing a replace we won't use dirty flags, we will immediately do an update now
    if (forceReplace === true) {
      for (const dm of this.getDrawModules()) {
        const di = dm.getObjectDrawInterface()
        if (di) di.replaceModelConditionState(this.m_conditionState)
      }
      this.setModelDirty(false)
    } else this.setModelDirty(true)
  }

  setIndicatorColor(color: number): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.replaceIndicatorColor(color)
    }
  }

  getDrawableGeometryInfo(): GeometryInfo {
    return this.getObject() ? this.getObject()!.getGeometryInfo() : this.getTemplate()!.getTemplateGeometryInfo()
  }

  /** Set the id for this drawable */
  setID(id: DrawableID): void {
    // if id hasn't changed do nothing
    if (this.m_id === id) return

    // remove this objects previous id from the lookup table
    if (this.m_id !== DrawableID.INVALID_DRAWABLE_ID) G.TheGameClient!.removeDrawableFromLookupTable(this)

    // assign new id
    this.m_id = id

    // add new id to lookup table
    if (this.m_id !== DrawableID.INVALID_DRAWABLE_ID) {
      G.TheGameClient!.addDrawableToLookupTable(this)
      if (this.m_ambientSound) this.m_ambientSound.m_event.setDrawableID(this.m_id)
    }
  }

  /** Return drawable ID, this ID is only good on the client */
  getID(): DrawableID {
    return this.m_id
  }

  /** bind this drawable to an object ID. for use ONLY by GameLogic! */
  friend_bindToObject(obj: Object | null): void {
    if (this.m_isLagging) this.catchUp()
    this.m_object = obj
    if (this.getObject()) {
      if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) this.setIndicatorColor(this.getObject()!.getNightIndicatorColor())
      else this.setIndicatorColor(this.getObject()!.getIndicatorColor())

      if (this.getObject()!.isKindOf(KindOfType.KINDOF_FS_FAKE)) {
        const rel = G.ThePlayerList!.getLocalPlayer()!.getRelationship(this.getObject()!.getTeam())
        if (rel === Relationship.ALLIES || rel === Relationship.NEUTRAL) this.setTerrainDecal(TERRAIN_DECAL_SHADOW_TEXTURE)
        else this.setTerrainDecal(TERRAIN_DECAL_NONE)
      }
    }

    for (const dm of this.getDrawModules()) {
      dm.onDrawableBoundToObject()
    }
  }

  /**
   * when our Object changes teams, it calls us to let us know, so we can update our model, etc., if necessary. NOTE, we don't guarantee that the new team is
   * different from the old team, nor do we guarantee that the team is nonnull.
   */
  changedTeam(): void {
    const object = this.getObject()
    if (object) {
      if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) this.setIndicatorColor(object.getNightIndicatorColor())
      else this.setIndicatorColor(object.getIndicatorColor())

      if (object.isKindOf(KindOfType.KINDOF_FS_FAKE)) {
        const rel = G.ThePlayerList!.getLocalPlayer()!.getRelationship(object.getTeam())
        if (rel === Relationship.ALLIES || rel === Relationship.NEUTRAL) this.setTerrainDecal(TERRAIN_DECAL_SHADOW_TEXTURE)
        else this.setTerrainDecal(TERRAIN_DECAL_NONE)
      }
    }
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    this.tellPlace(this.m_cachedPos)
    if (this.m_isCatchingUp) {
      for (const dm of this.getDrawModulesNonDirty()) if (!this.m_isDrawnNext || !dm.placesAtDraw()) dm.followPlace()
    }
    else for (const dm of this.getDrawModules()) dm.reactToTransformChange(oldMtx, oldPos, oldAngle)
  }
  private tellPlace(pos: Coord3D): void { if (this.m_row >= 0) G.TheGameClient!.m_table.move(this.m_row, pos) }

  forgetReach(): void { if (this.m_row >= 0) G.TheGameClient!.m_table.reach[this.m_row] = NaN }
  /** So that whoever looks for what is in the picture passes by all others: DrawableTable.reach */
  workOutReach(): void {
    const { reach, shadowReach } = G.TheGameClient!.m_table, { Row } = this.m_instance
    // A model with a scale is scaled three times over in HLodClass.Get_Bounding_Sphere.
    const scale = Math.max(1, this.m_instanceScale) ** 3
    let model = 0, shadow = 0
    for (const dm of this.getDrawModulesNonDirty()) {
      const robj = dm.getSceneObject()
      if (!robj) continue
      model = Math.max(model, dm.canLag() ? robj.Get_Reach() * scale : Infinity)
      if (robj.Own_Shadow) shadow = Math.max(shadow, dm.canLag() ? robj.Own_Shadow.getExtent() : Infinity)
    }
    // The sway of a vehicle, and what is built or falls down
    const aside = SWAY + (this.m_instanceIsIdentity ? 0 : Math.hypot(Row[3]!, Row[7]!, Row[11]!)) + (this.isKindOf(KindOfType.KINDOF_STRUCTURE) ? this.getDrawableGeometryInfo().getMaxHeightAbovePosition() : 0)
    reach[this.m_row] = model + aside
    shadowReach[this.m_row] = shadow === 0 ? 0 : shadow + aside
  }

  /**
   * In a large battle, in place of setTransformMatrix: its object has moved. What stands in the scene for it goes there only when somebody asks where that is (RenderObjClass.Leader). Of thousands that move few are in the
   * picture, and nobody asks for the others.
   */
  lag(): void {
    const modules = this.getDrawModules()
    this.m_canLag ??= !this.isKindOf(KindOfType.KINDOF_STRUCTURE) && modules.every(dm => dm.canLag())
    if (!this.m_canLag) return this.setTransformMatrix(this.m_object!.getTransformMatrix())
    this.m_isLagging = true
    this.tellPlace(this.m_object!.getPosition())
    if (this.m_leavesTracks) for (const dm of modules) dm.leaveTracks()
  }
  catchUp(isDrawnNext = false): void {
    this.m_isLagging = false
    this.m_isDrawnNext = isDrawnNext
    this.m_isCatchingUp = true
    super.setTransformMatrix(this.m_object!.getTransformMatrix())
    this.m_isCatchingUp = false
  }
  override getPosition(): Coord3D { return this.m_isLagging ? this.m_object!.getPosition() : this.m_cachedPos }
  override getOrientation(): number { return this.m_isLagging ? this.m_object!.getOrientation() : this.m_cachedAngle }
  override getUnitDirectionVector2D(): Coord3D {
    if (this.m_isLagging) this.catchUp()
    return super.getUnitDirectionVector2D()
  }
  override getUnitDirectionVector3D(dir: Coord3D): void {
    if (this.m_isLagging) this.catchUp()
    super.getUnitDirectionVector3D(dir)
  }
  override getHeightAboveTerrain(): number {
    if (this.m_isLagging) this.catchUp()
    return super.getHeightAboveTerrain()
  }
  override getHeightAboveTerrainOrWater(): number {
    if (this.m_isLagging) this.catchUp()
    return super.getHeightAboveTerrainOrWater()
  }
  override convertBonePosToWorldPos(bonePos: Coord3D | null, boneTransform: Matrix3D | null, worldPos: Coord3D | null, worldTransform: Matrix3D | null): void {
    if (this.m_isLagging) this.m_object!.convertBonePosToWorldPos(bonePos, boneTransform, worldPos, worldTransform)
    else super.convertBonePosToWorldPos(bonePos, boneTransform, worldPos, worldTransform)
  }
  override transformPoint(in_: Coord3D | null, out: Coord3D | null): void {
    if (this.m_isLagging) this.m_object!.transformPoint(in_, out)
    else super.transformPoint(in_, out)
  }
  override setPositionZ(z: number): void {
    if (this.m_isLagging) this.catchUp()
    super.setPositionZ(z)
  }
  override setPosition(pos: Coord3D | null): void {
    if (this.m_isLagging) this.catchUp()
    super.setPosition(pos)
  }
  override setOrientation(angle: number): void {
    if (this.m_isLagging) this.catchUp()
    super.setOrientation(angle)
  }
  override setTransformMatrix(mx: Matrix3D | null): void {
    this.m_isLagging = false
    super.setTransformMatrix(mx)
  }

  reactToGeometryChange(): void {
    for (const dm of this.getDrawModules()) {
      dm.reactToGeometryChange()
    }
  }

  handleWeaponFireFX(wslot: WeaponSlotType, specificBarrelToUse: number, fxl: FXList | null, weaponSpeed: number, recoilAmount: number, recoilAngle: number, victimPos: Coord3D | null, damageRadius: number): boolean {
    this.touch()
    if (recoilAmount !== 0) {
      // adjust recoil from absolute to relative.
      if (this.getObject()) recoilAngle = fround(recoilAngle - this.getObject()!.getOrientation())
      // flip direction 180 degrees.
      recoilAngle = fround(recoilAngle + PI)
      if (this.m_locoInfo) {
        this.m_locoInfo.m_accelerationPitchRate = fround(this.m_locoInfo.m_accelerationPitchRate + fround(recoilAmount * Cos(recoilAngle)))
        this.m_locoInfo.m_accelerationRollRate = fround(this.m_locoInfo.m_accelerationRollRate + fround(recoilAmount * Sin(recoilAngle)))
      }
    }

    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di && di.handleWeaponFireFX(wslot, specificBarrelToUse, fxl, weaponSpeed, victimPos, damageRadius)) return true
    }
    return false
  }

  getBarrelCount(wslot: WeaponSlotType): number {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      const count = di ? di.getBarrelCount(wslot) : 0
      if (count !== 0) return count
    }
    return 0
  }

  /** Set the Drawable's instance transform. It defines the local transform of the Drawable, and is concatenated with the global transform. */
  setInstanceMatrix(instance: Matrix3D | null): void {
    this.forgetReach()
    if (instance) {
      this.m_instance.set(instance)
      this.m_instanceIsIdentity = false
    } else {
      this.m_instance.Make_Identity()
      this.m_instanceIsIdentity = true
    }
  }

  /** Return the Drawable's world transform. If this Drawable is attached to an Object, return the Object's transform instead. */
  override getTransformMatrix(): Matrix3D {
    const obj = this.getObject()

    if (obj) return obj.getTransformMatrix()
    else return super.getTransformMatrix()
  }

  /** Set and clear the drawable's caption text */
  setCaptionText(captionText: string): void {
    if (captionText === '') {
      this.clearCaptionText()
      return
    }

    const sanitizedString = ref(captionText)
    G.TheLanguageFilter!.filterLine(sanitizedString)

    if (this.m_captionDisplayString === null) {
      this.m_captionDisplayString = G.TheDisplayStringManager!.newDisplayString()
      const font = getCaptionFont()
      this.m_captionDisplayString!.setFont(font)
      this.m_captionDisplayString!.setText(sanitizedString.value)
    } else {
      // set the string if the value has changed
      if (this.m_captionDisplayString.getText() !== sanitizedString.value) {
        this.m_captionDisplayString.setText(sanitizedString.value)
      }
    }
  }

  clearCaptionText(): void {
    if (this.m_captionDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_captionDisplayString)
    this.m_captionDisplayString = null
  }

  getCaptionText(): string {
    if (this.m_captionDisplayString) return this.m_captionDisplayString.getText()

    return ''
  }

  /** Attach and start playing an ambient sound to this drawable */
  setTimeOfDay(tod: TimeOfDay): void {
    let dt: BodyDamageType = BODY_PRISTINE
    if (this.getObject() && this.getObject()!.getBodyModule()) dt = this.getObject()!.getBodyModule()!.getDamageState()

    this.startAmbientSound_BodyDamageType_TimeOfDay_Bool(dt, tod)

    const c = this.m_conditionState.clone()
    c.set(MODELCONDITION_NIGHT, tod === TimeOfDay.TIME_OF_DAY_NIGHT ? 1 : 0)
    this.replaceModelConditionFlags(c)
  }

  /** If you wish to change some parameters of the default ambient sound, but keep the rest, this function will give you the default ambient sound's info */
  getBaseSoundAmbientInfo(): AudioEventInfo | null {
    const baseAmbient = this.getTemplate()!.getSoundAmbient()
    if (baseAmbient) return baseAmbient.getAudioEventInfo()

    return null
  }

  /** Produce a unique-across-entire-level name for this audio event */
  mangleCustomAudioName(audioToMangle: DynamicAudioEventInfo | null): void {
    // Note space at beginning prevents collision with any names from INI file
    const customizedName = format(' CUSTOM %d ', this.getID()) + audioToMangle!.m_audioName
    audioToMangle!.overrideAudioName(customizedName)
  }

  /** Force the Drawable to not ever get an ambient sound attached to it (except possibly for RUBBLE) */
  setCustomSoundAmbientOff(): void {
    this.clearCustomSoundAmbient_bool(false)

    this.m_customSoundAmbientInfo = getNoSoundMarker()
  }

  /** Force the Drawable to use the sound described by customAmbientInfo as its ambient sound. The Drawable expects TheAudio to own the actual info pointer */
  setCustomSoundAmbientInfo(customAmbientInfo: DynamicAudioEventInfo | null): void {
    this.clearCustomSoundAmbient_bool(false)

    // Set name to something different so we don't get confused

    this.m_customSoundAmbientInfo = customAmbientInfo

    this.startAmbientSound() // Note: checks for enabled flag
  }

  /** Return to using default ambient sound */
  clearCustomSoundAmbient_bool(restartSound: boolean): void {
    if (this.m_ambientSound) {
      // Make sure sound doesn't keep a reference to the deleted pointer
      this.m_ambientSound.m_event.setAudioEventInfo(null)
    }

    // Stop using old info
    this.stopAmbientSound()

    this.m_customSoundAmbientInfo = null

    if (restartSound) {
      this.startAmbientSound() // Note: checks for enabled flag
    }
  }

  /** Attach and start playing an ambient sound to this drawable */
  startAmbientSound_BodyDamageType_TimeOfDay_Bool(dt: BodyDamageType, tod: TimeOfDay, onlyIfPermanent: boolean = false): void {
    this.stopAmbientSound()

    let trySound = false

    // Look for customized sound info
    if (dt !== BODY_RUBBLE && this.m_customSoundAmbientInfo !== null) {
      if (this.m_customSoundAmbientInfo !== getNoSoundMarker()) {
        if (this.m_ambientSound === null) this.m_ambientSound = new DynamicAudioEventRTS()

        // Make sure m_event will accept the custom info
        this.m_ambientSound.m_event.setEventName(this.m_customSoundAmbientInfo.m_audioName)
        this.m_ambientSound.m_event.setAudioEventInfo(this.m_customSoundAmbientInfo)
        trySound = true
      }
    } else {
      // Didn't get customized sound
      // Get the specific ambient sound for the damage type.
      const audio = this.getAmbientSoundByDamage(dt)
      if (audio.getEventName() !== '') {
        if (this.m_ambientSound === null) this.m_ambientSound = new DynamicAudioEventRTS()

        this.m_ambientSound.m_event.set(audio)
        trySound = true
      } else if (dt !== BODY_PRISTINE && dt !== BODY_RUBBLE) {
        // If the ambient sound was absent in the case of non-pristine damage types,
        // try getting the pristine one. Most of our cases actually specify just the
        // pristine sound and want to use it for all states (except dead/rubble).
        const pristineAudio = this.getAmbientSoundByDamage(BODY_PRISTINE)
        if (pristineAudio.getEventName() !== '') {
          if (this.m_ambientSound === null) this.m_ambientSound = new DynamicAudioEventRTS()
          this.m_ambientSound.m_event.set(pristineAudio)
          trySound = true
        }
      }
    }

    if (trySound && this.m_ambientSound) {
      const event = this.m_ambientSound.m_event
      const info = event.getAudioEventInfo()
      if (info) {
        if (!onlyIfPermanent || info.isPermanentSound()) {
          if ((info.m_type & SoundType.ST_GLOBAL) !== 0 || info.m_priority === AudioPriority.AP_CRITICAL) {
            // Play it anyways.
            event.setDrawableID(this.getID())
            event.setTimeOfDay(tod)
            event.setPlayingHandle(G.TheAudio!.addAudioEvent(event))
          } else {
            // Check if it's close enough to try playing (optimization)
            const vector = soundVector
            vector.set(this.getPosition())
            vector.sub(G.TheAudio!.getListenerPosition())
            const distSqr = vector.lengthSqr()
            if (distSqr < sqr(info.m_maxDistance)) {
              event.setDrawableID(this.getID())
              event.setTimeOfDay(tod)
              event.setPlayingHandle(G.TheAudio!.addAudioEvent(event))
            }
          }
        }
      } else {
        this.m_ambientSound.destroy()
        this.m_ambientSound = null
      }
    }
  }

  /** Attach and start playing an ambient sound to this drawable. Calculates states automatically. */
  startAmbientSound(onlyIfPermanent: boolean = false): void {
    // Must go through enableAmbientSound() if sound is disabled
    if (!this.m_ambientSoundEnabled || !this.m_ambientSoundEnabledFromScript) return

    this.stopAmbientSound()
    let bodyCondition: BodyDamageType = BODY_PRISTINE
    const obj = this.getObject()
    if (obj) {
      bodyCondition = obj.getBodyModule()!.getDamageState()
    }
    this.startAmbientSound_BodyDamageType_TimeOfDay_Bool(bodyCondition, G.TheWritableGlobalData!.m_timeOfDay, onlyIfPermanent)
  }

  /** Stop playing the drawables ambient sound if it has one */
  stopAmbientSound(): void {
    if (this.m_ambientSound) {
      G.TheAudio!.removeAudioEvent(this.m_ambientSound.m_event.getPlayingHandle())
    }
  }

  /** Enable and disable ambient sound from the game logic */
  enableAmbientSound(enable: boolean): void {
    if (this.m_ambientSoundEnabled === enable) {
      return
    }

    this.m_ambientSoundEnabled = enable
    if (enable) {
      if (this.m_ambientSoundEnabledFromScript) {
        this.startAmbientSound()
      }
    } else {
      this.stopAmbientSound()
    }
  }

  /** Enable and disable sound because the map designer wants us too */
  enableAmbientSoundFromScript(enable: boolean): void {
    // Note: deliberately skipping if( m_ambientSoundEnabledFromScript == enable ) check here
    // Allow ENABLE_OBJECT_SOUND to trigger one-shot attached sound multiple times

    this.m_ambientSoundEnabledFromScript = enable
    if (enable) {
      if (this.m_ambientSoundEnabled) {
        this.startAmbientSound()
      }
    } else {
      this.stopAmbientSound()
    }
  }

  /** add self to the linked list */
  prependToList(pListHead: Ref<Drawable | null>): void {
    // add the object to the global list
    this.m_prevDrawable = null
    this.m_nextDrawable = pListHead.value
    if (pListHead.value) pListHead.value.m_prevDrawable = this
    pListHead.value = this
  }

  /** remove self from the linked list */
  removeFromList(pListHead: Ref<Drawable | null>): void {
    if (this.m_nextDrawable) this.m_nextDrawable.m_prevDrawable = this.m_prevDrawable

    if (this.m_prevDrawable) this.m_prevDrawable.m_nextDrawable = this.m_nextDrawable
    else pListHead.value = this.m_nextDrawable
  }

  updateHiddenStatus(): void {
    const hidden = this.m_hidden || this.m_hiddenByStealth
    if (hidden) G.TheInGameUI!.deselectDrawable(this)

    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.setHidden(hidden)
    }
  }

  /** Hide or un-hide drawable */
  setDrawableHidden(hidden: boolean): void {
    this.touch()
    if (hidden !== this.m_hidden) {
      this.m_hidden = hidden
      this.updateHiddenStatus()
    }
  }

  /** This will do the show/hide work if ProjectileBoneFeedbackEnabled is set. */
  updateDrawableClipStatus(shotsRemaining: number, maxShots: number, slot: WeaponSlotType): void {
    if ((this.m_projectileBoneFeedbackEnabledSlots & (1 << slot)) === 0) return
    for (const dm of this.getDrawModulesNonDirty()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.updateProjectileClipStatus(shotsRemaining, maxShots, slot)
    }
  }

  /** This will do visual feedback on Supplies carried */
  updateDrawableSupplyStatus(maxSupply: number, currentSupply: number): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.updateDrawModuleSupplyStatus(maxSupply, currentSupply)
    }
  }

  /** If any of your draw modules were waiting for something, it's ready now. */
  notifyDrawableDependencyCleared(): void {
    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.notifyDrawModuleDependencyCleared()
    }
  }

  /** Set as selectable or not. */
  setSelectable(selectable: boolean): void {
    // unselct drawable if it is no longer selectable.
    if (!selectable) G.TheInGameUI!.deselectDrawable(this)

    for (const dm of this.getDrawModules()) {
      const di = dm.getObjectDrawInterface()
      if (di) di.setSelectable(selectable)
    }
  }

  /** Return whether or not this Drawable is selectable. */
  isSelectable(): boolean {
    return this.getObject() !== null && this.getObject()!.isSelectable()
  }

  /** Return whether or not this Drawable is selectable as part of a group. */
  isMassSelectable(): boolean {
    return this.getObject() !== null && this.getObject()!.isMassSelectable()
  }

  /** Preload all our assets that we can for all our possible states in this time of day */
  preloadAssets(timeOfDay: TimeOfDay): void {
    // walk all our modules and preload any assets we need to
    for (let i = 0; i < NUM_DRAWABLE_MODULE_TYPES; ++i) for (const m of this.m_modules[i] ?? []) m.preloadAssets(timeOfDay)
  }

  /**
   * Simply searches for the first occurrence of a specified client update module. The C++ never goes on to the second one: when the first is another module, it
   * turns in its loop for ever.
   */
  findClientUpdateModule(key: NameKeyType): ClientUpdateModule | null {
    const clientModules = this.getClientUpdateModules()
    if (clientModules) {
      while (clientModules[0]) {
        if (clientModules[0].getModuleNameKey() === key) {
          return clientModules[0]
        }
      }
    }
    return null
  }

  crc(xfer: Xfer | null): void {}

  /** Xfer the drawable modules. Version 1: Initial version */
  xferDrawableModules(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // when using dirty condition flags ... we want to make sure that the modules are updated to
    // the current state of the drawable
    if (xfer!.getXferMode() === XFER_SAVE) this.getDrawModules() // will re-evaluate modules that are dirty and update them

    // xfer number of module types
    const moduleTypes = ref<number>(NUM_DRAWABLE_MODULE_TYPES)
    xfer!.xferUnsignedShort(moduleTypes)

    // xfer each set of modules for each type
    const moduleIdentifier = ref('')
    for (let curModuleType = 0; curModuleType < moduleTypes.value; ++curModuleType) {
      // how many modules are here for this type
      const modules = this.m_modules[curModuleType] ?? []
      const moduleCount = ref(modules.length)
      xfer!.xferUnsignedShort(moduleCount)

      // xfer each module data
      if (xfer!.getXferMode() === XFER_SAVE) {
        // save each module
        for (const m of modules) {
          // write module identifier
          moduleIdentifier.value = G.TheNameKeyGenerator!.keyToName(m.getModuleTagNameKey())
          xfer!.xferAsciiString(moduleIdentifier)

          // begin data block
          xfer!.beginBlock()

          // xfer data
          xfer!.xferSnapshot(m)

          // end data block
          xfer!.endBlock()
        }
      } else {
        // read each module
        const unread = [...modules]
        for (let j = 0; j < moduleCount.value; ++j) {
          // read module identifier
          xfer!.xferAsciiString(moduleIdentifier)
          const moduleIdentifierKey = G.TheNameKeyGenerator!.nameToKey(moduleIdentifier.value)

          // find module in the drawable module list. Two with one name: Object.xfer
          const place = unread.findIndex(m => moduleIdentifierKey === m.getModuleTagNameKey())
          const module = place < 0 ? null : unread.splice(place, 1)[0]!

          // new block of data
          const dataSize = xfer!.beginBlock()

          // if we didn't find the module, it's quite possible that we have removed
          // it from the object definition in a future patch, if that is so, we need to
          // skip the module data in the file
          if (module === null) {
            // skip this data in the file
            xfer!.skip(dataSize)
          } else {
            // xfer the data into this module
            xfer!.xferSnapshot(module)
          }

          // end of data block
          xfer!.endBlock()
        }
      }
    }
  }

  /**
   * Version Info;
   * 1: Initial version
   * 2: Moved condition state xfer before module xfer so we can restore anim frame during the module xfer (CBD)
   * 4: Added m_ambientSoundEnabled flag
   * 5: save full mtx, not pos+orient.
   * 6: Added m_ambientSoundEnabledFromScript flag
   * 7: Save the customize ambient sound info
   */
  xfer(xfer: Xfer | null): void {
    const currentVersion = RTS.GENERALS ? 5 : 7
    const versionRef = ref<number>(currentVersion)
    xfer!.xferVersion(versionRef, currentVersion)
    const version = versionRef.value

    // Wow, because the constructor creates the ambient sound, the xfer can
    // change the ID the sound points to, therefore, we must remove it now
    // and restore it in loadPostProcess().
    if (xfer!.getXferMode() === XFER_LOAD && this.m_ambientSound) {
      G.TheAudio!.killAudioEventImmediately(this.m_ambientSound.m_event.getPlayingHandle())
      this.m_ambientSound.destroy()
      this.m_ambientSound = null
    }

    // drawable id
    const id = ref<DrawableID>(this.getID())
    xfer!.xferDrawableID(id)
    this.setID(checkNumber(xfer!, id.value))

    // condition state, note that when we're loading we need to force a replace of these flags
    if (version >= 2) {
      this.m_conditionState.xfer(xfer!)
      if (xfer!.getXferMode() === XFER_LOAD) this.replaceModelConditionFlags(this.m_conditionState, true)
    }

    if (version >= 3) {
      if (version >= 5) {
        const mtx = this.getTransformMatrix().clone()
        xfer!.xferMatrix3D(mtx)
        this.setTransformMatrix(mtx)
      } else {
        // position
        const pos = this.getPosition().clone()
        xfer!.xferCoord3D(pos)
        this.setPosition(pos)

        // orientation
        const orientation = ref(this.getOrientation())
        xfer!.xferReal(orientation)
        this.setOrientation(orientation.value)
      }
    }

    // selection flash envelope
    const selFlash = ref(this.m_selectionFlashEnvelope !== null)
    xfer!.xferBool(selFlash)
    if (selFlash.value) {
      // allocate selection flash envelope if we need to
      if (this.m_selectionFlashEnvelope === null) this.m_selectionFlashEnvelope = new TintEnvelope()

      // xfer
      xfer!.xferSnapshot(this.m_selectionFlashEnvelope)
    }

    // color tint envelope
    const colFlash = ref(this.m_colorTintEnvelope !== null)
    xfer!.xferBool(colFlash)
    if (colFlash.value) {
      // allocate envelope if we need to
      if (this.m_colorTintEnvelope === null) this.m_colorTintEnvelope = new TintEnvelope()

      // xfer
      xfer!.xferSnapshot(this.m_colorTintEnvelope)
    }

    // terrain decal type
    const decal = ref<number>(this.getTerrainDecalType())
    // The two in front of it are Zero Hour's.
    const none = RTS.GENERALS ? TerrainDecalType.TERRAIN_DECAL_HORDE_WITH_FANATICISM_UPGRADE : TerrainDecalType.TERRAIN_DECAL_NONE
    if (decal.value === TerrainDecalType.TERRAIN_DECAL_NONE) decal.value = none
    xfer!.xferUser_Ref(decal, XferType.Enum)
    if (decal.value === none) decal.value = TerrainDecalType.TERRAIN_DECAL_NONE
    if (xfer!.getXferMode() === XFER_LOAD) this.setTerrainDecal(decal.value as TerrainDecalType)

    xfer!.xferReal(refTo(this, 'm_explicitOpacity'))
    xfer!.xferReal(refTo(this, 'm_stealthOpacity'))
    xfer!.xferReal(refTo(this, 'm_effectiveStealthOpacity'))
    xfer!.xferReal(refTo(this, 'm_decalOpacityFadeTarget'))
    xfer!.xferReal(refTo(this, 'm_decalOpacityFadeRate'))
    xfer!.xferReal(refTo(this, 'm_decalOpacity'))

    // object (if present)
    const objectID = ref<ObjectID>(this.m_object ? this.m_object.getID() : ObjectID.INVALID_ID)
    xfer!.xferObjectID(objectID)
    // sanity
    if (xfer!.getXferMode() === XFER_LOAD) {
      if (this.m_object) {
        if (objectID.value !== this.m_object.getID()) throw new Error('SC_INVALID_DATA: Drawable::xfer - the drawable is attached to the wrong object')
      } else {
        if (objectID.value !== ObjectID.INVALID_ID) throw new Error('SC_INVALID_DATA: Drawable::xfer - the drawable should be attached to an object')
      }
    }

    // particle
    // we don't need to worry about this, the particle itself will set it upon loading

    // selected
    // we won't worry about selection, we'll let TheInGameUI take care of it all

    xfer!.xferUnsignedInt(refTo(this, 'm_status'))
    xfer!.xferUnsignedInt(refTo(this, 'm_tintStatus'))
    xfer!.xferUnsignedInt(refTo(this, 'm_prevTintStatus'))
    xfer!.xferUser_Ref<number>(refTo(this, 'm_fadeMode') as Ref<number>, XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_timeElapsedFade'))
    xfer!.xferUnsignedInt(refTo(this, 'm_timeToFade'))

    const hasLocoInfo = ref(this.m_locoInfo !== null)
    xfer!.xferBool(hasLocoInfo)
    if (hasLocoInfo.value) {
      if (xfer!.getXferMode() === XFER_LOAD && this.m_locoInfo === null) this.m_locoInfo = new DrawableLocoInfo()
      const locoInfo = this.m_locoInfo!

      xfer!.xferReal(refTo(locoInfo, 'm_pitch'))
      xfer!.xferReal(refTo(locoInfo, 'm_pitchRate'))
      xfer!.xferReal(refTo(locoInfo, 'm_roll'))
      xfer!.xferReal(refTo(locoInfo, 'm_rollRate'))
      xfer!.xferReal(refTo(locoInfo, 'm_yaw'))
      xfer!.xferReal(refTo(locoInfo, 'm_accelerationPitch'))
      xfer!.xferReal(refTo(locoInfo, 'm_accelerationPitchRate'))
      xfer!.xferReal(refTo(locoInfo, 'm_accelerationRoll'))
      xfer!.xferReal(refTo(locoInfo, 'm_accelerationRollRate'))
      xfer!.xferReal(refTo(locoInfo, 'm_overlapZVel'))
      xfer!.xferReal(refTo(locoInfo, 'm_overlapZ'))
      xfer!.xferReal(refTo(locoInfo, 'm_wobble'))

      // wheel info
      xfer!.xferReal(refTo(locoInfo.m_wheelInfo, 'm_frontLeftHeightOffset'))
      xfer!.xferReal(refTo(locoInfo.m_wheelInfo, 'm_frontRightHeightOffset'))
      xfer!.xferReal(refTo(locoInfo.m_wheelInfo, 'm_rearLeftHeightOffset'))
      xfer!.xferReal(refTo(locoInfo.m_wheelInfo, 'm_rearRightHeightOffset'))
      xfer!.xferReal(refTo(locoInfo.m_wheelInfo, 'm_wheelAngle'))
      xfer!.xferInt(refTo(locoInfo.m_wheelInfo, 'm_framesAirborneCounter'))
      xfer!.xferInt(refTo(locoInfo.m_wheelInfo, 'm_framesAirborne'))
    }

    // modules
    this.xferDrawableModules(xfer)

    xfer!.xferUser_Ref<number>(refTo(this, 'm_stealthLook') as Ref<number>, XferType.Enum)
    xfer!.xferInt(refTo(this, 'm_flashCount'))
    xfer!.xferColor(refTo(this, 'm_flashColor'))
    xfer!.xferBool(refTo(this, 'm_hidden'))
    xfer!.xferBool(refTo(this, 'm_hiddenByStealth'))
    xfer!.xferReal(refTo(this, 'm_secondMaterialPassOpacity'))
    xfer!.xferBool(refTo(this, 'm_instanceIsIdentity'))
    xfer!.xferUser(this.m_instance.Row, 48)
    xfer!.xferReal(refTo(this, 'm_instanceScale'))

    // drawable Info - mostly hold FOW related data.
    xfer!.xferObjectID(refTo(this.m_drawableInfo, 'm_shroudStatusObjectID'))

    // condition state used to be here so we must keep it here for compatibility
    if (version < 2) {
      // condition state, note that when we're loading we need to force a replace of these flags
      this.m_conditionState.xfer(xfer!)
      if (xfer!.getXferMode() === XFER_LOAD) this.replaceModelConditionFlags(this.m_conditionState, true)
    }

    // expiration date
    xfer!.xferUnsignedInt(refTo(this, 'm_expirationDate'))

    // icon count
    const iconCount = ref(0)
    if (this.hasIconInfo()) {
      for (let i = 0; i < MAX_ICONS; ++i) if (this.getIconInfo().m_icon[i]) iconCount.value++
    }
    xfer!.xferUnsignedByte(iconCount)

    // icon data
    const iconIndexName = ref('')
    const iconTemplateName = ref('')
    const iconKeepFrame = ref(0)
    if (xfer!.getXferMode() === XFER_SAVE) {
      for (let i = 0; i < MAX_ICONS; ++i) {
        // skip empty icon slots
        if (!this.hasIconInfo() || this.getIconInfo().m_icon[i] === null) continue
        const icon = this.getIconInfo().m_icon[i]!

        // icon index name
        iconIndexName.value = drawableIconIndexToName(i as DrawableIconType)
        xfer!.xferAsciiString(iconIndexName)

        // keep till frame
        iconKeepFrame.value = this.getIconInfo().m_keepTillFrame[i]!
        xfer!.xferUnsignedInt(iconKeepFrame)

        // icon template name
        iconTemplateName.value = icon.getAnimTemplate()!.getName()
        xfer!.xferAsciiString(iconTemplateName)

        // icon data
        xfer!.xferSnapshot(icon)
      }
    } else {
      // destroy any icons that might be present right now in favor of what we'll load from the file
      if (this.hasIconInfo()) this.getIconInfo().clear()

      // read each data segment from the file
      for (let i = 0; i < iconCount.value; ++i) {
        // icon index name
        xfer!.xferAsciiString(iconIndexName)
        const iconIndex = drawableIconNameToIndex(iconIndexName.value)

        // keep till frame
        xfer!.xferUnsignedInt(iconKeepFrame)
        this.getIconInfo().m_keepTillFrame[iconIndex] = iconKeepFrame.value

        // icon template name
        xfer!.xferAsciiString(iconTemplateName)
        const animTemplate = G.TheAnim2DCollection!.findTemplate(iconTemplateName.value)
        if (animTemplate === null) throw new Error(`SC_INVALID_DATA: Drawable::xfer - Unknown icon template '${iconTemplateName.value}'`)

        // create icon
        const icon = (this.getIconInfo().m_icon[iconIndex] = new Anim2D(animTemplate, G.TheAnim2DCollection))

        // icon data
        xfer!.xferSnapshot(icon)
      }
    }

    if (xfer!.getXferMode() === XFER_LOAD) {
      // On load, we want to set it to none, because stealthlook updates
      // when it changes.  So in the next stealth update, it will be set to
      // it's correct value, and the drawable updated (hide shadows and such).  jba.
      this.m_stealthLook = STEALTHLOOK_NONE
      // Also, need to update the hidden status for all sub-modules.
      if (this.m_hidden || this.m_hiddenByStealth) {
        this.updateHiddenStatus()
      }
    }

    // when saving we should never have dirty modules, but when loading we will force the modules
    // to be dirty just to be sure that they get re-evaluated after the load
    if (xfer!.getXferMode() !== XFER_SAVE) this.setModelDirty(true)

    if (xfer!.getXferMode() === XFER_LOAD) {
      this.stopAmbientSound() // Restarted in loadPostProcess()
    }

    if (version >= 4) {
      xfer!.xferBool(refTo(this, 'm_ambientSoundEnabled'))
    }

    if (version >= 6) {
      xfer!.xferBool(refTo(this, 'm_ambientSoundEnabledFromScript'))
    }

    if (version >= 7) {
      const customized = ref(this.m_customSoundAmbientInfo !== null)
      xfer!.xferBool(customized)

      if (customized.value) {
        const customizedToSilence = ref(this.m_customSoundAmbientInfo === getNoSoundMarker())

        xfer!.xferBool(customizedToSilence)
        if (xfer!.getXferMode() === XFER_LOAD) {
          if (customizedToSilence.value) {
            this.setCustomSoundAmbientOff()
          } else {
            const baseInfoName = ref('')
            xfer!.xferAsciiString(baseInfoName)

            const baseInfo = G.TheAudio!.findAudioEventInfo(baseInfoName.value)
            let customizedInfo: DynamicAudioEventInfo | null
            let successfulLoad = true

            if (baseInfo === null) {
              // Keep trying to load if we possibly can... Don't completely ruin save files just because an old sound
              // entry in the INI files was removed or renamed
              customizedInfo = new DynamicAudioEventInfo()
              successfulLoad = false
            } else {
              customizedInfo = new DynamicAudioEventInfo(baseInfo)
            }

            try {
              // Get custom name back
              this.mangleCustomAudioName(customizedInfo)

              customizedInfo.xferNoName(xfer)

              if (successfulLoad) {
                G.TheAudio!.addAudioEventInfo(customizedInfo)

                this.clearCustomSoundAmbient_bool(false)
                this.m_customSoundAmbientInfo = customizedInfo

                customizedInfo = null // Belongs to TheAudio now
              } else {
                customizedInfo.destroy()
                customizedInfo = null
              }
            } catch (e) {
              // since Xfer can throw exceptions -- don't leak memory!
              if (customizedInfo !== null) customizedInfo.destroy()

              throw e // rethrow
            }
          }
        } else { // else we are saving...
          if (!customizedToSilence.value) {
            const baseInfoName = ref(this.m_customSoundAmbientInfo!.getOriginalName())
            xfer!.xferAsciiString(baseInfoName)
            this.m_customSoundAmbientInfo!.xferNoName(xfer)
          }
        }
      }
    }
  }

  /** Load post process */
  loadPostProcess(): void {
    // if we have an object, we don't need to save/load the pos, just restore it.
    // if we don't, we'd better save it!
    if (this.m_object !== null) {
      this.setTransformMatrix(this.m_object.getTransformMatrix())
    }

    if (this.m_ambientSoundEnabled && this.m_ambientSoundEnabledFromScript) {
      // Do we actually want to start the ambient sound up? If it is a permanent sound, then yes; but if it is
      // a one-shot sound, we don't want to start it even if it's enabled (because the sound might have finished
      // playing long ago). This is what the "onlyIfPermanent" parameter does.
      this.startAmbientSound(!RTS.GENERALS)
    } else {
      this.stopAmbientSound()
    }
  }

  /** only for StDrawableDirtyStuffLocker! */
  static friend_lockDirtyStuffForIteration(): void {
    if (Drawable.s_modelLockCount === 0) {
      if (G.TheGameClient) { // WB has no GameClient!
        const { dirty, drawables } = G.TheGameClient.m_table
        for (let row = drawables.length - 1; row >= 0; row--) {
          // this will force us to update stuff.
          if (dirty[row] !== 0) drawables[row]!.getDrawModules()
        }
      }
    }
    ++Drawable.s_modelLockCount
  }

  static friend_unlockDirtyStuffForIteration(): void {
    if (Drawable.s_modelLockCount > 0) --Drawable.s_modelLockCount
  }
}

/** Where drawBombed puts an icon: `screen`, `widthRef` and `heightRef` get its place and its size, which is a part of the health bar's. */
function placeBombIcon(icon: Anim2D, healthBarRegion: IRegion2D, part: number): void {
  const barWidth = (healthBarRegion.hi.x - healthBarRegion.lo.x) | 0
  const barHeight = (healthBarRegion.hi.y - healthBarRegion.lo.y) | 0

  let frameWidth = icon.getCurrentFrameWidth()
  let frameHeight = icon.getCurrentFrameHeight()

  // adjust the width to be a % of the health bar region size
  const size = toInt(fround(fround(barWidth) * part))
  frameHeight = toInt(fround(fround(fround(size) / fround(frameWidth)) * fround(frameHeight)))
  frameWidth = size

  // given our scaled width and height we need to find the top left point to draw the image at
  screen.x = toInt(fround(fround(fround(healthBarRegion.lo.x) + fround(fround(barWidth) * 0.5)) - fround(fround(frameWidth) * 0.5)))
  screen.y = (toInt(fround(fround(healthBarRegion.lo.y) + fround(fround(barHeight) * 0.5))) + (RTS.GENERALS ? 0 : BOMB_ICON_EXTRA_OFFSET)) | 0
  widthRef.value = frameWidth
  heightRef.value = frameHeight
}

export class Drawable_PhysicsXformInfo {
  /** Current total pitch for this frame. */
  m_totalPitch: number = 0
  m_totalRoll: number = 0
  m_totalYaw: number = 0
  m_totalZ: number = 0
}
const physicsXformInfo = new Drawable_PhysicsXformInfo()

export class StDrawableDirtyStuffLocker {
  constructor() {
    Drawable.friend_lockDirtyStuffForIteration()
  }
  destroy(): void {
    Drawable.friend_unlockDirtyStuffForIteration()
  }
}
