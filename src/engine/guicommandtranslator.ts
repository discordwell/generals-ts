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

// Translated in part to TypeScript and changed: GUICommandTranslator.h and GUICommandTranslator.cpp. What happens while a command waits for its target is not translated yet.

import { G, type GameMessage, GameMessageDisposition, GameMessageTranslator, untranslated } from './all.ts'

export class GUICommandTranslator extends GameMessageTranslator {
  override destroy(): void { super.destroy() }
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    // only pay attention to clicks in this translator if there is a pending GUI command
    const command = G.TheInGameUI!.getGUICommand()
    if (command === null) return GameMessageDisposition.KEEP_MESSAGE

    return untranslated('GUICommandTranslator::translateGameMessage, with a pending command')
  }
}
