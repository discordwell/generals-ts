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

// Translated to TypeScript and changed: HintSpy.h and HintSpy.cpp.

import { G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type } from './all.ts'

export class HintSpyTranslator extends GameMessageTranslator {
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE

    switch (msg.getType()) {
      case GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT:
        G.TheInGameUI!.createMouseoverHint(msg)

        disp = GameMessageDisposition.DESTROY_MESSAGE // hint no longer needed by anyone.  Eat it.
        break
      case GameMessage_Type.MSG_MOUSEOVER_LOCATION_HINT:
        G.TheInGameUI!.createMouseoverHint(msg)

        disp = GameMessageDisposition.DESTROY_MESSAGE // hint no longer needed by anyone.  Eat it.
        break

      case GameMessage_Type.MSG_DEFECTOR_HINT:
      case GameMessage_Type.MSG_DO_MOVETO_HINT:
      case GameMessage_Type.MSG_DO_ATTACKMOVETO_HINT:
      case GameMessage_Type.MSG_DO_ATTACK_OBJECT_HINT:
      case GameMessage_Type.MSG_DO_ATTACK_OBJECT_AFTER_MOVING_HINT:
      case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT_HINT:
      case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND_HINT:
      case GameMessage_Type.MSG_ADD_WAYPOINT_HINT:
      case GameMessage_Type.MSG_GET_REPAIRED_HINT:
      case GameMessage_Type.MSG_DOCK_HINT:
      case GameMessage_Type.MSG_GET_HEALED_HINT:
      case GameMessage_Type.MSG_DO_REPAIR_HINT:
      case GameMessage_Type.MSG_RESUME_CONSTRUCTION_HINT:
      case GameMessage_Type.MSG_ENTER_HINT:
      case GameMessage_Type.MSG_HIJACK_HINT:
      case GameMessage_Type.MSG_SABOTAGE_HINT:
      case GameMessage_Type.MSG_CONVERT_TO_CARBOMB_HINT:
      case GameMessage_Type.MSG_VALID_GUICOMMAND_HINT:
      case GameMessage_Type.MSG_INVALID_GUICOMMAND_HINT:
      case GameMessage_Type.MSG_CAPTUREBUILDING_HINT:
      case GameMessage_Type.MSG_HACK_HINT:
      case GameMessage_Type.MSG_SET_RALLY_POINT_HINT:
      case GameMessage_Type.MSG_IMPOSSIBLE_ATTACK_HINT:
      case GameMessage_Type.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION_HINT:
      case GameMessage_Type.MSG_DO_SALVAGE_HINT:
      case GameMessage_Type.MSG_DO_INVALID_HINT:
        G.TheInGameUI!.createCommandHint(msg)
        disp = GameMessageDisposition.DESTROY_MESSAGE // hint no longer needed by anyone.  Eat it.
        break

      case GameMessage_Type.MSG_AREA_SELECTION_HINT:
        G.TheInGameUI!.beginAreaSelectHint(msg)
        break

      // An AREA_SELECTION_HINT is always followed by an AREA_SELECTION, so
      // watch for it to stop hinting.
      case GameMessage_Type.MSG_AREA_SELECTION:
        G.TheInGameUI!.endAreaSelectHint(msg)
        break

      case GameMessage_Type.MSG_DO_MOVETO:
      case GameMessage_Type.MSG_DO_ATTACKMOVETO:
      case GameMessage_Type.MSG_DO_FORCEMOVETO:
      case GameMessage_Type.MSG_ADD_WAYPOINT:
        G.TheInGameUI!.createMoveHint(msg)
        break

      case GameMessage_Type.MSG_DO_ATTACK_OBJECT:
        G.TheInGameUI!.createAttackHint(msg)
        break

      case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND:
      case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT:
        G.TheInGameUI!.createForceAttackHint(msg)
        break

      case GameMessage_Type.MSG_ENTER:
        G.TheInGameUI!.createGarrisonHint(msg)
        break
    }
    return disp
  }
  override destroy(): void { super.destroy() }
}
