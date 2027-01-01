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

// Translated to TypeScript and changed: ObjectCreationList.cpp and ObjectCreationList.h.

import {
  AudioEventRTS, type Bool, CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, DebrisDisposition, DebrisDispositionNames, type DeliverPayloadAIUpdate, DeliverPayloadData,
  DisabledType, type FieldParse, FindPositionFlags, FindPositionOptions, type FloatUpdate, type FXList, G, GameLogicRandomValue, GameLogicRandomValueReal, HUGE_DAMAGE_AMOUNT, INI,
  type Int, INVALID_ANGLE, KindOfType, type LifetimeUpdate, Matrix3D, MultiIniFieldParse, NAMEKEY, type NameKeyType, type Object, ObjectID, ObjectScriptStatusBit, parseStaticGameLODLevel,
  PATHFIND_CELL_SIZE, PathfindCell_CellType, PathfindLayerEnum, PI, type RadiusDecalUpdate, RadiusDecalTemplate, type Real, REAL_TO_INT, type Ref, ref, SECONDS_PER_LOGICFRAME_REAL, ShadowType,
  Sin, Sqrt, StaticGameLODLevel, StaticNameKey, stricmp, SubsystemInterface, TheShadowNames, theTypeTable, TheWeaponSlotTypeNamesLookupList, type ThingTemplate, toInt, type UnsignedInt, Vector3,
  WeaponLockType, WeaponSlotType, type WeaponTemplate, WWMath, RTS,
  isRuled,
  isOutOfReach,
  learnFrom, Pro,
} from './all.ts'

const fround = Math.fround

const { LIKE_EXISTING, ON_GROUND_ALIGNED, SEND_IT_FLYING, SEND_IT_UP, SEND_IT_OUT, RANDOM_FORCE, FLOATING, INHERIT_VELOCITY, WHIRLING } = DebrisDisposition
const { LAYER_GROUND } = PathfindLayerEnum
const { INVALID_ID } = ObjectID

/** The variables of the file. The template is undefined until reallyCreate is called for the first time. */
export const ObjectCreationListFile = {
  debrisModelNamesGlobalHack: [] as string[],
  debrisTemplate: undefined as ThingTemplate | null | undefined,
}

const key_RadiusDecalUpdate = new StaticNameKey('RadiusDecalUpdate')
const key_DeliverPayloadAIUpdate = new StaticNameKey('DeliverPayloadAIUpdate')
const key_LifetimeUpdate = new StaticNameKey('LifetimeUpdate')
const key_FloatUpdate = new StaticNameKey('FloatUpdate')

function adjustVector(vec: Coord3D, mtx: Matrix3D | null): void {
  if (mtx) {
    let vectmp = new Vector3()
    vectmp.X = vec.x
    vectmp.Y = vec.y
    vectmp.Z = vec.z
    vectmp = mtx.Rotate_Vector(vectmp)
    vec.x = vectmp.X
    vec.y = vectmp.Y
    vec.z = vectmp.Z
  }
}

/**
 * An ObjectCreationNugget encapsulates the creation of an Object. It is a component of an ObjectCreationList and is shared between multiple units,
 * so nothing in it changes after the INI file is read.
 */
export abstract class ObjectCreationNugget {
  /** The main guts of the system. Note that primary can be null, so you must check for this. */
  abstract create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames?: UnsignedInt): Object | null

  /** The object-based version... by default, just call the location-based implementation. */
  create_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames: UnsignedInt = 0): Object | null {
    return this.create(primary, primary ? primary.getPosition() : null, secondary ? secondary.getPosition() : null, INVALID_ANGLE, lifetimeFrames)
  }

  /**
   * A variation used by DeliverPayload -- createOwner specifies whether we are creating the transport object, or using the existing one.
   * This one is called only when we have a nugget that doesn't care about createOwner.
   */
  create_Object_Coord3D_Coord3D_Bool_UnsignedInt(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: Bool, lifetimeFrames: UnsignedInt = 0): Object | null {
    return this.create(primaryObj, primary, secondary, INVALID_ANGLE, lifetimeFrames)
  }
}

class FireWeaponNugget extends ObjectCreationNugget {
  m_weapon: WeaponTemplate | null = null

  override create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (!primaryObj || !primary || !secondary) {
      return null
    }

    if (this.m_weapon) {
      G.TheWeaponStore!.createAndFireTempWeapon(this.m_weapon, primaryObj, secondary)
    }
    return null
  }

  static parse(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<FireWeaponNugget>[] = [
      ['Weapon', INI.parseWeaponTemplate, null, 'm_weapon'],
      [null, null, null, 0],
    ]

    const nugget = new FireWeaponNugget()
    ini.initFromINI(nugget, myFieldParse)
    instance.addObjectCreationNugget(nugget)
  }
}

export class AttackNugget extends ObjectCreationNugget {
  m_deliveryDecalTemplate = new RadiusDecalTemplate()
  m_deliveryDecalRadius: Real = 0
  m_numberOfShots: Int = 1
  m_weaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON

  override create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (!primaryObj || !primary || !secondary) {
      return null
    }

    const primaryObject = primaryObj
    const ai = primaryObject.getAIUpdateInterface()
    if (ai) {
      // lock merely fires till the weapon is empty or the attack is "done"
      primaryObject.setWeaponLock(this.m_weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
      ai.aiAttackPosition(secondary, this.m_numberOfShots, CommandSourceType.CMD_FROM_AI)
    }

    const rd = primaryObject.findUpdateModule(key_RadiusDecalUpdate.key()) as RadiusDecalUpdate | null
    if (rd) {
      rd.createRadiusDecal(this.m_deliveryDecalTemplate, this.m_deliveryDecalRadius, secondary)
      rd.killWhenNoLongerAttacking(true)
    }
    return null
  }

  static parse(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<AttackNugget>[] = [
      ['NumberOfShots', INI.parseCount, null, 'm_numberOfShots'],
      ['WeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_weaponSlot'],
      ['DeliveryDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_deliveryDecalTemplate'],
      ['DeliveryDecalRadius', INI.parseReal, null, 'm_deliveryDecalRadius'],
      [null, null, null, 0],
    ]

    const nugget = new AttackNugget()
    ini.initFromINI(nugget, myFieldParse)
    instance.addObjectCreationNugget(nugget)
  }
}

