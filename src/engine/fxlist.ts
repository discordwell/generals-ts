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

// Translated to TypeScript and changed: FXList.h and FXList.cpp.

import {
  AudioEventRTS, CellShroudStatus, ConvertDurationFromMsecsToFrames, Coord3D, type FieldParse, G, GameClientRandomValue, GameClientRandomValueReal, GameClientRandomVariable, INI, Looks, Matrix3D, NAMEKEY,
  type NameKeyType, type Object, ObjectShroudStatus, PI, ParticleSystemInfo_EmissionVolumeType, REAL_TO_INT_CEIL, RGBColor, type Ref, Scorches, SubsystemInterface, TerrainScorchFXNugget_scorchTypeNames,
  Vector3, ViewShakeFXNugget_shakeTypeNames, View_CameraShakeType, gm_atan2f, gm_cosf, gm_sinf, stricmp, sum3, theTypeTable,
} from './all.ts'

const fround = Math.fround
const { CONSTANT } = GameClientRandomVariable.DistributionType

const MAX_BONE_POINTS = 40

// Scratch objects. No effect starts another one of its own kind, and whoever gets one of these copies it.
const vectmp = new Vector3()
const tracerMtx = new Matrix3D()
const tracerPos = new Vector3()
const tracerDir = new Vector3()
const sourcePos = new Coord3D()
const targetPos = new Coord3D()
const aimingMatrix = new Matrix3D()
const offset = new Coord3D()
const newPos = new Coord3D()
const bonePos = Array.from({ length: MAX_BONE_POINTS }, () => new Coord3D())
const boneMtx = Array.from({ length: MAX_BONE_POINTS }, () => new Matrix3D())
const worldPos = new Coord3D()
const worldMtx = new Matrix3D()

function adjustVector(vec: Coord3D, mtx: Matrix3D | null): void {
  if (mtx) {
    vectmp.X = vec.x
    vectmp.Y = vec.y
    vectmp.Z = vec.z
    Matrix3D.Rotate_Vector(mtx, vectmp, vectmp)
    vec.x = vectmp.X
    vec.y = vectmp.Y
    vec.z = vectmp.Z
  }
}

/**
 * An FXNugget encapsulates a particular type of audio/video effect. It is a component of an FXList and is shared between multiple units,
 * so nothing in it changes after the INI file is read.
 */
export abstract class FXNugget {
  destroy(): void {}

  /** The main guts of the system: actually perform the sound and/or video effects needed. Note that primary and/or secondary can be null, so you must check for this. */
  abstract doFXPos(primary: Coord3D | null, primaryMtx?: Matrix3D | null, primarySpeed?: number, secondary?: Coord3D | null, overrideRadius?: number): void

  /** the object-based version... by default, just call the location-based implementation. */
  doFXObj(primary: Object | null, secondary: Object | null = null): void {
    const p = primary ? primary.getPosition() : null
    const mtx = primary ? primary.getTransformMatrix() : null
    const speed = 0 // yes, that's right -- NOT the object's speed.
    const s = secondary ? secondary.getPosition() : null
    this.doFXPos(p, mtx, speed, s)
  }
}

class SoundFXNugget extends FXNugget {
  private static lastDead = 0
  m_soundName: string = ''

  override doFXPos(primary: Coord3D | null): void {
    const sound = new AudioEventRTS(this.m_soundName)

    if (primary) sound.setPosition(primary)

    G.TheAudio!.addAudioEvent(sound)
  }

  override doFXObj(primary: Object | null, secondary: Object | null = null): void {
    // A thing of a pack dies with a sound of its own, once, in the place of all that the game has for it.
    const own = Looks.dies.size > 0 && primary?.isEffectivelyDead() ? Looks.dies.get(primary.getTemplate()!.getName()) : undefined
    if (own !== undefined && SoundFXNugget.lastDead === primary!.getID()) return
    if (own !== undefined) SoundFXNugget.lastDead = primary!.getID()
    const sound = new AudioEventRTS(own ?? this.m_soundName)
    if (primary) {
      sound.setPlayerIndex(primary.getControllingPlayer()!.getPlayerIndex())
      sound.setPosition(primary.getPosition())
    }

    G.TheAudio!.addAudioEvent(sound)
  }

