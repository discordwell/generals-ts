// The rules in here are the fallback: people play those in rust/orders. Change them there. The rest is the client, which everybody plays with: AGENTS.md beside this file.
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

// Translated to TypeScript and changed: GameLogicDispatch.cpp.

import {
  type AIGroup, AudioEventRTS, type BeaconClientUpdate, Comfort, CommandSourceType, type Coord3D, type Drawable, EvaMessage, FixupScoreScreenMovieWindow, G, GAME_NONE, GadgetGameMessage,
  GameDifficulty, GameLogic, type GameMessage, GameMessage_Type, type GuardMode, HideControlBar, HideDiplomacy, HideInGameChat, HideQuitMenu, INVALID_ANGLE, LocomotorSet, type Mouse_MouseCursor,
  Large, NAMEKEY, NO_MAX_SHOTS_LIMIT, type Object, type ObjectID, ObjectStatusTypes, type ProductionID, RTS, RadarEventType, RecorderModeType, Region3D, Relationship, ResetDiplomacy, ResetInGameChat, ScienceType,
  hearsOfBeacon, type SpecialPowerType, StaticNameKey, textOfBeacon, ViewLocation, WIN_STATUS_IMAGE, WeaponLockType, WeaponSlotType, format, mixin, MSG_HAND_BACK, MSG_TAKE_OVER, handBack, isOrderOfAbsent, takeOver, Pro, areTogether, leaveTo,
} from './all.ts'

const MAX_PATH_SUBJECTS = 64

/** The variables of the file, and the sounds that functions of it keep. */
export const GameLogicDispatchFile = {
  theBuildPlan: false,
  thePlanSubject: new Array<Object | null>(MAX_PATH_SUBJECTS).fill(null),
  thePlanSubjectCount: 0,
  rallyNotSet: null as AudioEventRTS | null,
  rallyPointSet: null as AudioEventRTS | null,
  placeBuilding: null as AudioEventRTS | null,
  tooManyBeacons: null as AudioEventRTS | null,
  beaconPlaced: null as AudioEventRTS | null,
  beaconPlacementFailed: null as AudioEventRTS | null,
}
const S = GameLogicDispatchFile

const nameKeyClientUpdate = new StaticNameKey('BeaconClientUpdate')

/** The player hears and reads that the units of his building go there. */
function sayRallyPointSet(obj: Object, pos: Coord3D): void {
  G.TheInGameUI!.message(format(G.TheGameText!.fetch('GUI:RallyPointSet'), obj.getTemplate()!.getDisplayName()))

  const rallyPointSet = (S.rallyPointSet ??= new AudioEventRTS('RallyPointSet'))
  rallyPointSet.setPosition(pos)
  rallyPointSet.setPlayerIndex(obj.getControllingPlayer()!.getPlayerIndex())
  G.TheAudio!.addAudioEvent(rallyPointSet)
}

function sayBuildingPlaced(builder: Object): void {
  const placeBuilding = (S.placeBuilding ??= new AudioEventRTS('PlaceBuilding'))
  placeBuilding.setObjectID(builder.getID())
  G.TheAudio!.addAudioEvent(placeBuilding)
}

/** There has to be a path from the object to the point, for the basic human locomotor. The locomotor that is made here draws three random numbers. */
function canRallyTo(obj: Object, pos: Coord3D): boolean {
  const locomotorSet = new LocomotorSet()
  locomotorSet.addLocomotor(G.TheLocomotorStore!.findLocomotorTemplate(NAMEKEY('BasicHumanLocomotor')))
  return G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(locomotorSet, obj.getPosition(), pos)
}

function sayRallyPointNoPath(obj: Object, pos: Coord3D): void {
  G.TheInGameUI!.message(G.TheGameText!.fetch('GUI:RallyPointNoPath'))

  const rallyNotSet = (S.rallyNotSet ??= new AudioEventRTS('UnableToSetRallyPoint'))
  rallyNotSet.setPosition(pos)
  if (Comfort.m_repairSounds) rallyNotSet.setPlayerIndex(obj.getControllingPlayer()!.getPlayerIndex()) // Else nobody hears it.
  G.TheAudio!.addAudioEvent(rallyNotSet)
}

/** At the click, in a game over a network: the order is on its way to the relay and back, and the player shall not wait for it to know that his click was taken. The order itself is silent for him then. */
export function answerRallyPoint(obj: Object, pos: Coord3D): void {
  if (!G.TheNetwork) return
  // The random numbers that this takes of the logic are given back before its next frame (Network.restoreSeed).
  if (!canRallyTo(obj, pos)) return sayRallyPointNoPath(obj, pos)
  G.TheControlBar!.showRallyPoint(pos)
  sayRallyPointSet(obj, pos)
}
export function answerPlacing(builder: Object | null, place: Coord3D, angle: number): void {
  if (!G.TheNetwork) return
  G.TheInGameUI!.keepPlaced(place, angle)
  if (builder) sayBuildingPlaced(builder)
}

function doSetRallyPoint(obj: Object, pos: Coord3D): void {
  const isLocalPlayer = obj.isLocallyControlled()

  if (!canRallyTo(obj, pos)) {
    if (isLocalPlayer) {
      if (!G.TheNetwork) sayRallyPointNoPath(obj, pos)
      else G.TheControlBar!.markUIDirty() // There may have been a way when he was answered, and the mark stands there.
    }
    return
  }

  if (isLocalPlayer) {
    if (!G.TheNetwork) sayRallyPointSet(obj, pos)

    // mark the UI as dirty so that we re-evaluate the selection and show the rally point
    const draw = obj.getDrawable()
    if (draw && draw.isSelected()) G.TheControlBar!.markUIDirty()
  }

  // if this object has a ProductionExitUpdate interface, we are setting a rally point
  const exitInterface = obj.getObjectExitInterface()
  if (exitInterface) exitInterface.setRallyPoint(pos)
}