export class DeliverPayloadNugget extends ObjectCreationNugget {
  // Specific data needed to create the transport(s), internal payload, and initial physics.
  m_transportName = ''
  m_putInContainerName = ''
  m_payload: { m_payloadName: string; m_payloadCount: Int }[] = []
  m_formationSpacing: Real = 25
  m_convergenceFactor: Real = 0
  m_errorRadius: Real = 0
  m_delayDeliveryFramesMax: UnsignedInt = 0
  m_formationSize: UnsignedInt = 1
  m_startAtPreferredHeight = true
  m_startAtMaxSpeed = false

  /** AI specific data passed over to DeliverPayloadAIUpdate::deliver() */
  m_data = new DeliverPayloadData()

  override create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    return this.create_Object_Coord3D_Coord3D_Bool_UnsignedInt(primaryObj, primary, secondary, true, lifetimeFrames)
  }

  override create_Object_Coord3D_Coord3D_Bool_UnsignedInt(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: Bool, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (!primaryObj || !primary || !secondary) {
      return null
    }

    // Not in the C++: a plane whose whole load its owner may not have, or has enough of, does not come.
    if (isRuled() && this.m_payload.length > 0 && this.m_payload.every(({ m_payloadName }) => isOutOfReach(primaryObj.getControllingPlayer(), G.TheThingFactory!.findTemplate(m_payloadName)))) return null

    const owner = primaryObj ? primaryObj.getControllingPlayer()!.getDefaultTeam() : null

    // What I'm doing for the purposes of the formations is to calculate the relative positions of
    // each member of the formation. To do so, we take the vector from the target location to the
    // lead plane location, normalize it, then rotate it 90 degrees (CW and CCW). When we add the
    // resultant vectors to the initial vectors, we can calculate the delta positions for each plane.
    let CCWx = 0
    let CCWy = 0
    let CWx = 0
    let CWy = 0

    if (this.m_formationSize > 1) {
      // Get the delta x and y values from the target to the origin.
      let dx = fround(primary.x - secondary.x)
      let dy = fround(primary.y - secondary.y)

      // Calc length
      const length = Sqrt(fround(fround(dx * dx) + fround(dy * dy)))

      // Normalize length
      dx = fround(dx / length)
      dy = fround(dy / length)

      // Rotate 90 degrees CCW.
      const radians = fround(fround(90 * PI) / 180)
      let s = Sin(radians)
      let c = Cos(radians)
      CCWx = fround(fround(fround(dx * c) + fround(dy * -s)) + dx)
      CCWy = fround(fround(fround(dx * s) + fround(dy * c)) + dy)

      // Rotate 90 degrees CW
      s = Sin(-radians)
      c = Cos(-radians)
      CWx = fround(fround(fround(dx * c) + fround(dy * -s)) + dx)
      CWy = fround(fround(fround(dx * s) + fround(dy * c)) + dy)
    }

    let firstTransport: Object | null = null
    for (let formationIndex = 0; formationIndex < this.m_formationSize; formationIndex++) {
      const offset = new Coord3D()
      offset.zero()

      const offsetMultiplier = toInt(fround((((formationIndex + 1) / 2) >>> 0) * this.m_formationSpacing))

      if (formationIndex % 2) {
        // Formation index is odd -- use the CCW deltas
        offset.x = fround(CCWx * offsetMultiplier)
        offset.y = fround(CCWy * offsetMultiplier)
      } else {
        // Formation index is even -- use the CW deltas
        offset.x = fround(CWx * offsetMultiplier)
        offset.y = fround(CWy * offsetMultiplier)
      }

      const startPos = primary.clone()
      const moveToPos = secondary.clone()
      startPos.add(offset)
      // Also give our moveToPos the same offset to maintain perfect formation.
      moveToPos.add(offset)

      const targetPos = secondary.clone()

      // Our target position only applies when using fireweapon and when we have multiple planes,
      // as is the case with the napalm strike. The target position either be somewhere between the
      // moveToPos of the lead plane and that of the relative offset -- determined by the convergenceFactor.
      targetPos.x = fround(targetPos.x + fround(offset.x * fround(1 - this.m_convergenceFactor)))
      targetPos.y = fround(targetPos.y + fround(offset.y * fround(1 - this.m_convergenceFactor)))

      // first guy in each formation is always spot-on (to keep targeting cursor well-matched)
      if (this.m_errorRadius > 1 && formationIndex > 0) {
        const randomRadius = GameLogicRandomValueReal(0, this.m_errorRadius)
        const randomAngle = GameLogicRandomValueReal(0, fround(PI * 2))
        targetPos.x = fround(targetPos.x + fround(randomRadius * Cos(randomAngle)))
        targetPos.y = fround(targetPos.y + fround(randomRadius * Sin(randomAngle)))
      }

      const orient = WWMath.Atan2(fround(moveToPos.y - startPos.y), fround(moveToPos.x - startPos.x))
      if (this.m_data.m_distToTarget > 0) {
        const SLOP = 1.5
        startPos.x = fround(startPos.x - fround(fround(Cos(orient) * this.m_data.m_distToTarget) * SLOP))
        startPos.y = fround(startPos.y - fround(fround(Sin(orient) * this.m_data.m_distToTarget) * SLOP))
      }

      let transport: Object | null

      if (createOwner) {
        const ttn = G.TheThingFactory!.findTemplate(this.m_transportName)
        transport = G.TheThingFactory!.newObject(ttn, owner)
        if (!transport) {
          return null
        }
        if (!firstTransport) {
          firstTransport = transport
        }
        transport.setPosition(startPos)
        transport.setOrientation(orient)
        transport.setProducer(primaryObj)
        // Adding this nifty flag allows enemy players to target it manually with weapons :)
        transport.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_TARGETABLE)

        if (this.m_delayDeliveryFramesMax > 0) {
          transport.setDisabledUntil(DisabledType.DISABLED_DEFAULT, (G.TheGameLogic!.getFrame() + GameLogicRandomValue(0, this.m_delayDeliveryFramesMax | 0)) >>> 0)
        }
      } else {
        transport = primaryObj
      }

      // Notify special power tracking
      const die = transport.findSpecialPowerCompletionDie()
      if (die) {
        if (formationIndex === 0) die.setCreator(primaryObj.getID())
        else die.setCreator(INVALID_ID)
      }

      const ai = transport.findUpdateModule(key_DeliverPayloadAIUpdate.key()) as DeliverPayloadAIUpdate | null
      if (ai) {
        if (this.m_startAtMaxSpeed && createOwner) {
          const physics = transport.getPhysics()
          if (physics) {
            const startingForce = transport.getUnitDirectionVector2D()!.clone()
            const maxSpeed = ai.getCurLocomotor()!.getMaxSpeedForCondition(transport.getBodyModule()!.getDamageState())
            const factor = fround(maxSpeed * physics.getMass())
            startingForce.x = fround(startingForce.x * factor)
            startingForce.y = fround(startingForce.y * factor)
            startingForce.z = fround(startingForce.z * factor)
            physics.applyMotiveForce(startingForce)
          }
        }

        // only the first guy in each formation gets a delivery decal
        const data = this.m_data.clone()
        if (formationIndex !== 0) data.m_deliveryDecalRadius = 0
        ai.deliverPayload(moveToPos, targetPos, data)
        if (this.m_startAtPreferredHeight && createOwner) {
          startPos.z = fround(G.TheTerrainLogic!.getGroundHeight(startPos.x, startPos.y) + ai.getCurLocomotor()!.getPreferredHeight())
          transport.setPosition(startPos)
        }

        const putInContainerTmpl = this.m_putInContainerName === '' ? null : G.TheThingFactory!.findTemplate(this.m_putInContainerName)
        for (const it of this.m_payload) {
          const payloadTmpl = G.TheThingFactory!.findTemplate(it.m_payloadName)
          if (!payloadTmpl) {
            return null
          }
          for (let i = 0; i < it.m_payloadCount; ++i) {
            let payload = G.TheThingFactory!.newObject(payloadTmpl, owner)!
            payload.setPosition(startPos)
            payload.setProducer(transport)

            // Notify special power tracking
            const die = payload.findSpecialPowerCompletionDie()
            if (die) {
              if (formationIndex === 0 && i === 0) die.setCreator(primaryObj.getID())
              else die.setCreator(INVALID_ID)
            }

            if (putInContainerTmpl) {
              const container = G.TheThingFactory!.newObject(putInContainerTmpl, owner)!
              container.setPosition(startPos)
              container.setProducer(transport)

              // Notify special power tracking
              const die = container.findSpecialPowerCompletionDie()
              if (die) {
                if (formationIndex === 0 && i === 0) die.setCreator(primaryObj.getID())
                else die.setCreator(INVALID_ID)
              }

              if (container.getContain() && container.getContain()!.isValidContainerFor(payload, true)) {
                container.getContain()!.addToContain(payload)
                payload = container
              }
            }

            if (transport.getContain() && transport.getContain()!.isValidContainerFor(payload, true)) {
              transport.getContain()!.addToContain(payload)
            }
          }
        }
      }
    }
    return firstTransport
  }

  static parsePayload(ini: INI, self: DeliverPayloadNugget): void {
    const name = ini.getNextToken()
    const countStr = ini.getNextTokenOrNull()
    const count = countStr !== null ? INI.scanCount(countStr) : 1

    self.m_payload.push({ m_payloadName: name, m_payloadCount: count })
  }

  static parse(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<DeliverPayloadNugget>[] = [
      ['Transport', INI.parseAsciiString, null, 'm_transportName'],
      ['StartAtPreferredHeight', INI.parseBool, null, 'm_startAtPreferredHeight'],
      ['StartAtMaxSpeed', INI.parseBool, null, 'm_startAtMaxSpeed'],
      ['FormationSize', INI.parseUnsignedCount, null, 'm_formationSize'],
      ['FormationSpacing', INI.parseReal, null, 'm_formationSpacing'],
      ['WeaponConvergenceFactor', INI.parseReal, null, 'm_convergenceFactor'],
      ['WeaponErrorRadius', INI.parseReal, null, 'm_errorRadius'],
      ['DelayDeliveryMax', INI.parseDurationUnsignedInt, null, 'm_delayDeliveryFramesMax'],
      ['Payload', DeliverPayloadNugget.parsePayload, null, 0],
      ['PutInContainer', INI.parseAsciiString, null, 'm_putInContainerName'],
      [null, null, null, 0],
    ]

    const nugget = new DeliverPayloadNugget()

    const p = new MultiIniFieldParse()
    p.add(myFieldParse)
    p.add(DeliverPayloadData.getFieldParse(), 'm_data')
    ini.initFromINIMulti(nugget, p)
    instance.addObjectCreationNugget(nugget)
  }
}

