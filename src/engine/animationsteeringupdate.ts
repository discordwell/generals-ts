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

// Translated to TypeScript and changed: AnimationSteeringUpdate.cpp and AnimationSteeringUpdate.h.

import {
  type FieldParse, G, INI, MAKE_MODELCONDITION_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, PhysicsTurningType, StaticNameKey, type Thing, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('AnimationSteeringUpdate')

const TURN_TO_CENTER = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_LEFT_TO_CENTER, ModelConditionFlagType.MODELCONDITION_RIGHT_TO_CENTER)

const dataFieldParse: readonly FieldParse<AnimationSteeringUpdateModuleData>[] = [
  ['MinTransitionTime', INI.parseDurationUnsignedInt, null, 'm_transitionFrames'],
  [null, null, null, 0],
]

export class AnimationSteeringUpdateModuleData extends UpdateModuleData {
  m_transitionFrames: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Uses animation states to handle steering. */
export class AnimationSteeringUpdate extends UpdateModule {
  m_currentTurnAnim: ModelConditionFlagType = ModelConditionFlagType.MODELCONDITION_INVALID
  m_nextTransitionFrame: number = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AnimationSteeringUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAnimationSteeringUpdateModuleData(): AnimationSteeringUpdateModuleData { return this.getModuleData() as AnimationSteeringUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AnimationSteeringUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AnimationSteeringUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const data = this.getAnimationSteeringUpdateModuleData()
    const physics = this.getObject()!.getPhysics()
    const draw = this.getObject()!.getDrawable()
    const now = G.TheGameLogic!.getFrame()

    if (physics && draw && now >= this.m_nextTransitionFrame) {
      const currentTurn = physics.getTurning()

      switch (this.m_currentTurnAnim) {
        case ModelConditionFlagType.MODELCONDITION_INVALID:
          // We're currently going straight. Check if we want to turn.
          if (currentTurn === PhysicsTurningType.TURN_NEGATIVE) {
            // Initiate a right turn
            draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_CENTER_TO_RIGHT)
            this.m_nextTransitionFrame = (now + data.m_transitionFrames) >>> 0
            this.m_currentTurnAnim = ModelConditionFlagType.MODELCONDITION_CENTER_TO_RIGHT
          } else if (currentTurn === PhysicsTurningType.TURN_POSITIVE) {
            // Initiate a left turn
            draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_CENTER_TO_LEFT)
            this.m_nextTransitionFrame = (now + data.m_transitionFrames) >>> 0
            this.m_currentTurnAnim = ModelConditionFlagType.MODELCONDITION_CENTER_TO_LEFT
          }
          break
        case ModelConditionFlagType.MODELCONDITION_CENTER_TO_RIGHT:
          // We're currently initiating a turn to the right. The only thing we can do go back to center or maintain the turn.
          if (currentTurn !== PhysicsTurningType.TURN_NEGATIVE) {
            // Recenter!
            draw.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_CENTER_TO_RIGHT, ModelConditionFlagType.MODELCONDITION_RIGHT_TO_CENTER)
            this.m_nextTransitionFrame = (now + data.m_transitionFrames) >>> 0
            this.m_currentTurnAnim = ModelConditionFlagType.MODELCONDITION_RIGHT_TO_CENTER
          }
          break
        case ModelConditionFlagType.MODELCONDITION_CENTER_TO_LEFT:
          // We're currently initiating a turn to the left. The only thing we can do go back to center or maintain the turn.
          if (currentTurn !== PhysicsTurningType.TURN_POSITIVE) {
            // Recenter!
            draw.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_CENTER_TO_LEFT, ModelConditionFlagType.MODELCONDITION_LEFT_TO_CENTER)
            this.m_nextTransitionFrame = (now + data.m_transitionFrames) >>> 0
            this.m_currentTurnAnim = ModelConditionFlagType.MODELCONDITION_LEFT_TO_CENTER
          }
          break
        case ModelConditionFlagType.MODELCONDITION_LEFT_TO_CENTER:
        case ModelConditionFlagType.MODELCONDITION_RIGHT_TO_CENTER:
          if (currentTurn === PhysicsTurningType.TURN_NONE) {
            // Finish the turn
            draw.clearModelConditionFlags(TURN_TO_CENTER)
            this.m_nextTransitionFrame = now
            this.m_currentTurnAnim = ModelConditionFlagType.MODELCONDITION_INVALID
          }
          break
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: the initial version. The two fields are not saved. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
