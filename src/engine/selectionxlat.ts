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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/SelectionXlat.h. Take this line away when the file is translated.

import { Coord3D, Drawable, GameMessage, GameMessageDisposition, GameMessageTranslator, ICoord2D, ThingTemplate, blank, untranslated } from './all.ts'

export class SelectionTranslator extends GameMessageTranslator {
  m_leftMouseButtonIsDown: boolean = false
  m_dragSelecting: boolean = false
  m_lastGroupSelTime: number = 0
  m_lastGroupSelGroup: number = 0
  m_selectFeedbackAnchor: ICoord2D = blank(() => new ICoord2D())
  m_deselectFeedbackAnchor: ICoord2D = blank(() => new ICoord2D())
  m_displayedMaxWarning: boolean = false
  m_lastClick: number = 0
  m_selectCountMap: Map<ThingTemplate | null, number> = new Map()
  m_deselectDownCameraPosition: Coord3D = blank(() => new Coord3D())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageTranslator>));  }
  selectFriends(draw: Drawable | null, createTeamMsg: GameMessage | null, dragSelecting: boolean): boolean { return untranslated('SelectionTranslator::selectFriends') }
  killThemKillThemAll(draw: Drawable | null, killThemAllMsg: GameMessage | null): boolean { return untranslated('SelectionTranslator::killThemKillThemAll') }
  override destroy(): void { return untranslated('SelectionTranslator::~SelectionTranslator') }
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('SelectionTranslator::translateGameMessage') }
  setDragSelecting(dragSelect: boolean): void { return untranslated('SelectionTranslator::setDragSelecting') }
  setLeftMouseButton(state: boolean): void { return untranslated('SelectionTranslator::setLeftMouseButton') }
}

export function CanSelectDrawable(draw: Drawable | null, dragSelecting: boolean): boolean { return untranslated('CanSelectDrawable') }
