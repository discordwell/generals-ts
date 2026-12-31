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

// Translated in part to TypeScript and changed: SelectionXlat.h and SelectionXlat.cpp. What the mouse and the keys do is not translated yet.

import { Coord3D, type Drawable, G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D, type ThingTemplate, untranslated } from './all.ts'

/** The cases of the C++'s switch. */
const untranslatedMessages: ReadonlySet<GameMessage_Type> = new Set([
  GameMessage_Type.MSG_META_BEGIN_FORCEATTACK, GameMessage_Type.MSG_META_END_FORCEATTACK, GameMessage_Type.MSG_RAW_MOUSE_POSITION, GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK,
  GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT, GameMessage_Type.MSG_MOUSE_LEFT_CLICK, GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN, GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP,
  GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN, GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP, GameMessage_Type.MSG_META_CREATE_TEAM0, GameMessage_Type.MSG_META_CREATE_TEAM1,
  GameMessage_Type.MSG_META_CREATE_TEAM2, GameMessage_Type.MSG_META_CREATE_TEAM3, GameMessage_Type.MSG_META_CREATE_TEAM4, GameMessage_Type.MSG_META_CREATE_TEAM5,
  GameMessage_Type.MSG_META_CREATE_TEAM6, GameMessage_Type.MSG_META_CREATE_TEAM7, GameMessage_Type.MSG_META_CREATE_TEAM8, GameMessage_Type.MSG_META_CREATE_TEAM9,
  GameMessage_Type.MSG_META_SELECT_TEAM0, GameMessage_Type.MSG_META_SELECT_TEAM1, GameMessage_Type.MSG_META_SELECT_TEAM2, GameMessage_Type.MSG_META_SELECT_TEAM3,
  GameMessage_Type.MSG_META_SELECT_TEAM4, GameMessage_Type.MSG_META_SELECT_TEAM5, GameMessage_Type.MSG_META_SELECT_TEAM6, GameMessage_Type.MSG_META_SELECT_TEAM7,
  GameMessage_Type.MSG_META_SELECT_TEAM8, GameMessage_Type.MSG_META_SELECT_TEAM9, GameMessage_Type.MSG_META_ADD_TEAM0, GameMessage_Type.MSG_META_ADD_TEAM1,
  GameMessage_Type.MSG_META_ADD_TEAM2, GameMessage_Type.MSG_META_ADD_TEAM3, GameMessage_Type.MSG_META_ADD_TEAM4, GameMessage_Type.MSG_META_ADD_TEAM5, GameMessage_Type.MSG_META_ADD_TEAM6,
  GameMessage_Type.MSG_META_ADD_TEAM7, GameMessage_Type.MSG_META_ADD_TEAM8, GameMessage_Type.MSG_META_ADD_TEAM9, GameMessage_Type.MSG_META_VIEW_TEAM0, GameMessage_Type.MSG_META_VIEW_TEAM1,
  GameMessage_Type.MSG_META_VIEW_TEAM2, GameMessage_Type.MSG_META_VIEW_TEAM3, GameMessage_Type.MSG_META_VIEW_TEAM4, GameMessage_Type.MSG_META_VIEW_TEAM5,
  GameMessage_Type.MSG_META_VIEW_TEAM6, GameMessage_Type.MSG_META_VIEW_TEAM7, GameMessage_Type.MSG_META_VIEW_TEAM8, GameMessage_Type.MSG_META_VIEW_TEAM9, GameMessage_Type.MSG_META_OPTIONS,
])

export class SelectionTranslator extends GameMessageTranslator {
  m_leftMouseButtonIsDown: boolean = false
  m_dragSelecting: boolean = false
  m_lastGroupSelTime: number = 0
  m_lastGroupSelGroup: number = 0
  m_selectFeedbackAnchor: ICoord2D = new ICoord2D()
  m_deselectFeedbackAnchor: ICoord2D = new ICoord2D()
  m_displayedMaxWarning: boolean = false
  m_lastClick: number = 0
  m_selectCountMap: Map<ThingTemplate | null, number> = new Map()
  m_deselectDownCameraPosition: Coord3D = new Coord3D()
  constructor() {
    super()
    this.m_lastGroupSelGroup = -1

    G.TheSelectionTranslator = this
  }
  selectFriends(draw: Drawable | null, createTeamMsg: GameMessage | null, dragSelecting: boolean): boolean { return untranslated('SelectionTranslator::selectFriends') }
  killThemKillThemAll(draw: Drawable | null, killThemAllMsg: GameMessage | null): boolean { return untranslated('SelectionTranslator::killThemKillThemAll') }
  override destroy(): void { super.destroy() }
  /**
   * The SelectionTranslator is responsible for all selection semantics,
   * including click selection, area drag selection, right-click de-selection,
   * and CTRL-key group selection.
   */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    if (!G.TheInGameUI!.getInputEnabled()) {
      // Keep the message so the other translaters (WindowXlat) can handle.
      if (this.m_dragSelecting) {
        // Turn off drag select
        this.m_dragSelecting = false
        G.TheInGameUI!.setSelecting(false)
        G.TheInGameUI!.endAreaSelectHint(null)
        G.TheTacticalView!.setMouseLock(false)
      }
      return GameMessageDisposition.KEEP_MESSAGE
    }

    if (untranslatedMessages.has(msg.getType())) return untranslated('SelectionTranslator::translateGameMessage, mouse and keys')

    return GameMessageDisposition.KEEP_MESSAGE
  }
  setDragSelecting(dragSelect: boolean): void { this.m_dragSelecting = dragSelect }
  setLeftMouseButton(state: boolean): void { this.m_leftMouseButtonIsDown = state }
}

export function CanSelectDrawable(draw: Drawable | null, dragSelecting: boolean): boolean { return untranslated('CanSelectDrawable') }
