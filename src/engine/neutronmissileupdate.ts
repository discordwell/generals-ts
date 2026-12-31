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

// Translated to TypeScript and changed: NeutronMissileUpdate.cpp and NeutronMissileUpdate.h.

import {
  ACos, Coord3D, type DamageInfo, type DieModuleInterface, DistanceCalculationType, FXList, type FieldParse, G, GameLogicRandomValueReal, INI, MAKE_OBJECT_STATUS_MASK, Matrix3D, type Module, type ModuleData,
  ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, NeutronMissileUpdate_MissileStateType, type Object, ObjectID, ObjectStatusTypes, PI, type ParticleSystemTemplate, type ProjectileUpdateInterface,
  RadiusDecal, RadiusDecalTemplate, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, WeaponSlotType, type WeaponTemplate, WhichTurretType, WWMath, type Xfer, XferMode, XferType,
  ref, refTo, sqr,
} from './all.ts'

const fround = Math.fround

const { PRELAUNCH, LAUNCH, ATTACK, DEAD } = NeutronMissileUpdate_MissileStateType

const nk = new StaticNameKey('NeutronMissileUpdate')

const STRAIGHT_DOWN_SLOW_FACTOR = 0.5

const dataFieldParse: readonly FieldParse<NeutronMissileUpdateModuleData>[] = [
  ['DistanceToTravelBeforeTurning', INI.parseReal, null, 'm_initialDist'],
  ['MaxTurnRate', INI.parseAngularVelocityReal, null, 'm_maxTurnRate'],
  ['ForwardDamping', INI.parseReal, null, 'm_forwardDamping'],
  ['RelativeSpeed', INI.parseReal, null, 'm_relativeSpeed'],
  ['TargetFromDirectlyAbove', INI.parseReal, null, 'm_targetFromDirectlyAbove'],
  ['LaunchFX', INI.parseFXList, null, 'm_launchFX'],
  ['SpecialSpeedTime', INI.parseDurationUnsignedInt, null, 'm_specialSpeedTime'],
  ['SpecialSpeedHeight', INI.parseReal, null, 'm_specialSpeedHeight'],
  ['SpecialAccelFactor', INI.parseReal, null, 'm_specialAccelFactor'],
  ['SpecialJitterDistance', INI.parseReal, null, 'm_specialJitterDistance'],
  ['IgnitionFX', INI.parseFXList, null, 'm_ignitionFX'],
  ['DeliveryDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_deliveryDecalTemplate'],
  ['DeliveryDecalRadius', INI.parseReal, null, 'm_deliveryDecalRadius'],
  [null, null, null, 0],
]

