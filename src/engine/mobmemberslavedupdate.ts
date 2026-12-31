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

// Translated to TypeScript and changed: MobMemberSlavedUpdate.cpp and MobMemberSlavedUpdate.h.

import {
  CommandSourceType, Coord3D, Cos, DEFAULT_MUST_CATCH_UP_RADIUS, DEFAULT_NO_NEED_TO_CATCH_UP_RADIUS, type DamageInfo, DisabledType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValue,
  GameLogicRandomValueReal, INI, LocomotorSetType, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, MAX_SQUIRRELLINESS, MobStates, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, PI, RGBColor, Sin, type SlavedUpdateInterface, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime,
  type Xfer, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID
const { CMD_FROM_AI } = CommandSourceType
const { UPDATE_SLEEP_NONE } = UpdateSleepTime

const nk = new StaticNameKey('MobMemberSlavedUpdate')

const PLAYER_UPGRADE = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_WEAPONSET_PLAYER_UPGRADE)
const clearFlags = MAKE_MODELCONDITION_MASK(
  ModelConditionFlagType.MODELCONDITION_RELOADING_A, ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_A, ModelConditionFlagType.MODELCONDITION_PREATTACK_A,
  ModelConditionFlagType.MODELCONDITION_FIRING_A, ModelConditionFlagType.MODELCONDITION_USING_WEAPON_A,
)
const UNSELECTABLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)

/** sqr of an Int, which is an Int too, made a Real for the comparison */
const sqr = (x: number): number => fround(Math.imul(x, x))

const scratch = { nuPos: new Coord3D(), goalDelta: new Coord3D() }

const dataFieldParse: readonly FieldParse<MobMemberSlavedUpdateModuleData>[] = [
  ['MustCatchUpRadius', INI.parseInt, null, 'm_mustCatchUpRadius'],
  ['CatchUpCrisisBailTime', INI.parseUnsignedInt, null, 'm_catchUpCrisisBailTime'],
  ['NoNeedToCatchUpRadius', INI.parseInt, null, 'm_noNeedToCatchUpRadius'],
  ['Squirrelliness', INI.parseReal, null, 'm_squirrellinessRatio'],
  [null, null, null, 0],
]

export class MobMemberSlavedUpdateModuleData extends UpdateModuleData {
  /** Distance from master I'm allowed when he's idle. If I go too far away, I'll come back. */
  m_mustCatchUpRadius = DEFAULT_MUST_CATCH_UP_RADIUS
  /** Allowable wander distance from master while guarding master. */
  m_noNeedToCatchUpRadius = DEFAULT_NO_NEED_TO_CATCH_UP_RADIUS
  m_squirrellinessRatio = 0
  /** after this many times outside the catchup radius, I die */
  m_catchUpCrisisBailTime = 999999

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Slaved units that remain close to their master, or die trying. Used by the members of the angry mob. */
export class MobMemberSlavedUpdate extends UpdateModule implements SlavedUpdateInterface {
  /** To whom we are enslaved */
  m_slaver: ObjectID = INVALID_ID
  m_framesToWait = 0
  m_mobState: MobStates = MobStates.MOB_STATE_NONE
  m_personalColor = new RGBColor()
  m_primaryVictimID: ObjectID = INVALID_ID
  m_squirrellinessRatio = 0
  m_isSelfTasking = false
  /**
   * how many consecutive times have I remained far outside the catchup radius. This is a failsafe to make sure that an individual mobmember does not get isolated from his buddies,
   * thus causing the mob to become invincible, since they will continue to bud around the nexus
   */
  m_catchUpCrisisTimer = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_framesToWait = GameLogicRandomValue(0, 20)
    this.m_personalColor.red = GameLogicRandomValueReal(fround(0.2), fround(0.4))
    this.m_personalColor.green = GameLogicRandomValueReal(fround(0.2), fround(0.4))
    this.m_personalColor.blue = GameLogicRandomValueReal(fround(0.2), fround(0.4))
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MobMemberSlavedUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMobMemberSlavedUpdateModuleData(): MobMemberSlavedUpdateModuleData { return this.getModuleData() as MobMemberSlavedUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MobMemberSlavedUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, MobMemberSlavedUpdateModuleData.buildFieldParse)
    return data
  }