function calcRandomForce(minMag: Real, maxMag: Real, minPitch: Real, maxPitch: Real, force: Coord3D): void {
  const angle = GameLogicRandomValueReal(0, fround(2 * PI))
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

class ApplyRandomForceNugget extends ObjectCreationNugget {
  m_spinRate: Real = 0
  m_minMag: Real = 0
  m_maxMag: Real = 0
  m_minPitch: Real = 0
  m_maxPitch: Real = 0

  override create_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (primary) {
      const p = primary.getPhysics()
      if (p) {
        const force = new Coord3D()
        calcRandomForce(this.m_minMag, this.m_maxMag, this.m_minPitch, this.m_maxPitch, force)
        p.applyForce(force)

        const yaw = GameLogicRandomValueReal(-this.m_spinRate, this.m_spinRate)
        const roll = GameLogicRandomValueReal(-this.m_spinRate, this.m_spinRate)
        const pitch = GameLogicRandomValueReal(-this.m_spinRate, this.m_spinRate)
        p.setYawRate(yaw)
        p.setRollRate(roll)
        p.setPitchRate(pitch)
      }
    }
    return null
  }

  /** You must call this effect with an object, not a location */
  override create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    return null
  }

  static parse(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<ApplyRandomForceNugget>[] = [
      ['SpinRate', INI.parseAngularVelocityReal, null, 'm_spinRate'],
      ['MinForceMagnitude', INI.parseReal, null, 'm_minMag'],
      ['MaxForceMagnitude', INI.parseReal, null, 'm_maxMag'],
      ['MinForcePitch', INI.parseAngleReal, null, 'm_minPitch'],
      ['MaxForcePitch', INI.parseAngleReal, null, 'm_maxPitch'],
      [null, null, null, 0],
    ]

    const nugget = new ApplyRandomForceNugget()
    ini.initFromINI(nugget, myFieldParse)
    instance.addObjectCreationNugget(nugget)
  }
}

