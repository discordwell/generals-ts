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

// Translated to TypeScript and changed: TurretAI.h and TurretAI.cpp.
//
// Left out is what stands behind INTER_TURRET_DELAY, which nothing defines. A destructor that does nothing is the one of the base class here.

import {
  AIAttackFireWeaponState, type AIUpdateInterface, ASin, AbleToAttackType, AudioEventRTS, CanAttackResult, CommandSourceType, Coord3D, DEFAULT_PITCH_RATE, DEFAULT_TURN_RATE,
  DistanceCalculationType, FOREVER, type FieldParse, G, GET_STATE_SLEEP_FRAMES, GameLogicRandomValue, GameLogicRandomValueReal, INI, IS_STATE_SLEEP, KindOfType, LOGICFRAMES_PER_SECOND,
  ModelConditionFlagType, MoodActionAdjustment, MoodMatrixAction, type MultiIniFieldParse, type NotifyWeaponFiredInterface, type Object, ObjectStatusTypes, type Ref, STATE_SLEEP, Snapshot,
  State, StateConditionInfo, type StateExitType, StateMachine, StateReturnType, TBridgeAttackInfo, type Team, TheWeaponSlotTypeNames, TurretStateType, TurretTargetType, UPDATE_SLEEP,
  UpdateSleepTime, WeaponChoiceCriteria, WeaponSlotType, WhichTurretType, type Xfer, XferType, normalizeAngle, outOfWeaponRangeObject, ref, refTo,
} from './all.ts'

const fround = Math.fround
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { TURRETAI_IDLE, TURRETAI_IDLESCAN, TURRETAI_AIM, TURRETAI_FIRE, TURRETAI_RECENTER, TURRETAI_HOLD } = TurretStateType
const { TARGET_NONE, TARGET_OBJECT, TARGET_POSITION } = TurretTargetType

function frameToSleepTime(frame1: number, frame2: number = FOREVER, frame3: number = FOREVER, frame4: number = FOREVER): StateReturnType {
  if (frame1 > frame2) frame1 = frame2
  if (frame1 > frame3) frame1 = frame3
  if (frame1 > frame4) frame1 = frame4
  const now = G.TheGameLogic!.getFrame()
  if (frame1 > now) {
    return STATE_SLEEP((frame1 - now) | 0)
  } else {
    // ignore times that are in the past, since this can frequently happen
    return STATE_CONTINUE
  }
}

/** The AI state machine of a turret. */
export class TurretStateMachine extends StateMachine {
  m_turretAI: TurretAI | null

  /** Define all of the states the machine can possibly be in, and set the initial (default) state. */
  constructor(tai: TurretAI | null, obj: Object | null, name: string) {
    super(obj, name)
    this.m_turretAI = tai

    const fireConditions = [new StateConditionInfo(outOfWeaponRangeObject, TURRETAI_AIM, null)]

    // order matters: first state is the default state.
    this.defineState(TURRETAI_IDLE, new TurretAIIdleState(this), TURRETAI_IDLE, TURRETAI_IDLESCAN)
    this.defineState(TURRETAI_IDLESCAN, new TurretAIIdleScanState(this), TURRETAI_HOLD, TURRETAI_HOLD)
    this.defineState(TURRETAI_AIM, new TurretAIAimTurretState(this), TURRETAI_FIRE, TURRETAI_HOLD)
    this.defineState(TURRETAI_FIRE, new AIAttackFireWeaponState(this, tai), TURRETAI_AIM, TURRETAI_AIM, fireConditions)
    this.defineState(TURRETAI_RECENTER, new TurretAIRecenterTurretState(this), TURRETAI_IDLE, TURRETAI_IDLE)
    this.defineState(TURRETAI_HOLD, new TurretAIHoldTurretState(this), TURRETAI_RECENTER, TURRETAI_RECENTER)
  }

  getTurretAI(): TurretAI | null { return this.m_turretAI }

  override clear(): void {
    super.clear()

    const turret = this.getTurretAI()
    if (turret) turret.friend_notifyStateMachineChanged()
  }

  override resetToDefaultState(): StateReturnType {
    const tmp = super.resetToDefaultState()

    const turret = this.getTurretAI()
    if (turret) turret.friend_notifyStateMachineChanged()

    return tmp
  }

  override setState(newStateID: number): StateReturnType {
    const oldID = this.getCurrentStateID()
    const tmp = super.setState(newStateID)

    const turret = this.getTurretAI()
    if (turret && oldID !== newStateID) turret.friend_notifyStateMachineChanged()

    return tmp
  }

  override crc(xfer: Xfer): void {}

  /** The state itself is not saved: a turret that is loaded begins in its default state, as in the original. */
  override xfer(xfer: Xfer): void {
    xferVersionOnly(xfer)
  }

  override loadPostProcess(): void {}
}

/** What the xfer of a class without anything to save does. */
function xferVersionOnly(xfer: Xfer): void {
  const cv = 1
  xfer.xferVersion(ref<number>(cv), cv)
}

export abstract class TurretState extends State {
  constructor(machine: TurretStateMachine | null, name: string) { super(machine, name) }
  getTurretAI(): TurretAI { return (this.getMachine() as TurretStateMachine).getTurretAI()! }
}

