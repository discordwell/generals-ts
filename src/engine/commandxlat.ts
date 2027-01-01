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

// Translated to TypeScript and changed: CommandXlat.h and CommandXlat.cpp, and the constructor of PickAndPlayInfo in GUICommandTranslator.cpp.
//
// Left out: the buddy list of GameSpy, which MSG_META_DIPLOMACY opens in the shell: nobody is ever signed in there.

import {
  AbleToAttackType, type AudioEventRTS, COMMAND_OPTION_NEED_OBJECT_TARGET, CanAttackResult, CellShroudStatus, type CommandButton, CommandOption, CommandSourceType,
  CommandTranslator_CommandEvaluateType, Coord3D, DamageType, type Drawable, G, GUICommandType, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type,
  GuardMode, ICoord2D, INVALID_ANGLE, InGameChatType, InGameUI_ActionType, InGameUI_SelectionRules, KindOfMaskType, KindOfType, LocomotorSurfaceType, MAX_COMMANDS_PER_SET, NAMEKEY, type Object,
  ObjectID, ObjectStatusTypes, RecorderModeType, Relationship, SetInGameChatType, SpecialPowerType, ToggleControlBar, ToggleDiplomacy, ToggleInGameChat, ToggleQuitMenu, WeaponSlotType, answerRallyPoint,
  getPickTypesForContext, RTS, Comfort, type ThingTemplate, isAmongOthers,
} from './all.ts'

const { DO_COMMAND, DO_HINT, EVALUATE_ONLY } = CommandTranslator_CommandEvaluateType
const { ATTACKRESULT_NOT_POSSIBLE, ATTACKRESULT_INVALID_SHOT, ATTACKRESULT_POSSIBLE_AFTER_MOVING, ATTACKRESULT_POSSIBLE } = CanAttackResult
const { SELECTION_ANY, SELECTION_ALL } = InGameUI_SelectionRules

const DROPPED_MAX_PARTICLE_COUNT = 1000

const appendMessage = (type: GameMessage_Type): GameMessage => G.TheMessageStream!.appendMessage_GameMessage_Type(type)

function canSelectionSalvage(targetObj: Object | null): boolean {
  if (!targetObj) return false

  if (!targetObj.isSalvageCrate()) return false

  for (const draw of G.TheInGameUI!.getAllSelectedDrawables()) {
    if (!draw) continue

    const obj = draw.getObject()
    if (!obj) continue

    if (obj.isKindOf(KindOfType.KINDOF_SALVAGER)) return true
  }

  return false
}

function canObjectForceAttack(obj: Object, victim: Object | null, pos: Coord3D | null): CanAttackResult {
  let result: CanAttackResult = obj.isAbleToAttack() ? ATTACKRESULT_POSSIBLE : ATTACKRESULT_NOT_POSSIBLE
  if (result === ATTACKRESULT_NOT_POSSIBLE) return ATTACKRESULT_NOT_POSSIBLE

  if (victim) {
    result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET_FORCED, victim, CommandSourceType.CMD_FROM_PLAYER)

    //Special case -- objects with spawn weapons have to do different checks. Stinger site with stinger soldiers is
    //the catalyst example.
    if (obj.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      if (result !== ATTACKRESULT_POSSIBLE && result !== ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
        const spawnInterface = obj.getSpawnBehaviorInterface()
        if (spawnInterface) {
          //We found the spawn interface, now get the closest slave to the target.
          const slave = spawnInterface.getClosestSlave(victim.getPosition())
          if (slave) result = slave.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET_FORCED, victim, CommandSourceType.CMD_FROM_PLAYER)
        }
      } // oh dear me. The wierd case of a garrisoncontainer being a KINDOF_SPAWNS_ARE_THE_WEAPONS...
      else {
        const contain = obj.getContain()
        if (contain) {
          const rider = contain.getClosestRider(victim.getPosition())
          if (rider) {
            result = rider.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET_FORCED, victim, CommandSourceType.CMD_FROM_PLAYER)
            if (result !== ATTACKRESULT_NOT_POSSIBLE) return result
          }
        }
      }
    }

    return result
  } else {
    //Almost every combat unit can force attack a position. The exceptions include stationary units
    //that try to force attack in a location beyond their reach (range, LOS, etc).
    if (pos) {
      let testObj = obj

      if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE) || obj.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
        const spawnInterface = obj.getSpawnBehaviorInterface()
        if (spawnInterface) {
          //We found the spawn interface, now get the closest slave to the target.
          const slave = spawnInterface.getClosestSlave(pos)
          if (slave && !RTS.GENERALS) testObj = slave
        } else if (!RTS.GENERALS) {
          result = obj.getAbleToUseWeaponAgainstTarget(AbleToAttackType.ATTACK_NEW_TARGET, null, pos, CommandSourceType.CMD_FROM_PLAYER)
          // oh dear me. The wierd case of a garrisoncontainer being a KINDOF_SPAWNS_ARE_THE_WEAPONS...
          if (result !== ATTACKRESULT_POSSIBLE) {
            const contain = obj.getContain()
            if (contain) {
              const rider = contain.getClosestRider(pos)
              if (rider) testObj = rider
            }
          }
        }
      }
      //Now evaluate the testObj again to see if it is capable of force attacking the pos.
      result = testObj.getAbleToUseWeaponAgainstTarget(AbleToAttackType.ATTACK_NEW_TARGET, null, pos, CommandSourceType.CMD_FROM_PLAYER)
      return result
    }
  }
  return ATTACKRESULT_NOT_POSSIBLE
}

/** The original asks only the first one with an object, so a dozer kept a whole army from shooting. */
function canAnyForceAttack(allSelected: readonly Drawable[], victim: Object | null, pos: Coord3D | null): CanAttackResult {
  let bestResult: CanAttackResult = ATTACKRESULT_NOT_POSSIBLE
  for (const draw of allSelected) {
    if (!draw) continue

    const obj = draw.getObject()
    if (!obj) continue

    const result = canObjectForceAttack(obj, victim, pos)
    if (result > bestResult) bestResult = result
    if (bestResult === ATTACKRESULT_POSSIBLE) break
  }

  return bestResult
}

export class PickAndPlayInfo {
  /** Are we attacking an airborned target? */
  m_air: boolean = false
  /** Do we have an override draw target? */
  m_drawTarget: Drawable | null = null
  /** Are we forcing a specific weapon slot? null if unspecified. */
  m_weaponSlot: WeaponSlotType | null = null
  /** Which special power are use using? SPECIAL_INVALID if unspecified. */
  m_specialPowerType: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID
}

/** Most who can shoot at aircraft have no words of their own for it, and in the C++ they say nothing. */
function attackVoiceOf(template: ThingTemplate, isAir: boolean): AudioEventRTS | null {
  const voice = isAir ? template.getVoiceAttackAir() : template.getVoiceAttack()
  return isAir && Comfort.m_repairSounds && !G.TheAudio!.isValidAudioEvent(voice) ? template.getVoiceAttack() : voice
}