export class NeutronMissileUpdateModuleData extends UpdateModuleData {
  m_initialDist = 0
  m_maxTurnRate = 999
  m_forwardDamping = 0
  m_relativeSpeed = 1
  /** aim first for dest+offset, then dest */
  m_targetFromDirectlyAbove = 0
  m_specialAccelFactor = 1
  m_specialSpeedTime = 0
  m_specialSpeedHeight = 0
  m_specialJitterDistance = 0
  /** FXList to do when missile 'launches' */
  m_launchFX: FXList | null = null
  /** FXList to do when missile 'ignites' */
  m_ignitionFX: FXList | null = null
  m_deliveryDecalTemplate = new RadiusDecalTemplate()
  m_deliveryDecalRadius = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Of calcTransform. */
const objPos = new Vector3()
const otherPos = new Vector3()
const xAxis = new Vector3(1, 0, 0)
const objDir = new Vector3()
const otherDir = new Vector3()
const objCrossOther = new Vector3()
const rotMtx = new Matrix3D()
const newDir = new Vector3()

/** return the angle (in 3-space) we actually turned. */
function calcTransform(obj: Object, pos: Coord3D, maxTurnRate: number, newTransform: Matrix3D): number {
  objPos.Set(obj.getPosition()!.x, obj.getPosition()!.y, obj.getPosition()!.z)
  otherPos.Set(pos.x, pos.y, pos.z)

  Matrix3D.Rotate_Vector(obj.getTransformMatrix()!, xAxis, objDir)
  Vector3.Subtract(otherPos, objPos, otherDir)
  otherDir.Normalize()

  // dot of two unit vectors is cos of angle between them
  let c = Vector3.Dot_Product(objDir, otherDir)
  // bound it in case of numerical error
  if (c < -1) c = -1
  else if (c > 1) c = 1

  let angle = ACos(c)

  if (Math.abs(angle) < maxTurnRate) {
    // close enough -- point exactly in the right dir
    newDir.set(otherDir)
  } else {
    // nah, turn as much as we can... this is icky, 'cuz
    // we need to rotate around the axis perpendicular to these two vecs
    angle = maxTurnRate

    // cross of two vectors is the perpendicular axis
    Vector3.Normalized_Cross_Product(objDir, otherDir, objCrossOther)

    rotMtx.Set_Vector3_float(objCrossOther, angle)
    Matrix3D.Rotate_Vector(rotMtx, objDir, newDir)
  }

  newTransform.buildTransformMatrix(objPos, newDir)

  return angle
}

/** Of doAttack. */
const mx = new Matrix3D()
const trueDir = new Vector3()
const attackPos = new Coord3D()
const newPos = new Coord3D()
const vectmp = new Vector3()
const mtxtmp = new Matrix3D()
/** Of update. */
const oldPos = new Coord3D()
const normal = new Coord3D()

/** This module encapsulates missile behavior. */
export class NeutronMissileUpdate extends UpdateModule implements DieModuleInterface, ProjectileUpdateInterface {
  m_state: NeutronMissileUpdate_MissileStateType = PRELAUNCH
  m_targetPos = new Coord3D()
  m_intermedPos = new Coord3D()
  /** ID of object that launched us (zero if not yet launched) */
  m_launcherID: ObjectID = ObjectID.INVALID_ID
  /** where to fire the missile from */
  m_attach_wslot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_attach_specificBarrelToUse = 0
  m_accel = new Coord3D()
  m_vel = new Coord3D()
  /** time of state change */
  m_stateTimestamp: number
  m_isLaunched = false
  /** if true, missile will explode on contact */
  m_isArmed = false
  /** when zero, ok to start turning */
  m_noTurnDistLeft: number
  m_reachedIntermediatePos = true
  m_frameAtLaunch = 0
  m_heightAtLaunch = 0
  m_deliveryDecal = new RadiusDecal()
  m_exhaustSysTmpl: ParticleSystemTemplate | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getNeutronMissileUpdateModuleData()

    this.m_noTurnDistLeft = d.m_initialDist
    this.m_stateTimestamp = G.TheGameLogic!.getFrame()
  }

  override destroy(): void {
    this.m_deliveryDecal.clear()
    this.m_deliveryDecal.destroy()
    super.destroy()
  }

  override onDelete(): void {}

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new NeutronMissileUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getNeutronMissileUpdateModuleData(): NeutronMissileUpdateModuleData { return this.getModuleData() as NeutronMissileUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new NeutronMissileUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, NeutronMissileUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getDie(): DieModuleInterface | null { return this }

  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return this }

  /** return true if the missile is armed and ready to explode */
  projectileIsArmed(): boolean { return this.m_isArmed }
  /** Return firer of missile. Returns 0 if not yet fired. */
  projectileGetLauncherID(): ObjectID { return this.m_launcherID }
  getVelocity(): Coord3D { return this.m_vel }
  setFramesTillCountermeasureDiversionOccurs(_frames: number): void {}
  projectileNowJammed(): void {}

  /** Prepares the missile for launch via proper weapon-system channels. */
  projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void {
    this.m_launcherID = launcher ? launcher.getID() : ObjectID.INVALID_ID
    this.m_attach_wslot = wslot
    this.m_attach_specificBarrelToUse = specificBarrelToUse

    this.m_vel.zero()
    if (launcher) {
      const phys = launcher.getPhysics()
      if (phys) this.m_vel.set(phys.getVelocity()!)
    }

    this.projectileFireAtObjectOrPosition(victim, victimPos, detWeap, exhaustSysOverride)
  }

