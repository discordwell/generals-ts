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

// Translated to TypeScript and changed: GUICommandTranslator.h and GUICommandTranslator.cpp. The constructor of PickAndPlayInfo stands with its class in commandxlat.ts.

import {
  COMMAND_OPTION_NEED_OBJECT_TARGET, type CommandButton, CommandOption, Coord3D, G, GUICommandType, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, GuardMode,
  type ICoord2D, type Object, ObjectID, PickAndPlayInfo, PickType, answerRallyPoint, pickAndPlayUnitVoiceResponse,
} from './all.ts'

/** Actions that require additional clicks in the world, like selecting a target object or location. COMMAND_INCOMPLETE is never given. */
const COMMAND_COMPLETE = 1
type CommandStatus = 0 | 1

/** Is the object under the mouse position a valid target for the command */
function validUnderCursor(mouse: ICoord2D, command: CommandButton, pickType: number): Object | null {
  let pickObj: Object | null = null

  // pick a drawable at the mouse location
  const pick = G.TheTacticalView!.pickDrawable(mouse, false, pickType)

  // only continue if there is something there
  if (pick && pick.getObject()) {
    const player = G.ThePlayerList!.getLocalPlayer()

    // get object we picked
    pickObj = pick.getObject()

    if (!command.isValidObjectTarget(player, pickObj)) pickObj = null
  }

  return pickObj
}

function doFireWeaponCommand(command: CommandButton, mouse: ICoord2D): CommandStatus {
  const TheInGameUI = G.TheInGameUI!
  //
  // for single object selections sanity check for illegal object and
  // bail along the way
  //
  if (TheInGameUI.getSelectCount() === 1) {
    const draw = TheInGameUI.getFirstSelectedDrawable()

    // sanity
    if (draw === null || draw.getObject() === null) return COMMAND_COMPLETE
  }

  // create message and send to the logic
  if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
    const world = new Coord3D()

    // translate the mouse location into world coords
    G.TheTacticalView!.screenToTerrain(mouse, world)

    // create the message and append arguments
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION)
    msg.appendIntegerArgument(command.getWeaponSlot())
    msg.appendLocationArgument(world)
    msg.appendIntegerArgument(command.getMaxShotsToFire())

    //Also append the object ID (incase weapon doesn't like obstacles on land).
    const target = validUnderCursor(mouse, command, PickType.PICK_TYPE_SELECTABLE)
    const targetID = target ? target.getID() : ObjectID.INVALID_ID
    msg.appendObjectIDArgument(targetID)
  } else if (command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
    // setup the pick type ... some commands allow us to target shrubbery
    let pickType: number = PickType.PICK_TYPE_SELECTABLE

    if (command.getOptions() & CommandOption.ALLOW_SHRUBBERY_TARGET) pickType |= PickType.PICK_TYPE_SHRUBBERY

    if (command.getOptions() & CommandOption.ALLOW_MINE_TARGET) pickType |= PickType.PICK_TYPE_MINES

    // get the target object under the cursor
    const target = validUnderCursor(mouse, command, pickType)

    // only continue if the object meets all the command criteria
    if (target) {
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_WEAPON_AT_OBJECT)
      msg.appendIntegerArgument(command.getWeaponSlot())
      msg.appendObjectIDArgument(target.getID())
      msg.appendIntegerArgument(command.getMaxShotsToFire())
    }
  } else {
    //This could be legit now -- think of firing a self destruct weapon
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_WEAPON)
    msg.appendIntegerArgument(command.getWeaponSlot())
    msg.appendIntegerArgument(command.getMaxShotsToFire())
  }

  return COMMAND_COMPLETE
}

function doGuardCommand(command: CommandButton, guardMode: GuardMode, mouse: ICoord2D): CommandStatus {
  const TheInGameUI = G.TheInGameUI!
  if (TheInGameUI.getSelectCount() === 0) return COMMAND_COMPLETE

  let msg: GameMessage | null = null

  if (command.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
    // get the target object under the cursor
    const target = validUnderCursor(mouse, command, PickType.PICK_TYPE_SELECTABLE)
    if (target) {
      msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_GUARD_OBJECT)
      msg.appendObjectIDArgument(target.getID())
      msg.appendIntegerArgument(guardMode)
      pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), GameMessage_Type.MSG_DO_GUARD_OBJECT)
    }
  }

  if (msg === null) {
    const world = new Coord3D()
    if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
      // translate the mouse location into world coords
      G.TheTacticalView!.screenToTerrain(mouse, world)
    } else {
      const draw = TheInGameUI.getFirstSelectedDrawable()
      if (draw === null || draw.getObject() === null) return COMMAND_COMPLETE
      world.set(draw.getObject()!.getPosition())
    }

    // create the message and append arguments
    msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_GUARD_POSITION)
    msg.appendLocationArgument(world)
    msg.appendIntegerArgument(guardMode)
    pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), GameMessage_Type.MSG_DO_GUARD_POSITION)
  }

  return COMMAND_COMPLETE
}

