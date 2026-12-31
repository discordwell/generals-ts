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

// Translated in part to TypeScript and changed: PlaceEventTranslator.h and PlaceEventTranslator.cpp. What the mouse does is not translated yet.

import { type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, untranslated } from './all.ts'

export class PlaceEventTranslator extends GameMessageTranslator {
  m_frameOfUpButton: number = 0
  constructor() {
    super()
    this.m_frameOfUpButton = -1
  }
  override destroy(): void { super.destroy() }
  /** Translator to process raw input messages into the "place something" message(s) */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    switch (msg.getType()) {
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
      case GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK:
      case GameMessage_Type.MSG_MOUSE_LEFT_CLICK:
      case GameMessage_Type.MSG_RAW_MOUSE_POSITION:
        return untranslated('PlaceEventTranslator::translateGameMessage, mouse')
    }

    return GameMessageDisposition.KEEP_MESSAGE
  }
}