export function pickAndPlayUnitVoiceResponse(list: readonly Drawable[] | null, msgType: GameMessage_Type, info: PickAndPlayInfo | null = null): void {
  if (!list) return

  const TheAudio = G.TheAudio!
  let soundToPlayPtr: AudioEventRTS | null = null

  let objectWithSound: Object | null = null
  let skip = false

  let target: Object | null = null
  if (info && info.m_drawTarget) target = info.m_drawTarget.getObject()

  //Now, loop through all the drawables (even if you find a match on the first.
  //The innards are responsible for "upgrading" a sound that is played based on
  //priorities. For example, the voice move or voice crush. Voice move gets set
  //when we have a null event -- but if any of the units can crush the specified
  //target, then it changes to VoiceCrush.
  for (const it of list) {
    const obj = it.getObject()!

    if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) continue

    // Use the object instead of the drawable to get the thing template from. This way, we get the
    // sounds even if the thing is disguised as something else. (Ala bomb truck.)
    const templ = obj.getTemplate()
    if (!templ) return

    // Few have words of their own for the ground. The C++ means to take those for an attack then, and falls into the switching of weapons, which says nothing.
    const isPlainAttack = Comfort.m_repairSounds && msgType === GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND && !TheAudio.isValidAudioEvent(templ.getPerUnitSound('VoiceBombard'))
    switch (isPlainAttack ? GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT : msgType) {
      case GameMessage_Type.MSG_DOCK:
        soundToPlayPtr = templ.getPerUnitSound('VoiceSupply')
        objectWithSound = obj
        skip = true
        break
      case GameMessage_Type.MSG_SELECT_TEAM0:
      case GameMessage_Type.MSG_SELECT_TEAM1:
      case GameMessage_Type.MSG_SELECT_TEAM2:
      case GameMessage_Type.MSG_SELECT_TEAM3:
      case GameMessage_Type.MSG_SELECT_TEAM4:
      case GameMessage_Type.MSG_SELECT_TEAM5:
      case GameMessage_Type.MSG_SELECT_TEAM6:
      case GameMessage_Type.MSG_SELECT_TEAM7:
      case GameMessage_Type.MSG_SELECT_TEAM8:
      case GameMessage_Type.MSG_SELECT_TEAM9:
      case GameMessage_Type.MSG_CREATE_SELECTED_GROUP:
        soundToPlayPtr = templ.getVoiceSelect()
        objectWithSound = obj
        skip = true
        break
      case GameMessage_Type.MSG_EVACUATE:
        soundToPlayPtr = templ.getPerUnitSound('VoiceUnload')
        objectWithSound = obj
        skip = true
        break
      case GameMessage_Type.MSG_DO_REPAIR:
        soundToPlayPtr = templ.getPerUnitSound('VoiceRepair')
        objectWithSound = obj
        skip = true
        break
      case GameMessage_Type.MSG_COMBATDROP_AT_LOCATION:
      case GameMessage_Type.MSG_COMBATDROP_AT_OBJECT:
        soundToPlayPtr = templ.getPerUnitSound('VoiceCombatDrop')
        objectWithSound = obj
        skip = true
        break
      case GameMessage_Type.MSG_ENTER:
        if (target && target.isKindOf(KindOfType.KINDOF_HEAL_PAD)) soundToPlayPtr = templ.getPerUnitSound('VoiceGetHealed')
        else if (target && target.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          //Saboteurs
          if (!RTS.GENERALS && obj.getRelationship(target) === Relationship.ENEMIES) soundToPlayPtr = templ.getPerUnitSound('VoiceEnterHostile')
          else soundToPlayPtr = templ.getPerUnitSound('VoiceGarrison')
        }
        // order matters: we want to know if I consider it to be an ally, not vice versa
        else if (target && obj.getRelationship(target) !== Relationship.ALLIES) soundToPlayPtr = templ.getPerUnitSound('VoiceEnterHostile')
        else soundToPlayPtr = templ.getPerUnitSound('VoiceEnter')
        objectWithSound = obj
        skip = true
        break

      case GameMessage_Type.MSG_DO_MOVETO:
      case GameMessage_Type.MSG_DO_ATTACKMOVETO:
      case GameMessage_Type.MSG_GET_REPAIRED:
      case GameMessage_Type.MSG_GET_HEALED:
      case GameMessage_Type.MSG_DO_SALVAGE: {
        const ai = obj.getAI()
        if (ai) {
          //This flag determines if the object has started moving yet... if not
          //it's a good initial check.
          const isEffectivelyMoving = ai.isMoving() || ai.isWaitingForPath()

          if (G.TheInGameUI!.isInWaypointMode()) {
            //Don't want to play the sound unless he's not moving!
            if (isEffectivelyMoving) continue
          }

          //Default to voice move (it'll be selected if we can't find a crush case as we iterate
          //through the rest of the drawables)
          if (!soundToPlayPtr) {
            soundToPlayPtr = templ.getVoiceMove()
            objectWithSound = obj
          }
          if (G.TheInGameUI!.isInForceMoveToMode() && target) {
            if (obj.canCrushOrSquish(target)) {
              //Change it to voice crush because we are intentionally trying to crush this!
              soundToPlayPtr = templ.getPerUnitSound('VoiceCrush')
              objectWithSound = obj
              skip = true
            }
          }
          if (msgType === GameMessage_Type.MSG_DO_SALVAGE) {
            const tempSound = templ.getPerUnitSound('VoiceSalvage')
            if (TheAudio.isValidAudioEvent(tempSound)) {
              soundToPlayPtr = tempSound
              objectWithSound = obj
              skip = true
            }
          }
          // Special case for GLA worker to use a different set of move voices when he has received the worker shoes upgrade
          const player = obj.getControllingPlayer()
          const workerShoeTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_GLAWorkerShoes')
          if (player && workerShoeTemplate && player.hasUpgradeComplete(workerShoeTemplate)) {
            // Only Workers fit all 3
            if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && obj.isKindOf(KindOfType.KINDOF_DOZER) && obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
              soundToPlayPtr = templ.getPerUnitSound('VoiceMoveUpgraded')
              objectWithSound = obj
              skip = true
            }
          }
        }
        break
      }

      case GameMessage_Type.MSG_RESUME_CONSTRUCTION:
      case GameMessage_Type.MSG_DOZER_CONSTRUCT:
      case GameMessage_Type.MSG_DOZER_CONSTRUCT_LINE: {
        soundToPlayPtr = templ.getPerUnitSound('VoiceBuildResponse')
        objectWithSound = obj
        skip = true

        break
      }

      case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND: {
        soundToPlayPtr = templ.getPerUnitSound('VoiceBombard')
        objectWithSound = obj
        skip = true

        if (TheAudio.isValidAudioEvent(soundToPlayPtr)) break
        // clear out the sound to play, and drop into the attack object logic.
        // It drops into the switching of weapons, though: such a unit says nothing.
        else soundToPlayPtr = null
      }

      case GameMessage_Type.MSG_SWITCH_WEAPONS: {
        if (info && info.m_weaponSlot !== null) {
          switch (info.m_weaponSlot) {
            case WeaponSlotType.PRIMARY_WEAPON:
              soundToPlayPtr = templ.getPerUnitSound('VoicePrimaryWeaponMode')
              break
            case WeaponSlotType.SECONDARY_WEAPON:
              soundToPlayPtr = templ.getPerUnitSound('VoiceSecondaryWeaponMode')
              break
            case WeaponSlotType.TERTIARY_WEAPON:
              soundToPlayPtr = templ.getPerUnitSound('VoiceTertiaryWeaponMode')
              break
          }
          objectWithSound = obj
          skip = true
        }
        break
      }

      case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT:
      case GameMessage_Type.MSG_DO_ATTACK_OBJECT:
      case GameMessage_Type.MSG_DO_WEAPON_AT_OBJECT: {
        if (!soundToPlayPtr) {
          //Low priority sounds -- only do this if uninitialized.
          soundToPlayPtr = attackVoiceOf(templ, info?.m_air ?? false)

          objectWithSound = obj
        }

        //Look for a specialty weapon fired via command button!
        let specialtyWeapon = false
        if (msgType === GameMessage_Type.MSG_DO_WEAPON_AT_OBJECT) specialtyWeapon = true

        let weapon = obj.getCurrentWeapon()
        if (info && info.m_weaponSlot !== null) weapon = obj.getWeaponInWeaponSlot(info.m_weaponSlot)
        if (weapon) {
          switch (weapon.getDamageType()) {
            case DamageType.DAMAGE_SURRENDER:
              //We are attempting to take over a building with rangers and flashbangs!
              if (target && target.isKindOf(KindOfType.KINDOF_STRUCTURE)) soundToPlayPtr = templ.getPerUnitSound('VoiceClearBuilding')
              //Special for subdue attacks.
              else soundToPlayPtr = templ.getPerUnitSound('VoiceSubdue')
              objectWithSound = obj
              skip = true
              break
            case DamageType.DAMAGE_DISARM:
              //Special for mine clearing attacks.
              soundToPlayPtr = templ.getPerUnitSound('VoiceDisarm')
              objectWithSound = obj
              skip = true
              break
            case DamageType.DAMAGE_KILLPILOT:
              if (specialtyWeapon) {
                //Special for sniping vehicle pilots.
                soundToPlayPtr = templ.getPerUnitSound('VoiceSnipePilot')
                objectWithSound = obj
                skip = true
              }
              break
            case DamageType.DAMAGE_MELEE:
              if (specialtyWeapon) {
                //Special for stabbing
                soundToPlayPtr = templ.getPerUnitSound('VoiceMelee')
                objectWithSound = obj
                skip = true
              }
              break
          }
        }
        break
      }

      case GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION: {
        if (!soundToPlayPtr) {
          //Low priority sounds -- only do this if uninitialized.
          soundToPlayPtr = attackVoiceOf(templ, info?.m_air ?? false)
          objectWithSound = obj
        }

        //Check for possibility of a higher priority sound!
        let weapon = obj.getCurrentWeapon()
        if (info && info.m_weaponSlot !== null) weapon = obj.getWeaponInWeaponSlot(info.m_weaponSlot)
        if (weapon) {
          switch (weapon.getDamageType()) {
            case DamageType.DAMAGE_SURRENDER:
              break
            case DamageType.DAMAGE_DISARM:
              //Special for mine clearing attacks.
              soundToPlayPtr = templ.getPerUnitSound('VoiceDisarm')
              objectWithSound = obj
              break
            //these are specific to the guicommand based ground attacks, the toxin sprinkler and the firestorm wall thing
            //hence the additional check for it being a non-primary weapon
            case DamageType.DAMAGE_FLAME:
              if (weapon.getWeaponSlot() !== WeaponSlotType.PRIMARY_WEAPON) {
                soundToPlayPtr = templ.getPerUnitSound('VoiceFlameLocation')
                objectWithSound = obj
              }
              break
            case DamageType.DAMAGE_POISON:
              if (weapon.getWeaponSlot() !== WeaponSlotType.PRIMARY_WEAPON) {
                soundToPlayPtr = templ.getPerUnitSound('VoicePoisonLocation')
                objectWithSound = obj
              }
              break
            default:
              if (weapon.getName() === 'ComancheRocketPodWeapon') {
                //Special case for comanche rocket pods.
                soundToPlayPtr = templ.getPerUnitSound('VoiceFireRocketPods')
                objectWithSound = obj
                skip = true
              }
          }
        }
        break
      }
      case GameMessage_Type.MSG_DO_GUARD_POSITION:
      case GameMessage_Type.MSG_DO_GUARD_OBJECT:
        soundToPlayPtr = templ.getVoiceGuard()
        objectWithSound = obj
        skip = true
        break

      case GameMessage_Type.MSG_DO_SPECIAL_POWER:
      case GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION:
      case GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_OBJECT: {
        if (info && info.m_specialPowerType !== SpecialPowerType.SPECIAL_INVALID) {
          const spmInterface = obj.findSpecialPowerModuleInterface(info.m_specialPowerType)
          if (spmInterface) {
            objectWithSound = obj
            soundToPlayPtr = spmInterface.getInitiateSound()
            skip = true
          }
        }
        break
      }

      case GameMessage_Type.MSG_INTERNET_HACK:
        objectWithSound = obj
        soundToPlayPtr = templ.getPerUnitSound('VoiceHackInternet')
        skip = true
        break
    }
    //The unit sound doesn't have any sort of priority or special case, so simply play the first one that comes along.
    if (skip) break
  } //next drawable in list

  if (!soundToPlayPtr) return

  const soundToPlay = soundToPlayPtr.clone()

  // to prevent voice stepping.
  if (objectWithSound) {
    soundToPlay.setObjectID(objectWithSound.getID())
    TheAudio.addAudioEvent(soundToPlay)

    // This seems really hacky, and MarkL admits that it is. However, we do this so that we
    // can "randomly" pick a different sound the next time, if we have 3 or more sounds. - jkmcd
    soundToPlayPtr.setPlayingAudioIndex(soundToPlay.getPlayingAudioIndex())

    if (objectWithSound.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB)) {
      //Additional sounds for terrorists in cars.
      switch (msgType) {
        case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND:
        case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT:
        case GameMessage_Type.MSG_DO_ATTACK_OBJECT:
          soundToPlay.set(TheAudio.getMiscAudio()!.m_terroristInCarAttackVoice)
          soundToPlay.setObjectID(objectWithSound.getID())
          TheAudio.addAudioEvent(soundToPlay)
          break

        case GameMessage_Type.MSG_DO_MOVETO:
        case GameMessage_Type.MSG_DO_ATTACKMOVETO:
        case GameMessage_Type.MSG_GET_REPAIRED:
        case GameMessage_Type.MSG_GET_HEALED:
        case GameMessage_Type.MSG_DO_SALVAGE:
          soundToPlay.set(TheAudio.getMiscAudio()!.m_terroristInCarMoveVoice)
          soundToPlay.setObjectID(objectWithSound.getID())
          TheAudio.addAudioEvent(soundToPlay)
          break

        case GameMessage_Type.MSG_SELECT_TEAM0:
        case GameMessage_Type.MSG_SELECT_TEAM1:
        case GameMessage_Type.MSG_SELECT_TEAM2:
        case GameMessage_Type.MSG_SELECT_TEAM3:
        case GameMessage_Type.MSG_SELECT_TEAM4:
        case GameMessage_Type.MSG_SELECT_TEAM5:
        case GameMessage_Type.MSG_SELECT_TEAM6:
        case GameMessage_Type.MSG_SELECT_TEAM7:
        case GameMessage_Type.MSG_SELECT_TEAM8:
        case GameMessage_Type.MSG_SELECT_TEAM9:
        case GameMessage_Type.MSG_CREATE_SELECTED_GROUP:
          soundToPlay.set(TheAudio.getMiscAudio()!.m_terroristInCarSelectVoice)
          soundToPlay.setObjectID(objectWithSound.getID())
          TheAudio.addAudioEvent(soundToPlay)
          break
      }
    }
  }
}