  /** The actual firing of the missile once setup. */
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, _detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void {
    this.m_exhaustSysTmpl = exhaustSysOverride

    this.m_state = LAUNCH
    this.m_stateTimestamp = G.TheGameLogic!.getFrame()

    if (victim) {
      // CalcTarget will add half the target's height.  But in this case, we are aiming at the ground
      // and need to stay aiming at the ground.
      this.m_targetPos.set(victim.getPosition()!)
      this.m_intermedPos.set(this.m_targetPos)
      this.m_intermedPos.z = fround(this.m_intermedPos.z + this.getNeutronMissileUpdateModuleData().m_targetFromDirectlyAbove)
    } else {
      // Otherwise, we are just a Coord shot.
      this.m_targetPos.set(victimPos!)
      this.m_intermedPos.set(this.m_targetPos)
      this.m_intermedPos.z = fround(this.m_intermedPos.z + this.getNeutronMissileUpdateModuleData().m_targetFromDirectlyAbove)
    }

    this.m_deliveryDecal.clear()
    this.getNeutronMissileUpdateModuleData().m_deliveryDecalTemplate.createRadiusDecal(
      this.m_targetPos, this.getNeutronMissileUpdateModuleData().m_deliveryDecalRadius, this.getObject()!.getControllingPlayer(), this.m_deliveryDecal)
  }

  /** Implement LAUNCH state */
  doLaunch(): void {
    if (!this.m_isLaunched) {
      const launcher = G.TheGameLogic!.findObjectByID(this.m_launcherID)

      // if our launch vehicle is gone, destroy ourselves
      if (launcher === null) {
        this.m_launcherID = ObjectID.INVALID_ID
        G.TheGameLogic!.destroyObject(this.getObject())
        return
      }

      const attachTransform = new Matrix3D()
      if (!launcher.getDrawable() ||
        !launcher.getDrawable()!.getProjectileLaunchOffset(this.m_attach_wslot, this.m_attach_specificBarrelToUse, attachTransform, WhichTurretType.TURRET_INVALID, null)) {
        attachTransform.Make_Identity()
      }

      const worldTransform = new Matrix3D()
      launcher.convertBonePosToWorldPos(null, attachTransform, null, worldTransform)

      const tmp = worldTransform.Get_Translation()
      const worldPos = new Coord3D()
      worldPos.x = tmp.X
      worldPos.y = tmp.Y
      worldPos.z = tmp.Z

      // the missile on the raising up launch platform is actually 45 degrees from the missile
      // that is flying around the world ... we want to rotate it "on end and in place" so
      // that we don't see any decals on the side of the missile 'pop' to the new angle
      worldTransform.Rotate_X(fround(PI / 2))

      this.getObject()!.getDrawable()!.setDrawableHidden(false)
      this.getObject()!.setTransformMatrix(worldTransform)
      this.getObject()!.setPosition(worldPos)

      this.getObject()!.getExperienceTracker()!.setExperienceSink(this.m_launcherID)

      this.m_isLaunched = true

      if (this.getNeutronMissileUpdateModuleData().m_targetFromDirectlyAbove !== 0) this.m_reachedIntermediatePos = false

      FXList.doFXObj(this.getNeutronMissileUpdateModuleData().m_launchFX, this.getObject())
      this.m_heightAtLaunch = this.getObject()!.getPosition()!.z
      this.m_frameAtLaunch = G.TheGameLogic!.getFrame()
    }

    // fall
    const pos = this.getObject()!.getPosition()!.clone()

    pos.x = fround(pos.x + this.m_vel.x)
    pos.y = fround(pos.y + this.m_vel.y)
    pos.z = fround(pos.z + this.m_vel.z)

    this.getObject()!.setPosition(pos)

    FXList.doFXObj(this.getNeutronMissileUpdateModuleData().m_ignitionFX, this.getObject())

    if (this.m_exhaustSysTmpl !== null) G.TheParticleSystemManager!.createAttachedParticleSystemID(this.m_exhaustSysTmpl, this.getObject())

    this.m_state = ATTACK
    this.m_stateTimestamp = G.TheGameLogic!.getFrame()

    // arm the missile's "warhead"
    this.m_isArmed = true
  }