  override getSlavedUpdateInterface(): SlavedUpdateInterface | null { return this }
  getSlaverID(): ObjectID { return this.m_slaver }
  isSelfTasking(): boolean { return this.m_isSelfTasking }
  setMobState(state: MobStates): void { this.m_mobState = state }
  getMobState(): MobStates { return this.m_mobState }

  override onObjectCreated(): void {
    const data = this.getMobMemberSlavedUpdateModuleData()
    this.m_squirrellinessRatio = Math.min(MAX_SQUIRRELLINESS, Math.max(0, data.m_squirrellinessRatio))
  }

  onEnslave(slaver: Object | null): void {
    this.startSlavedEffects(slaver)
  }

  onSlaverDie(info: DamageInfo | null): void {
    this.stopSlavedEffects()
  }

  onSlaverDamage(info: DamageInfo | null): void {
    // Only slaves with a ProneUpdate will even care.
    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.aiGoProne(info, CMD_FROM_AI)
  }

  override update(): UpdateSleepTime {
    const data = this.getMobMemberSlavedUpdateModuleData()
    const me = this.getObject()
    if (!me) return UPDATE_SLEEP_NONE

    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)
    if (master === null) {
      this.stopSlavedEffects()

      me.kill()
      return UPDATE_SLEEP_NONE // you cannot return SLEEP_FOREVER unless you make yourself sleepy...
    }

    const myAI = me.getAIUpdateInterface()
    const masterAI = master.getAIUpdateInterface()
    if (!myAI || !masterAI) return UPDATE_SLEEP_NONE

    const myDraw = me.getDrawable()
    const masterDraw = master.getDrawable()
    if (!myDraw || !masterDraw) return UPDATE_SLEEP_NONE

    if (myDraw.getModelConditionFlags().anyIntersectionWith(PLAYER_UPGRADE)) myDraw.clearModelConditionFlags(clearFlags)

    if (++this.m_framesToWait < 16) return UPDATE_SLEEP_NONE

    this.m_framesToWait = 0

    const locomotor = myAI.getCurLocomotor()
    if (!locomotor) return UPDATE_SLEEP_NONE

    let victim = myAI.getCurrentVictim()
    const masterVictim = masterAI.getCurrentVictim()

    if (masterVictim) this.m_primaryVictimID = masterVictim.getID()

    const primaryVictim = G.TheGameLogic!.findObjectByID(this.m_primaryVictimID)

    // now, we don't know if master is standing still or going somewhere, so
    const masterPathDistToGoal = masterAI.getLocomotorDistanceToGoal()
    const myPathDistToGoal = myAI.getLocomotorDistanceToGoal()

    const catchUpRadiusSquared = G.ThePartitionManager!.getDistanceSquared(me, master, DistanceCalculationType.FROM_CENTER_3D)
    // I'm too far from the nexus... I need to catch up now!
    if (catchUpRadiusSquared > sqr(data.m_mustCatchUpRadius)) {
      if (masterAI.isMoving()) { // master is on the move
        if (masterPathDistToGoal > myPathDistToGoal) myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_WANDER) // I'm getting ahead of master, need to slow down
        else myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC) // I'm lagging, so I need to snap to it!

        const nuPos = scratch.nuPos.set(masterAI.getGoalPosition()!)

