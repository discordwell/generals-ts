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

// Translated to TypeScript and changed: DeployStyleAIUpdate.cpp and DeployStyleAIUpdate.h.

import {
  type AICommandParms, AICommandParmsStorage, AIStateType, AIUpdateInterface, AIUpdateModuleData, Coord3D, DeployStateTypes, type FieldParse, G, INI, MAKE_MODELCONDITION_MASK,
  MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectID, ObjectStatusTypes, StaticNameKey, type Thing, UpdateSleepTime,
  WhichTurretType, type Xfer, XferMode, XferType, ref, refTo,
} from './all.ts'

const { READY_TO_MOVE, DEPLOY, READY_TO_ATTACK, UNDEPLOY, ALIGNING_TURRETS } = DeployStateTypes
const { AI_BUSY } = AIStateType
const { UPDATE_SLEEP_NONE } = UpdateSleepTime
const { TURRET_INVALID } = WhichTurretType

const PACKING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PACKING)
const UNPACKING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_UNPACKING)
const DEPLOYED = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_DEPLOYED)
const UNPACKING_DEPLOYED = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_UNPACKING, ModelConditionFlagType.MODELCONDITION_DEPLOYED)
const STATUS_DEPLOYED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DEPLOYED)

const nk = new StaticNameKey('DeployStyleAIUpdate')

export class DeployStyleAIUpdateModuleData extends AIUpdateModuleData {
  m_unpackTime: number = 0
  m_packTime: number = 0
  m_resetTurretBeforePacking: boolean = false
  m_turretsFunctionOnlyWhenDeployed: boolean = false
  m_turretsMustCenterBeforePacking: boolean = false
  m_manualDeployAnimations: boolean = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<DeployStyleAIUpdateModuleData>[] = [
  ['UnpackTime', INI.parseDurationUnsignedInt, null, 'm_unpackTime'],
  ['PackTime', INI.parseDurationUnsignedInt, null, 'm_packTime'],
  ['ResetTurretBeforePacking', INI.parseBool, null, 'm_resetTurretBeforePacking'],
  ['TurretsFunctionOnlyWhenDeployed', INI.parseBool, null, 'm_turretsFunctionOnlyWhenDeployed'],
  ['TurretsMustCenterBeforePacking', INI.parseBool, null, 'm_turretsMustCenterBeforePacking'],
  ['ManualDeployAnimations', INI.parseBool, null, 'm_manualDeployAnimations'],
  [null, null, null, 0],
]

export class DeployStyleAIUpdate extends AIUpdateInterface {
  m_state: DeployStateTypes = READY_TO_MOVE
  m_frameToWaitForDeploy: number = 0

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DeployStyleAIUpdate(thing, moduleData) }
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

  override isIdle(): boolean { return super.isIdle() }

  override aiDoCommand(parms: AICommandParms | null): void {
    if (!this.isAllowedToRespondToAiCommands(parms)) return

    super.aiDoCommand(parms)
  }

