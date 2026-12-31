/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**	Copyright 2025 TheSuperHackers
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

// Written anew after what the constructors, onEnter and setStatus of these modules do, and after TheSuperHackers' ParticleUplinkCannonUpdate::loadPostProcess.
//
// A saved game knows that a wood burns and that a helicopter falls, but not that this is heard: each of these sounds begins with the event, and the game that is loaded stands behind it.

import {
  AIInternalMoveToState, type AudioEventRTS, AudioHandleSpecialValues, BattlePlanStatus, BattlePlanUpdate, DozerAIUpdate, DozerBuildSubTask, DozerTask, FlammabilityStatusType, FlammableUpdate, HackInternetAIUpdate, HelicopterSlowDeathBehavior,
  JetSlowDeathBehavior, MissileLauncherBuildingUpdate, MissileLauncherBuildingUpdate_DoorStateType, type Object, PACKING, PUCStatus, ParticleUplinkCannonUpdate, SpecialAbilityUpdate, TransitionStatus, UNPACKING,
  WorkerAIUpdate,
} from './all.ts'
import { G } from './globals.ts'

const { STATUS_CHARGING, STATUS_PREPARING, STATUS_ALMOST_READY, STATUS_READY_TO_FIRE, STATUS_PREFIRE, STATUS_FIRING, STATUS_POSTFIRE } = PUCStatus

/** Begins again what was to be heard for as long as something lasts. Nothing of it reaches the logic. */
export function startSoundsAfterLoad(): void {
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) startSoundsOf(object)
}

function startSoundsOf(object: Object): void {
  const play = (sound: AudioEventRTS, from?: AudioEventRTS): void => {
    if (from) sound.set(from)
    if (sound.getEventName() === '') return
    sound.setObjectID(object.getID())
    sound.setPlayingHandle(G.TheAudio!.addAudioEvent(sound))
  }
  for (const module of object.getBehaviorModules()) {
    if (module instanceof FlammableUpdate) {
      if (module.m_status === FlammabilityStatusType.FS_AFLAME) module.startBurningSound()
    } else if (module instanceof HelicopterSlowDeathBehavior) {
      if (module.isSlowDeathActivated() && module.m_hitGroundFrame === 0) play(module.m_deathSound, module.getHelicopterSlowDeathBehaviorModuleData().m_deathSound)
    } else if (module instanceof JetSlowDeathBehavior) {
      if (module.isSlowDeathActivated() && module.m_timerOnGroundFrame === 0) play(module.m_deathLoopSound, module.getJetSlowDeathBehaviorModuleData().m_deathLoopSound)
    } else if (module instanceof MissileLauncherBuildingUpdate) {
      if (module.m_doorState === MissileLauncherBuildingUpdate_DoorStateType.DOOR_OPEN) play(module.m_openIdleAudio)
    } else if (module instanceof BattlePlanUpdate) {
      if (module.m_status === TransitionStatus.TRANSITIONSTATUS_ACTIVE && module.m_currentPlan === BattlePlanStatus.PLANSTATUS_SEARCHANDDESTROY) play(module.m_searchAndDestroyIdle)
    } else if (module instanceof SpecialAbilityUpdate) {
      if (module.m_active && !module.isPreparationComplete()) play(module.m_prepSoundLoop, module.getSpecialAbilityUpdateModuleData().m_prepSoundLoop)
    } else if (module instanceof ParticleUplinkCannonUpdate) {
      const { m_status: status } = module
      if (status === STATUS_CHARGING || status === STATUS_PREPARING || status === STATUS_ALMOST_READY) play(module.m_powerupSound)
      if (status === STATUS_PREPARING || status === STATUS_ALMOST_READY || status === STATUS_READY_TO_FIRE || status === STATUS_PREFIRE) play(module.m_unpackToReadySound)
      if (status === STATUS_FIRING || status === STATUS_POSTFIRE) {
        play(module.m_firingToIdleSound)
        if (module.m_orbitToTargetBeamID !== 0 && module.m_annihilationSound.getEventName() !== '') {
          module.m_annihilationSound.setDrawableID(module.m_orbitToTargetBeamID)
          module.m_annihilationSound.setPlayingHandle(G.TheAudio!.addAudioEvent(module.m_annihilationSound))
        }
      }
    } else if (module instanceof DozerAIUpdate || module instanceof WorkerAIUpdate) {
      const site = module.getCurrentTask() === DozerTask.DOZER_TASK_BUILD && module.getBuildSubTask() === DozerBuildSubTask.DOZER_DO_BUILD_AT_DOCK ? G.TheGameLogic!.findObjectByID(module.getTaskTarget(DozerTask.DOZER_TASK_BUILD)) : null
      if (site) module.startBuildingSound(site.getTemplate()!.getPerUnitSound('UnderConstruction'), site.getID())
    } else if (module instanceof HackInternetAIUpdate) {
      const state = module.getStateMachine()!.getCurrentStateID()
      if (state === UNPACKING || state === PACKING) play(object.getTemplate()!.getPerUnitSound(state === UNPACKING ? 'UnitUnpack' : 'UnitPack').clone())
    }
  }
  // Most states that move have begun it by themselves in loadPostProcess, and a second one would never end. Who has a sound for setting out has it behind him.
  const state = object.getAI()?.getStateMachine()?.m_currentState
  const template = object.getTemplate()!
  if (state instanceof AIInternalMoveToState && state.m_ambientPlayingHandle === AudioHandleSpecialValues.AHSV_Error && template.getSoundMoveStart()!.getEventName() === '' && template.getSoundMoveStartDamaged()!.getEventName() === '') state.startMoveSound()
}