function parseFrictionPerSec(ini: INI, instance: unknown, store: Ref<Real>): void {
  const fricPerSec = INI.scanReal(ini.getNextToken())
  const fricPerFrame = fround(fricPerSec * SECONDS_PER_LOGICFRAME_REAL)
  store.value = fricPerFrame
}

class GenericObjectCreationNugget extends ObjectCreationNugget {
  m_names: string[] = []
  m_putInContainer = ''
  m_animSets: { m_animInitial: string; m_animFlying: string; m_animFinal: string }[] = []
  m_fxFinal: FXList | null = null
  m_particleSysName = ''
  m_debrisToGenerate: Int = 1
  m_mass: Real = 0
  m_extraBounciness: Real = 0
  m_extraFriction: Real = 0
  m_offset = new Coord3D()
  /** Bits of DebrisDisposition */
  m_disposition: Int = ON_GROUND_ALIGNED
  m_dispositionIntensity: Real = 0
  m_spinRate: Real = -1
  m_yawRate: Real = -1
  m_rollRate: Real = -1
  m_pitchRate: Real = -1
  m_minMag: Real = 0
  m_maxMag: Real = 0
  m_minPitch: Real = 0
  m_maxPitch: Real = 0
  m_minFrames: UnsignedInt = 0
  m_maxFrames: UnsignedInt = 0
  m_shadowType: ShadowType = ShadowType.SHADOW_NONE
  m_minLODRequired: StaticGameLODLevel = StaticGameLODLevel.STATIC_GAME_LOD_LOW
  m_invulnerableTime: UnsignedInt = 0
  m_minHealth: Real = 1
  m_maxHealth: Real = 1
  m_fadeFrames: UnsignedInt = 0
  m_fadeSoundName = ''
  m_minDistanceAFormation: Real = 0
  m_minDistanceBFormation: Real = 0
  m_maxDistanceFormation: Real = 0
  /** how many objects will there be? */
  m_objectCount: Int = 0
  m_bounceSound = new AudioEventRTS()
  m_requiresLivePlayer = false
  /** The created stuff will be added to the Contain module of the SourceObject */
  m_containInsideSourceObject = false
  m_preserveLayer = true
  m_nameAreObjects = true
  m_okToChangeModelColor = false
  m_orientInForceDirection = false
  m_spreadFormation = false
  m_fadeIn = false
  m_fadeOut = false
  m_ignorePrimaryObstacle = false
  m_inheritsVeterancy = false
  m_diesOnBadLand = false
  m_skipIfSignificantlyAirborne = false