  override update(): UpdateSleepTime {
    const self = this.getObject()!
    const weapon = self.getCurrentWeapon()
    const now = G.TheGameLogic!.getFrame()
    const data = this.getDeployStyleAIUpdateModuleData()

    // Are we attempting to move? If so we can't do it unless we are undeployed.
    const isTryingToMove = this.isWaitingForPath() || this.getPath() !== null

    // Are we trying to attack something. If so, we need to be in range before we can do so.
    const isTryingToAttack = this.getStateMachine()!.isInAttackState()
    let isInRange = false

    // Are we in guard mode? If so, are we idle... idle guarders deploy for fastest response against attackers.
    const isInGuardIdleState = this.getStateMachine()!.isInGuardIdleState()

    const ai = self.getAI()!

    if (isTryingToAttack && weapon) {
      const victim = ai.getCurrentVictim()
      if (victim) {
        isInRange = weapon.isWithinAttackRange(self, victim)
      } else {
        const pos = ai.getCurrentVictimPos()
        if (pos) isInRange = weapon.isWithinAttackRange_Object_Coord3D(self, pos)
      }
    }

    if (this.m_frameToWaitForDeploy !== 0 && now >= this.m_frameToWaitForDeploy) {
      switch (this.m_state) {
        case DEPLOY:
          this.setMyState(READY_TO_ATTACK)
          break
        case UNDEPLOY:
          this.setMyState(READY_TO_MOVE)
          break
      }
    }

    if (isInRange || isInGuardIdleState) {
      switch (this.m_state) {
        case READY_TO_MOVE:
          // We're need to deploy before we can attack.
          this.setMyState(DEPLOY)
          break
        case READY_TO_ATTACK:
          // Let the AI handle attacking.
          break
        case DEPLOY:
          // We can't start attacking until we are fully deployed.
          break
        case UNDEPLOY:
          // Reverse the undeploy at it's current frame!
          if (this.m_frameToWaitForDeploy !== 0) this.setMyState(DEPLOY, true)
          break
        case ALIGNING_TURRETS:
          // If turrets are aligning, we are able to attack right now.
          this.setMyState(READY_TO_ATTACK)
          break
      }
    } else if (isTryingToMove) {
      switch (this.m_state) {
        case READY_TO_MOVE:
          // We're ready... ai will handle moving.
          break
        case READY_TO_ATTACK: {
          const tur = this.getWhichTurretForCurWeapon()
          if (tur !== TURRET_INVALID) {
            if (this.doTurretsHaveToCenterBeforePacking()) {
              // Turrets need to center before we can undeploy.
              this.setMyState(ALIGNING_TURRETS)
              break
            }
          }
          // Start undeploying.
          this.setMyState(UNDEPLOY)
          break
        }
        case DEPLOY:
          // Reverse the deploy at it's current frame!
          if (this.m_frameToWaitForDeploy !== 0) this.setMyState(UNDEPLOY, true)
          break
        case UNDEPLOY:
          break
        case ALIGNING_TURRETS: {
          const tur = this.getWhichTurretForCurWeapon()
          if (tur !== TURRET_INVALID) {
            // Turrets are centers, so now we can undeploy.
            if (this.isTurretInNaturalPosition(tur)) this.setMyState(UNDEPLOY)
          }
          break
        }
      }
    }

    switch (this.m_state) {
      case READY_TO_MOVE:
        if (isTryingToMove) self.setModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
        break

      case READY_TO_ATTACK:
        break

      case DEPLOY:
        if (data.m_manualDeployAnimations) {
          // The time to pack, although this unpacks: so in the original.
          const totalFrames = this.getPackTime()
          const framesLeft = (this.m_frameToWaitForDeploy - now) >>> 0
          const draw = self.getDrawable()
          if (draw) draw.setAnimationFrame((totalFrames - framesLeft) | 0)
        }
        this.getStateMachine()!.setTemporaryState(AI_BUSY, UPDATE_SLEEP_NONE)
        this.setLocomotorGoalNone()
        break
      case UNDEPLOY:
        if (data.m_manualDeployAnimations) {
          const framesLeft = (this.m_frameToWaitForDeploy - now) >>> 0
          const draw = self.getDrawable()
          if (draw) draw.setAnimationFrame(framesLeft | 0)
        }
        this.getStateMachine()!.setTemporaryState(AI_BUSY, UPDATE_SLEEP_NONE)
        this.setLocomotorGoalNone()
        break

      case ALIGNING_TURRETS:
        this.getStateMachine()!.setTemporaryState(AI_BUSY, UPDATE_SLEEP_NONE)
        this.setLocomotorGoalNone()
        break
    }

    super.update()
    // We can't sleep the deploy AI because any new commands need to be caught and sent
    // into busy state during the update.
    return UPDATE_SLEEP_NONE
  }

