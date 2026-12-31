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

// Translated to TypeScript and changed: ToppleUpdate.cpp and ToppleUpdate.h.

import {
  type CollideModuleInterface, Coord3D, Cos, DamageInfo, DamageType, DeathType, FXList, type FieldParse, G, HUGE_DAMAGE_AMOUNT, INI, Matrix3D, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, PI, REAL_TO_INT_FLOOR, Sin, StaticNameKey, type SwayClientUpdate, TOPPLE_OPTIONS_NONE, TOPPLE_OPTIONS_NO_BOUNCE, TOPPLE_OPTIONS_NO_FX, type Thing,
  ToppleUpdate_ToppleState, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, WWMath, type Xfer, XferType, normalizeAngle, ref, refTo, stdAngleDiff,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ToppleUpdate')
const nameKeySwayUpdate = new StaticNameKey('SwayClientUpdate')

const { TOPPLE_UPRIGHT, TOPPLE_FALLING, TOPPLE_DOWN } = ToppleUpdate_ToppleState

/** this is our "bounce" limit -- slightly less that 90 degrees, to account for slop. */
const ANGULAR_LIMIT = fround(fround(PI / 2) - fround(PI / 64))

/** if the velocity after a bounce will be this or lower, just stop at zero */
const VELOCITY_BOUNCE_LIMIT = fround(0.01)
/** and if this low, then skip the bounce sound */
const VELOCITY_BOUNCE_SOUND_LIMIT = fround(0.03)

/** Of update, which only GameLogic calls. */
const xfrm = new Matrix3D()
/** Of onCollide. applyTopplingForce copies it before anything can collide again. */
const toppleVector = new Coord3D()

const dataFieldParse: readonly FieldParse<ToppleUpdateModuleData>[] = [
  ['ToppleFX', INI.parseFXList, null, 'm_toppleFX'],
  ['BounceFX', INI.parseFXList, null, 'm_bounceFX'],
  ['StumpName', INI.parseAsciiString, null, 'm_stumpName'],
  ['KillWhenStartToppling', INI.parseBool, null, 'm_killWhenStartToppled'],
  ['KillWhenFinishedToppling', INI.parseBool, null, 'm_killWhenToppled'],
  ['KillStumpWhenToppled', INI.parseBool, null, 'm_killStumpWhenToppled'],
  ['ToppleLeftOrRightOnly', INI.parseBool, null, 'm_toppleLeftOrRightOnly'],
  ['ReorientToppledRubble', INI.parseBool, null, 'm_reorientToppledRubble'],
  ['InitialVelocityPercent', INI.parsePercentToReal, null, 'm_initialVelocityPercent'],
  ['InitialAccelPercent', INI.parsePercentToReal, null, 'm_initialAccelPercent'],
  ['BounceVelocityPercent', INI.parsePercentToReal, null, 'm_bounceVelocityPercent'],
  [null, null, null, 0],
]

export class ToppleUpdateModuleData extends UpdateModuleData {
  m_toppleFX: FXList | null = null
  m_bounceFX: FXList | null = null
  m_stumpName = ''
  m_initialVelocityPercent = fround(0.2)
  m_initialAccelPercent = fround(0.01)
  /** multiply the velocity by this when you bounce */
  m_bounceVelocityPercent = fround(0.3)
  m_killWhenToppled = true
  m_killWhenStartToppled = false
  m_killStumpWhenToppled = false
  /** constrained to topple to my left or right only */
  m_toppleLeftOrRightOnly = false
  m_reorientToppledRubble = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function angleClosestTo(a1: number, a2: number, desired: number): number {
  a1 = normalizeAngle(a1)
  a2 = normalizeAngle(a2)
  return Math.abs(stdAngleDiff(desired, a1)) < Math.abs(stdAngleDiff(desired, a2)) ? a1 : a2
}

function deathByToppling(obj: Object): void {
  // use a special "topppling" damage type here so that
  // toppled stuff can have different damage/die modules
  // for toppled-death vs other-death
  const damageInfo = new DamageInfo()
  damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
  damageInfo.in.m_deathType = DeathType.DEATH_TOPPLED
  damageInfo.in.m_sourceID = ObjectID.INVALID_ID
  damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
  obj.attemptDamage(damageInfo)
}

/** Update for something that sits around until hit, then topples and stops. */
export class ToppleUpdate extends UpdateModule implements CollideModuleInterface {
  /** radians per frame */
  m_angularVelocity = 0
  /** Acceleration angularVelocity is increasing */
  m_angularAcceleration = 0
  /** Z-less direction we are toppling */
  m_toppleDirection = new Coord3D()
  m_toppleState: ToppleUpdate_ToppleState = TOPPLE_UPRIGHT
  /** How much have I rotated so I know when to bounce. */
  m_angularAccumulation = 0
  /** how much to modify x angle each frame */
  m_angleDeltaX = 0
  /** how many frames to tweak x angle */
  m_numAngleDeltaX = 0
  /** Saved, but nobody asks for it. */
  m_doBounceFX = false
  m_options: number = TOPPLE_OPTIONS_NONE
  /** stump generated, if any */
  m_stumpID: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ToppleUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getToppleUpdateModuleData(): ToppleUpdateModuleData {
    return this.getModuleData() as ToppleUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ToppleUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, ToppleUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_COLLIDE }
  override getCollide(): CollideModuleInterface | null { return this }

  /** Start the toppling process by giving a force vector */
  applyTopplingForce(toppleDirection: Coord3D | null, toppleSpeed: number, options: number): void {
    if (this.getObject()!.isEffectivelyDead()) return

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)

    const d = this.getToppleUpdateModuleData()

    if (d.m_killWhenStartToppled) {
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
      this.getObject()!.kill()
      return
    }

    this.m_toppleDirection.set(toppleDirection!)
    this.m_toppleDirection.normalize()
    G.TheScriptEngine!.adjustToppleDirection_Object_Coord3D(this.getObject(), this.m_toppleDirection)

    this.m_angularVelocity = fround(toppleSpeed * d.m_initialVelocityPercent)
    this.m_angularAcceleration = fround(toppleSpeed * d.m_initialAccelPercent)
    this.m_toppleState = TOPPLE_FALLING
    this.m_options = options

    // tell the drawable to stop swaying
    const draw = this.getObject()!.getDrawable()!
    const swayUpdate = nameKeySwayUpdate.key()

    const clientModules = draw.getClientUpdateModules()
    if (clientModules) {
      for (const clientModule of clientModules) {
        if (clientModule.getModuleNameKey() === swayUpdate) (clientModule as SwayClientUpdate).stopSway()
      }
    }

    // rotate around the z-axis so that our x-axis is perpendicular to the topple direction.
    // this is really a trick to ensure that relatively planar things (eg, streetlights)
    // fall parallel to the ground, so that they don't up sticking thru the ground.
    // yeah, it assumes the models are constructed appropriately, but is a cheap way
    // of minimizing the problem. (srj)
    const curAngleX = normalizeAngle(this.getObject()!.getOrientation())
    let toppleAngle = normalizeAngle(WWMath.Atan2(this.m_toppleDirection.y, this.m_toppleDirection.x))
    if (d.m_toppleLeftOrRightOnly) {
      // it's a fence or such, and can only topple left or right, so pick the closest
      toppleAngle = angleClosestTo(fround(curAngleX + fround(PI / 2)), fround(curAngleX - fround(PI / 2)), toppleAngle)
      this.m_toppleDirection.x = Cos(toppleAngle)
      this.m_toppleDirection.y = Sin(toppleAngle)

      // go ahead and remove it from the pathfinder now, rather than waiting for the topple to
      // finish.... since we might be in a slightly different position when toppled, which can
      // confuse the pathfinder and not de-obstacle everything correctly
      G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(this.getObject())
    }
    // desired angle is toppleAngle +/- pi/2, whichever is closer to curangle
    const desiredAngleX = angleClosestTo(fround(toppleAngle + fround(PI / 2)), fround(toppleAngle - fround(PI / 2)), curAngleX)
    this.m_numAngleDeltaX = REAL_TO_INT_FLOOR(fround(ANGULAR_LIMIT / fround(this.m_angularVelocity * 2)))
    if (this.m_numAngleDeltaX < 1) this.m_numAngleDeltaX = 1
    this.m_angleDeltaX = fround(fround(desiredAngleX - curAngleX) / this.m_numAngleDeltaX)

    this.getObject()!.getDrawable()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_TOPPLED)
    FXList.doFXObj(d.m_toppleFX, this.getObject())

    // if this is a tree, create a stump
    if (d.m_stumpName !== '') {
      const ttn = G.TheThingFactory!.findTemplate(d.m_stumpName)
      const stump = G.TheThingFactory!.newObject(ttn, null)
      if (stump) {
        stump.setPosition(this.getObject()!.getPosition())
        stump.setOrientation(this.getObject()!.getOrientation())
        this.m_stumpID = stump.getID()

        // if we are "burned", then we will burn our stump
        const draw = this.getObject()!.getDrawable()
        if (draw) {
          if (draw.getModelConditionFlags().test(ModelConditionFlagType.MODELCONDITION_BURNED)) {
            const stumpDraw = stump.getDrawable()

            if (stumpDraw) stumpDraw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_BURNED)
          }
        }
      }
    }
  }

  isAbleToBeToppled(): boolean {
    return this.m_toppleState === TOPPLE_UPRIGHT
  }

  /** Keep track of rotational fall distance, bounce and/or stop when needed. */
  override update(): UpdateSleepTime {
    if (this.m_toppleState === TOPPLE_UPRIGHT || this.m_toppleState === TOPPLE_DOWN) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const d = this.getToppleUpdateModuleData()

    const obj = this.getObject()!
    if (this.m_numAngleDeltaX) {
      xfrm.set(obj.getTransformMatrix()!)
      xfrm.In_Place_Pre_Rotate_Z(this.m_angleDeltaX)
      obj.setTransformMatrix(xfrm)
      --this.m_numAngleDeltaX
    }

    let curVelToUse = this.m_angularVelocity
    if (fround(this.m_angularAccumulation + curVelToUse) > ANGULAR_LIMIT) curVelToUse = fround(ANGULAR_LIMIT - this.m_angularAccumulation)

    xfrm.set(obj.getTransformMatrix()!)
    xfrm.In_Place_Pre_Rotate_X(fround(-curVelToUse * this.m_toppleDirection.y))
    xfrm.In_Place_Pre_Rotate_Y(fround(curVelToUse * this.m_toppleDirection.x))
    obj.setTransformMatrix(xfrm)

    this.m_angularAccumulation = fround(this.m_angularAccumulation + curVelToUse)
    if (this.m_angularAccumulation >= ANGULAR_LIMIT && this.m_angularVelocity > 0) {
      // Hit so either bounce or stop if too little remaining velocity.
      this.m_angularVelocity = fround(this.m_angularVelocity * -d.m_bounceVelocityPercent)

      if ((this.m_options & TOPPLE_OPTIONS_NO_BOUNCE) !== 0 || Math.abs(this.m_angularVelocity) < VELOCITY_BOUNCE_LIMIT) {
        // too slow, just stop
        this.m_angularVelocity = 0
        this.m_toppleState = TOPPLE_DOWN

        if (d.m_killWhenToppled) {
          deathByToppling(obj)
          if (d.m_reorientToppledRubble) {
            // we have a separate rubble state that needs to be upright, and centered
            // on the new "center" pos...
            const pos = new Vector3(0, 0, obj.getGeometryInfo().getMaxHeightAbovePosition())
            Matrix3D.Transform_Vector(obj.getTransformMatrix()!, pos, pos)

            obj.setPosition(new Coord3D(pos.X, pos.Y, pos.Z))

            // this relies on the fact that setOrientation always forces us straight up in the Z axis!
            obj.setOrientation(obj.getOrientation())
          }
        }

        if (d.m_killStumpWhenToppled) {
          const stump = G.TheGameLogic!.findObjectByID(this.m_stumpID)
          if (stump) deathByToppling(stump)
        }
      } else if (Math.abs(this.m_angularVelocity) >= VELOCITY_BOUNCE_SOUND_LIMIT) {
        // fast enough bounce to warrant the bounce fx
        if ((this.m_options & TOPPLE_OPTIONS_NO_FX) === 0) FXList.doFXObj(d.m_bounceFX, obj)
      }
    } else {
      this.m_angularVelocity = fround(this.m_angularVelocity + this.m_angularAcceleration)
    }

    const draw = obj.getDrawable()
    if (draw) draw.setShadowsEnabled(false)

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onCollide(other: Object | null, _loc: Coord3D | null, _normal: Coord3D | null): void {
    // Note that other == null means "collide with ground"
    if (other === null) return

    if (other.getCrusherLevel() > 1) {
      // Give a vector with direction to thing and my speed.
      toppleVector.set(this.getObject()!.getPosition()!)
      toppleVector.x = fround(toppleVector.x - other.getPosition()!.x)
      toppleVector.y = fround(toppleVector.y - other.getPosition()!.y)
      toppleVector.z = 0

      const phys = other.getPhysics()
      this.getObject()!.topple(toppleVector, phys ? phys.getVelocity()!.length() : 0, TOPPLE_OPTIONS_NONE)
    }
  }
  wouldLikeToCollideWith(_other: Object | null): boolean { return false }
  isHijackedVehicleCrateCollide(): boolean { return false }
  isCarBombCrateCollide(): boolean { return false }
  isRailroad(): boolean { return false }
  isSalvageCrateCollide(): boolean { return false }
  isSabotageBuildingCrateCollide(): boolean { return false }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferReal(refTo(this, 'm_angularVelocity'))
    xfer.xferReal(refTo(this, 'm_angularAcceleration'))
    xfer.xferCoord3D(this.m_toppleDirection)
    xfer.xferUser_Ref(refTo(this, 'm_toppleState'), XferType.Enum)
    xfer.xferReal(refTo(this, 'm_angularAccumulation'))
    xfer.xferReal(refTo(this, 'm_angleDeltaX'))
    xfer.xferInt(refTo(this, 'm_numAngleDeltaX'))
    xfer.xferBool(refTo(this, 'm_doBounceFX'))
    xfer.xferUnsignedInt(refTo(this, 'm_options'))
    xfer.xferObjectID(refTo(this, 'm_stumpID'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