/** The voices of all that is selected. */
const voiceOfSelected = (msgType: GameMessage_Type, info: PickAndPlayInfo | null = null): void => pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedDrawables(), msgType, info)

/** Find a suitable command center to view. */
class CommandCenterLocator {
  atLeastOne = false
  isCommandCenter = false
  val = -1
  loc = new Coord3D()
}

function findCommandCenterOrMostExpensiveBuilding(obj: Object, ccl: CommandCenterLocator): void {
  if (!obj) return

  // here's the deal. We want to get the first Command Center in the list.
  // Barring that, we want the most expensive structure we currently own.
  if (obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
    ccl.isCommandCenter = true
    ccl.loc.set(obj.getPosition())
  } else if (!ccl.isCommandCenter) {
    if (!obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) return

    const costToBuild = obj.getTemplate()!.calcCostToBuild(obj.getControllingPlayer())
    if (costToBuild > ccl.val) {
      ccl.val = costToBuild
      ccl.loc.set(obj.getPosition())
    }
  }

  ccl.atLeastOne = true
}

function viewCommandCenter(): void {
  const localPlayer = G.ThePlayerList!.getLocalPlayer()
  if (!localPlayer) return

  const ccl = new CommandCenterLocator()
  localPlayer.iterateObjects(findCommandCenterOrMostExpensiveBuilding, ccl)

  if (ccl.atLeastOne) G.TheTacticalView!.lookAt(ccl.loc)
}

interface HeroHolder {
  hero: Object | null
}

function amIAHero(obj: Object, heroHolder: HeroHolder): void {
  if (!obj || heroHolder.hero !== null) return

  if (obj.isKindOf(KindOfType.KINDOF_HERO)) heroHolder.hero = obj
}

function iNeedAHero(): Object | null {
  const localPlayer = G.ThePlayerList!.getLocalPlayer()
  if (!localPlayer) return null

  const heroHolder: HeroHolder = { hero: null }

  localPlayer.iterateObjects(amIAHero, heroHolder)

  return heroHolder.hero
}

/** The order for a new group of this one alone, and its selection. */
function createSelectedGroup(draw: Drawable, object: Object): void {
  const teamMsg = appendMessage(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)

  //New group or add to group? Passed in value is true if we are creating a new group.
  teamMsg.appendBooleanArgument(true)

  teamMsg.appendObjectIDArgument(object.getID())

  G.TheInGameUI!.selectDrawable(draw)
}

/** What the four keys for the next and the previous unit or worker do with what they have found. */
function selectOnly(newDrawable: Drawable | null): void {
  //if there is another selectable unit, select it
  if (newDrawable !== null) {
    //deselect other units
    G.TheInGameUI!.deselectAllDrawables()

    createSelectedGroup(newDrawable, newDrawable.getObject()!)

    // center on the unit
    G.TheTacticalView!.lookAt(newDrawable.getPosition())
  }
}

/**
 * The first one before `selectedDrawable` that is wanted. The search goes on at the end of the list.
 * In the C++ it never ends when `selectedDrawable` is the last one in the list, not wanted itself, and nobody else is: there the key stops the game. Here the search ends after one round.
 */
export function findPrevDrawable(selectedDrawable: Drawable, isWanted: (object: Object) => boolean): Drawable | null {
  if (!selectedDrawable.getPrevDrawable() && !selectedDrawable.getNextDrawable()) return null
  let hack = false
  let rounds = 0
  // find the previous selectable drawable
  let temp = selectedDrawable.getPrevDrawable()
  for (; temp !== selectedDrawable; temp = temp!.getPrevDrawable()) {
    if (hack === true) {
      temp = temp!.getNextDrawable()
      hack = false
    }
    // if temp is null, set it to the last drawable and loop back to selected drawable
    if (temp === null) {
      if (rounds++ > 0) return null
      for (temp = selectedDrawable; temp.getNextDrawable() !== null; temp = temp.getNextDrawable()!) {}
      hack = true
    }
    // else search for a previous selectable drawable
    else {
      const tempObject = temp.getObject()
      if (tempObject && isWanted(tempObject)) return temp
    }
  }
  return null
}

/** The first one behind `selectedDrawable` that is wanted. The search goes on at the head of the list, where only the last one before `selectedDrawable` is asked at once. */
function findNextDrawable(selectedDrawable: Drawable, isWantedAtHead: (object: Object) => boolean, isWanted: (object: Object) => boolean): Drawable | null {
  let hack = false // takes care of when for loop skips firstdrawable
  // find the next selectable drawable
  let temp = selectedDrawable.getNextDrawable()
  for (; temp !== selectedDrawable; temp = temp!.getNextDrawable()) {
    if (hack === true) {
      temp = G.TheGameClient!.firstDrawable()
      hack = false
      if (temp === selectedDrawable) break
    }
    // if temp is null, set it to the first drawable and loop forward to selected drawable
    if (temp === null) {
      temp = G.TheGameClient!.firstDrawable()!
      hack = true
      const tempObject = temp.getObject()
      // must take case of this case here or else the loop will break without getting newDrawable
      if (tempObject && temp.getNextDrawable() === selectedDrawable && !temp.isSelected() && isWantedAtHead(tempObject)) return temp
    }
    // else search for a next selectable drawable
    else {
      const tempObject = temp.getObject()
      if (tempObject && !temp.isSelected() && isWanted(tempObject)) return temp
    }
  }
  return null
}

const isOwnUnit = (object: Object): boolean => object.isMobile() && object.isLocallyControlled() && !object.isContained()
const isOwnSelectableUnit = (object: Object): boolean => isOwnUnit(object) && !object.isKindOf(RTS.GENERALS ? KindOfType.KINDOF_DRONE : KindOfType.KINDOF_NO_SELECT)
const isOwnMobileWorker = (object: Object): boolean => isOwnUnit(object) && object.isKindOf(KindOfType.KINDOF_DOZER)
const isOwnWorker = (object: Object): boolean => object.isLocallyControlled() && !object.isContained() && object.isKindOf(KindOfType.KINDOF_DOZER)

function hintAtObject(msgType: GameMessage_Type, objectID: ObjectID): GameMessage_Type {
  appendMessage(msgType).appendObjectIDArgument(objectID)
  return msgType
}

function hintAtLocation(msgType: GameMessage_Type, pos: Coord3D): GameMessage_Type {
  appendMessage(msgType).appendLocationArgument(pos)
  return msgType
}

/** The five branches of evaluateContextCommand that send the selected ones to an object. */
function issueObjectCommand(command: GameMessage_Type, hint: GameMessage_Type, obj: Object, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
  if (type === DO_COMMAND || type === EVALUATE_ONLY) {
    // do the command
    if (type === DO_COMMAND) {
      appendMessage(command).appendObjectIDArgument(obj.getID())

      // only make sounds if we really did the command messages
      voiceOfSelected(command)
    }
    return command
  }
  // generate a hint message
  return hintAtObject(hint, obj.getID())
}

export class CommandTranslator extends GameMessageTranslator {
  /** is there a currently selected "team"? */
  m_teamExists: boolean = false
  // these are for determining if a drag occurred or it wasjust a sloppy click
  /** the location of a possible mouse drag start */
  m_mouseRightDragAnchor: ICoord2D = new ICoord2D()
  /** the location of a possible mouse drag end */
  m_mouseRightDragLift: ICoord2D = new ICoord2D()
  /** when the mouse down happened */
  m_mouseRightDown: number = 0
  /** when the mouse up happened */
  m_mouseRightUp: number = 0

  /** Create DO_MOVE_TO messages for each selected object, instructing it to move to the given location. */
  issueMoveToLocationCommand(pos: Coord3D, drawableInWay: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    const TheInGameUI = G.TheInGameUI!
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID
    const obj = drawableInWay ? drawableInWay.getObject() : null

    let isForceAttackable = false
    if (obj) isForceAttackable = obj.isKindOf(KindOfType.KINDOF_FORCEATTACKABLE)

    if (this.m_teamExists) {
      if (TheInGameUI.isInWaypointMode()) msgType = GameMessage_Type.MSG_ADD_WAYPOINT
      else if (TheInGameUI.isInAttackMoveToMode()) msgType = GameMessage_Type.MSG_DO_ATTACKMOVETO
      else if (TheInGameUI.isInForceMoveToMode()) msgType = GameMessage_Type.MSG_DO_FORCEMOVETO
      else if (TheInGameUI.isInForceAttackMode() && isForceAttackable) msgType = GameMessage_Type.MSG_DO_ATTACK_OBJECT
      else msgType = GameMessage_Type.MSG_DO_MOVETO
      if (commandType === DO_COMMAND) {
        const movemsg = appendMessage(msgType)
        if (msgType === GameMessage_Type.MSG_DO_ATTACK_OBJECT) movemsg.appendObjectIDArgument(obj!.getID())
        else movemsg.appendLocationArgument(pos)
      }
    }

    // only make sounds if we really did the command messages
    if (commandType === DO_COMMAND) {
      const info = new PickAndPlayInfo()
      info.m_drawTarget = drawableInWay
      voiceOfSelected(GameMessage_Type.MSG_DO_MOVETO, info)
    }

    if (G.TheStatsCollector) G.TheStatsCollector.incrementMoveCount()

    // return the actual msg type used
    return msgType
  }

  createAttackMessage(draw: Drawable, other: Drawable, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    // the drawable must have an object to be able to attack
    if (draw.getObject() === null) return msgType

    // the target must have an object to be attacked
    if (other.getObject() === null) return msgType

    // insert object attack command message into stream
    msgType = GameMessage_Type.MSG_DO_ATTACK_OBJECT

    // only make the message if we are really doing a command
    if (commandType === DO_COMMAND) {
      const attackmsg = appendMessage(msgType)

      attackmsg.appendObjectIDArgument(other.getObject()!.getID()) // must pass object IDs to logic
    }

    // return the message type created
    return msgType
  }