        if (nuPos.length() < 1) { // if a nasty error has sent me to map origin
          myAI.aiMoveToPosition(master.getPosition(), CMD_FROM_AI) // NASTY BEEHIVE EFFECT
        } else {
          const goalDelta = scratch.goalDelta.set(myAI.getGoalPosition()!)
          goalDelta.sub(nuPos)

          // only if I am not headed there already
          if (goalDelta.length() > 5 * PATHFIND_CELL_SIZE_F) {
            // This causes the mob to reconverge on the fly, instead of doubling back to reconverge
            myAI.aiMoveToPosition(nuPos, CMD_FROM_AI)
          }
        }
      } else { // master is still, so let's re group in a hurry
        myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
        myAI.aiMoveToPosition(master.getPosition(), CMD_FROM_AI)
      }

      if (catchUpRadiusSquared > sqr(Math.imul(data.m_mustCatchUpRadius, 3))) { // I am critically far, now!
        this.m_catchUpCrisisTimer = (this.m_catchUpCrisisTimer + 1) >>> 0 // I'm way too far from the nexus this frame

        if (this.m_catchUpCrisisTimer > data.m_catchUpCrisisBailTime) {
          me.kill()
          return UPDATE_SLEEP_NONE
        } else if (this.m_catchUpCrisisTimer > (data.m_catchUpCrisisBailTime / 3) >>> 0) {
          myAI.aiMoveToPosition(master.getPosition(), CMD_FROM_AI) // NASTY BEEHIVE EFFECT
        }
      }
    } else if (myAI.isMoving()) { // we're all on a trip, together
      this.m_catchUpCrisisTimer = 0 // I'm not too far from the nexus this frame

      const seed = GameLogicRandomValue(0, 10)
      if (seed === 1) myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_WANDER)
      else if (seed === 2) myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
      else if (seed === 3) myAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    } else { // give me something to do while I'm standing here...
      this.m_catchUpCrisisTimer = 0 // I'm not too far from the nexus this frame

      const spawnerBehavior = master.getSpawnBehaviorInterface()

      if (spawnerBehavior) { // if I have a mommy
        if (masterAI.isIdle()) { // if controlling player has pressed stop, we stop! That's it!
          myAI.aiIdle(CMD_FROM_AI)
          this.m_primaryVictimID = INVALID_ID
          return UPDATE_SLEEP_NONE
        }

        if (spawnerBehavior.maySpawnSelfTaskAI(this.m_squirrellinessRatio)) { // if mommy says it is okay
          if (myAI.getLastCommandSource() !== CMD_FROM_AI) { // I may have been told to attack directly more recently
            const newTarget = myAI.getNextMoodTarget(false, false)
            if (newTarget && newTarget !== victim) { // if there is someone else around to attack
              victim = newTarget
              myAI.aiAttackObject(newTarget, 999, CMD_FROM_AI) // go ahead and do it
              this.m_isSelfTasking = true
            }
          }
        }

        if (!victim) { // If I still don't have anyone to shoot at
          if (primaryVictim) myAI.aiAttackObject(primaryVictim, 999, CMD_FROM_AI) // I remember the last target
          this.m_isSelfTasking = false
        }
      }
    }

    return UPDATE_SLEEP_NONE
  }

  /** We are too far from nexus, so we need to catch-up */
  doCatchUpLogic(pos: Coord3D | null): void {
    const nuPos = scratch.nuPos
    const data = this.getMobMemberSlavedUpdateModuleData()
    // recalc where we want to be if we wander around. Both draws are whole numbers: the C++ calls the one for Int.
    const randomDirection = GameLogicRandomValue(0, Math.trunc(fround(2 * PI)))
    const randomRadius = GameLogicRandomValue(0, data.m_noNeedToCatchUpRadius)
    nuPos.set(pos!)
    nuPos.x = fround(nuPos.x + fround(fround(randomRadius) * Cos(randomDirection)))
    nuPos.y = fround(nuPos.y + fround(fround(randomRadius) * Sin(randomDirection)))
    nuPos.z = G.TheTerrainLogic!.getGroundHeight(nuPos.x, nuPos.y)

    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.aiMoveToPosition(nuPos, CMD_FROM_AI)

    this.setMobState(MobStates.MOB_STATE_CATCHING_UP)
  }

  /** We have been marked as Slaved, so we can't be selected or move too far or other stuff */
  startSlavedEffects(slaver: Object | null): void {
    if (slaver === null) return

    this.m_slaver = slaver.getID()
  }

  /** We are no longer slaved. */
  stopSlavedEffects(): void {
    this.m_slaver = INVALID_ID

    this.getObject()!.clearStatus(UNSELECTABLE)
    this.getObject()!.clearDisabled(DisabledType.DISABLED_HELD)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferObjectID(refTo(this, 'm_slaver'))
    xfer!.xferInt(refTo(this, 'm_framesToWait'))
    xfer!.xferUser_Ref(refTo(this, 'm_mobState'), XferType.Enum)
    xfer!.xferRGBColor(this.m_personalColor)
    xfer!.xferObjectID(refTo(this, 'm_primaryVictimID'))
    xfer!.xferReal(refTo(this, 'm_squirrellinessRatio'))
    xfer!.xferBool(refTo(this, 'm_isSelfTasking'))
    xfer!.xferUnsignedInt(refTo(this, 'm_catchUpCrisisTimer'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