  override create_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (primary) {
      if (this.m_skipIfSignificantlyAirborne && primary.isSignificantlyAboveTerrain()) return null

      return this.reallyCreate(primary.getPosition()!, primary.getTransformMatrix(), primary.getOrientation(), primary, lifetimeFrames)
    }
    return null
  }

  override create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (primary) {
      const xfrm = null
      if (angle === INVALID_ANGLE) {
        // Vast majority of OCL's don't care about the angle, so if it comes in invalid, default the angle to 0.
        angle = 0
      }
      return this.reallyCreate(primary, xfrm, angle, primaryObj, lifetimeFrames)
    }
    return null
  }

  static getCommonFieldParse(): readonly FieldParse<GenericObjectCreationNugget>[] {
    const commonFieldParse: readonly FieldParse<GenericObjectCreationNugget>[] = [
      ['PutInContainer', INI.parseAsciiString, null, 'm_putInContainer'],
      ['ParticleSystem', INI.parseAsciiString, null, 'm_particleSysName'],
      ['Count', INI.parseCount, null, 'm_debrisToGenerate'],
      ['IgnorePrimaryObstacle', INI.parseBool, null, 'm_ignorePrimaryObstacle'],
      ['OrientInForceDirection', INI.parseBool, null, 'm_orientInForceDirection'],
      ['ExtraBounciness', INI.parseReal, null, 'm_extraBounciness'],
      ['ExtraFriction', parseFrictionPerSec, null, 'm_extraFriction'],
      ['Offset', INI.parseCoord3D, null, 'm_offset'],
      ['Disposition', INI.parseBitString32, DebrisDispositionNames, 'm_disposition'],
      ['DispositionIntensity', INI.parseReal, null, 'm_dispositionIntensity'],
      ['SpinRate', INI.parseAngularVelocityReal, null, 'm_spinRate'],
      ['YawRate', INI.parseAngularVelocityReal, null, 'm_yawRate'],
      ['RollRate', INI.parseAngularVelocityReal, null, 'm_rollRate'],
      ['PitchRate', INI.parseAngularVelocityReal, null, 'm_pitchRate'],
      ['MinForceMagnitude', INI.parseReal, null, 'm_minMag'],
      ['MaxForceMagnitude', INI.parseReal, null, 'm_maxMag'],
      ['MinForcePitch', INI.parseAngleReal, null, 'm_minPitch'],
      ['MaxForcePitch', INI.parseAngleReal, null, 'm_maxPitch'],
      ['MinLifetime', INI.parseDurationUnsignedInt, null, 'm_minFrames'],
      ['MaxLifetime', INI.parseDurationUnsignedInt, null, 'm_maxFrames'],
      ['SpreadFormation', INI.parseBool, null, 'm_spreadFormation'],
      ['MinDistanceAFormation', INI.parseReal, null, 'm_minDistanceAFormation'],
      ['MinDistanceBFormation', INI.parseReal, null, 'm_minDistanceBFormation'],
      ['MaxDistanceFormation', INI.parseReal, null, 'm_maxDistanceFormation'],
      ['FadeIn', INI.parseBool, null, 'm_fadeIn'],
      ['FadeOut', INI.parseBool, null, 'm_fadeOut'],
      ['FadeTime', INI.parseDurationUnsignedInt, null, 'm_fadeFrames'],
      ['FadeSound', INI.parseAsciiString, null, 'm_fadeSoundName'],
      ['PreserveLayer', INI.parseBool, null, 'm_preserveLayer'],
      ['DiesOnBadLand', INI.parseBool, null, 'm_diesOnBadLand'],
      [null, null, null, 0],
    ]
    return commonFieldParse
  }

  static parseObject(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<GenericObjectCreationNugget>[] = [
      ['ContainInsideSourceObject', INI.parseBool, null, 'm_containInsideSourceObject'],
      ['ObjectNames', GenericObjectCreationNugget.parseDebrisObjectNames, null, 0],
      ['ObjectCount', INI.parseInt, null, 'm_objectCount'],
      ['InheritsVeterancy', INI.parseBool, null, 'm_inheritsVeterancy'],
      ['SkipIfSignificantlyAirborne', INI.parseBool, null, 'm_skipIfSignificantlyAirborne'],
      ['InvulnerableTime', INI.parseDurationUnsignedInt, null, 'm_invulnerableTime'],
      ['MinHealth', INI.parsePercentToReal, null, 'm_minHealth'],
      ['MaxHealth', INI.parsePercentToReal, null, 'm_maxHealth'],
      ['RequiresLivePlayer', INI.parseBool, null, 'm_requiresLivePlayer'],
      [null, null, null, 0],
    ]

    const p = new MultiIniFieldParse()
    p.add(GenericObjectCreationNugget.getCommonFieldParse())
    p.add(myFieldParse)

    const nugget = new GenericObjectCreationNugget()
    nugget.m_nameAreObjects = true

    ini.initFromINIMulti(nugget, p)

    instance.addObjectCreationNugget(nugget)
  }

  static parseDebris(ini: INI, instance: ObjectCreationList): void {
    const myFieldParse: readonly FieldParse<GenericObjectCreationNugget>[] = [
      ['ModelNames', GenericObjectCreationNugget.parseDebrisObjectNames, null, 0],
      ['Mass', INI.parsePositiveNonZeroReal, null, 'm_mass'],
      ['AnimationSet', GenericObjectCreationNugget.parseAnimSet, null, 'm_animSets'],
      ['FXFinal', INI.parseFXList, null, 'm_fxFinal'],
      ['OkToChangeModelColor', INI.parseBool, null, 'm_okToChangeModelColor'],
      ['MinLODRequired', parseStaticGameLODLevel, null, 'm_minLODRequired'],
      ['Shadow', INI.parseBitString32, TheShadowNames, 'm_shadowType'],
      ['BounceSound', INI.parseAudioEventRTS, null, 'm_bounceSound'],
      [null, null, null, 0],
    ]

    const p = new MultiIniFieldParse()
    p.add(GenericObjectCreationNugget.getCommonFieldParse())
    p.add(myFieldParse)

    const nugget = new GenericObjectCreationNugget()
    nugget.m_nameAreObjects = false

    ini.initFromINIMulti(nugget, p)

    instance.addObjectCreationNugget(nugget)
  }

  static parseAnimSet(ini: INI, instance: unknown, store: Ref<GenericObjectCreationNugget['m_animSets']>): void {
    const m_animInitial = ini.getNextAsciiString()
    const m_animFlying = ini.getNextAsciiString()
    const m_animFinal = ini.getNextAsciiString()
    store.value.push({ m_animInitial, m_animFlying, m_animFinal })
  }

  doStuffToObj(obj: Object, modelName: string, pos: Coord3D, mtx: Matrix3D | null, orientation: Real, sourceObj: Object | null, lifetimeFrames: UnsignedInt): void {
    obj.setProducer(sourceObj)

    const lup = obj.findUpdateModule(key_LifetimeUpdate.key()) as LifetimeUpdate | null
    if (lup) {
      if (lifetimeFrames) {
        // Passed in override, use this value for a specific lifetime!!!
        lup.setLifetimeRange(lifetimeFrames, lifetimeFrames)
      } else if (this.m_maxFrames > 0) {
        // They will both be zero if no lifetime was specified in the OCL.  It could be in the Object so don't mess with it.
        // So the OCL listing will override the Object listing for lifetime, but ONLY if there is one.
        lup.setLifetimeRange(this.m_minFrames, this.m_maxFrames)
      }
    }

    if (!this.m_nameAreObjects) {
      for (const dm of obj.getDrawable()!.getDrawModules()) {
        const di = dm.getDebrisDrawInterface()
        if (di) {
          di.setModelName(modelName, this.m_okToChangeModelColor ? obj.getIndicatorColor() : 0, this.m_shadowType)
          if (this.m_animSets.length > 0) {
            // The logic's random numbers: they depend on how many draw modules for debris the drawable has.
            const which = GameLogicRandomValue(0, this.m_animSets.length - 1)
            const anims = this.m_animSets[which]!
            di.setAnimNames(anims.m_animInitial, anims.m_animFlying, anims.m_animFinal, this.m_fxFinal)
          }
        }
      }
    }

    const offset = this.m_offset.clone()
    if (mtx) adjustVector(offset, mtx)

    const chunkPos = new Coord3D()
    chunkPos.x = fround(pos.x + offset.x)
    chunkPos.y = fround(pos.y + offset.y)
    chunkPos.z = fround(pos.z + offset.z)

    if (this.m_particleSysName !== '') {
      const tmp = G.TheParticleSystemManager!.findTemplate(this.m_particleSysName)
      if (tmp) {
        const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)
        if (sys) sys.attachToObject(obj)
      }
    }

    if (this.m_ignorePrimaryObstacle) {
      const p = obj.getPhysics()
      if (p) p.setIgnoreCollisionsWith(sourceObj)
    }

    // set its beginning health
    const body = obj.getBodyModule()
    const healthPercent = GameLogicRandomValueReal(this.m_minHealth, this.m_maxHealth)
    if (body) body.setInitialHealth(toInt(fround(healthPercent * 100)))

    // If they have a SlavedUpdate, then I have to tell them who their daddy is from now on.
    for (const update of obj.getBehaviorModules()) {
      const sdu = update.getSlavedUpdateInterface()
      if (sdu !== null) {
        sdu.onEnslave(sourceObj)
        break
      }
    }

    if (this.m_inheritsVeterancy && sourceObj && obj.getExperienceTracker()!.isTrainable()) {
      const v = sourceObj.getVeterancyLevel()
      // Sound and animation of the promotion come where the object still is, at 0, 0, 0. The reference has taken them out.
      obj.getExperienceTracker()!.setVeterancyLevel(v)

      // In order to make things easier for the designers, we are going to transfer the unit name
      // to the ejected thing... so the designer can control the pilot with the scripts.
      G.TheScriptEngine!.transferObjectName(sourceObj.getName(), obj)
    }

    if (this.m_invulnerableTime > 0) {
      obj.goInvulnerable(this.m_invulnerableTime)
    }

    if (this.m_disposition & INHERIT_VELOCITY && sourceObj) {
      const sourcePhysics = sourceObj.getPhysics()
      const objectPhysics = obj.getPhysics()
      if (sourcePhysics && objectPhysics) {
        objectPhysics.applyForce(sourcePhysics.getVelocity())
      }
    }

    if (this.m_disposition & LIKE_EXISTING) {
      if (mtx) obj.setTransformMatrix(mtx)
      else obj.setOrientation(orientation)
      obj.setPosition(chunkPos)
      if (sourceObj && sourceObj.isAboveTerrain()) {
        const physics = obj.getPhysics()
        if (physics) physics.setAllowToFall(true)
      }

      // Lorenzen sez:
      // Since the sneak attack is a structure created with an ocl, it bypasses a lot of the
      // goodness that it would have gotten from dozerAI::build( the normal way to make structures )
      // but, since it is a building... lets stamp it down in the pathfind map, here.
      if (!RTS.GENERALS && obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        // Flatten the terrain underneath the object, then adjust to the flattened height. jba.
        G.TheTerrainLogic!.flattenTerrain(obj)
        const adjustedPos = obj.getPosition()!.clone()
        adjustedPos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
        obj.setPosition(adjustedPos)
        // Note - very important that we add to map AFTER we flatten terrain. jba.
        G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
      }
    }

    if (this.m_disposition & ON_GROUND_ALIGNED) {
      chunkPos.z = 99999
      const layer = G.TheTerrainLogic!.getHighestLayerForDestination(chunkPos)
      obj.setOrientation(GameLogicRandomValueReal(0, fround(2 * PI)))
      chunkPos.z = G.TheTerrainLogic!.getLayerHeight(chunkPos.x, chunkPos.y, layer)
      // ensure we are slightly above the bridge, to account for fudge & sloppy art
      if (layer !== LAYER_GROUND) chunkPos.z = fround(chunkPos.z + 1)
      obj.setLayer(layer)
      obj.setPosition(chunkPos)
    }

    if (this.m_disposition & SEND_IT_OUT) {
      obj.setOrientation(GameLogicRandomValueReal(0, fround(2 * PI)))
      chunkPos.z = G.TheTerrainLogic!.getGroundHeight(chunkPos.x, chunkPos.y)
      obj.setPosition(chunkPos)
      const objUp = obj.getPhysics()
      if (objUp) {
        if (!this.m_nameAreObjects) objUp.setMass(this.m_mass)

        objUp.setExtraFriction(this.m_extraFriction)

        const force = new Coord3D()
        const horizForce = fround(4 * this.m_dispositionIntensity) // 2
        force.x = GameLogicRandomValueReal(-horizForce, horizForce)
        force.y = GameLogicRandomValueReal(-horizForce, horizForce)
        force.z = 0

        objUp.applyForce(force)
        if (this.m_orientInForceDirection) orientation = WWMath.Atan2(force.y, force.x)
      }
    }

    if (this.m_disposition & (SEND_IT_FLYING | SEND_IT_UP | RANDOM_FORCE)) {
      if (mtx) {
        obj.setTransformMatrix(mtx)
      }
      obj.setPosition(chunkPos)
      const objUp = obj.getPhysics()
      if (objUp) {
        if (!this.m_nameAreObjects) {
          objUp.setMass(this.m_mass)
        }

        objUp.setExtraBounciness(this.m_extraBounciness)
        objUp.setExtraFriction(this.m_extraFriction)
        objUp.setAllowBouncing(true)
        objUp.setBounceSound(this.m_bounceSound)

        // if omitted from INI, calc it based on intensity.
        const spinRate = this.m_spinRate >= 0 ? this.m_spinRate : fround(fround(PI / 32) * this.m_dispositionIntensity)

        // Treat these as overrides.
        const yawRate = this.m_yawRate >= 0 ? this.m_yawRate : spinRate
        const rollRate = this.m_rollRate >= 0 ? this.m_rollRate : spinRate
        const pitchRate = this.m_pitchRate >= 0 ? this.m_pitchRate : spinRate

        const yaw = GameLogicRandomValueReal(-yawRate, yawRate)
        const roll = GameLogicRandomValueReal(-rollRate, rollRate)
        const pitch = GameLogicRandomValueReal(-pitchRate, pitchRate)

        const force = new Coord3D()
        if (this.m_disposition & SEND_IT_FLYING) {
          const horizForce = fround(4 * this.m_dispositionIntensity) // 2
          const vertForce = fround(3 * this.m_dispositionIntensity) // 3
          force.x = GameLogicRandomValueReal(-horizForce, horizForce)
          force.y = GameLogicRandomValueReal(-horizForce, horizForce)
          force.z = GameLogicRandomValueReal(fround(vertForce * fround(0.33)), vertForce)
        } else if (this.m_disposition & SEND_IT_UP) {
          const horizForce = fround(2 * this.m_dispositionIntensity)
          const vertForce = fround(4 * this.m_dispositionIntensity)

          force.x = GameLogicRandomValueReal(-horizForce, horizForce)
          force.y = GameLogicRandomValueReal(-horizForce, horizForce)
          force.z = GameLogicRandomValueReal(fround(vertForce * 0.75), vertForce)
        } else {
          calcRandomForce(this.m_minMag, this.m_maxMag, this.m_minPitch, this.m_maxPitch, force)
        }
        objUp.applyForce(force)
        if (this.m_orientInForceDirection) {
          orientation = WWMath.Atan2(force.y, force.x)
        }
        objUp.setAngles(orientation, 0, 0)
        objUp.setYawRate(yaw)
        objUp.setRollRate(roll)
        objUp.setPitchRate(pitch)
      }
    }
    if (this.m_disposition & WHIRLING) {
      const objUp = obj.getPhysics()
      if (objUp) {
        const yaw = GameLogicRandomValueReal(-this.m_dispositionIntensity, this.m_dispositionIntensity)
        const roll = GameLogicRandomValueReal(-this.m_dispositionIntensity, this.m_dispositionIntensity)
        const pitch = GameLogicRandomValueReal(-this.m_dispositionIntensity, this.m_dispositionIntensity)

        objUp.setYawRate(yaw)
        objUp.setRollRate(roll)
        objUp.setPitchRate(pitch)
      }
    }

    if (this.m_disposition & FLOATING) {
      const floatUpdate = obj.findUpdateModule(key_FloatUpdate.key()) as FloatUpdate | null

      if (floatUpdate) floatUpdate.setEnabled(true)
    }

    if (this.m_containInsideSourceObject) {
      // The Obj has been totally made, so stuff it inside ourselves if desired.
      if (sourceObj!.getContain() && sourceObj!.getContain()!.isValidContainerFor(obj, true)) {
        sourceObj!.getContain()!.addToContain(obj)

        // Need to hide if they are hidden.
        if (sourceObj!.getDrawable() && obj.getDrawable() && sourceObj!.getDrawable()!.isDrawableEffectivelyHidden()) obj.getDrawable()!.setDrawableHidden(true)
      } else {
        // If we fail to contain it, we can't just leave it.  Stillborn it.
        G.TheGameLogic!.destroyObject(obj)
      }
    }

    if (this.m_diesOnBadLand && obj) {
      // if we land in the water, we die. alas.
      const riderPos = obj.getPosition()!
      const waterZ = ref(0)
      const terrainZ = ref(0)
      if (G.TheTerrainLogic!.isUnderwater(riderPos.x, riderPos.y, waterZ, terrainZ) && riderPos.z <= fround(waterZ.value + 10) && obj.getLayer() === LAYER_GROUND) {
        // don't call kill(); do it manually, so we can specify DEATH_FLOODED
        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_WATER // use this instead of UNRESISTABLE so we don't get a dusty damage effect
        damageInfo.in.m_deathType = DeathType.DEATH_FLOODED
        damageInfo.in.m_sourceID = INVALID_ID
        damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
        obj.attemptDamage(damageInfo)
      }

      // Kill if materialized on impassable ground
      const cellX = REAL_TO_INT(fround(obj.getPosition()!.x / PATHFIND_CELL_SIZE))
      const cellY = REAL_TO_INT(fround(obj.getPosition()!.y / PATHFIND_CELL_SIZE))

      const cell = G.TheAI!.pathfinder()!.getCell(obj.getLayer(), cellX, cellY)
      const cellType = cell ? cell.getType() : PathfindCell_CellType.CELL_IMPASSABLE

      // If we land outside the map, we die too.
      // Otherwise we exist outside the PartitionManger like a cheater.
      if (
        obj.isOffMap() ||
        cellType === PathfindCell_CellType.CELL_CLIFF ||
        cellType === PathfindCell_CellType.CELL_WATER ||
        cellType === PathfindCell_CellType.CELL_IMPASSABLE
      ) {
        // We are sorry, for reasons beyond our control, we are experiencing technical difficulties. Please die.
        obj.kill()
      }

      // Note: for future enhancement of this feature, we should test the object against the cell type he is on,
      // using obj->getAI()->hasLocomotorForSurface( __ ). We cshould not assume here that the object can not
      // find happiness on cliffs or water or whatever.
    }
  }

  reallyCreate(pos: Coord3D, mtx: Matrix3D | null, orientation: Real, sourceObj: Object | null, lifetimeFrames: UnsignedInt): Object | null {
    if (ObjectCreationListFile.debrisTemplate === undefined) ObjectCreationListFile.debrisTemplate = G.TheThingFactory!.findTemplate('GenericDebris')
    const { debrisTemplate } = ObjectCreationListFile

    if (this.m_names.length <= 0) return null

    if (this.m_requiresLivePlayer && (!sourceObj || !sourceObj.getControllingPlayer() || !sourceObj.getControllingPlayer()!.isPlayerActive())) return null // don't spawn useful objects for dead players.  Avoid the zombie units from Yuri's.

    // Object type debris might need this information to process visual UpgradeModules.
    let debrisOwner = G.ThePlayerList!.getNeutralPlayer() ? G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam() : null

    if (sourceObj && sourceObj.getControllingPlayer()) debrisOwner = sourceObj.getControllingPlayer()!.getDefaultTeam()

    let container: Object | null = null
    let firstObject: Object | null = null
    if (this.m_putInContainer !== '') {
      const containerTmpl = G.TheThingFactory!.findTemplate(this.m_putInContainer)
      if (containerTmpl) {
        container = G.TheThingFactory!.newObject(containerTmpl, debrisOwner)
        if (!container) {
          return firstObject
        }
        firstObject = container
        container.setProducer(sourceObj)
      }
    }

    for (let nn = 0; nn < this.m_debrisToGenerate; nn++) {
      const pick = GameLogicRandomValue(0, this.m_names.length - 1)

      let tmpl: ThingTemplate | null
      if (this.m_nameAreObjects) tmpl = G.TheThingFactory!.findTemplate(this.m_names[pick]!)
      else {
        // this is using the generic debris type so it's probably safe to
        // remove if requested by the GameLOD manager.
        if (G.TheGameLODManager!.isDebrisSkipped() || G.ThePartitionManager!.m_crowd?.hasRoomForDebris() === false) continue

        tmpl = debrisTemplate
      }
      if (!tmpl) continue

      const debris = G.TheThingFactory!.newObject(tmpl, debrisOwner)
      if (!debris) {
        return firstObject
      }
      if (!firstObject) {
        firstObject = debris
      }
      debris.setProducer(sourceObj)
      if (Pro.repairs >= 4 && sourceObj) learnFrom(sourceObj, debris)
      if (this.m_preserveLayer && sourceObj !== null && container === null) {
        const layer = sourceObj.getLayer()
        if (layer !== LAYER_GROUND) debris.setLayer(layer)
      }

      if (container !== null && container.getContain() !== null && container.getContain()!.isValidContainerFor(debris, true)) container.getContain()!.addToContain(debris)

      // if we want the objects being created to appear in a spread formation
      // PLEASE NOTE --> if/when the object placement logic is modified so that
      // objects that are placed in the same location are no longer placed in a
      // diagonal line but rather in random locations nearby, this logic will no
      // longer be necessary and can be taken out -- amit
      if (this.m_spreadFormation) {
        const fpOptions = new FindPositionOptions()
        fpOptions.minRadius = GameLogicRandomValueReal(this.m_minDistanceAFormation, this.m_minDistanceBFormation)
        fpOptions.maxRadius = this.m_maxDistanceFormation
        fpOptions.flags = FindPositionFlags.FPF_USE_HIGHEST_LAYER
        // Where no place is found, Electronic Arts' code goes on with what lay on the stack. This is the reference's value.
        const resultPos = pos.clone()
        G.ThePartitionManager!.findPositionAround(pos, fpOptions, resultPos)
        this.doStuffToObj(debris, this.m_names[pick]!, resultPos, mtx, orientation, sourceObj, lifetimeFrames)
      } else {
        // do stuff to contained objects too
        this.doStuffToObj(debris, this.m_names[pick]!, pos, mtx, orientation, sourceObj, lifetimeFrames)
      }

      if (this.m_fadeIn) {
        const fadeAudioEvent = new AudioEventRTS(this.m_fadeSoundName)
        fadeAudioEvent.setObjectID(sourceObj!.getID())
        G.TheAudio!.addAudioEvent(fadeAudioEvent)
        debris.getDrawable()!.fadeIn(this.m_fadeFrames)
      }

      if (this.m_fadeOut) {
        const fadeAudioEvent = new AudioEventRTS(this.m_fadeSoundName)
        fadeAudioEvent.setObjectID(sourceObj!.getID())
        G.TheAudio!.addAudioEvent(fadeAudioEvent)
        debris.getDrawable()!.fadeOut(this.m_fadeFrames)
      }
    }

    if (container) this.doStuffToObj(container, '', pos, mtx, orientation, sourceObj, lifetimeFrames)

    return firstObject
  }

  /** A fault of the C++: only every second name is taken. */
  static parseDebrisObjectNames(ini: INI, debrisNugget: GenericObjectCreationNugget): void {
    for (let debrisName: string | null = ini.getNextToken(); debrisName !== null; debrisName = ini.getNextTokenOrNull()) {
      if (G.TheWritableGlobalData!.m_preloadAssets) ObjectCreationListFile.debrisModelNamesGlobalHack.push(debrisName)
      debrisNugget.m_names.push(debrisName)
      debrisName = ini.getNextTokenOrNull()
    }
  }
}