  /**
   * Create DO_ATTACK_GROUND_OBJECT messages for each selected object, instructing it to attack the given enemy.
   * Return TRUE if any attacks actually occurred.
   */
  issueAttackCommand(target: Drawable | null, commandType: CommandTranslator_CommandEvaluateType, command: GUICommandType = GUICommandType.GUI_COMMAND_NONE): GameMessage_Type {
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    if (target === null) return msgType

    // you cannot attack an enemy that has no object representation
    const targetObj = target.getObject()
    if (!targetObj) return msgType

    if (this.m_teamExists) {
      // insert team attack command message into stream
      switch (command) {
        case GUICommandType.GUI_COMMAND_NONE:
          msgType = GameMessage_Type.MSG_DO_ATTACK_OBJECT
          break
        default:
          return msgType
      }

      // only create the message if our command type is DO_COMMAND
      if (commandType === DO_COMMAND) {
        const attackMsg = appendMessage(msgType)

        attackMsg.appendObjectIDArgument(targetObj.getID()) // must pass target object ID to logic

        // if we have a stats collector, inrement the stats
        if (G.TheStatsCollector) G.TheStatsCollector.incrementAttackCount()
      }
    } else {
      // send single attack command for selected drawable
      const selected = G.TheInGameUI!.getAllSelectedDrawables()

      // loop through all the selected drawables
      for (const draw of selected) msgType = this.createAttackMessage(draw, target, commandType)
    }

    // only make sounds if the command was for real
    if (commandType === DO_COMMAND) {
      const info = new PickAndPlayInfo()
      info.m_air = targetObj.isUsingAirborneLocomotor()
      info.m_drawTarget = target
      voiceOfSelected(msgType, info)
    }

    // return the actual message type created
    return msgType
  }

