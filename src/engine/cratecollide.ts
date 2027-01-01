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

// Translated to TypeScript and changed: CrateCollide.cpp and CrateCollide.h.

import {
  AudioEventRTS, CollideModule, CollideModuleData, type Coord3D, CrateCollide_SabotageVictimType, FXList, type FieldParse, G, INI, KindOfMaskType, KindOfType, ModuleData,
  type MultiIniFieldParse, type Object, PlayerType, ScienceType, WorldAnimationOptions, type Xfer, ref, RTS, Pro, isUnfinished, ObjectStatusTypes,
} from './all.ts'

const dataFieldParse: readonly FieldParse<CrateCollideModuleData>[] = [
  ['RequiredKindOf', KindOfMaskType.parseFromINI, null, 'm_kindof'],
  ['ForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_kindofnot'],
  ['ForbidOwnerPlayer', INI.parseBool, null, 'm_isForbidOwnerPlayer'],
  ['BuildingPickup', INI.parseBool, null, 'm_isBuildingPickup'],
  ['HumanOnly', INI.parseBool, null, 'm_isHumanOnlyPickup'],
  ['PickupScience', INI.parseScience, null, 'm_pickupScience'],
  ['ExecuteFX', INI.parseFXList, null, 'm_executeFX'],
  ['ExecuteAnimation', INI.parseAsciiString, null, 'm_executionAnimationTemplate'],
  ['ExecuteAnimationTime', INI.parseReal, null, 'm_executeAnimationDisplayTimeInSeconds'],
  ['ExecuteAnimationZRise', INI.parseReal, null, 'm_executeAnimationZRisePerSecond'],
  ['ExecuteAnimationFades', INI.parseBool, null, 'm_executeAnimationFades'],
  [null, null, null, 0],
]

export class CrateCollideModuleData extends CollideModuleData {
  /** the kind(s) of units that can be collided with */
  m_kindof = new KindOfMaskType()
  /** the kind(s) of units that CANNOT be collided with */
  m_kindofnot = new KindOfMaskType()
  /** This crate cannot be picked up by the player of the dead thing that made it. */
  m_isForbidOwnerPlayer = false
  /** This crate can be picked up by a Building (bypassing AI requirement) */
  m_isBuildingPickup = false
  /** Can this crate only be picked up by a human player? (Mission thing) */
  m_isHumanOnlyPickup = false
  /** Can only be picked up by a unit whose player has this science */
  m_pickupScience: ScienceType = ScienceType.SCIENCE_INVALID
  /** FXList to play when activated */
  m_executeFX: FXList | null = null
  /** Anim2D to play at crate location */
  m_executionAnimationTemplate = ''
  m_executeAnimationDisplayTimeInSeconds = 0
  /** rise animation up while playing */
  m_executeAnimationZRisePerSecond = 0
  /** Read from the INI, but nobody asks for it. */
  m_executeAnimationFades = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export abstract class CrateCollide extends CollideModule {

  getCrateCollideModuleData(): CrateCollideModuleData { return this.getModuleData() as CrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, CrateCollideModuleData.buildFieldParse)
    return data
  }

  override wouldLikeToCollideWith(other: Object | null): boolean { return this.isValidToExecute(other) }

  override isRailroad(): boolean { return false }
  override isCarBombCrateCollide(): boolean { return false }
  override isHijackedVehicleCrateCollide(): boolean { return false }
  override isSabotageBuildingCrateCollide(): boolean { return false }

  /** This is the game logic execution function that all real CrateCollides will implement */
  abstract executeCrateBehavior(other: Object | null): boolean