const TheObjectCreationListFieldParse: readonly FieldParse<ObjectCreationList>[] = [
  ['CreateObject', GenericObjectCreationNugget.parseObject, null, 0],
  ['CreateDebris', GenericObjectCreationNugget.parseDebris, null, 0],
  ['ApplyRandomForce', ApplyRandomForceNugget.parse, null, 0],
  ['DeliverPayload', DeliverPayloadNugget.parse, null, 0],
  ['FireWeapon', FireWeaponNugget.parse, null, 0],
  ['Attack', AttackNugget.parse, null, 0],
  [null, null, null, 0],
]

/**
 * An ObjectCreationList is a way of creating a particular set of Objects. It is specified solely by name, and is shared between multiple units.
 * All OCLs return the first object that is created (or null if not applicable).
 */
export class ObjectCreationList {
  /** note, this list doesn't own the nuggets; all nuggets are owned by the Store. */
  m_nuggets: ObjectCreationNugget[] = []

  /** Toss the contents. */
  clear(): void {
    // do NOT delete the nuggets -- they're owned by the Store.
    this.m_nuggets.length = 0
  }

  addObjectCreationNugget(nugget: ObjectCreationNugget): void {
    this.m_nuggets.push(nugget)
    G.TheObjectCreationListStore!.addObjectCreationNugget(nugget)
  }