  /** Implement ATTACK state */
  doAttack(): void {
    let speed = this.getNeutronMissileUpdateModuleData().m_relativeSpeed

    if (this.getNeutronMissileUpdateModuleData().m_targetFromDirectlyAbove !== 0 && this.m_reachedIntermediatePos) speed = fround(speed * STRAIGHT_DOWN_SLOW_FACTOR)

    // if we're still in the no-turning-time, OR if we're out of fuel
    if (this.m_noTurnDistLeft > 0) mx.set(this.getObject()!.getTransformMatrix()!)
    else {
      // Orient toward destination. The C++ makes a coefficient of the angle that comes back, to go slower the more we turn, and does not use it.
      calcTransform(this.getObject()!, this.m_reachedIntermediatePos ? this.m_targetPos : this.m_intermedPos, this.getNeutronMissileUpdateModuleData().m_maxTurnRate, mx)
    }

    // get true forward direction of missile
    mx.Get_X_Vector(trueDir)
    trueDir.Normalize()

    // Move forward along forward direction
    const damping = this.getNeutronMissileUpdateModuleData().m_forwardDamping
    this.m_accel.x = fround(fround(speed * trueDir.X) - fround(damping * this.m_vel.x))
    this.m_accel.y = fround(fround(speed * trueDir.Y) - fround(damping * this.m_vel.y))
    this.m_accel.z = fround(fround(speed * trueDir.Z) - fround(damping * this.m_vel.z))

    this.m_vel.x = fround(this.m_vel.x + this.m_accel.x)
    this.m_vel.y = fround(this.m_vel.y + this.m_accel.y)
    this.m_vel.z = fround(this.m_vel.z + this.m_accel.z)

    const pos = attackPos.set(this.getObject()!.getPosition()!)

    const d = this.getNeutronMissileUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()
    if (d.m_specialSpeedTime > 0 && now <= (this.m_frameAtLaunch + d.m_specialSpeedTime) >>> 0) {
      this.getObject()!.getDrawable()!.setInstanceMatrix(null)
      const elapsed = (now - this.m_frameAtLaunch) >>> 0
      if (elapsed < d.m_specialSpeedTime) {
        const timeFrac = fround(fround(elapsed) / fround(d.m_specialSpeedTime))
        let accelFactor = d.m_specialAccelFactor
        if (accelFactor < fround(0.01)) accelFactor = fround(0.01)
        newPos.set(pos)
        newPos.z = fround(this.m_heightAtLaunch + fround(fround(sqr(fround(accelFactor * timeFrac)) / accelFactor) * d.m_specialSpeedHeight))

        this.m_vel.x = fround(newPos.x - pos.x)
        this.m_vel.y = fround(newPos.y - pos.y)
        this.m_vel.z = fround(newPos.z - pos.z)

        if (d.m_specialJitterDistance > 0) {
          const amplitude = fround(fround(1 - timeFrac) * d.m_specialJitterDistance)
          vectmp.X = 0
          // Numbers of the simulation, although only the drawing uses them.
          vectmp.Y = fround(GameLogicRandomValueReal(-1, 1) * amplitude)
          vectmp.Z = fround(GameLogicRandomValueReal(-1, 1) * amplitude)
          Matrix3D.Rotate_Vector(mx, vectmp, vectmp)
          mtxtmp.Make_Identity()
          mtxtmp.Translate_Vector3(vectmp)
          this.getObject()!.getDrawable()!.setInstanceMatrix(mtxtmp)
        }
      }
    }

    pos.x = fround(pos.x + this.m_vel.x)
    pos.y = fround(pos.y + this.m_vel.y)
    pos.z = fround(pos.z + this.m_vel.z)

    this.getObject()!.setTransformMatrix(mx)
    this.getObject()!.setPosition(pos)
  }