  setMyState(stateID: DeployStateTypes, reverseDeploy: boolean = false): void {
    this.m_state = stateID
    const self = this.getObject()!
    const now = G.TheGameLogic!.getFrame()
    const data = this.getDeployStyleAIUpdateModuleData()

    switch (stateID) {
      case DEPLOY: {
        // Tell our object to deploy (so it can continue the same attack later).
        self.clearAndSetModelConditionFlags(PACKING, UNPACKING)

        if (reverseDeploy) {
          // This is a zero to max animation.
          const totalFrames = this.getUnpackTime()
          const framesLeft = (this.m_frameToWaitForDeploy - now) >>> 0
          this.m_frameToWaitForDeploy = (now + totalFrames - framesLeft) >>> 0
          if (data.m_manualDeployAnimations) {
            const draw = self.getDrawable()
            if (draw) draw.setAnimationFrame((totalFrames - framesLeft) | 0)
          }
        } else {
          this.m_frameToWaitForDeploy = (this.getUnpackTime() + now) >>> 0
        }

        // Play deploy sound
        const thing = self.getTemplate()!
        const soundToPlayPtr = thing.getPerUnitSound('Deploy')
        if (soundToPlayPtr) {
          const soundToPlay = soundToPlayPtr.clone()
          soundToPlay.setObjectID(self.getID())
          G.TheAudio!.addAudioEvent(soundToPlay)
        }

        break
      }
      case UNDEPLOY: {
        // This status will tell the approach AI state to succeed automatically. This prevents
        // twitching on deploy. Make sure we clear it now so when it goes into that state, it'll
        // actually move.
        self.clearStatus(STATUS_DEPLOYED)

        // Tell our object to pack up (so it can continue the same move later).
        self.clearAndSetModelConditionFlags(UNPACKING_DEPLOYED, PACKING)

        if (reverseDeploy) {
          // This is a max to zero animation.
          const totalFrames = this.getUnpackTime()
          const framesLeft = (this.m_frameToWaitForDeploy - now) >>> 0
          this.m_frameToWaitForDeploy = (now + totalFrames - framesLeft) >>> 0
          if (data.m_manualDeployAnimations) {
            const draw = self.getDrawable()
            if (draw) draw.setAnimationFrame(framesLeft | 0)
          }
        } else {
          this.m_frameToWaitForDeploy = (this.getPackTime() + now) >>> 0
        }

        if (this.doTurretsFunctionOnlyWhenDeployed()) {
          const tur = this.getWhichTurretForCurWeapon()
          if (tur !== TURRET_INVALID) this.setTurretEnabled(tur, false)
        }

        // Play undeploy sound
        const thing = self.getTemplate()!
        const soundToPlayPtr = thing.getPerUnitSound('Undeploy')
        if (soundToPlayPtr) {
          const soundToPlay = soundToPlayPtr.clone()
          soundToPlay.setObjectID(self.getID())
          G.TheAudio!.addAudioEvent(soundToPlay)
        }

        break
      }
      case READY_TO_MOVE: {
        this.m_frameToWaitForDeploy = 0

        self.clearModelConditionFlags(PACKING)
        break
      }
      case READY_TO_ATTACK: {
        // This status will tell the approach AI state to succeed automatically. This prevents
        // twitching on deploy.
        self.setStatus(STATUS_DEPLOYED)

        this.m_frameToWaitForDeploy = 0

        self.clearAndSetModelConditionFlags(UNPACKING, DEPLOYED)

        if (this.doTurretsFunctionOnlyWhenDeployed()) {
          const tur = this.getWhichTurretForCurWeapon()
          if (tur !== TURRET_INVALID) this.setTurretEnabled(tur, true)
        }

        break
      }
      case ALIGNING_TURRETS: {
        this.m_frameToWaitForDeploy = 0
        const tur = this.getWhichTurretForCurWeapon()
        if (tur !== TURRET_INVALID) this.recenterTurret(tur)
        break
      }
    }
  }

  override crc(xfer: Xfer): void { super.crc(xfer) }

  /**
   * Version Info:
   * 1: Initial version
   * 2: Added support for attack move
   * 3: Added improved support for guard, and support for hunt AI
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 4
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    if (version.value >= 4) {
      xfer.xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)
      xfer.xferUnsignedInt(refTo(this, 'm_frameToWaitForDeploy'))
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // Good riddance!!!
      const obsoleteBool = ref(false)
      const obsoleteUnsignedInt = ref(0)
      const obsoleteObjectID = ref<ObjectID>(ObjectID.INVALID_ID)
      const obsoleteCoord3D = new Coord3D()
      const obsoleteAICommandParmsStorage = new AICommandParmsStorage()

      xfer.xferBool(obsoleteBool)
      xfer.xferUnsignedInt(obsoleteUnsignedInt)
      xfer.xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)

      if (version.value >= 2) {
        xfer.xferObjectID(obsoleteObjectID)
        xfer.xferObjectID(obsoleteObjectID)
        xfer.xferCoord3D(obsoleteCoord3D)
        xfer.xferBool(obsoleteBool)
        xfer.xferBool(obsoleteBool)
        xfer.xferBool(obsoleteBool)
      }
      if (version.value >= 3) {
        xfer.xferBool(obsoleteBool)
        xfer.xferBool(obsoleteBool)
      }

      obsoleteAICommandParmsStorage.doXfer(xfer)

      if (version.value < 2) obsoleteAICommandParmsStorage.doXfer(xfer)

      // Initialize unit to able to move.
      this.m_state = READY_TO_MOVE
    }
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