function doAttackMoveCommand(command: CommandButton, mouse: ICoord2D): CommandStatus {
  const draw = G.TheInGameUI!.getFirstSelectedDrawable()

  // sanity
  if (draw === null || draw.getObject() === null) return COMMAND_COMPLETE

  // convert mouse point to world coords
  const world = new Coord3D()
  G.TheTacticalView!.screenToTerrain(mouse, world)

  // send the message
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_ATTACKMOVETO)
  msg.appendLocationArgument(world)

  // Play the unit voice response
  pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedDrawables(), GameMessage_Type.MSG_DO_ATTACKMOVETO)

  return COMMAND_COMPLETE
}

/** Do the set rally point command */
function doSetRallyPointCommand(command: CommandButton, mouse: ICoord2D): CommandStatus {
  //
  // we can only set rally points for structures ... and we never multiple select structures
  // so we must be sure there is only one thing selected (that thing we will set the point on)
  //
  const draw = G.TheInGameUI!.getFirstSelectedDrawable()

  // sanity
  if (draw === null || draw.getObject() === null) return COMMAND_COMPLETE

  // convert mouse point to world coords
  const world = new Coord3D()
  G.TheTacticalView!.screenToTerrain(mouse, world)

  // send the message to set the rally point
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SET_RALLY_POINT)
  msg.appendObjectIDArgument(draw.getObject()!.getID())
  msg.appendLocationArgument(world)
  answerRallyPoint(draw.getObject()!, world)

  return COMMAND_COMPLETE
}

/** Do the beacon placement command */
function doPlaceBeacon(command: CommandButton, mouse: ICoord2D): CommandStatus {
  // convert mouse point to world coords
  const world = new Coord3D()
  G.TheTacticalView!.screenToTerrain(mouse, world)

  // send the message to place the beacon
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_PLACE_BEACON)
  msg.appendLocationArgument(world)

  return COMMAND_COMPLETE
}

export class GUICommandTranslator extends GameMessageTranslator {
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const TheInGameUI = G.TheInGameUI!

    // only pay attention to clicks in this translator if there is a pending GUI command
    const command = TheInGameUI.getGUICommand()
    if (command === null) return disp

    switch (msg.getType()) {
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
        //
        // it is necessary to use this input when there is a pending gui command, we don't wan't
        // it to fall through to the rest of the system when we're in pending gui command "mode"
        // because things like selection rectangles will start when we want to stay totally
        // within the gui command "mode" here
        //
        disp = GameMessageDisposition.DESTROY_MESSAGE

        break

      case GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK:
      case GameMessage_Type.MSG_MOUSE_LEFT_CLICK: {
        let commandStatus: CommandStatus = COMMAND_COMPLETE
        const mouse = msg.getArgument(0).pixelRegion.hi

        // do the command action
        if (!command.isContextCommand()) {
          switch (command.getCommandType()) {
            case GUICommandType.GUI_COMMAND_FIRE_WEAPON: {
              commandStatus = doFireWeaponCommand(command, mouse)

              const info = new PickAndPlayInfo()
              info.m_weaponSlot = command.getWeaponSlot()

              pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), GameMessage_Type.MSG_DO_WEAPON_AT_LOCATION, info)
              break
            }

            case GUICommandType.GUI_COMMAND_EVACUATE:
              if (command.getOptions() & CommandOption.NEED_TARGET_POS) {
                const worldPos = new Coord3D()

                G.TheTacticalView!.screenToTerrain(mouse, worldPos)

                const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_EVACUATE)
                msg.appendLocationArgument(worldPos)

                pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), GameMessage_Type.MSG_EVACUATE)

                commandStatus = COMMAND_COMPLETE
              }

              break

            case GUICommandType.GUI_COMMAND_GUARD:
              commandStatus = doGuardCommand(command, GuardMode.GUARDMODE_NORMAL, mouse)
              break

            case GUICommandType.GUI_COMMAND_GUARD_WITHOUT_PURSUIT:
              commandStatus = doGuardCommand(command, GuardMode.GUARDMODE_GUARD_WITHOUT_PURSUIT, mouse)
              break

            case GUICommandType.GUI_COMMAND_GUARD_FLYING_UNITS_ONLY:
              commandStatus = doGuardCommand(command, GuardMode.GUARDMODE_GUARD_FLYING_UNITS_ONLY, mouse)
              break

            //Special weapons are now always context commands...
            case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
            case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT:
              return GameMessageDisposition.KEEP_MESSAGE

            case GUICommandType.GUI_COMMAND_ATTACK_MOVE:
              commandStatus = doAttackMoveCommand(command, mouse)
              break

            case GUICommandType.GUI_COMMAND_SET_RALLY_POINT:
              commandStatus = doSetRallyPointCommand(command, mouse)
              break

            case GUICommandType.GUICOMMANDMODE_PLACE_BEACON:
              commandStatus = doPlaceBeacon(command, mouse)
              break
          }

          // used the input
          disp = GameMessageDisposition.DESTROY_MESSAGE

          // get out of GUI command mode if we completed the command one way or another
          if (commandStatus === COMMAND_COMPLETE) {
            TheInGameUI.setPreventLeftClickDeselectionInAlternateMouseModeForOneClick(true)
            TheInGameUI.setGUICommand(null)
          }
        }

        break
      }
    }

    // If we're destroying the message, it means we used it. Therefore, destroy the current
    // attack move instruction as well.
    if (disp === GameMessageDisposition.DESTROY_MESSAGE) TheInGameUI.clearAttackMoveToMode()

    return disp
  }
}