export class TurretAIIdleState extends TurretState {
  m_nextIdleScan: number = 0

  constructor(machine: TurretStateMachine | null) { super(machine, 'TurretAIIdleState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_nextIdleScan'))
  }

  override loadPostProcess(): void {}

  resetIdleScan(): void {
    const now = G.TheGameLogic!.getFrame()
    const delay = GameLogicRandomValue(this.getTurretAI().getMinIdleScanInterval() | 0, this.getTurretAI().getMaxIdleScanInterval() | 0)
    this.m_nextIdleScan = (now + delay) >>> 0
  }

  override onEnter(): StateReturnType {
    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai) {
      ai.resetNextMoodCheckTime()
      if (ai.friend_getTurretSync() === this.getTurretAI().friend_getWhichTurret()) ai.friend_setTurretSync(WhichTurretType.TURRET_INVALID)
    } // ai doesn't exist if the object was just created this frame.

    this.resetIdleScan()

    const turret = this.getTurretAI()
    return frameToSleepTime(turret.friend_getNextIdleMoodTargetFrame(), this.m_nextIdleScan)
  }

  override update(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextIdleScan) {
      // no resetIdleScan() here, since we're exiting the state, and will reset it again in onEnter next time (srj)
      return STATE_FAILURE
    }

    const turret = this.getTurretAI()
    turret.friend_checkForIdleMoodTarget()

    return frameToSleepTime(turret.friend_getNextIdleMoodTargetFrame(), this.m_nextIdleScan)
  }
}

export class TurretAIIdleScanState extends TurretState {
  m_desiredAngle: number = 0