  static create(ocl: ObjectCreationList | null, primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: Bool, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (ocl) return ocl.createInternal(primaryObj, primary, secondary, createOwner, lifetimeFrames)
    return null
  }

  static create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl: ObjectCreationList | null, primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (ocl) return ocl.createInternal_Object_Coord3D_Coord3D_Real_UnsignedInt(primaryObj, primary, secondary, angle, lifetimeFrames)
    return null
  }

  static create_ObjectCreationList_Object_Object_UnsignedInt(ocl: ObjectCreationList | null, primary: Object | null, secondary: Object | null, lifetimeFrames: UnsignedInt = 0): Object | null {
    if (ocl) return ocl.createInternal_Object_Object_UnsignedInt(primary, secondary, lifetimeFrames)
    return null
  }

  createInternal(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: Bool, lifetimeFrames: UnsignedInt = 0): Object | null {
    let theFirstObject: Object | null = null
    for (const i of this.m_nuggets) {
      const curObj = i.create_Object_Coord3D_Coord3D_Bool_UnsignedInt(primaryObj, primary, secondary, createOwner, lifetimeFrames)
      if (theFirstObject === null) {
        theFirstObject = curObj
      }
    }
    return theFirstObject
  }

  createInternal_Object_Coord3D_Coord3D_Real_UnsignedInt(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: Real, lifetimeFrames: UnsignedInt = 0): Object | null {
    let theFirstObject: Object | null = null
    for (const i of this.m_nuggets) {
      const curObj = i.create(primaryObj, primary, secondary, angle, lifetimeFrames)
      if (theFirstObject === null) {
        theFirstObject = curObj
      }
    }
    return theFirstObject
  }

  createInternal_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames: UnsignedInt = 0): Object | null {
    let theFirstObject: Object | null = null
    for (const i of this.m_nuggets) {
      const curObj = i.create_Object_Object_UnsignedInt(primary, secondary, lifetimeFrames)
      if (theFirstObject === null) {
        theFirstObject = curObj
      }
    }
    return theFirstObject
  }
}

