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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/LookAtXlat.h. Take this line away when the file is translated.

import { DrawableID, GameMessage, GameMessageDisposition, GameMessageTranslator, ICoord2D, ViewLocation, blank, untranslated } from './all.ts'

export class LookAtTranslator extends GameMessageTranslator {
  m_anchor: ICoord2D = blank(() => new ICoord2D())
  m_originalAnchor: ICoord2D = blank(() => new ICoord2D())
  m_currentPos: ICoord2D = blank(() => new ICoord2D())
  m_isScrolling: boolean = false
  m_isRotating: boolean = false
  m_isPitching: boolean = false
  m_isChangingFOV: boolean = false
  m_timestamp: number = 0
  m_lastPlaneID: DrawableID = 0 as DrawableID
  m_viewLocation: (ViewLocation)[] = Array.from({ length: 8 }, () => blank(() => new ViewLocation()))
  m_scrollType: number = 0
  m_lastMouseMoveFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageTranslator>));  }
  override destroy(): void { return untranslated('LookAtTranslator::~LookAtTranslator') }
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('LookAtTranslator::translateGameMessage') }
  getRMBScrollAnchor(): ICoord2D | null { return untranslated('LookAtTranslator::getRMBScrollAnchor') }
  hasMouseMovedRecently(): boolean { return untranslated('LookAtTranslator::hasMouseMovedRecently') }
  setCurrentPos(pos: ICoord2D): void { return untranslated('LookAtTranslator::setCurrentPos') }
  resetModes(): void { return untranslated('LookAtTranslator::resetModes') }
  setScrolling(arg0: number): void { return untranslated('LookAtTranslator::setScrolling') }
  stopScrolling(): void { return untranslated('LookAtTranslator::stopScrolling') }
}