/** That an empty group has no object is the reference's repair. */
function getSingleObjectFromSelection(currentlySelectedGroup: AIGroup | null): Object | null {
  if (currentlySelectedGroup && !currentlySelectedGroup.isEmpty()) {
    const selectedObjects = currentlySelectedGroup.getAllIDs()
    return G.TheGameLogic!.findObjectByID(selectedObjects[0]!)
  }
  return null
}

/** The C++ has this twice, for a beacon that is placed and for one that is removed. */
export function hideBeacons(draw: Drawable): void {
  const key = nameKeyClientUpdate.key()
  const clientModules = draw.getClientUpdateModules()
  if (clientModules) for (const m of clientModules) if (m.getModuleNameKey() === key) (m as BeaconClientUpdate).hideBeacon()
}

/** The functions of GameLogic that stand in GameLogicDispatch.cpp. */
export class GameLogic_Dispatch {
  closeWindows(this: GameLogic): void {
    HideDiplomacy()
    ResetDiplomacy()
    HideInGameChat()
    ResetInGameChat()
    G.TheControlBar!.hidePurchaseScience()
    G.TheControlBar!.hideSpecialPowerShortcut()
    HideQuitMenu()

    // hide the options menu
    const buttonID = G.TheNameKeyGenerator!.nameToKey('OptionsMenu.wnd:ButtonBack')
    const button = G.TheWindowManager!.winGetWindowFromId(null, buttonID)
    const window = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey('OptionsMenu.wnd:OptionsMenuParent'))
    if (window) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, button, buttonID)
  }

  clearGameData(this: GameLogic, showScoreScreen = true): void {
    if (!this.isInGame()) return

    // reset the game engine to accept data for a new game
    if (G.TheStatsCollector) G.TheStatsCollector.writeFileEnd()

    G.TheScriptActions!.closeWindows(false) // Close victory or defeat windows.

    if ((!this.isInShellGame() || !this.isInGame()) && showScoreScreen) {
      if (!RTS.GENERALS) G.TheTransitionHandler!.setGroup('FadeWholeScreen')
      G.TheShell!.push('Menus/ScoreScreen.wnd')
      G.TheShell!.showShell(false) // by passing in false, we don't want to run the Init on the shell screen we just pushed on
      if (!RTS.GENERALS) G.TheTransitionHandler!.reverse('FadeWholeScreen')

      FixupScoreScreenMovieWindow()
    }

    G.TheGameEngine!.reset()
    this.setGameMode(GAME_NONE)

    if (G.TheWritableGlobalData!.m_initialFile !== '') G.TheGameEngine!.setQuitting(true)

    HideControlBar()
    this.closeWindows()

    G.TheMouse!.setVisibility(true)

    if (this.m_background) {
      this.m_background.destroyWindows()
      this.m_background.destroy()
      this.m_background = null
    }
  }

  /** Prepare for a new game */
  prepareNewGame(this: GameLogic, gameMode: number, diff: GameDifficulty, rankPoints: number): void {
    G.TheScriptEngine!.setGlobalDifficulty(diff)

    if (!this.m_background) {
      this.m_background = G.TheWindowManager!.winCreateLayout('Menus/BlankWindow.wnd')
      this.m_background!.hide(false)
      this.m_background!.bringForward()
    }
    this.m_background!.getFirstWindow()!.winClearStatus(WIN_STATUS_IMAGE)
    G.TheGameLogic!.setGameMode(gameMode)
    if (G.TheWritableGlobalData!.m_pendingFile !== '') {
      G.TheWritableGlobalData!.m_mapName = G.TheWritableGlobalData!.m_pendingFile
      G.TheWritableGlobalData!.m_pendingFile = ''
    }

    this.m_rankPointsToAddAtGameStart = rankPoints

    // If we're about to start a game, hide the shell.
    if (!G.TheGameLogic!.isInShellGame()) G.TheShell!.hideShell()

    this.m_startNewGame = false
  }

  /** Dispatches object command messages to the appropriate objects. Lines marked "repair" are the reference's: the C++ reads through a null pointer there. */
  logicMessageDispatcher(this: GameLogic, msg: GameMessage, _userData: unknown): void {
    const thisPlayer = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
    if (thisPlayer === null) return // repair
    if (isOrderOfAbsent(thisPlayer, msg.getType())) return

    let currentlySelectedGroup: AIGroup | null = null

    if (this.isInGame()) {
      if (msg.getType() >= GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && msg.getType() <= GameMessage_Type.MSG_END_NETWORK_MESSAGES) {
        if (msg.getType() !== GameMessage_Type.MSG_LOGIC_CRC && msg.getType() !== GameMessage_Type.MSG_SET_REPLAY_CAMERA) {
          currentlySelectedGroup = G.TheAI!.createGroup()! // can't do this outside a game - it'll cause sync errors galore.
          thisPlayer.getCurrentSelectionAsAIGroup(currentlySelectedGroup)

          // We can't issue commands to groups that contain units that don't belong the issuing player, so pretend like
          // there's nothing selected. Also, if currentlySelectedGroup is empty, go ahead and delete it, so that we can skip
          // any processing on it.
          if (currentlySelectedGroup.isEmpty()) {
            G.TheAI!.destroyGroup(currentlySelectedGroup)
            currentlySelectedGroup = null
          }

          // If there are any units that the player doesn't own, then remove them from the "currentlySelectedGroup"
          const isToOpen = msg.getType() === GameMessage_Type.MSG_EVACUATE || msg.getType() === GameMessage_Type.MSG_EXIT
          if (currentlySelectedGroup) if (currentlySelectedGroup.removeAnyObjectsNotOwnedByPlayer(thisPlayer, isToOpen)) currentlySelectedGroup = null

          // A closed fault: what is still being built can only be cancelled, and does nothing at any other order.
          if (currentlySelectedGroup && Pro.repairs && msg.getType() !== GameMessage_Type.MSG_DOZER_CANCEL_CONSTRUCT) {
            if (currentlySelectedGroup.removeAnyObjectsUnderConstruction()) currentlySelectedGroup = null
          }

          if (G.TheStatsCollector) G.TheStatsCollector.collectMsgStats(msg)
        }
      }
    }

    // process the message
    const msgType = msg.getType()
    switch (msgType) {
      case GameMessage_Type.MSG_NEW_GAME: {
        const gameMode = msg.getArgument(0)!.integer
        let rankPoints = 0
        let diff: GameDifficulty = GameDifficulty.DIFFICULTY_NORMAL
        if (msg.getArgumentCount() >= 2) diff = msg.getArgument(1)!.integer as GameDifficulty
        if (msg.getArgumentCount() >= 3) rankPoints = msg.getArgument(2)!.integer

        if (msg.getArgumentCount() >= 4) {
          let maxFPS = msg.getArgument(3)!.integer
          if (maxFPS < 1 || maxFPS > 1000) maxFPS = G.TheWritableGlobalData!.m_framesPerSecondLimit
          G.TheGameEngine!.setFramesPerSecondLimit(maxFPS)
          G.TheWritableGlobalData!.m_useFpsLimit = true
        }

        this.prepareNewGame(gameMode, diff, rankPoints)
        this.startNewGame(false)
        break
      }

      case GameMessage_Type.MSG_CLEAR_GAME_DATA: {
        if (currentlySelectedGroup) G.TheAI!.destroyGroup(currentlySelectedGroup)
        currentlySelectedGroup = null
        G.TheGameLogic!.clearGameData()
        break
      }

      case GameMessage_Type.MSG_META_BEGIN_PATH_BUILD: {
        if (S.theBuildPlan === false) {
          S.theBuildPlan = true
          S.thePlanSubjectCount = 0
        }
        break
      }

      case GameMessage_Type.MSG_META_END_PATH_BUILD: {
        // tell everyone who participated in the plan to move
        for (let i = 0; i < S.thePlanSubjectCount; i++) {
          const ai = S.thePlanSubject[i]!.getAIUpdateInterface()
          if (ai) ai.executeWaypointQueue()
        }

        S.theBuildPlan = false
        S.thePlanSubjectCount = 0
        break
      }

      case GameMessage_Type.MSG_SET_RALLY_POINT: {
        const obj = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)
        const dest = msg.getArgument(1)!.location.clone()
        if (obj) doSetRallyPoint(obj, dest)
        break
      }

      case GameMessage_Type.MSG_DO_WEAPON: {
        const weaponSlot = msg.getArgument(0)!.integer as WeaponSlotType
        const maxShotsToFire = msg.getArgument(1)!.integer

        // lock it just till the weapon is empty or the attack is "done"
        if (currentlySelectedGroup && currentlySelectedGroup.setWeaponLockForGroup(weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)) {
          currentlySelectedGroup.groupAttackPosition(null, maxShotsToFire, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_COMBATDROP_AT_OBJECT: {
        const targetObject = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        // that targetObject is asked for is a repair
        if (currentlySelectedGroup && targetObject) currentlySelectedGroup.groupCombatDrop(targetObject, targetObject.getPosition()!, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_COMBATDROP_AT_LOCATION: {
        const targetLoc = msg.getArgument(0)!.location.clone()

        if (currentlySelectedGroup) currentlySelectedGroup.groupCombatDrop(null, targetLoc, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_WEAPON_AT_OBJECT: {
        // Lock the weapon choice to the right weapon, then give an attack command
        const weaponSlot = msg.getArgument(0)!.integer as WeaponSlotType
        const targetObject = G.TheGameLogic!.findObjectByID(msg.getArgument(1)!.objectID)
        const maxShotsToFire = msg.getArgument(2)!.integer

        if (targetObject === null) break

        if (currentlySelectedGroup) {
          // lock it just till the weapon is empty or the attack is "done"
          if (currentlySelectedGroup.setWeaponLockForGroup(weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)) currentlySelectedGroup.groupAttackObject(targetObject, maxShotsToFire, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_SWITCH_WEAPONS: {
        const weaponSlot = msg.getArgument(0)!.integer as WeaponSlotType
        // lock until un-switched, or switched to something else.
        if (currentlySelectedGroup) currentlySelectedGroup.setWeaponLockForGroup(weaponSlot, WeaponLockType.LOCKED_PERMANENTLY)
        break
      }

      case GameMessage_Type.MSG_SET_MINE_CLEARING_DETAIL: {
        if (currentlySelectedGroup) currentlySelectedGroup.setMineClearingDetail(true)
        break
      }

      case GameMessage_Type.MSG_ENABLE_RETALIATION_MODE: {
        if (RTS.GENERALS) break // It knows no such order.
        // Logically turns on or off retaliation mode for a specified player.
        const playerIndex = msg.getArgument(0)!.integer
        const enableRetaliation = msg.getArgument(1)!.boolean

        const player = G.ThePlayerList!.getNthPlayer(playerIndex)
        if (player) player.setLogicalRetaliationModeEnabled(enableRetaliation)
        break
      }

      case GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION: {
        const weaponSlot = msg.getArgument(0)!.integer as WeaponSlotType
        const targetLoc = msg.getArgument(1)!.location.clone()
        const maxShotsToFire = msg.getArgument(2)!.integer

        if (currentlySelectedGroup) {
          // lock it just till the weapon is empty or the attack is "done"
          if (currentlySelectedGroup.setWeaponLockForGroup(weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)) currentlySelectedGroup.groupAttackPosition(targetLoc, maxShotsToFire, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_DO_SPECIAL_POWER: {
        // first argument is the special power ID
        const specialPowerID = msg.getArgument(0)!.integer >>> 0

        // Command button options -- special power may care about variance options
        const options = msg.getArgument(1)!.integer >>> 0

        // check for possible specific source, ignoring selection.
        const sourceID = msg.getArgument(2)!.objectID
        const source = G.TheGameLogic!.findObjectByID(sourceID)
        if (source !== null) {
          const theGroup = G.TheAI!.createGroup()!
          theGroup.add(source)
          theGroup.groupDoSpecialPower(specialPowerID, options)
          G.TheAI!.destroyGroup(theGroup)
        } else {
          // Use the selected group!
          if (currentlySelectedGroup) currentlySelectedGroup.groupDoSpecialPower(specialPowerID, options)
        }
        break
      }

      case GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION: {
        // first argument is the special power ID
        const specialPowerID = msg.getArgument(0)!.integer >>> 0

        // Location argument 2 is destination
        const targetCoord = msg.getArgument(1)!.location.clone()

        // Angle argument 3 is the orientation of the special power (if applicable)
        const angle = RTS.GENERALS ? INVALID_ANGLE : msg.getArgument(2)!.real
        const next = RTS.GENERALS ? 2 : 3 // Generals sends no angle.

        // Object in way -- if applicable (some specials care, others don't)
        const objectID = msg.getArgument(next)!.objectID
        const objectInWay = G.TheGameLogic!.findObjectByID(objectID)

        // Command button options -- special power may care about variance options
        const options = msg.getArgument(next + 1)!.integer >>> 0

        // check for possible specific source, ignoring selection.
        const sourceID = msg.getArgument(next + 2)!.objectID
        const source = G.TheGameLogic!.findObjectByID(sourceID)
        if (source !== null) {
          const theGroup = G.TheAI!.createGroup()!
          theGroup.add(source)
          theGroup.groupDoSpecialPowerAtLocation(specialPowerID, targetCoord, angle, objectInWay, options)
          G.TheAI!.destroyGroup(theGroup)
        } else {
          // Use the selected group!
          if (currentlySelectedGroup) currentlySelectedGroup.groupDoSpecialPowerAtLocation(specialPowerID, targetCoord, angle, objectInWay, options)
        }
        break
      }

      case GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_OBJECT: {
        // first argument is the special power ID
        const specialPowerID = msg.getArgument(0)!.integer >>> 0

        // argument 2 is target object
        const targetID = msg.getArgument(1)!.objectID
        const target = G.TheGameLogic!.findObjectByID(targetID)
        if (!target) break

        // Command button options -- special power may care about variance options
        const options = msg.getArgument(2)!.integer >>> 0

        // check for possible specific source, ignoring selection.
        const sourceID = msg.getArgument(3)!.objectID
        const source = G.TheGameLogic!.findObjectByID(sourceID)
        if (source !== null) {
          const theGroup = G.TheAI!.createGroup()!
          theGroup.add(source)
          theGroup.groupDoSpecialPowerAtObject(specialPowerID, target, options)
          G.TheAI!.destroyGroup(theGroup)
        } else {
          if (currentlySelectedGroup) currentlySelectedGroup.groupDoSpecialPowerAtObject(specialPowerID, target, options)
        }
        break
      }

      case GameMessage_Type.MSG_DO_ATTACKMOVETO: {
        const dest = msg.getArgument(0)!.location.clone()

        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupAttackMoveToPosition(dest, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_DO_FORCEMOVETO: {
        const dest = msg.getArgument(0)!.location.clone()

        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupMoveToPosition(dest, false, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      // MSG_DO_SALVAGE is intentionally set up to mimic the moveto.
      case GameMessage_Type.MSG_DO_SALVAGE:
      case GameMessage_Type.MSG_DO_MOVETO: {
        const dest = msg.getArgument(0)!.location.clone()

        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupMoveToPosition(dest, false, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_ADD_WAYPOINT: {
        const dest = msg.getArgument(0)!.location.clone()

        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupMoveToPosition(dest, true, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_DO_GUARD_POSITION: {
        const loc = msg.getArgument(0)!.location.clone()
        const gm = msg.getArgument(1)!.integer as GuardMode
        if (currentlySelectedGroup) currentlySelectedGroup.groupGuardPosition(loc, gm, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_GUARD_OBJECT: {
        const obj = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)
        if (!obj) break

        const gm = msg.getArgument(1)!.integer as GuardMode
        if (currentlySelectedGroup) currentlySelectedGroup.groupGuardObject(obj, gm, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_STOP: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupIdle(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_SCATTER: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupScatter(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_CREATE_FORMATION: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupCreateFormation(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE: {
        if (G.TheInGameUI) G.TheInGameUI.clearPopupMessageData()
        break
      }

      case GameMessage_Type.MSG_DO_CHEER: {
        // All selected units play cheer animation.
        if (currentlySelectedGroup) currentlySelectedGroup.groupCheer(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_ENTER: {
        const enter = G.TheGameLogic!.findObjectByID(msg.getArgument(1)!.objectID)

        if (enter === null) break

        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupEnter(enter, CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_EXIT: {
        const objectWantingToExit = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)
        const objectContainingExiter = getSingleObjectFromSelection(currentlySelectedGroup)

        if (objectWantingToExit === null) break

        if (objectContainingExiter === null) break

        // sanity, the player must actually control this object
        if (!areTogether(objectWantingToExit.getControllingPlayer(), thisPlayer)) break

        objectWantingToExit.releaseWeaponLock(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.

        // Just like Enter, Exit needs to know the thing to exit. This can no longer be assumed because of the Tunnel system.
        // If you do not specify the thing to Exit, it will Exit the thing it thinks it is in. For a tunnel network,
        // that will be the specific Tunnel it entered. (Scripts can talk directly to the guy to say Get Out Regardless)
        const ai = objectWantingToExit.getAIUpdateInterface()
        if (ai) ai.aiExit(objectContainingExiter, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_EVACUATE: {
        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupEvacuate(CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_EXECUTE_RAILED_TRANSPORT: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupExecuteRailedTransport(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_INTERNET_HACK: {
        if (currentlySelectedGroup) {
          currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
          currentlySelectedGroup.groupHackInternet(CommandSourceType.CMD_FROM_PLAYER)
        }
        break
      }

      case GameMessage_Type.MSG_GET_REPAIRED: {
        const repairDepot = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        if (repairDepot === null) break

        if (currentlySelectedGroup) currentlySelectedGroup.groupGetRepaired(repairDepot, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DOCK: {
        const dockBuilding = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        if (dockBuilding === null) break

        if (currentlySelectedGroup) currentlySelectedGroup.groupDock(dockBuilding, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_GET_HEALED: {
        const healDest = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        if (healDest === null) break

        // tell the currently selected group to enter the building for healing
        if (currentlySelectedGroup) currentlySelectedGroup.groupGetHealed(healDest, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_REPAIR: {
        const repairTarget = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        if (repairTarget === null) break

        // only one of the group will actually go ahead and do the repair
        if (currentlySelectedGroup) currentlySelectedGroup.groupRepair(repairTarget, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_RESUME_CONSTRUCTION: {
        const constructTarget = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        if (constructTarget === null) break

        // only one of the group will go off and resume construction on the target
        if (currentlySelectedGroup) currentlySelectedGroup.groupResumeConstruction(constructTarget, CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION: {
        const loc = msg.getArgument(0)!.location
        const spType = msg.getArgument(1)!.integer as SpecialPowerType

        const sourceID = msg.getArgument(2)!.objectID
        const source = G.TheGameLogic!.findObjectByID(sourceID)
        if (source !== null) {
          const theGroup = G.TheAI!.createGroup()!
          theGroup.add(source)
          theGroup.groupOverrideSpecialPowerDestination(spType, loc, CommandSourceType.CMD_FROM_PLAYER)
          G.TheAI!.destroyGroup(theGroup)
        } else {
          if (currentlySelectedGroup) currentlySelectedGroup.groupOverrideSpecialPowerDestination(spType, loc, CommandSourceType.CMD_FROM_PLAYER)
        }
        // The C++ lacks a break and goes on with the next case, where it takes the bits of location.x for the ID of an enemy. No object has such a number.
        break
      }

      case GameMessage_Type.MSG_DO_ATTACK_OBJECT: {
        const enemy = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        // Check enemy, as it is possible that he died this frame.
        if (enemy) {
          if (currentlySelectedGroup) {
            currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
            currentlySelectedGroup.groupAttackObject(enemy, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_PLAYER)
          }
        }
        break
      }

      case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT: {
        const enemy = G.TheGameLogic!.findObjectByID(msg.getArgument(0)!.objectID)

        // Check enemy, as it is possible that he died this frame.
        if (enemy) {
          if (currentlySelectedGroup) {
            currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
            currentlySelectedGroup.groupForceAttackObject(enemy, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_PLAYER)
          }
        }
        break
      }

      case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND: {
        const pos = msg.getArgument(0)!.location

        if (currentlySelectedGroup) {
          // This allows the toxin tractor to force attack while contaminating. The temporary lock fails whenever a permanent one is in effect,
          // so rangers and scud launchers keep their weapon.
          const forceAttackRequiresPrimaryWeapon = !currentlySelectedGroup.isIdle()
          if (forceAttackRequiresPrimaryWeapon) {
            currentlySelectedGroup.setWeaponLockForGroup(WeaponSlotType.PRIMARY_WEAPON, WeaponLockType.LOCKED_TEMPORARILY)
            currentlySelectedGroup.groupAttackPosition(pos, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_PLAYER)
            currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY)
          } else {
            currentlySelectedGroup.releaseWeaponLockForGroup(WeaponLockType.LOCKED_TEMPORARILY)
            currentlySelectedGroup.groupAttackPosition(pos, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_PLAYER)
          }
        }
        break
      }

      case GameMessage_Type.MSG_QUEUE_UPGRADE: {
        const upgradeT = G.TheUpgradeCenter!.findUpgradeByKey(msg.getArgument(1)!.integer)
        if (!upgradeT) break

        if (currentlySelectedGroup) currentlySelectedGroup.queueUpgrade(upgradeT)
        break
      }

      case GameMessage_Type.MSG_CANCEL_UPGRADE: {
        const producer = getSingleObjectFromSelection(currentlySelectedGroup)
        const upgradeT = G.TheUpgradeCenter!.findUpgradeByKey(msg.getArgument(0)!.integer)

        if (producer === null || upgradeT === null) break

        // the player must actually control the producer object
        if (producer.getControllingPlayer() !== thisPlayer) break

        // producer must have a production update
        const pu = producer.getProductionUpdateInterface()
        if (pu === null) break

        pu.cancelUpgrade(upgradeT)
        break
      }

      case GameMessage_Type.MSG_QUEUE_UNIT_CREATE: {
        const producer = getSingleObjectFromSelection(currentlySelectedGroup)

        // The ID of a template is an UnsignedShort.
        const whatToCreate = G.TheThingFactory!.findByTemplateID(msg.getArgument(0)!.integer & 0xffff)
        const productionID = msg.getArgument(1)!.integer as ProductionID

        if (producer === null || whatToCreate === null) break

        // get the production interface for the producer
        const pu = producer.getProductionUpdateInterface()
        if (pu === null) break

        // queue the build
        pu.queueCreateUnit(whatToCreate, productionID)
        break
      }

      case GameMessage_Type.MSG_CANCEL_UNIT_CREATE: {
        const producer = getSingleObjectFromSelection(currentlySelectedGroup)
        const productionID = msg.getArgument(0)!.integer as ProductionID

        if (producer === null) break

        // sanity, the player must control the producer
        if (producer.getControllingPlayer() !== thisPlayer) break

        // get the unit production interface
        const pu = producer.getProductionUpdateInterface()
        if (pu === null) return // not break, so the group of the selection is not destroyed

        // cancel the production
        pu.cancelUnitCreate(productionID)
        break
      }

      case GameMessage_Type.MSG_DOZER_CONSTRUCT:
      case GameMessage_Type.MSG_DOZER_CONSTRUCT_LINE: {
        // get player, what to place, and location
        const constructorObject = getSingleObjectFromSelection(currentlySelectedGroup)
        const place = G.TheThingFactory!.findByTemplateID(msg.getArgument(0)!.integer & 0xffff)
        const loc = msg.getArgument(1)!.location.clone()
        const angle = msg.getArgument(2)!.real

        if (place === null || constructorObject === null) break // These are not crashes, as the object may have died before this message came in

        if (msg.getType() === GameMessage_Type.MSG_DOZER_CONSTRUCT) {
          G.TheBuildAssistant!.buildObjectNow(constructorObject, place, loc, angle, constructorObject.getControllingPlayer())
        } else {
          // get the end of the line location in the world
          const locEnd = msg.getArgument(3)!.location.clone()

          // place the line of structures, the end location being present will make it happen
          G.TheBuildAssistant!.buildObjectLineNow(constructorObject, place, loc, locEnd, angle, constructorObject.getControllingPlayer())
        }

        // place the sound for putting a building down
        if (!G.TheNetwork || !constructorObject.isLocallyControlled()) sayBuildingPlaced(constructorObject)
        break
      }

      case GameMessage_Type.MSG_DOZER_CANCEL_CONSTRUCT: {
        // get the building to cancel construction on
        const building = getSingleObjectFromSelection(currentlySelectedGroup)
        if (building === null) break

        // the player sending this message must actually control this building
        if (building.getControllingPlayer() !== thisPlayer) break

        // Check to make sure it is actually under construction
        if (!building.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) break

        // OK, refund the money to the player, unless it is a rebuilding Hole.
        if (!building.testStatus(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)) {
          const money = thisPlayer.getMoney()!
          const amount = building.getTemplate()!.calcCostToBuild(thisPlayer) >>> 0
          money.deposit(amount)
        }

        // Killing the building will automatically cause the dozer also cancel its own building
        // behavior and it will go on its merry way doing other assigned tasks
        building.kill()
        break
      }

      case GameMessage_Type.MSG_SELL: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupSell(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      case GameMessage_Type.MSG_TOGGLE_OVERCHARGE: {
        if (currentlySelectedGroup) currentlySelectedGroup.groupToggleOvercharge(CommandSourceType.CMD_FROM_PLAYER)
        break
      }

      // No sound does exactly the same logical processing as the usual message. Just double them up.
      case GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND:
      case GameMessage_Type.MSG_CREATE_SELECTED_GROUP: {
        const createNewGroup = msg.getArgument(0)!.boolean
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())

        if (player === null) break

        let firstObject = true
        // In the C++ an order has 255 arguments at most, here thousands, and each costs something.
        const named = Large.on ? new Set<ObjectID>() : null

        for (let i = 1; i < msg.getArgumentCount(); ++i) {
          const id = msg.getArgument(i)!.objectID
          if (named?.has(id)) continue
          named?.add(id)
          const obj = G.TheGameLogic!.findObjectByID(id)
          if (!obj) continue

          G.TheGameLogic!.selectObjectFor(player, obj, createNewGroup && firstObject)
          firstObject = false
        }
        break
      }

      case GameMessage_Type.MSG_REMOVE_FROM_SELECTED_GROUP: {
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())

        if (player === null) break

        // The C++ makes a group of all that are chosen for each one that is taken out.
        if (Large.on) {
          const ids = new Set<ObjectID>()
          for (let i = 0; i < msg.getArgumentCount(); ++i) ids.add(msg.getArgument(i).objectID)
          player.m_currentSelection?.removeObjectIDs(ids)
          break
        }

        for (let i = 0; i < msg.getArgumentCount(); ++i) {
          const objID = msg.getArgument(i)!.objectID
          const objToRemove = G.TheGameLogic!.findObjectByID(objID)
          if (!objToRemove) continue

          G.TheGameLogic!.deselectObjectFor(player, objToRemove)
        }
        break
      }

      case GameMessage_Type.MSG_DESTROY_SELECTED_GROUP: {
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
        if (player !== null) player.setCurrentlySelectedAIGroup(null)
        break
      }

      case GameMessage_Type.MSG_SELECTED_GROUP_COMMAND:
        break

      case GameMessage_Type.MSG_PLACE_BEACON: {
        const playerTemplate = thisPlayer.getPlayerTemplate()
        if (playerTemplate === null) break // repair

        const pos = msg.getArgument(0)!.location.clone()
        const r = new Region3D()
        G.TheTerrainLogic!.getExtent(r)
        if (!r.isInRegionNoZ(pos)) pos.set(G.TheTerrainLogic!.findClosestEdgePoint(pos))
        const thing = G.TheThingFactory!.findTemplate(playerTemplate.getBeaconTemplate())
        if (thing && !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(thisPlayer)) {
          // how many does this player have active?
          const count = [0]
          thisPlayer.countObjectsByThingTemplate(1, [thing], false, count)
          if (count[0]! >= G.TheMultiplayerSettings!.getMaxBeaconsPerPlayer()) {
            if (thisPlayer === G.ThePlayerList!.getLocalPlayer()) {
              // tell the user
              G.TheInGameUI!.message(G.TheGameText!.fetch('GUI:TooManyBeacons'))

              // play a sound
              const aSound = (S.tooManyBeacons ??= new AudioEventRTS('BeaconPlacementFailed'))
              aSound.setPosition(pos)
              aSound.setPlayerIndex(thisPlayer.getPlayerIndex())
              G.TheAudio!.addAudioEvent(aSound)
            }
            break
          }
          const object = G.TheThingFactory!.newObject(thing, thisPlayer.getDefaultTeam())!
          object.setPosition(pos)
          object.setProducer(null)

          if (thisPlayer.getRelationship(G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam()) === Relationship.ALLIES || G.ThePlayerList!.getLocalPlayer()!.isPlayerObserver()) {
            if (!hearsOfBeacon(thisPlayer)) {
              G.TheControlBar!.markUIDirty()
              break
            }
            // tell the user
            const s = format(G.TheGameText!.fetch('GUI:BeaconPlaced'), thisPlayer.getPlayerDisplayName())
            G.TheInGameUI!.message(s)

            // play a sound
            const aSound = (S.beaconPlaced ??= new AudioEventRTS('BeaconPlaced'))
            aSound.setPlayerIndex(thisPlayer.getPlayerIndex())
            aSound.setPosition(pos)
            G.TheAudio!.addAudioEvent(aSound)

            // beacons are a rare event; play a nifty radar event thingie
            G.TheRadar!.createEvent(object.getPosition(), RadarEventType.RADAR_EVENT_INFORMATION)

            if (G.ThePlayerList!.getLocalPlayer()!.getRelationship(thisPlayer.getDefaultTeam()) === Relationship.ALLIES) G.TheEva!.setShouldPlay(EvaMessage.EVA_BeaconDetected)

            G.TheControlBar!.markUIDirty() // check if we should grey out the button
          } else {
            hideBeacons(object.getDrawable()!)
          }
        } else {
          // tell the user
          G.TheInGameUI!.message(G.TheGameText!.fetch('GUI:BeaconPlacementFailed'))

          // play a sound
          const aSound = (S.beaconPlacementFailed ??= new AudioEventRTS('BeaconPlacementFailed'))
          aSound.setPosition(pos)
          aSound.setPlayerIndex(thisPlayer.getPlayerIndex())
          G.TheAudio!.addAudioEvent(aSound)
        }
        break
      }

      case GameMessage_Type.MSG_REMOVE_BEACON: {
        const allSelectedObjects = G.TheAI!.createGroup()
        thisPlayer.getCurrentSelectionAsAIGroup(allSelectedObjects) // need to act on all objects, so we can hide teammates' beacons.
        if (allSelectedObjects) {
          for (const id of allSelectedObjects.getAllIDs()) {
            const beacon = this.findObjectByID(id)
            if (beacon) {
              const playerTemplate = beacon.getControllingPlayer()!.getPlayerTemplate()
              if (playerTemplate === null) continue // repair
              const thing = G.TheThingFactory!.findTemplate(playerTemplate.getBeaconTemplate())
              // that thing is asked for is a repair
              if (thing && thing.isEquivalentTo(beacon.getTemplate())) {
                if (beacon.getControllingPlayer() === thisPlayer) {
                  G.TheGameLogic!.destroyObject(beacon) // the owner is telling it to go away.  such is life.

                  G.TheControlBar!.markUIDirty() // check if we should un-grey out the button
                } else if (thisPlayer === G.ThePlayerList!.getLocalPlayer()) {
                  const beaconDrawable = beacon.getDrawable()
                  if (beaconDrawable) hideBeacons(beaconDrawable)
                }
              }
            }
          }
          // A group that has objects in it is left as it is.
          if (allSelectedObjects.isEmpty()) G.TheAI!.destroyGroup(allSelectedObjects)
        }
        break
      }

      case GameMessage_Type.MSG_SET_BEACON_TEXT: {
        const beaconTemplate = G.TheThingFactory!.findTemplate(thisPlayer.getPlayerTemplate()?.getBeaconTemplate() ?? '')
        if (currentlySelectedGroup && beaconTemplate) {
          for (const id of currentlySelectedGroup.getAllIDs()) {
            const beacon = this.findObjectByID(id)
            // Only at a beacon: the C++ writes it over any unit that the player has chosen.
            if (beacon && beaconTemplate.isEquivalentTo(beacon.getTemplate())) {
              const beaconDrawable = beacon.getDrawable()
              if (beaconDrawable) {
                let written = ''
                for (let i = 0; i < msg.getArgumentCount(); i++) {
                  const c = msg.getArgument(i)!.wChar
                  if (c !== 0) written += String.fromCharCode(c)
                }
                const s = textOfBeacon(thisPlayer, written)

                if (s === '') beaconDrawable.clearCaptionText()
                else beaconDrawable.setCaptionText(s)
              }
            }
          }
        }
        break
      }

      case GameMessage_Type.MSG_SELF_DESTRUCT: {
        if (msg.getArgument(0)!.boolean) {
          // Not in the C++: in a mission that several play with an army each it goes to the first of them who has his still. Where there is none it stands, for whoever comes back.
          const party = G.TheScriptEngine!.m_party?.members ?? []
          if (party.includes(thisPlayer)) {
            const heir = party.find(it => it !== thisPlayer && !it.m_isPlayerDead)
            if (!heir) break
            leaveTo(heir, thisPlayer)
            thisPlayer.killPlayer()
            break
          }
          // transfer control to any living ally
          let i: number
          for (i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
            if (i !== msg.getPlayerIndex()) {
              const otherPlayer = G.ThePlayerList!.getNthPlayer(i)!
              if (thisPlayer.getRelationship(otherPlayer.getDefaultTeam()) === Relationship.ALLIES && otherPlayer.getRelationship(thisPlayer.getDefaultTeam()) === Relationship.ALLIES) {
                if (G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(otherPlayer)) continue

                // a living ally!  hooray!
                otherPlayer.transferAssetsFromThat(thisPlayer)
                thisPlayer.killPlayer() // just to be safe (and to kill beacons etc that don't transfer)
                break
              }
            }
          }
          if (i === G.ThePlayerList!.getPlayerCount()) {
            // didn't find any allies.  die, loner!
            thisPlayer.killPlayer()
          }
        } else {
          thisPlayer.killPlayer()
        }
        break
      }

      case MSG_TAKE_OVER: {
        takeOver(thisPlayer, msg.getArgument(0)!.integer as GameDifficulty)
        break
      }

      case MSG_HAND_BACK: {
        handBack(thisPlayer)
        break
      }

      case GameMessage_Type.MSG_SET_REPLAY_CAMERA: {
        if (G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheWritableGlobalData!.m_useCameraInReplay && G.TheControlBar!.getObserverLookAtPlayer() === thisPlayer) {
          if (G.TheTacticalView!.isCameraMovementFinished()) {
            const loc = new ViewLocation()
            const pos = msg.getArgument(0)!.location
            const angle = msg.getArgument(1)!.real
            const pitch = msg.getArgument(2)!.real
            const zoom = msg.getArgument(3)!.real
            loc.init(pos.x, pos.y, pos.z, angle, pitch, zoom)
            G.TheTacticalView!.setLocation(loc)

            if (!G.TheLookAtTranslator!.hasMouseMovedRecently()) {
              G.TheMouse!.setCursor(msg.getArgument(4)!.integer as Mouse_MouseCursor)
              const mousePos = msg.getArgument(5)!.pixel.clone()
              G.TheMouse!.setPosition(mousePos.x, mousePos.y)
              G.TheLookAtTranslator!.setCurrentPos(mousePos)
            }
          }
        }
        break
      }

      case GameMessage_Type.MSG_CREATE_TEAM0:
      case GameMessage_Type.MSG_CREATE_TEAM1:
      case GameMessage_Type.MSG_CREATE_TEAM2:
      case GameMessage_Type.MSG_CREATE_TEAM3:
      case GameMessage_Type.MSG_CREATE_TEAM4:
      case GameMessage_Type.MSG_CREATE_TEAM5:
      case GameMessage_Type.MSG_CREATE_TEAM6:
      case GameMessage_Type.MSG_CREATE_TEAM7:
      case GameMessage_Type.MSG_CREATE_TEAM8:
      case GameMessage_Type.MSG_CREATE_TEAM9: {
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
        if (player === null) break

        player.processCreateTeamGameMessage(msg.getType() - GameMessage_Type.MSG_CREATE_TEAM0, msg)
        break
      }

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
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
        if (player === null) break

        player.processSelectTeamGameMessage(msg.getType() - GameMessage_Type.MSG_SELECT_TEAM0, msg)
        break
      }

      case GameMessage_Type.MSG_ADD_TEAM0:
      case GameMessage_Type.MSG_ADD_TEAM1:
      case GameMessage_Type.MSG_ADD_TEAM2:
      case GameMessage_Type.MSG_ADD_TEAM3:
      case GameMessage_Type.MSG_ADD_TEAM4:
      case GameMessage_Type.MSG_ADD_TEAM5:
      case GameMessage_Type.MSG_ADD_TEAM6:
      case GameMessage_Type.MSG_ADD_TEAM7:
      case GameMessage_Type.MSG_ADD_TEAM8:
      case GameMessage_Type.MSG_ADD_TEAM9: {
        const player = G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex())
        if (player === null) break

        player.processAddTeamGameMessage(msg.getType() - GameMessage_Type.MSG_ADD_TEAM0, msg)
        break
      }

      case GameMessage_Type.MSG_LOGIC_CRC: {
        if (G.TheRecorder && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) {
          const newCRC = msg.getArgument(0)!.integer >>> 0
          G.TheRecorder.handleCRCMessage(newCRC, thisPlayer.getPlayerIndex(), msg.getArgument(1)!.boolean)
        }
        break
      }

      case GameMessage_Type.MSG_PURCHASE_SCIENCE: {
        const science = msg.getArgument(0)!.integer

        if (science === ScienceType.SCIENCE_INVALID) break

        thisPlayer.attemptToPurchaseScience(science)
        break
      }
    }

    // A group whose last object has gone while the message was dealt with has destroyed itself. The reference stops here, where the C++ goes on with the dead one.
    if (currentlySelectedGroup && currentlySelectedGroup.getCount() === 0) return

    if (currentlySelectedGroup && G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheWritableGlobalData!.m_useCameraInReplay && G.TheControlBar!.getObserverLookAtPlayer() === thisPlayer) {
      const selectedObjects = currentlySelectedGroup.getAllIDs()
      G.TheInGameUI!.deselectAllDrawables()
      for (const id of selectedObjects) {
        const obj = this.findObjectByID(id)
        if (obj) {
          const draw = obj.getDrawable()
          if (draw) G.TheInGameUI!.selectDrawable(draw)
        }
      }
    }

    if (currentlySelectedGroup !== null) G.TheAI!.destroyGroup(currentlySelectedGroup)
  }
}
mixin(GameLogic, GameLogic_Dispatch)