/** The "store" used to hold all the ObjectCreationLists in existence. */
export class ObjectCreationListStore extends SubsystemInterface {
  m_ocls = new Map<NameKeyType, ObjectCreationList>()
  /** all nuggets are owned by the Store. */
  m_nuggets: (ObjectCreationNugget | null)[] = []

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** return the ObjectCreationList with the given namekey, or null if no such ObjectCreationList exists. */
  findObjectCreationList(name: string | null): ObjectCreationList | null {
    if (stricmp(name!, 'None') === 0) return null

    return this.m_ocls.get(NAMEKEY(name!)) ?? null
  }

  addObjectCreationNugget(nugget: ObjectCreationNugget | null): void {
    this.m_nuggets.push(nugget)
  }

  static parseObjectCreationListDefinition(ini: INI): void {
    // read the ObjectCreationList name
    const c = ini.getNextToken()
    const key = G.TheNameKeyGenerator!.nameToKey(c)
    const { m_ocls } = G.TheObjectCreationListStore!
    let ocl = m_ocls.get(key)
    if (!ocl) m_ocls.set(key, (ocl = new ObjectCreationList()))
    ocl.clear()
    ini.initFromINI(ocl, TheObjectCreationListFieldParse)
  }
}

/** INI::parseObjectCreationListDefinition */
theTypeTable.ObjectCreationList = ObjectCreationListStore.parseObjectCreationListDefinition