  static readonly myFieldParse: readonly FieldParse<SoundFXNugget>[] = [
    ['Name', INI.parseAsciiString, null, 'm_soundName'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new SoundFXNugget()
    ini.initFromINI(nugget, SoundFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

function calcDist(src: Coord3D, dst: Coord3D): number {
  const dx = fround(dst.x - src.x)
  const dy = fround(dst.y - src.y)
  const dz = fround(dst.z - src.z)
  return fround(Math.sqrt(sum3(dx, dx, dy, dy, dz, dz)))
}

class TracerFXNugget extends FXNugget {
  m_tracerName: string = 'GenericTracer'
  m_boneName: string = ''
  /** 0 means "use passed-in speed" */
  m_speed: number = 0
  m_decayAt: number = 1
  m_length: number = 10
  m_width: number = 1
  m_color: RGBColor = new RGBColor(1, 1, 1)
  m_probability: number = 1

  override doFXPos(primary: Coord3D | null, primaryMtx: Matrix3D | null = null, primarySpeed: number = 0, secondary: Coord3D | null = null): void {
    if (this.m_probability <= GameClientRandomValueReal(0, 1)) return

    if (primary && secondary) {
      const tracer = G.TheThingFactory!.newDrawable(G.TheThingFactory!.findTemplate(this.m_tracerName))
      if (!tracer) return

      // Calculate tracer orientations to face from primary to secondary position. This
      // should be the direction that the projectile is being fired towards.
      tracerPos.Set(primary.x, primary.y, primary.z)
      tracerDir.Set(fround(secondary.x - primary.x), fround(secondary.y - primary.y), fround(secondary.z - primary.z))
      tracerDir.Normalize() // This is fantastically crucial for calling buildTransformMatrix!!!!!
      tracerMtx.buildTransformMatrix(tracerPos, tracerDir)
      tracer.setTransformMatrix(tracerMtx)
      tracer.setPosition(primary)

      let speed = this.m_speed
      if (speed === 0) speed = primarySpeed

      for (const d of tracer.getDrawModules()) {
        const tdi = d.getTracerDrawInterface()
        if (tdi !== null) tdi.setTracerParms(speed, this.m_length, this.m_width, this.m_color, 1)
      }

      // estimate how long it will take us to get to the destination
      const dist = fround(calcDist(primary, secondary) - this.m_length)
      const frames = dist >= 0 && speed >= 0 ? fround(dist / speed) : 1
      const framesAdjusted = REAL_TO_INT_CEIL(fround(frames * this.m_decayAt))
      tracer.setExpirationDate((G.TheGameLogic!.getFrame() + framesAdjusted) >>> 0)
    }
  }

  static readonly myFieldParse: readonly FieldParse<TracerFXNugget>[] = [
    ['TracerName', INI.parseAsciiString, null, 'm_tracerName'],
    ['BoneName', INI.parseAsciiString, null, 'm_boneName'],
    ['Speed', INI.parseVelocityReal, null, 'm_speed'],
    ['DecayAt', INI.parseReal, null, 'm_decayAt'],
    ['Length', INI.parseReal, null, 'm_length'],
    ['Width', INI.parseReal, null, 'm_width'],
    ['Color', INI.parseRGBColor, null, 'm_color'],
    ['Probability', INI.parseReal, null, 'm_probability'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new TracerFXNugget()
    ini.initFromINI(nugget, TracerFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

class RayEffectFXNugget extends FXNugget {
  m_templateName: string = ''
  m_primaryOffset: Coord3D = new Coord3D()
  m_secondaryOffset: Coord3D = new Coord3D()

  override doFXPos(primary: Coord3D | null, primaryMtx: Matrix3D | null = null, primarySpeed: number = 0, secondary: Coord3D | null = null): void {
    const tmpl = G.TheThingFactory!.findTemplate(this.m_templateName)
    if (primary && secondary && tmpl) {
      sourcePos.set(primary)
      sourcePos.x = fround(sourcePos.x + this.m_primaryOffset.x)
      sourcePos.y = fround(sourcePos.y + this.m_primaryOffset.y)
      sourcePos.z = fround(sourcePos.z + this.m_primaryOffset.z)

      targetPos.set(secondary)
      targetPos.x = fround(targetPos.x + this.m_secondaryOffset.x)
      targetPos.y = fround(targetPos.y + this.m_secondaryOffset.y)
      targetPos.z = fround(targetPos.z + this.m_secondaryOffset.z)

      G.TheGameClient!.createRayEffectByTemplate(sourcePos, targetPos, tmpl)
    }
  }

  static readonly myFieldParse: readonly FieldParse<RayEffectFXNugget>[] = [
    ['Name', INI.parseAsciiString, null, 'm_templateName'],
    ['PrimaryOffset', INI.parseCoord3D, null, 'm_primaryOffset'],
    ['SecondaryOffset', INI.parseCoord3D, null, 'm_secondaryOffset'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new RayEffectFXNugget()
    ini.initFromINI(nugget, RayEffectFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

class LightPulseFXNugget extends FXNugget {
  m_color: RGBColor = new RGBColor()
  m_radius: number = 0
  m_boundingCirclePct: number = 0
  m_increaseFrames: number = 0
  m_decreaseFrames: number = 0

  override doFXObj(primary: Object | null, secondary: Object | null = null): void {
    if (primary) {
      let radius = this.m_radius

      if (this.m_boundingCirclePct > 0) radius = fround(primary.getGeometryInfo().getBoundingCircleRadius() * this.m_boundingCirclePct)

      G.TheDisplay!.createLightPulse(primary.getPosition(), this.m_color, 1, radius, this.m_increaseFrames, this.m_decreaseFrames)
    }
  }

  override doFXPos(primary: Coord3D | null): void {
    if (primary) G.TheDisplay!.createLightPulse(primary, this.m_color, 1, this.m_radius, this.m_increaseFrames, this.m_decreaseFrames)
  }

  static readonly myFieldParse: readonly FieldParse<LightPulseFXNugget>[] = [
    ['Color', INI.parseRGBColor, null, 'm_color'],
    ['Radius', INI.parseReal, null, 'm_radius'],
    ['RadiusAsPercentOfObjectSize', INI.parsePercentToReal, null, 'm_boundingCirclePct'],
    ['IncreaseTime', INI.parseDurationUnsignedInt, null, 'm_increaseFrames'],
    ['DecreaseTime', INI.parseDurationUnsignedInt, null, 'm_decreaseFrames'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new LightPulseFXNugget()
    ini.initFromINI(nugget, LightPulseFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

class ViewShakeFXNugget extends FXNugget {
  m_shake: View_CameraShakeType = View_CameraShakeType.SHAKE_NORMAL

  override doFXPos(primary: Coord3D | null): void {
    if (primary) {
      if (G.TheTacticalView) G.TheTacticalView.shake(primary, this.m_shake)
    }
  }

  static parseShakeType(ini: INI, instance: unknown, store: Ref<number>): void {
    store.value = INI.scanLookupList(ini.getNextToken(), ViewShakeFXNugget_shakeTypeNames)
  }

  static readonly myFieldParse: readonly FieldParse<ViewShakeFXNugget>[] = [
    ['Type', ViewShakeFXNugget.parseShakeType, null, 'm_shake'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new ViewShakeFXNugget()
    ini.initFromINI(nugget, ViewShakeFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

class TerrainScorchFXNugget extends FXNugget {
  m_scorch: number = -1
  m_radius: number = 0

  override doFXPos(primary: Coord3D | null): void {
    if (primary) {
      let scorch = this.m_scorch
      if (scorch < 0) scorch = GameClientRandomValue(Scorches.SCORCH_1, Scorches.SCORCH_4)
      G.TheGameClient!.addScorch(primary, this.m_radius, scorch as Scorches)
    }
  }

  static parseScorchType(ini: INI, instance: unknown, store: Ref<number>): void {
    store.value = INI.scanLookupList(ini.getNextToken(), TerrainScorchFXNugget_scorchTypeNames)
  }

  static readonly myFieldParse: readonly FieldParse<TerrainScorchFXNugget>[] = [
    ['Type', TerrainScorchFXNugget.parseScorchType, null, 'm_scorch'],
    ['Radius', INI.parseReal, null, 'm_radius'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new TerrainScorchFXNugget()
    ini.initFromINI(nugget, TerrainScorchFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }
}

class ParticleSystemFXNugget extends FXNugget {
  m_name: string = ''
  m_count: number = 1
  m_offset: Coord3D = new Coord3D()
  m_radius = new GameClientRandomVariable()
  m_height = new GameClientRandomVariable()
  m_delay = new GameClientRandomVariable()
  m_rotateX: number = 0
  m_rotateY: number = 0
  m_rotateZ: number = 0
  m_orientToObject: boolean = false
  m_attachToObject: boolean = false
  m_createAtGroundHeight: boolean = false
  m_useCallersRadius: boolean = false
  /** The constructor of the C++ forgets this one. */
  m_ricochet: boolean = false

  constructor() {
    super()
    this.m_radius.setRange(0, 0, CONSTANT)
    this.m_height.setRange(0, 0, CONSTANT)
    // -1 means "don't mess with it, just accept the particle-system's defaults"
    this.m_delay.setRange(-1, -1, CONSTANT)
  }

  override doFXPos(primary: Coord3D | null, primaryMtx: Matrix3D | null = null, primarySpeed: number = 0, secondary: Coord3D | null = null, overrideRadius: number = 0): void {
    if (primary) this.reallyDoFX(primary, primaryMtx, null, overrideRadius)
  }

  override doFXObj(primary: Object | null, secondary: Object | null = null): void {
    if (primary) {
      if (this.m_ricochet && secondary) {
        // HERE WE MUST BUILD A MATRIX WHICH WILL ORIENT THE NEW PARTICLE SYSTEM TO FACE AWAY FROM THE SECONDARY OBJECT
        // THE RESULT SHOULD LOOK LIKE THE DIRECTION OF THE "ATTACK" IS CARRIED THROUGH LIKE A RICOCHET
        const deltaX = fround(primary.getPosition().x - secondary.getPosition().x)
        const deltaY = fround(primary.getPosition().y - secondary.getPosition().y)
        const aimingAngle = gm_atan2f(deltaY, deltaX)
        aimingMatrix.Make_Identity()
        aimingMatrix.Rotate_Z(aimingAngle)

        this.reallyDoFX(primary.getPosition(), aimingMatrix, primary, 0)
      } else {
        // if we have an object, then adjust the offset and direction by the object's transformation
        // matrix, so that (say) an offset of +10 in the z axis "follows" the orientation of the object.
        this.reallyDoFX(primary.getPosition(), primary.getTransformMatrix(), primary, 0)
      }
    }
  }

  static readonly myFieldParse: readonly FieldParse<ParticleSystemFXNugget>[] = [
    ['Name', INI.parseAsciiString, null, 'm_name'],
    ['Count', INI.parseCount, null, 'm_count'],
    ['Offset', INI.parseCoord3D, null, 'm_offset'],
    ['Radius', INI.parseGameClientRandomVariable, null, 'm_radius'],
    ['Height', INI.parseGameClientRandomVariable, null, 'm_height'],
    ['InitialDelay', INI.parseGameClientRandomVariable, null, 'm_delay'],
    ['RotateX', INI.parseAngleReal, null, 'm_rotateX'],
    ['RotateY', INI.parseAngleReal, null, 'm_rotateY'],
    ['RotateZ', INI.parseAngleReal, null, 'm_rotateZ'],
    ['OrientToObject', INI.parseBool, null, 'm_orientToObject'],
    ['Ricochet', INI.parseBool, null, 'm_ricochet'],
    ['AttachToObject', INI.parseBool, null, 'm_attachToObject'],
    ['CreateAtGroundHeight', INI.parseBool, null, 'm_createAtGroundHeight'],
    ['UseCallersRadius', INI.parseBool, null, 'm_useCallersRadius'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new ParticleSystemFXNugget()
    ini.initFromINI(nugget, ParticleSystemFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }

  reallyDoFX(primary: Coord3D, mtx: Matrix3D | null, thingToAttachTo: Object | null, overrideRadius: number): void {
    offset.set(this.m_offset)
    if (mtx) adjustVector(offset, mtx)

    const tmp = G.TheParticleSystemManager!.findTemplate(this.m_name)
    if (tmp) {
      for (let i = 0; i < this.m_count; i++) {
        const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)
        if (sys) {
          const radius = this.m_radius.getValue()
          const angle = GameClientRandomValueReal(0, fround(2 * PI))

          newPos.x = fround(fround(primary.x + offset.x) + fround(radius * gm_cosf(angle)))
          newPos.y = fround(fround(primary.y + offset.y) + fround(radius * gm_sinf(angle)))
          // Electronic Arts' code asks for the layer with a z that nobody has set. This is the reference's.
          newPos.z = fround(primary.z + offset.z)
          if (this.m_createAtGroundHeight && G.TheTerrainLogic) {
            // now we allow bridges in the GroundHeight.
            const layer = G.TheTerrainLogic.getLayerForDestination(newPos)
            newPos.z = G.TheTerrainLogic.getLayerHeight(newPos.x, newPos.y, layer)
          } else {
            newPos.z = fround(newPos.z + this.m_height.getValue())
          }

          if (this.m_orientToObject && mtx) sys.setLocalTransform(mtx)
          if (this.m_rotateX !== 0) sys.rotateLocalTransformX(this.m_rotateX)
          if (this.m_rotateY !== 0) sys.rotateLocalTransformY(this.m_rotateY)
          if (this.m_rotateZ !== 0) sys.rotateLocalTransformZ(this.m_rotateZ)

          if (this.m_attachToObject && thingToAttachTo) sys.attachToObject(thingToAttachTo)
          else sys.setPosition(newPos)

          const delayInMsec = this.m_delay.getValue()
          if (delayInMsec >= 0) {
            const delayInFrames = REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(delayInMsec)) >>> 0
            sys.setInitialDelay(delayInFrames)
          }

          if (this.m_useCallersRadius && overrideRadius) {
            const type = sys.getEmisionVolumeType()

            if (type === ParticleSystemInfo_EmissionVolumeType.SPHERE) sys.setEmissionVolumeSphereRadius(overrideRadius)
            else if (type === ParticleSystemInfo_EmissionVolumeType.CYLINDER) sys.setEmissionVolumeCylinderRadius(overrideRadius)
          }
        }
      }
    }
  }
}

class FXListAtBonePosFXNugget extends FXNugget {
  m_fx: FXList | null = null
  m_boneName: string = ''
  /** Read from the INI file, and nobody asks for it. */
  m_orientToBone: boolean = true

  /** You must use the object form for this effect. */
  override doFXPos(): void {}

  override doFXObj(primary: Object | null, secondary: Object | null = null): void {
    if (primary) {
      // first, try the unadorned name.
      this.doFxAtBones(primary, 0)

      // then, try the 01,02,03...etc names.
      this.doFxAtBones(primary, 1)
    }
  }

  static readonly myFieldParse: readonly FieldParse<FXListAtBonePosFXNugget>[] = [
    ['FX', INI.parseFXList, null, 'm_fx'],
    ['BoneName', INI.parseAsciiString, null, 'm_boneName'],
    ['OrientToBone', INI.parseBool, null, 'm_orientToBone'],
    [null, null, null, 0],
  ]

  static parse(ini: INI, instance: FXList): void {
    const nugget = new FXListAtBonePosFXNugget()
    ini.initFromINI(nugget, FXListAtBonePosFXNugget.myFieldParse)
    instance.addFXNugget(nugget)
  }

  doFxAtBones(obj: Object, start: number): void {
    const draw = obj.getDrawable()
    if (draw) {
      // yes, BONEPOS_CURRENT_CLIENT_ONLY -- this is client-only, so should be safe to do.
      const count = draw.getCurrentClientBonePositions(this.m_boneName, start, bonePos, boneMtx, MAX_BONE_POINTS)
      for (let i = 0; i < count; ++i) {
        obj.convertBonePosToWorldPos(bonePos[i]!, boneMtx[i]!, worldPos, worldMtx)
        FXList.doFXPos(this.m_fx, worldPos, worldMtx, 0, null, 0)
      }
    }
  }
}

const TheFXListFieldParse: readonly FieldParse<FXList>[] = [
  ['Sound', SoundFXNugget.parse, null, 0],
  ['RayEffect', RayEffectFXNugget.parse, null, 0],
  ['Tracer', TracerFXNugget.parse, null, 0],
  ['LightPulse', LightPulseFXNugget.parse, null, 0],
  ['ViewShake', ViewShakeFXNugget.parse, null, 0],
  ['TerrainScorch', TerrainScorchFXNugget.parse, null, 0],
  ['ParticleSystem', ParticleSystemFXNugget.parse, null, 0],
  ['FXListAtBonePos', FXListAtBonePosFXNugget.parse, null, 0],
  [null, null, null, 0], // keep this last
]

/**
 * An FXList is a way of encapsulating a particular set of audio/video effect(s). It is specified solely by name, and the only parameters it receives
 * when performing its AV effects are a primary (and optional secondary) object position. It is shared between multiple units.
 */
export class FXList {
  m_nuggets: FXNugget[] = []

  /** Toss the contents. */
  clear(): void {
    for (const it of this.m_nuggets) it.destroy()
    this.m_nuggets.length = 0
  }

  /** add a nugget to the list. It belongs to the FXList, who is responsible for freeing it. */
  addFXNugget(fxn: FXNugget): void {
    this.m_nuggets.push(fxn)
  }

  /** inline convenience method to avoid having to check for null. */
  static doFXPos(fx: FXList | null, primary: Coord3D | null, primaryMtx: Matrix3D | null = null, primarySpeed: number = 0, secondary: Coord3D | null = null, overrideRadius: number = 0): void {
    if (fx) fx.doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real(primary, primaryMtx, primarySpeed, secondary, overrideRadius)
  }

  /** inline convenience method to avoid having to check for null. */
  static doFXObj(fx: FXList | null, primary: Object | null, secondary: Object | null = null): void {
    if (fx) fx.doFXObj_Object_Object(primary, secondary)
  }

  doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real(
    primary: Coord3D | null, primaryMtx: Matrix3D | null = null, primarySpeed: number = 0, secondary: Coord3D | null = null, overrideRadius: number = 0,
  ): void {
    if (G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex(), primary) !== CellShroudStatus.CELLSHROUD_CLEAR) return

    for (const it of this.m_nuggets) it.doFXPos(primary, primaryMtx, primarySpeed, secondary, overrideRadius)
  }

  doFXObj_Object_Object(primary: Object | null, secondary: Object | null = null): void {
    // the primary object is fogged or shrouded so don't bother with the effect.
    if (primary && primary.getShroudedStatus(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) > ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) return

    // HERE THE PRIMARY IS THE GUY RECEIVING THE FX, AND SECONDARY MIGHT BE THE GUY DEALING IT
    for (const it of this.m_nuggets) it.doFXObj(primary, secondary)
  }
}

/** The "store" used to hold all the FXLists in existence. */
export class FXListStore extends SubsystemInterface {
  m_fxmap: Map<NameKeyType, FXList> = new Map()

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** return the FXList with the given namekey. return null if no such FXList exists. */
  findFXList(name: string): FXList | null {
    if (stricmp(name, 'None') === 0) return null

    return this.m_fxmap.get(NAMEKEY(name)) ?? null
  }

  /** Also INI::parseFXListDefinition, which only calls this one. */
  static parseFXListDefinition(ini: INI): void {
    // read the FXList name
    const c = ini.getNextToken()
    const key = G.TheNameKeyGenerator!.nameToKey(c)
    const m_fxmap = G.TheFXListStore!.m_fxmap
    let fxl = m_fxmap.get(key)
    if (fxl === undefined) m_fxmap.set(key, (fxl = new FXList()))
    fxl.clear()
    ini.initFromINI(fxl, TheFXListFieldParse)
  }
}
theTypeTable.FXList = FXListStore.parseFXListDefinition