  projectileHandleCollision(other: Object | null): boolean {
    const obj = this.getObject()!

    // check if our warhead is "armed" - if not, we are inert
    if (this.projectileIsArmed() === false) return true

    // Don't hit your own launcher, ever.
    if (other !== null && this.projectileGetLauncherID() === other.getID()) return true

    // collided with something... blow'd up!
    this.detonate()

    // mark ourself as "no collisions" (since we might still exist in slow death mode)
    obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS))
    return true
  }

  onDie(_damageInfo: DamageInfo | null): void {
    this.m_deliveryDecal.clear()
  }

  /** blow it up. */
  detonate(): void {
    this.m_deliveryDecal.clear()
    const obj = this.getObject()!
    // kill it (vs destroying it) so that its Die modules are called
    obj.kill()
    this.m_state = DEAD
    if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(true)
  }

  /** Simulate one frame of a missile's behavior */
  override update(): UpdateSleepTime {
    this.m_deliveryDecal.update()

    if (!this.m_reachedIntermediatePos) {
      const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.m_intermedPos, DistanceCalculationType.FROM_CENTER_3D)
      const boundSqr = sqr(this.getObject()!.getGeometryInfo().getBoundingSphereRadius())
      if (distSqr <= boundSqr) {
        this.m_reachedIntermediatePos = true
        this.getObject()!.setPosition(this.m_intermedPos)
        const vel = this.m_vel.length()
        this.m_vel.x = 0
        this.m_vel.y = 0
        this.m_vel.z = fround(-vel * STRAIGHT_DOWN_SLOW_FACTOR)
      }
    }

    oldPos.set(this.getObject()!.getPosition()!)
    const oldPosValid = this.m_state === ATTACK // not valid till *after* we've launched
    switch (this.m_state) {
      case PRELAUNCH:
        // nothing... just ignore it.
        break

      case LAUNCH:
        this.doLaunch()
        break

      case ATTACK:
        this.doAttack()
        break

      case DEAD:
        // do nothing
        break
    }
    if (this.m_noTurnDistLeft > 0 && oldPosValid) {
      const newPos = this.getObject()!.getPosition()!
      const distThisTurn = WWMath.Sqrt(fround(fround(sqr(fround(newPos.x - oldPos.x)) + sqr(fround(newPos.y - oldPos.y))) + sqr(fround(newPos.z - oldPos.z))))
      this.m_noTurnDistLeft = fround(this.m_noTurnDistLeft - distThisTurn)
    }

    if (this.m_state !== PRELAUNCH && this.m_state !== DEAD && !this.getObject()!.isAboveTerrain()) {
      // the normal always points straight down, though we could
      // get the alignWithTerrain() normal if it proves interesting
      normal.x = normal.y = 0
      normal.z = -1
      this.getObject()!.onCollide(null, this.getObject()!.getPosition(), normal)
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)
    xfer!.xferCoord3D(this.m_targetPos)
    xfer!.xferCoord3D(this.m_intermedPos)
    xfer!.xferObjectID(refTo(this, 'm_launcherID'))
    xfer!.xferUser_Ref(refTo(this, 'm_attach_wslot'), XferType.Enum)
    xfer!.xferInt(refTo(this, 'm_attach_specificBarrelToUse'))
    xfer!.xferCoord3D(this.m_accel)
    xfer!.xferCoord3D(this.m_vel)
    xfer!.xferUnsignedInt(refTo(this, 'm_stateTimestamp'))
    xfer!.xferBool(refTo(this, 'm_isLaunched'))
    xfer!.xferBool(refTo(this, 'm_isArmed'))
    xfer!.xferReal(refTo(this, 'm_noTurnDistLeft'))
    xfer!.xferBool(refTo(this, 'm_reachedIntermediatePos'))
    xfer!.xferUnsignedInt(refTo(this, 'm_frameAtLaunch'))
    xfer!.xferReal(refTo(this, 'm_heightAtLaunch'))

    // decal, if any
    this.m_deliveryDecal.xferRadiusDecal(xfer)

    // particle system template
    const name = ref(this.m_exhaustSysTmpl ? this.m_exhaustSysTmpl.getName() : '')
    xfer!.xferAsciiString(name)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // make system template NULL to be safe
      this.m_exhaustSysTmpl = null
      if (name.value !== '') {
        this.m_exhaustSysTmpl = G.TheParticleSystemManager!.findTemplate(name.value)
        if (this.m_exhaustSysTmpl === null) throw new Error('SC_INVALID_DATA')
      }
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