  issueSpecialPowerCommand(
    command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null, ignoreSelObj: Object | null,
  ): GameMessage_Type {
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    if (!command || !command.getSpecialPowerTemplate()) return msgType
    const specialPowerTemplate = command.getSpecialPowerTemplate()!

    const TheInGameUI = G.TheInGameUI!
    const sourceDraw = ignoreSelObj ? ignoreSelObj.getDrawable() : TheInGameUI.getFirstSelectedDrawable()
    const specificSource = ignoreSelObj ? ignoreSelObj.getID() : ObjectID.INVALID_ID

    if (command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
      // OBJECT BASED SPECIAL
      if (!command.isValidObjectTarget_Drawable_Drawable(sourceDraw, target)) return msgType

      msgType = GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_OBJECT
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendIntegerArgument(specialPowerTemplate.getID())
        msg.appendObjectIDArgument(target!.getObject()!.getID())
        msg.appendIntegerArgument(command.getOptions())
        msg.appendObjectIDArgument(specificSource)
      }
    } else if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
      //LOCATION BASED SPECIAL
      msgType = GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendIntegerArgument(specialPowerTemplate.getID())
        msg.appendLocationArgument(pos!)
        if (!RTS.GENERALS) msg.appendRealArgument(INVALID_ANGLE) //We don't use the angle (unless we're using a construction special in PlaceEventTranslator).
        //Object in way.... some specials care, others don't
        const targetID = target && target.getObject() ? target.getObject()!.getID() : ObjectID.INVALID_ID
        msg.appendObjectIDArgument(targetID)
        msg.appendIntegerArgument(command.getOptions())
        msg.appendObjectIDArgument(specificSource)
      }
    } else {
      //NO TARGET SPECIAL
      msgType = GameMessage_Type.MSG_DO_SPECIAL_POWER
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendIntegerArgument(specialPowerTemplate.getID())
        msg.appendIntegerArgument(command.getOptions())
        msg.appendObjectIDArgument(specificSource)
      }
    }

    if (commandType === DO_COMMAND) {
      // say something. The end of all three branches.
      const info = new PickAndPlayInfo()
      info.m_drawTarget = target
      info.m_specialPowerType = specialPowerTemplate.getSpecialPowerType()
      voiceOfSelected(msgType, info)
    }

    if (command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT && commandType === DO_COMMAND) {
      const obj = sourceDraw!.getObject()!
      const spUpdate = obj.findSpecialPowerWithOverridableDestination()
      if (spUpdate) {
        //Deselect the drawables before posting the selection message.
        TheInGameUI.deselectAllDrawables()

        //Because we just launched a special power via shortcut, and the special power accepts input
        //from the player (particle uplink cannon, spectre gunship), simply select the object now.
        const teamMsg = appendMessage(GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
        // creating a new team so pass in true
        teamMsg.appendBooleanArgument(true)
        teamMsg.appendObjectIDArgument(obj.getID())

        TheInGameUI.selectDrawable(obj.getDrawable())
      }
    }

    return msgType
  }

  issueCombatDropCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type {
    if (!command) return GameMessage_Type.MSG_INVALID

    if (target !== null && command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
      // OBJECT BASED SPECIAL
      if (!command.isValidObjectTarget_Drawable_Drawable(G.TheInGameUI!.getFirstSelectedDrawable(), target)) return GameMessage_Type.MSG_INVALID

      const msgType = GameMessage_Type.MSG_COMBATDROP_AT_OBJECT
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        const targetID = target.getObject() ? target.getObject()!.getID() : ObjectID.INVALID_ID
        msg.appendObjectIDArgument(targetID)
        voiceOfSelected(msgType)
      }
      return msgType
    } else if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
      const msgType = GameMessage_Type.MSG_COMBATDROP_AT_LOCATION
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendLocationArgument(pos!)
        voiceOfSelected(msgType)
      }
      return msgType
    } else return GameMessage_Type.MSG_INVALID
  }

  issueFireWeaponCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type {
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    if (!command) return msgType

    if (command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
      //OBJECT BASED FIRE WEAPON
      if (!target || !target.getObject()) return msgType

      if (!command.isValidObjectTarget_Drawable_Drawable(G.TheInGameUI!.getFirstSelectedDrawable(), target)) return msgType

      if (command.getOptions() & CommandOption.ATTACK_OBJECTS_POSITION) {
        //Actually, you know what.... we want to attack the object's location instead.
        msgType = GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION
        if (commandType === DO_COMMAND) {
          const msg = appendMessage(msgType)
          msg.appendIntegerArgument(command.getWeaponSlot())
          msg.appendLocationArgument(pos!)
          msg.appendIntegerArgument(command.getMaxShotsToFire())
          //Object in way.... some location weapons care, others don't
          msg.appendObjectIDArgument(target.getObject()!.getID())
        }
      } else {
        msgType = GameMessage_Type.MSG_DO_WEAPON_AT_OBJECT
        if (commandType === DO_COMMAND) {
          const msg = appendMessage(msgType)
          msg.appendIntegerArgument(command.getWeaponSlot())
          msg.appendObjectIDArgument(target.getObject()!.getID())
          msg.appendIntegerArgument(command.getMaxShotsToFire())

          //play a unit specific sound?
          const info = new PickAndPlayInfo()
          info.m_weaponSlot = command.getWeaponSlot()
          voiceOfSelected(msgType, info)
        }
      }
    } else if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
      //LOCATION BASED FIRE WEAPON
      msgType = GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendIntegerArgument(command.getWeaponSlot())
        msg.appendLocationArgument(pos!)
        msg.appendIntegerArgument(command.getMaxShotsToFire())
        //Object in way.... some location weapons care, others don't
        const targetID = target && target.getObject() ? target.getObject()!.getID() : ObjectID.INVALID_ID
        msg.appendObjectIDArgument(targetID)
      }
    } else {
      //NO TARGET WEAPON
      msgType = GameMessage_Type.MSG_DO_WEAPON
      if (commandType === DO_COMMAND) {
        const msg = appendMessage(msgType)
        msg.appendIntegerArgument(command.getSpecialPowerTemplate()!.getID())
      }
    }

    return msgType
  }

  createEnterMessage(enter: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    const msgType = GameMessage_Type.MSG_ENTER

    // if we're just evaluating then get out of here without actually doing the action
    if (commandType === EVALUATE_ONLY) return msgType

    if (!enter || !enter.getObject()) return msgType

    if (this.m_teamExists) {
      const info = new PickAndPlayInfo()
      info.m_drawTarget = enter
      voiceOfSelected(msgType, info)

      const enterMsg = appendMessage(msgType)
      enterMsg.appendObjectIDArgument(ObjectID.INVALID_ID) // 0 means current "selection team" of this player
      enterMsg.appendObjectIDArgument(enter.getObject()!.getID())
    }

    // return the type of the message used
    return msgType
  }

  /**
   * evaluateForceAttack is used to determine whether or not we can force attack the
   * given target, and if we can, to issue the appropriate command.
   */
  evaluateForceAttack(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    let retVal: GameMessage_Type = GameMessage_Type.MSG_INVALID
    if (!draw && !pos) return retVal

    const allSelected = G.TheInGameUI!.getAllSelectedDrawables()

    if (draw) {
      const obj = draw.getObject()
      if (!obj) return retVal

      const result = canAnyForceAttack(allSelected, obj, pos)

      if (result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
        retVal = GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT

        if (type === DO_COMMAND) {
          pickAndPlayUnitVoiceResponse(allSelected, retVal)
          const newMsg = appendMessage(retVal)
          newMsg.appendObjectIDArgument(obj.getID())
        } else if (type === DO_HINT) {
          retVal = GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT_HINT
          // Don't need the message back, cause there is nothing to append to it.
          appendMessage(retVal)
        }
      } else if (result === ATTACKRESULT_INVALID_SHOT && type === DO_HINT) {
        retVal = GameMessage_Type.MSG_IMPOSSIBLE_ATTACK_HINT
        appendMessage(retVal)
      }
    } else if (pos) {
      const result = canAnyForceAttack(allSelected, null, pos)

      if (result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
        retVal = GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND

        if (type === DO_COMMAND) {
          pickAndPlayUnitVoiceResponse(allSelected, retVal)
          const newMsg = appendMessage(retVal)
          newMsg.appendLocationArgument(pos)
        } else if (type === DO_HINT) {
          retVal = GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND_HINT
          // Don't need the message back, cause there is nothing to append to it.
          appendMessage(retVal)
        }
      } else if (result === ATTACKRESULT_INVALID_SHOT && type === DO_HINT) {
        retVal = GameMessage_Type.MSG_IMPOSSIBLE_ATTACK_HINT
        appendMessage(retVal)
      }
    }

    return retVal
  }

  /** evaluateContextCommand looks four times through the buttons of the first selected one for a special power to use on what is under the mouse. */
  issueSpecialPowerOfSelected(wanted: readonly SpecialPowerType[], draw: Drawable, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    //PRELIMINARY CODE FOR HOOKING IN AUTO SPECIALS --- WILL BE REDONE!
    const source = G.TheInGameUI!.getFirstSelectedDrawable()!.getObject()!
    const set = G.TheControlBar!.findCommandSet(source.getCommandSetString())
    if (set) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // get command button
        const command = set.getCommandButton(i)
        if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER) {
          const spType = command.getSpecialPowerTemplate()!.getSpecialPowerType()
          if (wanted.includes(spType)) return this.issueSpecialPowerCommand(command, type, draw, pos, null)
        }
      }
    }
    return GameMessage_Type.MSG_INVALID
  }

  /** The branch of evaluateContextCommand for a button that waits for its target. */
  evaluateGUICommand(command: CommandButton, draw: Drawable | null, obj: Object | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    const TheInGameUI = G.TheInGameUI!
    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    if (obj && obj.isKindOf(KindOfType.KINDOF_SHRUBBERY) && !(command.getOptions() & CommandOption.ALLOW_SHRUBBERY_TARGET)) {
      //If our object is a shrubbery, and we don't allow targetting it... then null it out.
      //Nulling out the draw and obj pointer will force the remainder of this code to evaluate
      //a position interaction.
      draw = null
      obj = null
    }

    if (obj && obj.isKindOf(KindOfType.KINDOF_MINE) && !(command.getOptions() & CommandOption.ALLOW_MINE_TARGET)) {
      //If our object is a mine, and we don't allow targetting it... then null it out.
      draw = null
      obj = null
    }

    //Kris: September 27, 2002
    //Added relationship tests to make sure we're not attempting a context-command on a restricted relationship.
    //This case prevents rebels from using tranq darts on allies.
    if (obj && command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
      const relationship = G.ThePlayerList!.getLocalPlayer()!.getRelationship(obj.getTeam())
      switch (relationship) {
        case Relationship.ALLIES:
          if (!(command.getOptions() & CommandOption.NEED_TARGET_ALLY_OBJECT)) {
            draw = null
            obj = null
          }
          break
        case Relationship.ENEMIES:
          if (!(command.getOptions() & CommandOption.NEED_TARGET_ENEMY_OBJECT)) {
            draw = null
            obj = null
          }
          break
        case Relationship.NEUTRAL:
          if (!(command.getOptions() & CommandOption.NEED_TARGET_NEUTRAL_OBJECT)) {
            draw = null
            obj = null
          }
          break
      }
    }

    let currentlyValid = false
    const objectID = obj ? obj.getID() : ObjectID.INVALID_ID
    switch (command.getCommandType()) {
      //Kris: June 06, 2002
      //This is a GUI command button that triggers a mode. In any of these modes, only one specific action
      //can occur. If the mouse isn't over a valid target, then the conditions aren't met and the code will
      //cause an invalid version of the cursor to be shown -- and should the user click, the action won't take place.
      case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
        currentlyValid = TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_CONVERT_OBJECT_TO_CARBOMB, obj, SELECTION_ANY)
        break
      case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
        currentlyValid = TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_HIJACK_VEHICLE, obj, SELECTION_ANY)
        break
      case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
        currentlyValid = TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_SABOTAGE_BUILDING, obj, SELECTION_ANY)
        break
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT: {
        const unit = G.ThePlayerList!.getLocalPlayer()!.findMostReadyShortcutSpecialPowerOfType(command.getSpecialPowerTemplate()!.getSpecialPowerType())
        if (unit) currentlyValid = TheInGameUI.canSelectedObjectsDoSpecialPower(command, obj, pos, SELECTION_ANY, command.getOptions(), unit)
        else currentlyValid = false
        break
      }
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
        currentlyValid = TheInGameUI.canSelectedObjectsDoSpecialPower(command, obj, pos, SELECTION_ANY, command.getOptions(), null)
        break
      case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
        currentlyValid = TheInGameUI.canSelectedObjectsEffectivelyUseWeapon(command, obj, pos, SELECTION_ANY)
        break
      case GUICommandType.GUI_COMMAND_COMBATDROP:
        currentlyValid = !obj ? true : TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_COMBATDROP_INTO, obj, SELECTION_ANY)
        break
    }

    if (currentlyValid) {
      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        switch (command.getCommandType()) {
          case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
          case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
          case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
            msgType = this.createEnterMessage(draw, type)
            break
          case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT: {
            const unit = G.ThePlayerList!.getLocalPlayer()!.findMostReadyShortcutSpecialPowerOfType(command.getSpecialPowerTemplate()!.getSpecialPowerType())
            if (unit) msgType = this.issueSpecialPowerCommand(command, type, draw, pos, unit)
            break
          }
          case GUICommandType.GUI_COMMAND_SPECIAL_POWER: //lorenzen
            msgType = this.issueSpecialPowerCommand(command, type, draw, pos, null)
            break
          case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
            msgType = this.issueFireWeaponCommand(command, type, draw, pos)
            break
          case GUICommandType.GUI_COMMAND_COMBATDROP:
            msgType = this.issueCombatDropCommand(command, type, draw, pos)
            break
        }

        // NULL out the GUI command if we're actually doing something
        if (type === DO_COMMAND) TheInGameUI.setGUICommand(null)
      } else msgType = hintAtObject(GameMessage_Type.MSG_VALID_GUICOMMAND_HINT, objectID)
    } // not currently valid
    else msgType = hintAtObject(GameMessage_Type.MSG_INVALID_GUICOMMAND_HINT, objectID)

    return msgType
  }

  /**
   * This method and the order of operations in the check here, determine what command would
   * actually happen (if type parameter == DO_COMMAND) if the user clicked on the drawable
   * 'draw'.  If type == DO_HINT, then the user hasn't actually clicked, but has moused over
   * the drawable 'draw' and we want to generate a hint message as to what the actual
   * command would be if clicked
   * NOTE: draw can be NULL, in which case we give a hint for the location
   */
  evaluateContextCommand(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    const TheInGameUI = G.TheInGameUI!
    let obj = draw ? draw.getObject() : null
    let drawableInWay = draw

    //This piece of code is used to prevent interaction with unselectable objects or masked objects. When we
    //call this function, we typically pass in both a position and a drawable (if applicable), so if the
    //drawable is invalid... then convert it to a position to be evaluated instead.
    //Added: shrubberies are the exception for interactions...
    //Removed: GS Took out ObjectStatusUnselectable, since that status only prevents selection, not everything
    if (
      obj === null ||
      (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_MASKED) && !obj.isKindOf(KindOfType.KINDOF_SHRUBBERY) && !obj.isKindOf(KindOfType.KINDOF_FORCEATTACKABLE))
    ) {
      //Nulling out the draw and obj pointer will force the remainder of this code to evaluate
      //a position interaction.
      draw = null
      obj = null
    }

    // If the thing is a mine, and is locally controlled, then we should issue a moveto to its location.
    if (obj && obj.isLocallyControlled() && obj.isKindOf(KindOfType.KINDOF_MINE)) {
      draw = null
      obj = null
    }

    if (TheInGameUI.isInForceMoveToMode()) {
      //Nulling out the draw and obj pointer will force the remainder of this code to evaluate
      //a position interaction.
      draw = null
      obj = null
    } else if (TheInGameUI.isInForceAttackMode()) {
      // setting the drawableInWay to draw will allow us to force attack in the issue move command
      // if there is a location to which we should attack.
      drawableInWay = draw
    }

    let msgType: GameMessage_Type = GameMessage_Type.MSG_INVALID

    // Then we should determine if the game currently prefers selection events. If it does, then return
    // the invalid message.
    if (obj) {
      if (obj.isLocallyControlled() && TheInGameUI.isInPreferSelectionMode()) return msgType
    }

    // Kris: Now that we can select non-controllable units/structures, don't allow any actions to be performed.
    const command = TheInGameUI.getGUICommand()
    if (!(TheInGameUI.areSelectedObjectsControllable() || (command && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT))) return msgType

    if (TheInGameUI.isInWaypointMode()) {
      //Override any *other* commands with waypoint commands.
      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        if (G.TheTerrainLogic) msgType = this.issueMoveToLocationCommand(pos!, draw, type)
      } else msgType = hintAtLocation(GameMessage_Type.MSG_ADD_WAYPOINT_HINT, pos!)
      return msgType
    }

    let result: CanAttackResult = ATTACKRESULT_NOT_POSSIBLE

    if (
      command &&
      (command.isContextCommand() ||
        command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER ||
        command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT)
    ) {
      msgType = this.evaluateGUICommand(command, draw, obj, pos, type)
    } else if (
      command &&
      (command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT || command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT)
    ) {
      //We're using the build placement interface to determine where to build our special power item: PlaceEventTranslator gives the order.
      //The C++ has a switch here for two other kinds of commands, which cannot come here.
    } else if (TheInGameUI.canSelectedObjectsOverrideSpecialPowerDestination(pos, SELECTION_ANY, SpecialPowerType.SPECIAL_INVALID)) {
      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        // do the command
        msgType = GameMessage_Type.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION
        if (type === DO_COMMAND) {
          const gameMsg = appendMessage(msgType)

          gameMsg.appendLocationArgument(pos!)
          gameMsg.appendIntegerArgument(SpecialPowerType.SPECIAL_INVALID)
          gameMsg.appendObjectIDArgument(ObjectID.INVALID_ID) // no specific source
        }
      } else {
        // generate a hint message
        msgType = GameMessage_Type.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION_HINT
        appendMessage(msgType)
      }
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_RESUME_CONSTRUCTION, obj, SELECTION_ANY)) {
      msgType = issueObjectCommand(GameMessage_Type.MSG_RESUME_CONSTRUCTION, GameMessage_Type.MSG_RESUME_CONSTRUCTION_HINT, obj!, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_DOCK_AT, obj, SELECTION_ALL)) {
      //
      // The actual logic is simply to AIUpdate::dock with the target, the hint is the
      // only part that needs to be more specific.
      //
      msgType = issueObjectCommand(GameMessage_Type.MSG_DOCK, GameMessage_Type.MSG_DOCK_HINT, obj!, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_REPAIR_OBJECT, obj, SELECTION_ANY)) {
      msgType = issueObjectCommand(GameMessage_Type.MSG_DO_REPAIR, GameMessage_Type.MSG_DO_REPAIR_HINT, obj!, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_GET_REPAIRED_AT, obj, SELECTION_ANY)) {
      msgType = issueObjectCommand(GameMessage_Type.MSG_GET_REPAIRED, GameMessage_Type.MSG_GET_REPAIRED_HINT, obj!, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_GET_HEALED_AT, obj, SELECTION_ANY)) {
      msgType = issueObjectCommand(GameMessage_Type.MSG_GET_HEALED, GameMessage_Type.MSG_GET_HEALED_HINT, obj!, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_HIJACK_VEHICLE, obj, SELECTION_ANY)) {
      // Now, this just tricks the AI  into making the hijacker run towards the target vehicle
      // I must add a test to keep him from actually entering an enemy vehicle (contained)... Lorenzen
      msgType = this.enterOrHint(draw, GameMessage_Type.MSG_HIJACK_HINT, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_CONVERT_OBJECT_TO_CARBOMB, obj, SELECTION_ANY)) {
      // issue the command (convert to carbomb is nearly identical to enter)
      msgType = this.enterOrHint(draw, GameMessage_Type.MSG_CONVERT_TO_CARBOMB_HINT, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_SABOTAGE_BUILDING, obj, SELECTION_ANY)) {
      msgType = this.enterOrHint(draw, GameMessage_Type.MSG_SABOTAGE_HINT, type)
    } else if (draw && !TheInGameUI.isInForceAttackMode() && canSelectionSalvage(obj)) {
      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        msgType = GameMessage_Type.MSG_DO_SALVAGE
        if (type === DO_COMMAND) {
          appendMessage(msgType).appendLocationArgument(obj!.getPosition())
          voiceOfSelected(msgType)
        }
      } else msgType = hintAtLocation(GameMessage_Type.MSG_DO_SALVAGE_HINT, obj!.getPosition())
    } else if (draw && !TheInGameUI.isInForceAttackMode() && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_ENTER_OBJECT, obj, SELECTION_ANY, true)) {
      msgType = this.enterOrHint(draw, GameMessage_Type.MSG_ENTER_HINT, type)
    } else if (
      draw &&
      (result = TheInGameUI.getCanSelectedObjectsAttack(InGameUI_ActionType.ACTIONTYPE_ATTACK_OBJECT, obj, SELECTION_ANY, TheInGameUI.isInForceAttackMode())) === ATTACKRESULT_POSSIBLE
    ) {
      // issue the attack order
      if (type === DO_COMMAND || type === EVALUATE_ONLY) msgType = this.issueAttackCommand(draw, type)
      // Generate an Attack hint
      else msgType = hintAtObject(GameMessage_Type.MSG_DO_ATTACK_OBJECT_HINT, obj!.getID())
    } else if (draw && result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
      // issue the attack order
      if (type === DO_COMMAND || type === EVALUATE_ONLY) msgType = this.issueAttackCommand(draw, type)
      // Generate an Attack hint
      else msgType = hintAtObject(GameMessage_Type.MSG_DO_ATTACK_OBJECT_AFTER_MOVING_HINT, obj!.getID())
    } else if (draw && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_CAPTURE_BUILDING, obj, SELECTION_ANY)) {
      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        //Issue the capture building command
        msgType = this.issueSpecialPowerOfSelected([SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING, SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING], draw, pos, type)
      } else {
        const source = TheInGameUI.getFirstSelectedDrawable()!.getObject()!
        const set = G.TheControlBar!.findCommandSet(source.getCommandSetString())
        if (set) {
          // A hint for each button that fits.
          for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
            const command = set.getCommandButton(i)
            if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER) {
              const spType = command.getSpecialPowerTemplate()!.getSpecialPowerType()
              //Issue the black lotus hack hint for capturing a building.
              if (spType === SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING) msgType = hintAtObject(GameMessage_Type.MSG_HACK_HINT, obj!.getID())
              //Issue the infantry hint for capturing a building
              else if (spType === SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING) msgType = hintAtObject(GameMessage_Type.MSG_CAPTUREBUILDING_HINT, obj!.getID())
            }
          }
        }
      }
    } else if (draw && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_DISABLE_VEHICLE_VIA_HACKING, obj, SELECTION_ANY)) {
      msgType = this.hackOrHint(SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK, draw, pos, type)
    } else if (draw && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_STEAL_CASH_VIA_HACKING, obj, SELECTION_ANY)) {
      msgType = this.hackOrHint(SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK, draw, pos, type)
    } else if (draw && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_DISABLE_BUILDING_VIA_HACKING, obj, SELECTION_ANY)) {
      msgType = this.hackOrHint(SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING, draw, pos, type)
    } else if (pos && !draw && TheInGameUI.canSelectedObjectsDoAction(InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT, null, SELECTION_ALL, false)) {
      msgType = GameMessage_Type.MSG_SET_RALLY_POINT

      if (type === DO_COMMAND) {
        for (const draw of TheInGameUI.getAllSelectedDrawables()) {
          if (draw && draw.getObject()) {
            const newMsg = appendMessage(msgType)
            newMsg.appendObjectIDArgument(draw.getObject()!.getID())
            newMsg.appendLocationArgument(pos)
            answerRallyPoint(draw.getObject()!, pos)
          }
        }
      } else if (type === DO_HINT) msgType = hintAtLocation(GameMessage_Type.MSG_SET_RALLY_POINT_HINT, pos)
    } else if (draw && result === ATTACKRESULT_INVALID_SHOT) {
      msgType = hintAtLocation(GameMessage_Type.MSG_IMPOSSIBLE_ATTACK_HINT, pos!)
    } else {
      //
      // NOTE: If you change this command evaluation function in what it will do
      // if there is nothing picked ... you might want to edit the logic of the
      // selection translator in that you can only select objects if there is
      // no "interesting" command to do with the picked drawable ... which is determined
      // by what we return in this function by default
      //

      //Before we issue a move order or hint, check to see if we can even move there!
      let validQuickPath = false
      // Make sure to only to the check if the shroud is CLEARED.  If it is fogged or shrouded, SKIP THE CHECK.  jba [3/11/2003]
      if (G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex(), pos) !== CellShroudStatus.CELLSHROUD_CLEAR) {
        //If it's in the shroud, pretend we can move there -- skip the check.
        validQuickPath = true
      } else {
        //Can we path there?
        for (const it of TheInGameUI.getAllSelectedDrawables()) {
          const obj = it ? it.getObject() : null
          const ai = obj ? obj.getAI() : null
          if (ai) {
            if (ai.isQuickPathAvailable(pos)) {
              validQuickPath = true
              break
            }
            // Wait! there are some units that CAN moveTo positions that Quickpath will reject,
            // namely those with CLIFF locomotors.
            // We must detect whether the position is valid for these, before just invalidating the cursor,
            // out of hand.
            if (ai.hasLocomotorForSurface(LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF)) {
              if (G.TheTerrainLogic!.isCliffCell(pos!.x, pos!.y)) {
                validQuickPath = true // yeah, not really quick, but you know...
                break
              }
            }
          }
        }
      }

      if (type === DO_COMMAND || type === EVALUATE_ONLY) {
        // issue command
        // Note: If draw is valid, then its one of ours and we don't have something more specific
        // to do. Therefore, lets not issue a move command, and instead we'll return that there
        // wasn't a command for us to perform.

        if (draw === null) msgType = this.issueMoveToLocationCommand(pos!, drawableInWay, type)
      } else {
        if (!validQuickPath) msgType = GameMessage_Type.MSG_DO_INVALID_HINT
        //Waypoint mode
        else if (TheInGameUI.isInWaypointMode()) msgType = GameMessage_Type.MSG_ADD_WAYPOINT_HINT
        //Attack move
        else if (TheInGameUI.isInAttackMoveToMode()) msgType = GameMessage_Type.MSG_DO_ATTACKMOVETO_HINT
        //Normal and forced move.
        else msgType = GameMessage_Type.MSG_DO_MOVETO_HINT
        hintAtLocation(msgType, pos!)
      }
    }

    // return the message type
    return msgType
  }

  /** The four branches of evaluateContextCommand that end in createEnterMessage. */
  enterOrHint(draw: Drawable, hint: GameMessage_Type, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    if (type === DO_COMMAND || type === EVALUATE_ONLY) return this.createEnterMessage(draw, type)
    return hintAtObject(hint, draw.getObject()!.getID())
  }

  /** The three branches of evaluateContextCommand that hack. */
  hackOrHint(hack: SpecialPowerType, draw: Drawable, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type {
    if (type === DO_COMMAND || type === EVALUATE_ONLY) return this.issueSpecialPowerOfSelected([hack], draw, pos, type)
    return hintAtObject(GameMessage_Type.MSG_HACK_HINT, draw.getObject()!.getID())
  }

  /**
   * The Command Translator translates mouse events into object command messages
   * such as move_to, attack, etc.
   */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    const t = msg.getType()
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const TheInGameUI = G.TheInGameUI!
    // We want to always be able to get to the options menu even during no input times and a clear game data message should always go through
    if (t !== GameMessage_Type.MSG_META_OPTIONS && t !== GameMessage_Type.MSG_CLEAR_GAME_DATA && !TheInGameUI.getInputEnabled() && !isSystemMessage(msg)) {
      return GameMessageDisposition.DESTROY_MESSAGE
    }

    const TheGameLogic = G.TheGameLogic!
    const TheGlobalData = G.TheWritableGlobalData!
    switch (t) {
      case GameMessage_Type.MSG_META_SELECT_MATCHING_UNITS: {
        TheInGameUI.selectUnitsMatchingCurrentSelection()

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_NEXT_UNIT: {
        /* because list is prepended, iterate through backwards */

        // if there is nothing on the screen, bail
        if (G.TheGameClient!.firstDrawable() === null) break

        // if nothing is selected
        if (TheInGameUI.getSelectCount() === 0) {
          for (let temp: Drawable | null = lastDrawable(); temp !== null; temp = temp.getPrevDrawable()) {
            const object = temp.getObject()
            // if you've reached the end of the list, don't select anything
            if (!object) break
            else if (isOwnSelectableUnit(object)) {
              // create a new group.
              createSelectedGroup(temp, object)

              // center on the unit
              G.TheTacticalView!.lookAt(temp.getPosition())
              break
            }
          }
        } else {
          const selectedDrawable = TheInGameUI.getFirstSelectedDrawable()!
          const selectedObject = selectedDrawable.getObject()!
          if (selectedObject.isLocallyControlled()) selectOnly(findPrevDrawable(selectedDrawable, isOwnSelectableUnit))
        }

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_PREV_UNIT: {
        /* because list is prepended, iterate through forwards */

        // if there is nothing on the screen, bail
        if (G.TheGameClient!.firstDrawable() === null) break

        // if nothing is selected
        if (TheInGameUI.getSelectCount() === 0) {
          // get the first drawable. The C++ goes backwards from it, so it stays the only one.
          for (let temp: Drawable | null = G.TheGameClient!.firstDrawable(); temp !== null; temp = temp.getPrevDrawable()) {
            const object = temp.getObject()
            // if you've reached the end of the list, don't select anything
            if (!object) break
            else if (isOwnSelectableUnit(object)) {
              // create a new group.
              createSelectedGroup(temp, object)

              // center on the unit
              G.TheTacticalView!.lookAt(temp.getPosition())
              break
            }
          }
        } else {
          const selectedDrawable = TheInGameUI.getFirstSelectedDrawable()!
          const selectedObject = selectedDrawable.getObject()!
          if (selectedObject.isLocallyControlled()) selectOnly(findNextDrawable(selectedDrawable, isOwnSelectableUnit, isOwnUnit))
        }

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_NEXT_WORKER: {
        /* because list is prepended, iterate through backwards */

        // if there is nothing on the screen, bail
        if (G.TheGameClient!.firstDrawable() === null) break

        // if nothing is selected
        if (TheInGameUI.getSelectCount() === 0) {
          for (let temp: Drawable | null = lastDrawable(); temp !== null; temp = temp.getPrevDrawable()) {
            const object = temp.getObject()
            // if you've reached the end of the list, don't select anything
            if (!object) break
            // make sure you select only workers
            else if (isOwnWorker(object)) {
              // create a new group.
              createSelectedGroup(temp, object)

              // play the units sound
              const soundEvent = temp.getTemplate()!.getVoiceSelect().clone()
              soundEvent.setObjectID(object.getID())
              G.TheAudio!.addAudioEvent(soundEvent)

              // center on the unit
              G.TheTacticalView!.lookAt(temp.getPosition())
              break
            }
          }
        } else {
          const selectedDrawable = TheInGameUI.getFirstSelectedDrawable()!
          const selectedObject = selectedDrawable.getObject()!
          if (selectedObject.isLocallyControlled()) selectOnly(findPrevDrawable(selectedDrawable, isOwnWorker))
        }

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_PREV_WORKER: {
        /* because list is prepended, iterate through forwards */

        // if there is nothing on the screen, bail
        if (G.TheGameClient!.firstDrawable() === null) break

        // if nothing is selected
        if (TheInGameUI.getSelectCount() === 0) {
          // get the first drawable. The C++ goes backwards from it, so it stays the only one.
          for (let temp: Drawable | null = G.TheGameClient!.firstDrawable(); temp !== null; temp = temp.getPrevDrawable()) {
            const object = temp.getObject()
            // if you've reached the end of the list, don't select anything
            if (!object) break
            else if (isOwnMobileWorker(object)) {
              // create a new group.
              createSelectedGroup(temp, object)

              // center on the unit
              G.TheTacticalView!.lookAt(temp.getPosition())
              break
            }
          }
        } else {
          const selectedDrawable = TheInGameUI.getFirstSelectedDrawable()!
          const selectedObject = selectedDrawable.getObject()!
          // At the head of the list the C++ takes any unit, not only a worker.
          if (selectedObject.isLocallyControlled()) selectOnly(findNextDrawable(selectedDrawable, isOwnUnit, isOwnMobileWorker))
        }

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_HERO: {
        // if there is nothing on the screen, bail
        if (G.TheGameClient!.firstDrawable() === null) break

        let hero = iNeedAHero()

        if (hero === null) break

        if (hero.isContained()) hero = hero.getContainedBy()!

        const heroDraw = hero.getDrawable()

        if (heroDraw === null) break

        TheInGameUI.deselectAllDrawables()

        // create a new group.
        createSelectedGroup(heroDraw, hero)

        // center on the unit
        G.TheTacticalView!.lookAt(heroDraw.getPosition())

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_VIEW_COMMAND_CENTER:
        viewCommandCenter()
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_VIEW_LAST_RADAR_EVENT: {
        // You don't need radar for the spacebar.
        const lastEvent = new Coord3D()

        if (G.TheRadar!.getLastEventLoc(lastEvent)) G.TheTacticalView!.lookAt(lastEvent)

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_ALL:
      case GameMessage_Type.MSG_META_SELECT_ALL_AIRCRAFT: {
        const requiredKindofs = new KindOfMaskType()
        const disqualifyingKindofs = new KindOfMaskType()
        disqualifyingKindofs.set(KindOfType.KINDOF_DOZER)
        disqualifyingKindofs.set(KindOfType.KINDOF_HARVESTER)
        disqualifyingKindofs.set(KindOfType.KINDOF_IGNORES_SELECT_ALL)
        let selectAircraft = false

        if (t === GameMessage_Type.MSG_META_SELECT_ALL_AIRCRAFT) {
          requiredKindofs.set(KindOfType.KINDOF_AIRCRAFT)
          selectAircraft = true
        }

        //Kris: Patch 1.03. We need to deselect all the units if any of the units we have selected
        //are incompatible with the select all type we are triggering. This is a fix for the SCUDSTORM
        //exploit.
        for (const draw of TheInGameUI.getAllSelectedDrawables()) {
          if (selectAircraft && (draw.isAnyKindOf(disqualifyingKindofs) || !draw.isKindOf(KindOfType.KINDOF_AIRCRAFT))) {
            TheInGameUI.deselectAllDrawables()
            break
          } else if (!selectAircraft && (draw.isAnyKindOf(disqualifyingKindofs) || draw.isKindOf(KindOfType.KINDOF_STRUCTURE))) {
            TheInGameUI.deselectAllDrawables()
            break
          }
        }

        if (RTS.GENERALS) {
          TheInGameUI.deselectAllDrawables()
          TheInGameUI.selectAllUnitsByTypeAcrossMap(requiredKindofs, disqualifyingKindofs)
        } else TheInGameUI.selectAllUnitsByType(requiredKindofs, disqualifyingKindofs)

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SCATTER:
        // This message always works on the currently selected team
        appendMessage(GameMessage_Type.MSG_DO_SCATTER)
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_STOP:
        // This message always works on the currently selected team
        appendMessage(GameMessage_Type.MSG_DO_STOP)

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_CREATE_FORMATION:
        // This message always works on the currently selected team
        appendMessage(GameMessage_Type.MSG_CREATE_FORMATION)

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      // Nobody has written these two.
      case GameMessage_Type.MSG_META_DEPLOY:
      case GameMessage_Type.MSG_META_FOLLOW:
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_CHAT_ALLIES:
      case GameMessage_Type.MSG_META_CHAT_EVERYONE:
        if (isAmongOthers() && !TheGameLogic.isInReplayGame()) {
          // Whoever is beaten or only watches has no chat in the original. Here he talks with the others who look on, and those who still play do not hear him (OnChatInGame in room.ts).
          const isPlaying = G.ThePlayerList!.getLocalPlayer()?.isPlayerActive() ?? false
          ToggleInGameChat()
          SetInGameChatType(isPlaying && msg.getType() === GameMessage_Type.MSG_META_CHAT_ALLIES ? InGameChatType.INGAME_CHAT_ALLIES : InGameChatType.INGAME_CHAT_EVERYONE)
        }
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_DIPLOMACY:
        if (TheGameLogic.isInGame() && !TheGameLogic.isInShellGame()) ToggleDiplomacy(false)
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_PLACE_BEACON:
        if (
          TheGameLogic.isInMultiplayerGame() && !TheGameLogic.isInReplayGame() &&
          G.ThePlayerList!.getLocalPlayer()!.isPlayerActive() &&
          (TheGlobalData.m_netMinPlayers === 0 || G.TheGameInfo!.isMultiPlayer())
        ) {
          const count = [0]
          const thing = G.TheThingFactory!.findTemplate(G.ThePlayerList!.getLocalPlayer()!.getPlayerTemplate()!.getBeaconTemplate())
          G.ThePlayerList!.getLocalPlayer()!.countObjectsByThingTemplate(1, [thing], false, count)
          if (count[0]! < G.TheMultiplayerSettings!.getMaxBeaconsPerPlayer()) {
            const commandButton = G.TheControlBar!.findCommandButton('Command_PlaceBeacon')
            TheInGameUI.setGUICommand(commandButton)
          }
        }
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_REMOVE_BEACON:
        if (TheGameLogic.isInMultiplayerGame() && !TheGameLogic.isInReplayGame()) appendMessage(GameMessage_Type.MSG_REMOVE_BEACON)
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_OPTIONS:
        ToggleQuitMenu()
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break

      case GameMessage_Type.MSG_META_TOGGLE_LOWER_DETAILS: {
        // The C++ keeps the old values for a way back, behind a flag that nobody sets.
        TheGlobalData.m_useShadowVolumes = false
        TheGlobalData.m_useLightMap = false
        TheGlobalData.m_useCloudMap = false
        TheGameLogic.setShowBehindBuildingMarkers(false)
        TheGlobalData.m_maxParticleCount = DROPPED_MAX_PARTICLE_COUNT

        TheInGameUI.message_AsciiString('GUI:DetailsSetToLowest')
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_TOGGLE_CONTROL_BAR: {
        if (G.TheShell!.isShellActive()) {
          const win = G.TheShell!.top()
          if (win) win.hide(!win.isHidden())
        } else {
          if (!(G.TheRecorder && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK)) {
            // The C++ looks whether the window is hidden and does nothing with it. The name gets its number.
            if (G.TheWindowManager) NAMEKEY('ControlBar.wnd:ControlBarParent')

            ToggleControlBar()
          }
        }
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_TOGGLE_ATTACKMOVE:
        TheInGameUI.toggleAttackMoveToMode()
        break

      case GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_LEFT:
        TheInGameUI.setCameraRotateLeft(true)
        break
      case GameMessage_Type.MSG_META_END_CAMERA_ROTATE_LEFT:
        TheInGameUI.setCameraRotateLeft(false)
        break
      case GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_RIGHT:
        TheInGameUI.setCameraRotateRight(true)
        break
      case GameMessage_Type.MSG_META_END_CAMERA_ROTATE_RIGHT:
        TheInGameUI.setCameraRotateRight(false)
        break
      case GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_IN:
        TheInGameUI.setCameraZoomIn(true)
        break
      case GameMessage_Type.MSG_META_END_CAMERA_ZOOM_IN:
        TheInGameUI.setCameraZoomIn(false)
        break
      case GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_OUT:
        TheInGameUI.setCameraZoomOut(true)
        break
      case GameMessage_Type.MSG_META_END_CAMERA_ZOOM_OUT:
        TheInGameUI.setCameraZoomOut(false)
        break
      case GameMessage_Type.MSG_META_CAMERA_RESET:
        TheInGameUI.resetCamera()
        break
      case GameMessage_Type.MSG_META_TOGGLE_CAMERA_TRACKING_DRAWABLE:
        TheInGameUI.setCameraTrackingDrawable(true)
        break

      case GameMessage_Type.MSG_META_TOGGLE_FAST_FORWARD_REPLAY: {
        if (TheGameLogic.isInReplayGame()) {
          TheGlobalData.m_TiVOFastMode = !TheGlobalData.m_TiVOFastMode
          TheInGameUI.message('m_TiVOFastMode: %s', TheGlobalData.m_TiVOFastMode ? 'ON' : 'OFF')
        }

        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_BEGIN_FORCEMOVE:
        TheInGameUI.setForceMoveMode(true)
        break

      case GameMessage_Type.MSG_META_END_FORCEMOVE:
        TheInGameUI.setForceMoveMode(false)
        break

      case GameMessage_Type.MSG_META_BEGIN_WAYPOINTS:
        TheInGameUI.setWaypointMode(true)
        break

      case GameMessage_Type.MSG_META_BEGIN_PREFER_SELECTION:
        TheInGameUI.setPreferSelectionMode(true)
        break

      case GameMessage_Type.MSG_META_END_PREFER_SELECTION:
        TheInGameUI.setPreferSelectionMode(false)
        break

      case GameMessage_Type.MSG_META_END_WAYPOINTS:
        TheInGameUI.setWaypointMode(false)
        break

      case GameMessage_Type.MSG_META_BEGIN_FORCEATTACK:
        TheInGameUI.setForceAttackMode(true)
        break

      case GameMessage_Type.MSG_META_END_FORCEATTACK:
        TheInGameUI.setForceAttackMode(false)
        break

      case GameMessage_Type.MSG_META_ALL_CHEER: {
        if (TheGameLogic.isInMultiplayerGame()) {
          G.TheAudio!.addAudioEvent(G.TheAudio!.getMiscAudio()!.m_allCheerSound)
          disp = GameMessageDisposition.DESTROY_MESSAGE
          appendMessage(GameMessage_Type.MSG_DO_CHEER)
        }
        break
      }

      case GameMessage_Type.MSG_META_TAKE_SCREENSHOT: {
        if (G.TheDisplay) G.TheDisplay.takeScreenShot()
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_CREATE_SELECTED_GROUP:
      case GameMessage_Type.MSG_SELECT_TEAM0:
      case GameMessage_Type.MSG_SELECT_TEAM1:
      case GameMessage_Type.MSG_SELECT_TEAM2:
      case GameMessage_Type.MSG_SELECT_TEAM3:
      case GameMessage_Type.MSG_SELECT_TEAM4:
      case GameMessage_Type.MSG_SELECT_TEAM5:
      case GameMessage_Type.MSG_SELECT_TEAM6:
      case GameMessage_Type.MSG_SELECT_TEAM7:
      case GameMessage_Type.MSG_SELECT_TEAM8:
      case GameMessage_Type.MSG_SELECT_TEAM9: {
        // weed out unit responses for things we don't own.
        const listOfUnits = TheInGameUI.getAllSelectedDrawables().filter(draw => draw.getObject() && draw.getObject()!.isLocallyControlled())
        if (listOfUnits.length !== 0) pickAndPlayUnitVoiceResponse(listOfUnits, GameMessage_Type.MSG_CREATE_SELECTED_GROUP)

        this.m_teamExists = true
        break
      }

      case GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND:
      case GameMessage_Type.MSG_ADD_TEAM0:
      case GameMessage_Type.MSG_ADD_TEAM1:
      case GameMessage_Type.MSG_ADD_TEAM2:
      case GameMessage_Type.MSG_ADD_TEAM3:
      case GameMessage_Type.MSG_ADD_TEAM4:
      case GameMessage_Type.MSG_ADD_TEAM5:
      case GameMessage_Type.MSG_ADD_TEAM6:
      case GameMessage_Type.MSG_ADD_TEAM7:
      case GameMessage_Type.MSG_ADD_TEAM8:
      case GameMessage_Type.MSG_ADD_TEAM9:
        this.m_teamExists = true
        break

      case GameMessage_Type.MSG_DESTROY_SELECTED_GROUP:
        this.m_teamExists = false
        break

      // An object is mouseover'd.  A hint of a command may be generated if something is selected
      case GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT: {
        const command = TheInGameUI.getGUICommand()
        // If something is selected
        if (TheInGameUI.getSelectCount() > 0 || (command && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT)) {
          const draw = G.TheGameClient!.findDrawableByID(msg.getArgument(0).drawableID)
          if (draw) {
            //
            // given the drawable that we have moused over, pretend that we have actually
            // "picked" that drawable, depending on what we have selected, our mode,
            // and what "picked" is we would do a command ... but here we only will generate
            // the hint message, *not* the actual command
            //
            if (TheInGameUI.isInForceAttackMode()) this.evaluateForceAttack(draw, draw.getPosition(), DO_HINT)
            else this.evaluateContextCommand(draw, draw.getPosition(), DO_HINT)

            // Do not eat this message, as it itself has another purpose in HintSpy
          }
        }
        break
      }

      // Terrain is mouseover'd.  A hint of a command may be generated if something is selected
      case GameMessage_Type.MSG_MOUSEOVER_LOCATION_HINT: {
        const position = msg.getArgument(0).location

        //
        // This message occurs whenever the mouse cursor moves off of a drawable, in which
        // case we want to turn off the pick hint.
        //
        if (TheInGameUI.isInForceAttackMode()) this.evaluateForceAttack(null, position, DO_HINT)
        else this.evaluateContextCommand(null, position, DO_HINT)

        // Do not eat this message, as it will do something itself at HintSpy
        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN:
        // There are two ways in which we can ignore this as a deselect:
        // 1) 2-D position on screen
        // 2) Time has exceeded the time which we allow for this to be a click.
        this.m_mouseRightDragAnchor.set(msg.getArgument(0).pixel)
        this.m_mouseRightDown = msg.getArgument(2).integer >>> 0

        break

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP:
        // register this event for determining if the click was fast or short enough not to be a drag
        this.m_mouseRightDragLift.set(msg.getArgument(0).pixel)
        this.m_mouseRightUp = msg.getArgument(2).integer >>> 0

        //Kris: July 7, 2003. Added this code to deselect build placement mode when right clicked. This fixes
        //a bug where you couldn't cancel the sneak attack mode via right click. This only happened when you
        //didn't have anything selected which is possible via the shortcut bar. Normally, it would get deselected
        //via the deselect drawable code.
        if (G.TheMouse!.isClick(this.m_mouseRightDragAnchor, this.m_mouseRightDragLift, this.m_mouseRightDown, this.m_mouseRightUp)) TheInGameUI.placeBuildAvailable(null, null)

        break

      case GameMessage_Type.MSG_MOUSE_RIGHT_DOUBLE_CLICK: {
        if (TheGlobalData.m_useAlternateMouse && TheGlobalData.m_doubleClickAttackMove) {
          guardByDoubleClick(msg)

          break
        }
        //intentional fall through
      }
      case GameMessage_Type.MSG_MOUSE_RIGHT_CLICK: {
        // right click is only actioned here if we're in alternate mouse mode
        if (
          TheGlobalData.m_useAlternateMouse &&
          G.TheMouse!.isClick(this.m_mouseRightDragAnchor, this.m_mouseRightDragLift, this.m_mouseRightDown, this.m_mouseRightUp)
        ) {
          const isPoint = msg.getArgument(0).pixelRegion.height() === 0 && msg.getArgument(0).pixelRegion.width() === 0

          // NOTE: RIGHT_CLICK is not transmitted if AREA_SELECTION or DRAWABLE_PICKED occurs.
          // If we see this msg, no object was clicked on, therefore clicked on ground.
          // Issue move command to all currently selected objects.

          // sanity
          if (G.TheTacticalView === null) break

          // translate from screen coordinates to terrain coords
          const pos = new Coord3D()
          G.TheTacticalView.screenToTerrain(msg.getArgument(0).pixel, pos)

          const command = TheInGameUI.getGUICommand()
          const controllable =
            TheInGameUI.areSelectedObjectsControllable() || (command !== null && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT)
          if (isPoint && controllable) {
            this.doCommandAtPoint(msg, pos)
            disp = GameMessageDisposition.DESTROY_MESSAGE
          }
        }

        break
      }

      case GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK: {
        if (!TheGlobalData.m_useAlternateMouse && TheGlobalData.m_doubleClickAttackMove) {
          guardByDoubleClick(msg)

          break
        }
        //intentional fall through
      }
      case GameMessage_Type.MSG_MOUSE_LEFT_CLICK: {
        const isPoint = msg.getArgument(0).pixelRegion.height() === 0 && msg.getArgument(0).pixelRegion.width() === 0

        // NOTE: LEFT_CLICK is not transmitted if AREA_SELECTION or DRAWABLE_PICKED occurs.
        // If we see this msg, no object was clicked on, therefore clicked on ground.
        // Issue move command to all currently selected objects.

        // sanity
        if (G.TheTacticalView === null) break

        // translate from screen coordinates to terrain coords
        const pos = new Coord3D()
        G.TheTacticalView.screenToTerrain(msg.getArgument(0).pixel, pos)

        const command = TheInGameUI.getGUICommand()
        // maintain this as the list of GUI button initiated commands that fire with left click in alt mouse mode
        const isFiringGUICommand =
          command !== null &&
          (command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER ||
            command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT ||
            command.getCommandType() === GUICommandType.GUI_COMMAND_FIRE_WEAPON ||
            command.getCommandType() === GUICommandType.GUI_COMMAND_COMBATDROP ||
            command.getCommandType() === GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE ||
            command.getCommandType() === GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB)

        // in alternate mouse mode, this left click is only actioned here if we're firing a gui command
        if (TheGlobalData.m_useAlternateMouse && !isFiringGUICommand) break

        const controllable =
          TheInGameUI.areSelectedObjectsControllable() || (command !== null && command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT)
        if (isPoint && controllable) {
          this.doCommandAtPoint(msg, pos)
          disp = GameMessageDisposition.DESTROY_MESSAGE
        }
        break
      }
    }

    return disp
  }

  /** What a click with the button that gives orders does. The C++ has it in both cases. */
  doCommandAtPoint(msg: GameMessage, pos: Coord3D): void {
    const TheInGameUI = G.TheInGameUI!
    const pickType = getPickTypesForContext(TheInGameUI.isInForceAttackMode())
    let draw = G.TheTacticalView!.pickDrawable(msg.getArgument(0).pixelRegion.lo, TheInGameUI.isInForceAttackMode(), pickType)

    // In the original a dying vehicle swallows the order. It is meant for the ground below.
    const obj = draw ? draw.getObject() : null
    if (!obj || (obj.isEffectivelyDead() && !obj.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE))) draw = null

    if (TheInGameUI.isInForceAttackMode()) this.evaluateForceAttack(draw, pos, DO_COMMAND)
    else this.evaluateContextCommand(draw, pos, DO_COMMAND)

    TheInGameUI.clearAttackMoveToMode()
  }
}

/** The last one in the list of the drawables, which is not empty. */
function lastDrawable(): Drawable {
  let temp = G.TheGameClient!.firstDrawable()!
  for (; temp.getNextDrawable() !== null; temp = temp.getNextDrawable()!) {}
  return temp
}

/** A double click as an order to guard the place. The C++ has it in both cases. */
function guardByDoubleClick(msg: GameMessage): void {
  // create the message and append arguments for a guard location
  const newMsg = appendMessage(GameMessage_Type.MSG_DO_GUARD_POSITION)
  const pos = new Coord3D()
  G.TheTacticalView!.screenToTerrain(msg.getArgument(0).pixel, pos)
  newMsg.appendLocationArgument(pos)
  newMsg.appendIntegerArgument(GuardMode.GUARDMODE_NORMAL)

  G.ThePlayerList!.getLocalPlayer()!.getAcademyStats().recordDoubleClickAttackMoveOrderGiven()

  G.TheInGameUI!.triggerDoubleClickAttackMoveGuardHint()
}

function isSystemMessage(msg: GameMessage | null): boolean {
  if (!msg) return false
  const msgType = msg.getType()

  switch (msgType) {
    case GameMessage_Type.MSG_DESTROY_SELECTED_GROUP:
    case GameMessage_Type.MSG_LOGIC_CRC:
    case GameMessage_Type.MSG_SET_REPLAY_CAMERA:
    case GameMessage_Type.MSG_FRAME_TICK:
      return true
  }
  return false
}
