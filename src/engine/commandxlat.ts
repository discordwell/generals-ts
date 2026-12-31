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

// Translated in part to TypeScript and changed: CommandXlat.h and CommandXlat.cpp. What the player orders with the mouse and the keys is not translated yet.

import {
  type CommandButton, type CommandTranslator_CommandEvaluateType, type Coord3D, type Drawable, G, type GUICommandType, type GameMessage, GameMessageDisposition, GameMessageTranslator,
  GameMessage_Type, ICoord2D, type Object, SpecialPowerType, type WeaponSlotType, untranslated,
} from './all.ts'

/** The cases of the C++'s switch that are missing below. */
const untranslatedMessages: ReadonlySet<GameMessage_Type> = new Set([
  GameMessage_Type.MSG_META_SELECT_MATCHING_UNITS, GameMessage_Type.MSG_META_SELECT_NEXT_UNIT, GameMessage_Type.MSG_META_SELECT_PREV_UNIT, GameMessage_Type.MSG_META_SELECT_NEXT_WORKER,
  GameMessage_Type.MSG_META_SELECT_PREV_WORKER, GameMessage_Type.MSG_META_SELECT_HERO, GameMessage_Type.MSG_META_VIEW_COMMAND_CENTER, GameMessage_Type.MSG_META_VIEW_LAST_RADAR_EVENT,
  GameMessage_Type.MSG_META_SELECT_ALL, GameMessage_Type.MSG_META_SELECT_ALL_AIRCRAFT, GameMessage_Type.MSG_META_SCATTER, GameMessage_Type.MSG_META_STOP,
  GameMessage_Type.MSG_META_CREATE_FORMATION, GameMessage_Type.MSG_META_DEPLOY, GameMessage_Type.MSG_META_FOLLOW, GameMessage_Type.MSG_META_CHAT_ALLIES,
  GameMessage_Type.MSG_META_CHAT_EVERYONE, GameMessage_Type.MSG_META_DIPLOMACY, GameMessage_Type.MSG_META_PLACE_BEACON, GameMessage_Type.MSG_META_REMOVE_BEACON,
  GameMessage_Type.MSG_META_OPTIONS, GameMessage_Type.MSG_META_TOGGLE_LOWER_DETAILS, GameMessage_Type.MSG_META_TOGGLE_CONTROL_BAR, GameMessage_Type.MSG_META_TOGGLE_ATTACKMOVE,
  GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_LEFT, GameMessage_Type.MSG_META_END_CAMERA_ROTATE_LEFT, GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_RIGHT,
  GameMessage_Type.MSG_META_END_CAMERA_ROTATE_RIGHT, GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_IN, GameMessage_Type.MSG_META_END_CAMERA_ZOOM_IN,
  GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_OUT, GameMessage_Type.MSG_META_END_CAMERA_ZOOM_OUT, GameMessage_Type.MSG_META_CAMERA_RESET,
  GameMessage_Type.MSG_META_TOGGLE_CAMERA_TRACKING_DRAWABLE, GameMessage_Type.MSG_META_TOGGLE_FAST_FORWARD_REPLAY, GameMessage_Type.MSG_META_BEGIN_FORCEMOVE,
  GameMessage_Type.MSG_META_END_FORCEMOVE, GameMessage_Type.MSG_META_BEGIN_WAYPOINTS, GameMessage_Type.MSG_META_BEGIN_PREFER_SELECTION, GameMessage_Type.MSG_META_END_PREFER_SELECTION,
  GameMessage_Type.MSG_META_END_WAYPOINTS, GameMessage_Type.MSG_META_BEGIN_FORCEATTACK, GameMessage_Type.MSG_META_END_FORCEATTACK, GameMessage_Type.MSG_META_ALL_CHEER,
  GameMessage_Type.MSG_META_TAKE_SCREENSHOT, GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT, GameMessage_Type.MSG_MOUSEOVER_LOCATION_HINT, GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN,
  GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP, GameMessage_Type.MSG_MOUSE_RIGHT_DOUBLE_CLICK, GameMessage_Type.MSG_MOUSE_RIGHT_CLICK, GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK,
  GameMessage_Type.MSG_MOUSE_LEFT_CLICK, GameMessage_Type.MSG_META_DEMO_INSTANT_QUIT,
])

function isSystemMessage(msg: GameMessage | null): boolean {
  if (!msg) {
    return false
  }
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

export class CommandTranslator extends GameMessageTranslator {
  m_objective: number = 0
  m_teamExists: boolean = false
  m_mouseRightDragAnchor: ICoord2D = new ICoord2D()
  m_mouseRightDragLift: ICoord2D = new ICoord2D()
  m_mouseRightDown: number = 0
  m_mouseRightUp: number = 0
  override destroy(): void { super.destroy() }
  evaluateForceAttack(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::evaluateForceAttack') }
  evaluateContextCommand(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::evaluateContextCommand') }
  createMoveToLocationMessage(draw: Drawable | null, dest: Coord3D | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createMoveToLocationMessage') }
  createAttackMessage(draw: Drawable | null, other: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createAttackMessage') }
  createEnterMessage(enter: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createEnterMessage') }
  issueMoveToLocationCommand(pos: Coord3D | null, drawableInWay: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::issueMoveToLocationCommand') }
  issueAttackCommand(target: Drawable | null, commandType: CommandTranslator_CommandEvaluateType, command?: GUICommandType): GameMessage_Type { return untranslated('CommandTranslator::issueAttackCommand') }
  issueSpecialPowerCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null, ignoreSelObj: Object | null): GameMessage_Type { return untranslated('CommandTranslator::issueSpecialPowerCommand') }
  issueFireWeaponCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type { return untranslated('CommandTranslator::issueFireWeaponCommand') }
  issueCombatDropCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type { return untranslated('CommandTranslator::issueCombatDropCommand') }
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    const t = msg.getType()
    const disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    // We want to always be able to get to the options menu even during no input times and a clear game data message should always go through
    if (t !== GameMessage_Type.MSG_META_OPTIONS && t !== GameMessage_Type.MSG_CLEAR_GAME_DATA && !G.TheInGameUI!.getInputEnabled() && !isSystemMessage(msg)) {
      return GameMessageDisposition.DESTROY_MESSAGE
    }

    switch (t) {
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
        const listOfUnits = G.TheInGameUI!.getAllSelectedDrawables()!.filter(draw => draw!.getObject() && draw!.getObject()!.isLocallyControlled())
        if (listOfUnits.length !== 0) {
          pickAndPlayUnitVoiceResponse(listOfUnits, GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
        }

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

      default:
        if (untranslatedMessages.has(t)) return untranslated('CommandTranslator::translateGameMessage, mouse and keys')
    }

    return disp
  }
}

export class PickAndPlayInfo {
  m_air: boolean = false
  m_drawTarget: Drawable | null = null
  m_weaponSlot: WeaponSlotType | null = null
  m_specialPowerType: SpecialPowerType = 0 as SpecialPowerType
  constructor() {
    this.m_specialPowerType = SpecialPowerType.SPECIAL_INVALID
  }
}

export function pickAndPlayUnitVoiceResponse(list: (Drawable | null)[] | null, msgType: GameMessage_Type, info?: PickAndPlayInfo | null): void { return untranslated('pickAndPlayUnitVoiceResponse') }
