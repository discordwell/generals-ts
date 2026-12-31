/*
**	Command & Conquer Generals(tm)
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

// Translated to TypeScript and changed: DeployStyleAIUpdate.cpp and DeployStyleAIUpdate.h of Generals. Zero Hour wrote this class anew: deploystyleaiupdate.ts.

import {
  AICommandParms, AICommandParmsStorage, AICommandType, AIUpdateInterface, AudioEventRTS, CommandSourceType, Coord3D, DeployStateTypes, DeployStyleAIUpdateModuleData, G, type INI, MAKE_MODELCONDITION_MASK,
  ModelConditionFlagType, type Module, type ModuleData, NO_MAX_SHOTS_LIMIT, type NameKeyType, type Object, ObjectID, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateSleepTime, WhichTurretType, type Xfer,
  XferType, ref, refTo,
} from './all.ts'

const { READY_TO_MOVE, DEPLOY, READY_TO_ATTACK, UNDEPLOY, ALIGNING_TURRETS } = DeployStateTypes
const { CMD_FROM_AI } = CommandSourceType
const { UPDATE_SLEEP_NONE, UPDATE_SLEEP_FOREVER } = UpdateSleepTime
const { TURRET_INVALID } = WhichTurretType

const PACKING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PACKING)
const UNPACKING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_UNPACKING)
const DEPLOYED = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_DEPLOYED)
const UNPACKING_DEPLOYED = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_UNPACKING, ModelConditionFlagType.MODELCONDITION_DEPLOYED)

const nk = new StaticNameKey('DeployStyleAIUpdate')

export class DeployStyleAIUpdate_Generals extends AIUpdateInterface {
  m_lastOutsideCommand = new AICommandParmsStorage()
  m_hasOutsideCommand: boolean = false
  m_state: DeployStateTypes = READY_TO_MOVE
  m_frameToWakeForDeploy: number = 0

  m_designatedTargetID: ObjectID = ObjectID.INVALID_ID
  m_attackObjectID: ObjectID = ObjectID.INVALID_ID
  /** Used for attack position and guard position. */
  readonly m_position = new Coord3D()
  m_isAttackMultiple: boolean = false
  m_isAttackObject: boolean = false
  m_isAttackPosition: boolean = false
  m_isGuardingPosition: boolean = false
  m_overriddenAttack: boolean = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DeployStyleAIUpdate_Generals(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDeployStyleAIUpdateModuleData(): DeployStyleAIUpdateModuleData { return this.getModuleData() as DeployStyleAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DeployStyleAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DeployStyleAIUpdateModuleData.buildFieldParse)
    return data
  }

  getUnpackTime(): number { return this.getDeployStyleAIUpdateModuleData().m_unpackTime }
  getPackTime(): number { return this.getDeployStyleAIUpdateModuleData().m_packTime }
  doTurretsFunctionOnlyWhenDeployed(): boolean { return this.getDeployStyleAIUpdateModuleData().m_turretsFunctionOnlyWhenDeployed }
  doTurretsHaveToCenterBeforePacking(): boolean { return this.getDeployStyleAIUpdateModuleData().m_turretsMustCenterBeforePacking }

  override isIdle(): boolean {
    // we need to do this because we enter an idle state during deploy states in these cases,
    // but scripting relies on us never claiming to be "idle"...
    if (this.m_hasOutsideCommand) return false

    return super.isIdle()
  }

  reset(): void {
    this.m_designatedTargetID = ObjectID.INVALID_ID
    this.m_isAttackMultiple = false
    this.m_overriddenAttack = false
    this.m_isGuardingPosition = false
    this.m_isAttackObject = false
    this.m_attackObjectID = ObjectID.INVALID_ID
    this.m_isAttackPosition = false
    this.m_position.zero()
  }

  override aiDoCommand(parms: AICommandParms): void {
    if (!this.isAllowedToRespondToAiCommands(parms)) return

    if (parms.m_cmd !== AICommandType.AICMD_IDLE && parms.m_cmd !== AICommandType.AICMD_FOLLOW_PATH_APPEND) this.aiIdle(CMD_FROM_AI)
    if (parms.m_cmdSource === CMD_FROM_AI) {
      // Always process AI issued commands.
      super.aiDoCommand(parms)
      return
    }

    this.reset()
    if (parms.m_cmd !== AICommandType.AICMD_IDLE) {
      this.m_lastOutsideCommand.store(parms)
      this.m_hasOutsideCommand = true
    }

    // Only issue the command if we're not in the process of deploying/undeploying.
    if (this.m_state !== DEPLOY && this.m_state !== UNDEPLOY) super.aiDoCommand(parms)

    switch (parms.m_cmd) {
      case AICommandType.AICMD_GUARD_POSITION:
        this.m_position.set(parms.m_pos)
        this.m_isGuardingPosition = true
        this.m_isAttackMultiple = true
        break
      case AICommandType.AICMD_GUARD_OBJECT:
      case AICommandType.AICMD_GUARD_AREA:
      case AICommandType.AICMD_ATTACKMOVE_TO_POSITION:
      case AICommandType.AICMD_HUNT:
      case AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH:
      case AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM:
      case AICommandType.AICMD_ATTACK_AREA:
        this.m_isAttackMultiple = true
        break
      case AICommandType.AICMD_ATTACK_OBJECT:
      case AICommandType.AICMD_FORCE_ATTACK_OBJECT:
        this.m_isAttackObject = true
        this.m_attackObjectID = parms.m_obj ? parms.m_obj.getID() : ObjectID.INVALID_ID
        break
      case AICommandType.AICMD_ATTACK_POSITION:
        this.m_isAttackPosition = true
        this.m_position.set(parms.m_pos)
        break
    }
  }

  private repeatOutsideCommand(): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION, CMD_FROM_AI) // values don't matter, will be wiped by next line
    this.m_lastOutsideCommand.reconstitute(parms)
    this.aiDoCommand(parms)
  }

  override update(): UpdateSleepTime {
    const self = this.getObject()!
    const weapon = self.getCurrentWeapon()
    let inRange = false
    let designatedTarget: Object | null = null
    let isAttacking = false

    if (weapon) {
      if (this.m_isAttackPosition) {
        // Handle force attacking attacking specific position
        inRange = weapon.isWithinAttackRange_Object_Coord3D(self, this.m_position)
        isAttacking = true
      } else if (this.m_isAttackObject) {
        // Handle attacking a specific object.
        designatedTarget = G.TheGameLogic!.findObjectByID(this.m_attackObjectID)
        if (designatedTarget && designatedTarget.isEffectivelyDead()) designatedTarget = null
        if (designatedTarget) {
          inRange = weapon.isWithinAttackRange(self, designatedTarget)
          isAttacking = true
        }
      } else if (this.m_isAttackMultiple) {
        // Handle attackmove and guard.
        let newTarget = false
        const tur = this.getWhichTurretForCurWeapon()
        if (tur !== TURRET_INVALID) designatedTarget = this.getTurretTargetObject(tur)
        else designatedTarget = this.getGoalObject() // NULL if we have a turret
        // If we still don't have a target, get the last known target.
        if (!designatedTarget) designatedTarget = G.TheGameLogic!.findObjectByID(this.m_designatedTargetID)
        if (designatedTarget && designatedTarget.isEffectivelyDead()) {
          // See if we can acquire one!
          designatedTarget = this.getNextMoodTarget(true, false)
          newTarget = true
        }
        if (!designatedTarget && this.m_isGuardingPosition) {
          // While guarding, acquire a target periodically.
          designatedTarget = this.getNextMoodTarget(false, false)
          if (designatedTarget) {
            inRange = weapon.isWithinAttackRange(self, designatedTarget)
            isAttacking = true
            if (inRange) {
              // Continue overriding it as long as there are enemies in range!
              this.aiAttackObject(designatedTarget, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
              this.m_overriddenAttack = true
              this.m_designatedTargetID = designatedTarget.getID()
            } else designatedTarget = null
          }
        } else if (designatedTarget) {
          // Finally... we have a target -- so are we in range?
          inRange = weapon.isWithinAttackRange(self, designatedTarget)
          isAttacking = true
          this.m_designatedTargetID = designatedTarget.getID()
          // Continue overriding it as long as there are enemies in range!
          if (this.m_overriddenAttack && newTarget && inRange) this.aiAttackObject(designatedTarget, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
        } else {
          // No target, we must be done or moving.
          this.m_designatedTargetID = ObjectID.INVALID_ID
        }
      }
    }

    const remainDeployed = this.m_isGuardingPosition && !designatedTarget && !this.isMoving() && !this.isWaitingForPath()

    const now = G.TheGameLogic!.getFrame()
    switch (this.m_state) {
      case READY_TO_MOVE:
        if (remainDeployed || (inRange && isAttacking)) this.setMyState(DEPLOY)
        break

      case READY_TO_ATTACK:
        if (!remainDeployed && ((!inRange && isAttacking) || (!isAttacking && (this.isWaitingForPath() || this.getPath() !== null)))) {
          if (this.getWhichTurretForCurWeapon() !== TURRET_INVALID && this.doTurretsHaveToCenterBeforePacking()) this.setMyState(ALIGNING_TURRETS)
          else this.setMyState(UNDEPLOY)
        } else if (!designatedTarget && this.m_overriddenAttack && this.m_hasOutsideCommand) {
          // For multiple attacks we specifically order the unit to attack one object. After
          // object is dead, we revert to our original command.
          this.repeatOutsideCommand()
        }
        break
      case DEPLOY:
        if (this.m_frameToWakeForDeploy !== 0 && now >= this.m_frameToWakeForDeploy) {
          this.setMyState(READY_TO_ATTACK)
          if (this.m_isAttackMultiple && inRange && isAttacking && designatedTarget) {
            this.aiAttackObject(designatedTarget, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
            this.m_overriddenAttack = true
          }
        }
        break
      case UNDEPLOY:
        if (this.m_frameToWakeForDeploy !== 0 && now >= this.m_frameToWakeForDeploy) this.setMyState(READY_TO_MOVE)
        break
      case ALIGNING_TURRETS: {
        const tur = this.getWhichTurretForCurWeapon()
        if (tur !== TURRET_INVALID && this.isTurretInNaturalPosition(tur)) this.setMyState(UNDEPLOY)
        break
      }
    }

    let mine: UpdateSleepTime = UPDATE_SLEEP_FOREVER // we can sleep for, well, a while
    switch (this.m_state as DeployStateTypes) {
      case DEPLOY:
      case UNDEPLOY:
        mine = this.m_frameToWakeForDeploy > now ? UPDATE_SLEEP(this.m_frameToWakeForDeploy - now) : UPDATE_SLEEP_NONE
        this.aiIdle(CMD_FROM_AI)
        break

      case ALIGNING_TURRETS:
        mine = UPDATE_SLEEP_NONE // no sleep for us right now.
        this.aiIdle(CMD_FROM_AI)
        break
    }
    const ret = super.update()
    return mine < ret ? mine : ret
  }

  setMyState(stateID: DeployStateTypes): void {
    this.m_state = stateID
    const self = this.getObject()!
    const now = G.TheGameLogic!.getFrame()
    switch (stateID) {
      case DEPLOY:
        // Tell our object to deploy (so it can continue the same attack later).
        this.aiIdle(CMD_FROM_AI)
        self.clearAndSetModelConditionFlags(PACKING, UNPACKING)
        // Make sure the animation matches the length of unpacking
        self.getDrawable()!.setAnimationLoopDuration(this.getUnpackTime())
        this.m_frameToWakeForDeploy = (this.getUnpackTime() + now) >>> 0
        this.playUnitSound('Deploy')
        break

      case UNDEPLOY:
        // Tell our object to pack up (so it can continue the same move later).
        this.aiIdle(CMD_FROM_AI)
        self.clearAndSetModelConditionFlags(UNPACKING_DEPLOYED, PACKING)
        // Make sure the animation matches the length of packing
        self.getDrawable()!.setAnimationLoopDuration(this.getPackTime())
        this.m_frameToWakeForDeploy = (this.getPackTime() + now) >>> 0
        this.enableTurret(false)
        this.playUnitSound('Undeploy')
        break

      case READY_TO_MOVE:
        this.m_frameToWakeForDeploy = 0
        // We're ready to move, so restore our command!
        if (this.m_hasOutsideCommand) this.repeatOutsideCommand()

        self.clearModelConditionFlags(PACKING)
        break

      case READY_TO_ATTACK:
        this.m_frameToWakeForDeploy = 0
        // We're ready to attack, so restore our command!
        if (!this.m_isAttackMultiple && this.m_hasOutsideCommand) this.repeatOutsideCommand()

        self.clearAndSetModelConditionFlags(UNPACKING, DEPLOYED)
        this.enableTurret(true)
        break

      case ALIGNING_TURRETS: {
        this.m_frameToWakeForDeploy = 0
        const tur = this.getWhichTurretForCurWeapon()
        if (tur !== TURRET_INVALID) this.recenterTurret(tur)
        break
      }
    }
  }

  private enableTurret(enabled: boolean): void {
    if (!this.doTurretsFunctionOnlyWhenDeployed()) return
    const tur = this.getWhichTurretForCurWeapon()
    if (tur !== TURRET_INVALID) this.setTurretEnabled(tur, enabled)
  }

  private playUnitSound(name: string): void {
    const sound = this.getObject()!.getTemplate()!.getPerUnitSound(name)
    if (!sound) return
    const soundToPlay = new AudioEventRTS().set(sound)
    soundToPlay.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(soundToPlay)
  }

  override crc(xfer: Xfer): void { super.crc(xfer) }

  /** Version Info: 1: Initial version. 2: Added support for attack move. 3: Added improved support for guard, and support for hunt AI. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_hasOutsideCommand'))
    xfer.xferUnsignedInt(refTo(this, 'm_frameToWakeForDeploy'))
    xfer.xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)

    if (version.value >= 2) {
      xfer.xferObjectID(refTo(this, 'm_designatedTargetID'))
      xfer.xferObjectID(refTo(this, 'm_attackObjectID'))
      xfer.xferCoord3D(this.m_position)
      xfer.xferBool(refTo(this, 'm_isAttackMultiple'))
      xfer.xferBool(refTo(this, 'm_isAttackObject'))
      xfer.xferBool(refTo(this, 'm_isAttackPosition'))
    }
    if (version.value >= 3) {
      xfer.xferBool(refTo(this, 'm_isGuardingPosition'))
      xfer.xferBool(refTo(this, 'm_overriddenAttack'))
    }

    this.m_lastOutsideCommand.doXfer(xfer)

    if (version.value < 2) new AICommandParmsStorage().doXfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