  /** Note that when other is null it means "collide with ground" */
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    const modData = this.getCrateCollideModuleData()
    // If the crate can be picked up, perform the game logic and destroy the crate.
    if (this.isValidToExecute(other)) {
      if (this.executeCrateBehavior(other)) {
        if (modData.m_executeFX !== null) {
          // Note: We pass in other here, because the crate is owned by the neutral player, and
          // we want to do things that only the other person can see.
          FXList.doFXObj(modData.m_executeFX, other)
        }

        G.TheGameLogic!.destroyObject(this.getObject())
      }

      // play animation in the world at this spot if there is one
      if (G.TheAnim2DCollection && modData.m_executionAnimationTemplate !== '' && G.TheGameLogic!.getDrawIconUI()) {
        const animTemplate = G.TheAnim2DCollection.findTemplate(modData.m_executionAnimationTemplate)

        G.TheInGameUI!.addWorldAnimation(
          animTemplate,
          this.getObject()!.getPosition(),
          WorldAnimationOptions.WORLD_ANIM_FADE_ON_EXPIRE,
          modData.m_executeAnimationDisplayTimeInSeconds,
          modData.m_executeAnimationZRisePerSecond,
        )
      }
    }
  }

  /** This allows specific vetoes to certain types of crates and their data */
  isValidToExecute(other: Object | null): boolean {
    // The ground never picks up a crate
    if (other === null) return false

    // A closed fault: whoever touches it in the same frame gets it too.
    if (Pro.repairs && this.getObject()!.isDestroyed()) return false
    // A closed fault: a saboteur gets into what is being built or sold.
    if (Pro.repairs && this.isSabotageBuildingCrateCollide() && (isUnfinished(other) || other.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD))) return false

    // Nothing Neutral can pick up any type of crate
    if (other.isNeutralControlled()) return false

    const md = this.getCrateCollideModuleData()
    const validBuildingAttempt = md.m_isBuildingPickup && other.isKindOf(KindOfType.KINDOF_STRUCTURE)

    // Must be a "Unit" type thing. Real Game Object, not just Object
    if (other.getAIUpdateInterface() === null && !validBuildingAttempt) return false // Building exception flag for Drop Zone

    // must match our kindof flags (if any)
    if (!other.isKindOfMulti(md.m_kindof, md.m_kindofnot)) return false

    if (other.isEffectivelyDead()) return false

    // crates cannot be claimed while in the air, except by buildings
    if (this.getObject()!.isAboveTerrain() && !validBuildingAttempt) return false

    // Design has decreed this to not be picked up by the dead guy's team.
    if (md.m_isForbidOwnerPlayer && this.getObject()!.getControllingPlayer() === other.getControllingPlayer()) return false

    // Human only mission crate
    if (md.m_isHumanOnlyPickup && other.getControllingPlayer() && other.getControllingPlayer()!.getPlayerType() !== PlayerType.PLAYER_HUMAN) return false

    // Science required to pick this up
    if (md.m_pickupScience !== ScienceType.SCIENCE_INVALID && other.getControllingPlayer() && !other.getControllingPlayer()!.hasScience(md.m_pickupScience)) return false

    if (!RTS.GENERALS && other.isKindOf(KindOfType.KINDOF_PARACHUTE)) return false

    return true
  }

  doSabotageFeedbackFX(other: Object | null, type: CrateCollide_SabotageVictimType = CrateCollide_SabotageVictimType.SAB_VICTIM_GENERIC): void {
    if (!this.getObject()) return
    if (!other) return

    const soundToPlay = new AudioEventRTS()
    switch (type) {
      case CrateCollide_SabotageVictimType.SAB_VICTIM_FAKE_BUILDING:
        return // THIS NEEDS NO ADD'L FEEDBACK
      case CrateCollide_SabotageVictimType.SAB_VICTIM_COMMAND_CENTER:
      case CrateCollide_SabotageVictimType.SAB_VICTIM_SUPERWEAPON:
        soundToPlay.set(G.TheAudio!.getMiscAudio()!.m_sabotageResetTimerBuilding)
        break
      case CrateCollide_SabotageVictimType.SAB_VICTIM_DROP_ZONE:
      case CrateCollide_SabotageVictimType.SAB_VICTIM_SUPPLY_CENTER:
        soundToPlay.set(G.TheAudio!.getMiscAudio()!.m_moneyWithdrawSound)
        break
      case CrateCollide_SabotageVictimType.SAB_VICTIM_INTERNET_CENTER:
      case CrateCollide_SabotageVictimType.SAB_VICTIM_MILITARY_FACTORY:
      case CrateCollide_SabotageVictimType.SAB_VICTIM_POWER_PLANT:
      default:
        soundToPlay.set(G.TheAudio!.getMiscAudio()!.m_sabotageShutDownBuilding)
        break
    }

    soundToPlay.setPosition(other.getPosition())
    G.TheAudio!.addAudioEvent(soundToPlay)

    const draw = other.getDrawable()
    if (draw) draw.flashAsSelected()
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }
}
