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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/PlaceEventTranslator.h. Take this line away when the file is translated.

import { GameMessage, GameMessageDisposition, GameMessageTranslator, untranslated } from './all.ts'

export class PlaceEventTranslator extends GameMessageTranslator {
  m_frameOfUpButton: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageTranslator>));  }
  override destroy(): void { return untranslated('PlaceEventTranslator::~PlaceEventTranslator') }
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('PlaceEventTranslator::translateGameMessage') }
}