  constructor(machine: TurretStateMachine | null) { super(machine, 'TurretAIIdleScanState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferReal(refTo(this, 'm_desiredAngle'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const minA = this.getTurretAI().getMinIdleScanAngle()
    const maxA = this.getTurretAI().getMaxIdleScanAngle()
    if (minA === 0 && maxA === 0) return STATE_SUCCESS

    this.m_desiredAngle = fround(minA + GameLogicRandomValueReal(0, fround(maxA - minA)))
    if (GameLogicRandomValue(0, 1) === 0) this.m_desiredAngle = -this.m_desiredAngle

    return STATE_CONTINUE
  }

  /** Rotate the owner's turret to its scan orientation. */
  override update(): StateReturnType {
    // under-construction base-defenses do not idle-scan
    if (this.getMachineOwner()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return STATE_CONTINUE

    const angleAligned = this.getTurretAI().friend_turnTowardsAngle(fround(this.getTurretAI().getNaturalTurretAngle() + this.m_desiredAngle), 0.5, 0)
    const pitchAligned = this.getTurretAI().friend_turnTowardsPitch(this.getTurretAI().getNaturalTurretPitch(), 0.5)

    if (angleAligned && pitchAligned) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

const REL_THRESH = fround(0.035) // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)

// Local variables of TurretAIAimTurretState::update.
const aimEnemy = ref<Object | null>(null)
const aimPosition = new Coord3D()
const aimBridgeInfo = new TBridgeAttackInfo()
const aimSlot = ref<WeaponSlotType>(WeaponSlotType.PRIMARY_WEAPON)
const aimVector = new Coord3D()

/** Aim a turret at GoalObject. */
export class TurretAIAimTurretState extends TurretState {
  constructor(machine: TurretStateMachine | null) { super(machine, 'TurretAIAimTurretState') }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    // don't set the "turret-rotate" bit here; wait and see if we really turn or not.
    return STATE_CONTINUE
  }

  /** Rotate our turret to point at the machine's goal. */
  override update(): StateReturnType {
    const turret = this.getTurretAI()
    const obj = turret.getOwner()!
    const ai = obj.getAIUpdateInterface()
    if (!ai) return STATE_FAILURE

    let enemyAI: AIUpdateInterface | null = null
    const enemyPosition = aimPosition
    let preventing = false
    const targetType = turret.friend_getTurretTarget(aimEnemy, enemyPosition)
    let enemy = aimEnemy.value
    const enemyForDistanceCheckOnly = enemy // Note: Do not use this anywhere except for the range check.

    let nothingInRange = false
    switch (targetType) {
      case TARGET_NONE: {
        return STATE_FAILURE
      }

      case TARGET_OBJECT: {
        const isPrimaryEnemy = enemy !== null && enemy === ai.getGoalObject()
        // if the enemy is gone, or we're out of range, or it changed teams, the attack is over
        let ableToAttackTarget = obj.isAbleToAttack()
        if (ableToAttackTarget) {
          // srj sez: since we have already acquired this target, we should use
          // the CONTINUED attack tests, not the new ones.
          const result = obj.getAbleToAttackSpecificObject(
            turret.isForceAttacking() ? AbleToAttackType.ATTACK_CONTINUED_TARGET_FORCED : AbleToAttackType.ATTACK_CONTINUED_TARGET,
            enemy,
            ai.getLastCommandSource(),
          )
          ableToAttackTarget = result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING
        }

        nothingInRange = !turret.friend_isAnyWeaponInRangeOf(enemy)
        if (enemy === null || !ableToAttackTarget || (!isPrimaryEnemy && nothingInRange) || enemy.getTeam() !== turret.friend_getVictimInitialTeam()) {
          if (turret.friend_getTargetWasSetByIdleMood()) turret.setTurretTargetObject(null, false)
          return STATE_FAILURE
        }

        // aim turret towards enemy (turret angle is relative to its parent object)
        if (enemy.isKindOf(KindOfType.KINDOF_BRIDGE)) {
          // Special case - bridges have two attackable points at either end.
          const info = aimBridgeInfo
          G.TheTerrainLogic!.getBridgeAttackPoints(enemy, info)
          const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(
            obj, info.attackPoint1, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)
          if (distSqr > G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(
            obj, info.attackPoint2, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)) {
            enemyPosition.set(info.attackPoint2)
          } else {
            enemyPosition.set(info.attackPoint1)
          }
        } else {
          enemyPosition.set(enemy.getPosition()!)
        }

        enemyAI = enemy.getAI()

        // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
        // we do this every time thru, just in case we get into a squabble with our ai
        // over whether or not we are a targeter... (srj)
        if (enemyAI) enemyAI.addTargeter(obj.getID(), true)

        preventing = enemyAI !== null && enemyAI.isTemporarilyPreventingAimSuccess()

        // don't use 'enemy' after this point, just the position. to help
        // enforce this, we'll null it out.
        enemy = null
        break
      }

      case TARGET_POSITION: {
        // nothing, just break.
        break
      }
    }

    const curWeapon = obj.getCurrentWeapon(aimSlot)
    const slot = aimSlot.value
    if (!curWeapon) return STATE_FAILURE

    let turnSpeedModifier = 1 // Just like how recentering turns you half speed, sweeping can change your turn speed

    const relAngle = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(obj, enemyPosition)

    let aimAngle = relAngle
    const sweep = turret.getTurretFireAngleSweepForWeaponSlot(slot)
    if (sweep > 0 && turret.friend_isSweepEnabled()) {
      if (turret.friend_getPositiveSweep()) aimAngle = fround(aimAngle + sweep)
      else aimAngle = fround(aimAngle - sweep)

      turnSpeedModifier = turret.getTurretSweepSpeedModifierForWeaponSlot(slot)
    }

    let turnAlignedToNemesis = turret.friend_turnTowardsAngle(aimAngle, turnSpeedModifier, REL_THRESH)

    // this section we do even if sweep is "disabled", so that we can start firing
    // once we get into sweep "range"
    if (sweep > 0) {
      if (turnAlignedToNemesis) turret.friend_setPositiveSweep(!turret.friend_getPositiveSweep())

      const angleDiff = normalizeAngle(fround(relAngle - turret.getTurretAngle()))
      turnAlignedToNemesis = Math.abs(angleDiff) < sweep
    }

    let pitchAlignedToNemesis = true

    // Now do pitch
    if (turret.isAllowsPitch()) {
      let desiredPitch = 0

      // Some turrets want to fire at a set pitch, and some want to fire straight to the target
      if (turret.getFirePitch() > 0) {
        desiredPitch = turret.getFirePitch()
      } else {
        // Find the pitch to the target, but unlike Turn, we can't go 360 so bind at 0;
        const v = aimVector
        G.ThePartitionManager!.getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(obj, enemyPosition, DistanceCalculationType.FROM_CENTER_3D, v)

        // GetVectorTo only takes Object as the first, but we want the angle from our Weapon to the
        // target, not us to the target.  Raise our side to get the line to make sense.
        v.z = fround(v.z - fround(obj.getGeometryInfo().getMaxHeightAbovePosition() / 2)) // I kinda hate our logic/client split.
        // The point to fire from should be intrinsic to the turret, but in reality it is very slow to look it up.

        let actualPitch: number
        if (v.length() > 0) actualPitch = ASin(fround(v.z / v.length()))
        else actualPitch = 0 // Don't point at NAN, just point at 0 if they are right on us

        desiredPitch = actualPitch
        if (desiredPitch < turret.getMinPitch()) desiredPitch = turret.getMinPitch()
        if (turret.getGroundUnitPitch() > 0) {
          let adjust = false
          if (!enemy) adjust = true // adjust for ground targets. Always: the C++ has set enemy to NULL above.
          if (enemy && enemy.isKindOf(KindOfType.KINDOF_IMMOBILE)) adjust = true
          if (enemyAI && enemyAI.isDoingGroundMovement()) adjust = true
          if (adjust) {
            let range = curWeapon.getAttackRange(obj)
            const dist = v.length()
            if (range < 1) range = 1 // paranoia. jba.
            // As the unit gets closer, reduce the pitch so we don't shoot over him.
            const groundPitch = fround(turret.getGroundUnitPitch() * fround(dist / range))
            desiredPitch = fround(actualPitch + groundPitch)
            if (desiredPitch < turret.getMinPitch()) desiredPitch = turret.getMinPitch()
          }
        }
      }

      pitchAlignedToNemesis = turret.friend_turnTowardsPitch(desiredPitch, 1)
    }

    // For now, we require that we're within range before we can successfully exit the AIM state,
    // and move into the FIRE state.
    if (
      turnAlignedToNemesis && pitchAlignedToNemesis &&
      ((enemyForDistanceCheckOnly && curWeapon.isWithinAttackRange(obj, enemyForDistanceCheckOnly)) ||
        (!enemyForDistanceCheckOnly && curWeapon.isWithinAttackRange_Object_Coord3D(obj, enemyPosition)))
    ) {
      if (preventing || nothingInRange) return STATE_CONTINUE
      return STATE_SUCCESS
    }

    // stay in aiming state until directed to do something else
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

/** Rotate a turret back to its default position. */
export class TurretAIRecenterTurretState extends TurretState {
  constructor(machine: TurretStateMachine | null) { super(machine, 'TurretAIRecenterTurretState') }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType { return STATE_CONTINUE }

  /** Rotate the owner's turret to its home orientation. */
  override update(): StateReturnType {
    // under-construction base-defenses do not re-center
    if (this.getMachineOwner()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return STATE_CONTINUE

    const turret = this.getTurretAI()
    const angleAligned = turret.friend_turnTowardsAngle(turret.getNaturalTurretAngle(), 0.5, 0)
    const pitchAligned = turret.friend_turnTowardsPitch(turret.getNaturalTurretPitch(), 0.5)

    if (angleAligned && pitchAligned) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

/** Hold turret position for a bit before recenter. */
export class TurretAIHoldTurretState extends TurretState {
  /** Frame at which this state is over. */
  m_timestamp: number = 0

  constructor(machine: TurretStateMachine | null) { super(machine, 'AIHoldTurretState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_timestamp'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    this.m_timestamp = (G.TheGameLogic!.getFrame() + this.getTurretAI().getRecenterTime()) >>> 0

    const turret = this.getTurretAI()
    return frameToSleepTime(turret.friend_getNextIdleMoodTargetFrame(), this.m_timestamp)
  }

  override onExit(status: StateExitType): void {}

  /** Hold the turret's position for a short time before returning to center. */
  override update(): StateReturnType {
    if (G.TheGameLogic!.getFrame() >= this.m_timestamp) return STATE_SUCCESS

    const turret = this.getTurretAI()
    turret.friend_checkForIdleMoodTarget()

    return frameToSleepTime(turret.friend_getNextIdleMoodTargetFrame(), this.m_timestamp)
  }
}

export class TurretAIData {
  m_turnRate: number = DEFAULT_TURN_RATE
  m_pitchRate: number = DEFAULT_PITCH_RATE
  m_naturalTurretAngle: number = 0
  m_naturalTurretPitch: number = 0
  /** If nonzero, sweep within +/- this angle range while firing. */
  m_turretFireAngleSweep: number[] = [0, 0, 0]
  /** While sweeping, change your speed by this. */
  m_turretSweepSpeedModifier: number[] = [1, 1, 1]
  /** If nonzero, I am on target at this fixed pitch, not when pointing at target. */
  m_firePitch: number = 0
  /** Dependent on allowspitch. The lowest pitch allowed (negative to allow pointing down of a high turret). */
  m_minPitch: number = 0
  /** Dependent on allowspitch. The lowest pitch allowed when firing at ground units to give the weapon an arc. */
  m_groundUnitPitch: number = 0
  /** Which WeaponSlots are controlled by this turret. */
  m_turretWeaponSlots: number = 0
  /** Min and max angle the turret can turn while idling. */
  m_minIdleScanAngle: number = 0
  m_maxIdleScanAngle: number = 0
  /** Min and max interval between idle scans. */
  m_minIdleScanInterval: number = 9999999
  m_maxIdleScanInterval: number = 9999999
  /** Time to wait before recentering turret. */
  m_recenterTime: number = 2 * LOGICFRAMES_PER_SECOND
  /** Manually controlled and disabled. */
  m_initiallyDisabled: boolean = false
  /** So the firing state does not instantly expire the turning state. */
  m_firesWhileTurning: boolean = false
  /** This type of turret can pitch up and down as well as spin. */
  m_isAllowsPitch: boolean = false

  destroy(): void {}

  static parseTurretSweep(ini: INI, instance: TurretAIData, store: unknown, userData: unknown): void {
    const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
    INI.parseAngleReal(ini, instance, refTo(instance.m_turretFireAngleSweep, wslot), null)
  }

  static parseTurretSweepSpeed(ini: INI, instance: TurretAIData, store: unknown, userData: unknown): void {
    const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
    INI.parseReal(ini, instance, refTo(instance.m_turretSweepSpeedModifier, wslot), null)
  }

  static buildFieldParse(p: MultiIniFieldParse): void {
    p.add(dataFieldParse)
  }
}

function parseTWS(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
  let token: string | null = ini.getNextToken()
  while (token !== null) {
    const wslot = INI.scanIndexList(token, TheWeaponSlotTypeNames)
    store.value = (store.value | (1 << wslot)) >>> 0
    token = ini.getNextTokenOrNull()
  }
}

const dataFieldParse: readonly FieldParse<TurretAIData>[] = [
  ['TurretTurnRate', INI.parseAngularVelocityReal, null, 'm_turnRate'],
  ['TurretPitchRate', INI.parseAngularVelocityReal, null, 'm_pitchRate'],
  ['NaturalTurretAngle', INI.parseAngleReal, null, 'm_naturalTurretAngle'],
  ['NaturalTurretPitch', INI.parseAngleReal, null, 'm_naturalTurretPitch'],
  ['FirePitch', INI.parseAngleReal, null, 'm_firePitch'],
  ['MinPhysicalPitch', INI.parseAngleReal, null, 'm_minPitch'],
  ['GroundUnitPitch', INI.parseAngleReal, null, 'm_groundUnitPitch'],
  ['TurretFireAngleSweep', TurretAIData.parseTurretSweep, null, 0],
  ['TurretSweepSpeedModifier', TurretAIData.parseTurretSweepSpeed, null, 0],
  ['ControlledWeaponSlots', parseTWS, null, 'm_turretWeaponSlots'],
  ['AllowsPitch', INI.parseBool, null, 'm_isAllowsPitch'],
  ['MinIdleScanAngle', INI.parseAngleReal, null, 'm_minIdleScanAngle'],
  ['MaxIdleScanAngle', INI.parseAngleReal, null, 'm_maxIdleScanAngle'],
  ['MinIdleScanInterval', INI.parseDurationUnsignedInt, null, 'm_minIdleScanInterval'],
  ['MaxIdleScanInterval', INI.parseDurationUnsignedInt, null, 'm_maxIdleScanInterval'],
  ['RecenterTime', INI.parseDurationUnsignedInt, null, 'm_recenterTime'],
  ['InitiallyDisabled', INI.parseBool, null, 'm_initiallyDisabled'],
  ['FiresWhileTurning', INI.parseBool, null, 'm_firesWhileTurning'],
  [null, null, null, 0],
]

// Local variables of TurretAI::isTryingToAimAtTarget and TurretAI::isOwnersCurWeaponOnTurret.
const aimedAt = ref<Object | null>(null)
const aimedAtPosition = new Coord3D()
const curWeaponSlot = ref<WeaponSlotType>(WeaponSlotType.PRIMARY_WEAPON)

/** Turret behavior implementation. */
export class TurretAI extends Snapshot implements NotifyWeaponFiredInterface {
  m_data: TurretAIData
  m_whichTurret: WhichTurretType
  m_owner: Object | null
  /** The state machine. */
  m_turretStateMachine: TurretStateMachine | null = null
  /** Angle of the turret. */
  m_angle: number
  /** Pitch angle, if this supports it. */
  m_pitch: number
  /** Sound of turret rotation. */
  m_turretRotOrPitchSound: AudioEventRTS = new AudioEventRTS()
  m_enableSweepUntil: number = 0
  /** The team of the victim at the BEGINNING of the attack. If it changes, we may need to stop the attack. */
  m_victimInitialTeam: Team | null = null
  m_target: TurretTargetType = TARGET_NONE
  m_continuousFireExpirationFrame: number = 0xffffffff
  m_sleepUntil: number = 0
  m_playRotSound: boolean = false
  m_playPitchSound: boolean = false
  m_positiveSweep: boolean = true
  m_didFire: boolean = false
  m_enabled: boolean
  m_firesWhileTurning: boolean
  m_isForceAttacking: boolean = false
  m_targetWasSetByIdleMood: boolean = false

  constructor(owner: Object | null, data: TurretAIData, tur: WhichTurretType) {
    super()
    this.m_owner = owner
    this.m_whichTurret = tur
    this.m_data = data
    this.m_enabled = !data.m_initiallyDisabled
    this.m_firesWhileTurning = data.m_firesWhileTurning

    if (this.m_data.m_turretWeaponSlots === 0) throw new Error('INI_INVALID_DATA: a turret MUST specify controlled weapon slots')
    this.m_angle = this.getNaturalTurretAngle()
    this.m_pitch = this.getNaturalTurretPitch()

    this.m_turretStateMachine = new TurretStateMachine(this, this.m_owner, 'TurretStateMachine')
    this.m_turretStateMachine.initDefaultState()

    this.m_turretRotOrPitchSound.set(this.m_owner!.getTemplate()!.getPerUnitSound('TurretMoveLoop')!)
  }

  override destroy(): void {
    this.stopRotOrPitchSound()

    this.m_turretStateMachine?.Release_Ref()
    super.destroy()
  }

  getTurretAngle(): number { return this.m_angle }
  getTurretPitch(): number { return this.m_pitch }
  getMinPitch(): number { return this.m_data.m_minPitch }
  isAllowsPitch(): boolean { return this.m_data.m_isAllowsPitch }
  getTurnRate(): number { return this.m_data.m_turnRate }
  getNaturalTurretAngle(): number { return this.m_data.m_naturalTurretAngle }
  getPitchRate(): number { return this.m_data.m_pitchRate }
  getFirePitch(): number { return this.m_data.m_firePitch }
  getGroundUnitPitch(): number { return this.m_data.m_groundUnitPitch }
  getNaturalTurretPitch(): number { return this.m_data.m_naturalTurretPitch }
  getMinIdleScanAngle(): number { return this.m_data.m_minIdleScanAngle }
  getMaxIdleScanAngle(): number { return this.m_data.m_maxIdleScanAngle }
  getMinIdleScanInterval(): number { return this.m_data.m_minIdleScanInterval }
  getMaxIdleScanInterval(): number { return this.m_data.m_maxIdleScanInterval }
  getRecenterTime(): number { return this.m_data.m_recenterTime }
  getOwner(): Object | null { return this.m_owner }

  isAttackingObject(): boolean { return this.m_target === TARGET_OBJECT }
  isForceAttacking(): boolean { return this.m_isForceAttacking }
  isTurretEnabled(): boolean { return this.m_enabled }
  getOriginalVictimPos(): Coord3D | null { return null } // yes, we return NULL here

  friend_getPositiveSweep(): boolean { return this.m_positiveSweep }
  friend_setPositiveSweep(b: boolean): void { this.m_positiveSweep = b }
  friend_getWhichTurret(): WhichTurretType { return this.m_whichTurret }
  friend_getTargetWasSetByIdleMood(): boolean { return this.m_targetWasSetByIdleMood }
  friend_getVictimInitialTeam(): Team | null { return this.m_victimInitialTeam }

  override crc(xfer: Xfer): void {}

  /** m_isForceAttacking is not saved, in the original neither. */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferSnapshot(this.m_turretStateMachine)

    xfer.xferReal(refTo(this, 'm_angle'))
    xfer.xferReal(refTo(this, 'm_pitch'))
    xfer.xferUnsignedInt(refTo(this, 'm_enableSweepUntil'))

    xfer.xferUser_Ref<number>(refTo(this, 'm_target') as Ref<number>, XferType.Enum)
    xfer.xferUnsignedInt(refTo(this, 'm_continuousFireExpirationFrame'))
    xfer.xferBool(refTo(this, 'm_playRotSound'))
    xfer.xferBool(refTo(this, 'm_playPitchSound'))
    xfer.xferBool(refTo(this, 'm_positiveSweep'))
    xfer.xferBool(refTo(this, 'm_didFire'))
    xfer.xferBool(refTo(this, 'm_enabled'))
    xfer.xferBool(refTo(this, 'm_firesWhileTurning'))
    xfer.xferBool(refTo(this, 'm_targetWasSetByIdleMood'))

    if (version.value >= 2) xfer.xferUnsignedInt(refTo(this, 'm_sleepUntil'))
  }

  override loadPostProcess(): void {
    const victim = this.m_turretStateMachine!.getGoalObject()
    if (victim) this.m_victimInitialTeam = victim.getTeam()
  }

  friend_turnTowardsAngle(desiredAngle: number, rateModifier: number, relThresh: number): boolean {
    desiredAngle = normalizeAngle(desiredAngle)

    // rotate turret back to zero angle
    const origAngle = this.getTurretAngle()
    let actualAngle = origAngle
    const turnRate = fround(this.getTurnRate() * rateModifier)
    const angleDiff = normalizeAngle(fround(desiredAngle - actualAngle))

    // Are we close enough to the desired angle to just snap there?
    if (Math.abs(angleDiff) < turnRate) {
      // we are centered
      actualAngle = desiredAngle

      this.getOwner()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_TURRET_ROTATE)
    } else {
      if (angleDiff > 0) actualAngle = fround(actualAngle + turnRate)
      else actualAngle = fround(actualAngle - turnRate)

      this.getOwner()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_TURRET_ROTATE)
      this.m_playRotSound = true
    }

    this.m_angle = normalizeAngle(actualAngle)

    if (this.m_angle !== origAngle) this.getOwner()!.reactToTurretChange(this.m_whichTurret, origAngle, this.m_pitch)

    const aligned = Math.abs(fround(this.m_angle - desiredAngle)) <= relThresh

    return aligned
  }

  friend_turnTowardsPitch(desiredPitch: number, rateModifier: number): boolean {
    if (!this.isAllowsPitch()) return true

    desiredPitch = normalizeAngle(desiredPitch)

    // rotate turret back to zero angle
    let actualPitch = this.getTurretPitch()
    const pitchRate = fround(this.getPitchRate() * rateModifier)
    const pitchDiff = normalizeAngle(fround(desiredPitch - actualPitch))

    if (Math.abs(pitchDiff) < pitchRate) {
      // we are centered
      actualPitch = desiredPitch
    } else {
      if (pitchDiff > 0) actualPitch = fround(actualPitch + pitchRate)
      else actualPitch = fround(actualPitch - pitchRate)
      this.m_playPitchSound = true
    }

    this.m_pitch = normalizeAngle(actualPitch)

    return this.m_pitch === desiredPitch
  }

  isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean {
    // If we turrets are linked, ai wants us to fire together, regardless of slot
    if (this.getOwner()!.getAI()!.areTurretsLinked()) return true

    return this.isWeaponSlotOnTurret(wslot)
  }

  getTurretFireAngleSweepForWeaponSlot(slot: WeaponSlotType): number { return this.m_data.m_turretFireAngleSweep[slot]! }
  getTurretSweepSpeedModifierForWeaponSlot(slot: WeaponSlotType): number { return this.m_data.m_turretSweepSpeedModifier[slot]! }

  notifyFired(): void { this.m_didFire = true }
  notifyNewVictimChosen(victim: Object | null): void { this.setTurretTargetObject(victim, false) }

  /** True iff the turret is trying to aim at the victim, BUT not yet pointing in the right dir. */
  isTryingToAimAtTarget(victim: Object | null): boolean {
    const sid = this.m_turretStateMachine!.getCurrentStateID()

    return sid === TURRETAI_AIM && this.friend_getTurretTarget(aimedAt, aimedAtPosition) === TARGET_OBJECT && aimedAt.value === victim
  }

  isOwnersCurWeaponOnTurret(): boolean {
    const w = this.m_owner!.getCurrentWeapon(curWeaponSlot)
    return w !== null && this.isWeaponSlotOnTurret(curWeaponSlot.value)
  }

  isWeaponSlotOnTurret(wslot: WeaponSlotType): boolean {
    return (this.m_data.m_turretWeaponSlots & (1 << wslot)) !== 0
  }

  /** Also changes m_target and the machine's goal, if the target is dead and clearDeadTargets is set. */
  friend_getTurretTarget(obj: Ref<Object | null>, pos: Coord3D, clearDeadTargets: boolean = true): TurretTargetType {
    obj.value = null
    pos.zero()

    if (this.m_target === TARGET_OBJECT) {
      obj.value = this.m_turretStateMachine!.getGoalObject()
      // clear it explicitly if null -- could be deceased but holding the
      // old (bogus) objectid internally
      if (clearDeadTargets) {
        if (obj.value === null || obj.value.isEffectivelyDead()) {
          this.m_turretStateMachine!.setGoalObject(null)
          this.m_target = TARGET_NONE
          this.m_targetWasSetByIdleMood = false
        }
      }
    } else if (this.m_target === TARGET_POSITION) {
      obj.value = null
      pos.set(this.m_turretStateMachine!.getGoalPosition()!)
    }

    return this.m_target
  }

  removeSelfAsTargeter(): void {
    // be paranoid, in case we are called from dtors, etc.
    if (this.m_target === TARGET_OBJECT && this.m_turretStateMachine !== null) {
      const self = this.m_owner
      const target = this.m_turretStateMachine.getGoalObject()
      if (self !== null && target !== null) {
        const targetAI = target.getAI()
        if (targetAI) targetAI.addTargeter(self.getID(), false)
      }
    }
  }

  /** This will cause the turret to continuously track the given victim. Null allows the turret to revert back to "normal" position. */
  setTurretTargetObject(victim: Object | null, forceAttacking: boolean): void {
    if (!victim || victim.isEffectivelyDead() || !this.isOwnersCurWeaponOnTurret()) {
      if (!this.getOwner()!.getAI()!.areTurretsLinked()) victim = null
    }

    if (victim === null) {
      // if nuking the victim, remove self as targeter before doing anything else.
      // (note that we never ADD self as targeter here; that is done in the aim state)
      this.removeSelfAsTargeter()
    }

    this.m_turretStateMachine!.setGoalObject(victim) // could be null! this is OK!
    this.m_target = victim ? TARGET_OBJECT : TARGET_NONE
    this.m_targetWasSetByIdleMood = false
    this.m_isForceAttacking = forceAttacking

    const sid = this.m_turretStateMachine!.getCurrentStateID()
    if (victim !== null) {
      // if we're already in the aim state, don't call setState, since
      // it would go thru the exit/enter stuff, which we don't really want
      // to do...
      if (sid !== TURRETAI_AIM && sid !== TURRETAI_FIRE) this.m_turretStateMachine!.setState(TURRETAI_AIM)
      this.m_victimInitialTeam = victim.getTeam()
    } else {
      // only change states if we are aiming.
      if (sid === TURRETAI_AIM || sid === TURRETAI_FIRE) this.m_turretStateMachine!.setState(TURRETAI_HOLD)
      this.m_victimInitialTeam = null
    }
  }

  setTurretTargetPosition(pos: Coord3D | null): void {
    if (!pos || !this.isOwnersCurWeaponOnTurret()) {
      if (!this.getOwner()!.getAI()!.areTurretsLinked()) pos = null
    }

    // remove self as targeter before doing anything else.
    // (note that we never ADD self as targeter here; that is done in the aim state)
    this.removeSelfAsTargeter()

    this.m_turretStateMachine!.setGoalObject(null)
    if (pos) this.m_turretStateMachine!.setGoalPosition(pos)
    this.m_target = pos ? TARGET_POSITION : TARGET_NONE
    this.m_targetWasSetByIdleMood = false

    const sid = this.m_turretStateMachine!.getCurrentStateID()
    if (pos !== null) {
      // if we're already in the aim state, don't call setState, since
      // it would go thru the exit/enter stuff, which we don't really want
      // to do...
      if (sid !== TURRETAI_AIM && sid !== TURRETAI_FIRE) this.m_turretStateMachine!.setState(TURRETAI_AIM)
      this.m_victimInitialTeam = null
    } else {
      // only change states if we are aiming.
      if (sid === TURRETAI_AIM || sid === TURRETAI_FIRE) this.m_turretStateMachine!.setState(TURRETAI_HOLD)
      this.m_victimInitialTeam = null
    }
  }

  recenterTurret(): void {
    this.m_turretStateMachine!.setState(TURRETAI_RECENTER)
  }

  isTurretInNaturalPosition(): boolean {
    // under-construction base-defenses do not re-center
    if (this.getOwner()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return true

    if (this.getNaturalTurretAngle() === this.getTurretAngle() && this.getNaturalTurretPitch() === this.getTurretPitch()) return true
    return false
  }

  friend_notifyStateMachineChanged(): void {
    this.m_sleepUntil = G.TheGameLogic!.getFrame()
  }

  /**
   * Note that TurretAI isn't a behavior at all, so doesn't really "sleep"; however, it does return
   * this information so that its AIUpdate owner can decide how long it (the AIUpdate) should sleep.
   */
  updateTurretAI(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()
    if (this.m_sleepUntil !== 0 && now < this.m_sleepUntil) return UPDATE_SLEEP((this.m_sleepUntil - now) | 0)

    let subMachineSleep: UpdateSleepTime = UpdateSleepTime.UPDATE_SLEEP_FOREVER // assume the best!

    // either we don't care about continuous fire stuff, or we care, but time has elapsed
    if (!this.m_firesWhileTurning || this.m_continuousFireExpirationFrame <= now) {
      this.m_playRotSound = false
      this.m_playPitchSound = false
    }

    if (this.m_enabled || this.m_turretStateMachine!.getCurrentStateID() === TURRETAI_RECENTER) {
      this.m_didFire = false

      // run the behavior state machine BEFORE doing sound check
      const stRet = this.m_turretStateMachine!.updateStateMachine()

      if (this.m_didFire) {
        // if we fired, enable sweeping for a few frames.
        const ENABLE_SWEEP_FRAME_COUNT = 3
        this.m_enableSweepUntil = (now + ENABLE_SWEEP_FRAME_COUNT) >>> 0
        this.m_continuousFireExpirationFrame = (now + ENABLE_SWEEP_FRAME_COUNT) >>> 0 // so the recent firing will not interrupt the moving sound
      }

      if (this.m_playRotSound || this.m_playPitchSound) this.startRotOrPitchSound()
      else this.stopRotOrPitchSound()

      if (IS_STATE_SLEEP(stRet)) {
        const frames = GET_STATE_SLEEP_FRAMES(stRet) | 0
        if (frames < subMachineSleep) subMachineSleep = UPDATE_SLEEP(frames)
      } else {
        // it's STATE_CONTINUE, STATE_SUCCESS, or STATE_FAILURE,
        // any of which will probably require next frame
        subMachineSleep = UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    } // if enabled or recentering

    this.m_sleepUntil = (now + subMachineSleep) >>> 0

    return subMachineSleep
  }

  setTurretEnabled(enabled: boolean): void {
    if (enabled && !this.m_enabled) {
      // be sure we wake up!
      this.m_sleepUntil = G.TheGameLogic!.getFrame()
    }
    this.m_enabled = enabled
  }

  /** Start turret rotation sound. */
  startRotOrPitchSound(): void {
    if (!this.m_turretRotOrPitchSound.isCurrentlyPlaying()) {
      this.m_turretRotOrPitchSound.setObjectID(this.m_owner!.getID())
      this.m_turretRotOrPitchSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_turretRotOrPitchSound))
    }
  }

  /** Stop turret rotation sound. */
  stopRotOrPitchSound(): void {
    if (this.m_turretRotOrPitchSound.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_turretRotOrPitchSound.getPlayingHandle())
  }

  friend_isAnyWeaponInRangeOf(o: Object | null): boolean {
    // see if we've moved out of range, and if so, nuke the target.
    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; i++) {
      // ignore empty slots.
      const w = this.getOwner()!.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (w === null || !this.isWeaponSlotOnTurret(i as WeaponSlotType)) continue

      // no isClearFiringLineOfSightTerrain here: some weapons (like tomahawk) can fire beyond los. jba.
      if (w.isWithinAttackRange(this.getOwner(), o)) return true
    }

    return false
  }

  friend_isSweepEnabled(): boolean {
    if (this.m_enableSweepUntil !== 0 && this.m_enableSweepUntil > G.TheGameLogic!.getFrame()) return true

    return false
  }

  friend_getNextIdleMoodTargetFrame(): number {
    const obj = this.getOwner()!
    const ai = obj.getAIUpdateInterface()
    // ai can be null during object construction.
    return ai ? ai.getNextMoodCheckTime() : G.TheGameLogic!.getFrame()
  }

  friend_checkForIdleMoodTarget(): void {
    const obj = this.getOwner()!
    const ai = obj.getAIUpdateInterface()!

    // This state is used internally some places, so we don't necessarily want to be looking for targets
    // Places that use AI_IDLE internally should set this to false in the constructor. jkmcd
    const moodAdjust = ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Idle)
    if (moodAdjust & MoodActionAdjustment.MAA_Affect_Range_IgnoreAll) return

    // If we're supposed to attack based on mood, etc, then we will do so.
    const enemy = ai.getNextMoodTarget(true, true)
    if (enemy) {
      this.setTurretTargetObject(enemy, false)
      obj.chooseBestWeaponForTarget(enemy, WeaponChoiceCriteria.PREFER_MOST_DAMAGE, CommandSourceType.CMD_FROM_AI)
      // set this magic flag to indicate that this was an independent attack-of-opportunity,
      // and we should check to see if out-of-range, and if so, nuke it
      this.m_targetWasSetByIdleMood = true
    }
  }
}
