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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DInGameUI.h. Take this line away when the file is translated.

import { HAnimClass, InGameUI, RenderObjClass, View, untranslated } from './all.ts'

export class W3DInGameUI extends InGameUI {
  m_moveHintRenderObj: (RenderObjClass | null)[] = Array.from({ length: 256 }, () => null)
  m_moveHintAnim: (HAnimClass | null)[] = Array.from({ length: 256 }, () => null)
  m_buildingPlacementAnchor: RenderObjClass | null = null
  m_buildingPlacementArrow: RenderObjClass | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof InGameUI>));  }
  override destroy(): void { return untranslated('W3DInGameUI::~W3DInGameUI') }
  override init(): void { return untranslated('W3DInGameUI::init') }
  override update(): void { return untranslated('W3DInGameUI::update') }
  override reset(): void { return untranslated('W3DInGameUI::reset') }
  override draw(): void { return untranslated('W3DInGameUI::draw') }
  override createView(): View | null { return untranslated('W3DInGameUI::createView') }
  drawSelectionRegion(): void { return untranslated('W3DInGameUI::drawSelectionRegion') }
  drawMoveHints(view: View | null): void { return untranslated('W3DInGameUI::drawMoveHints') }
  drawAttackHints(view: View | null): void { return untranslated('W3DInGameUI::drawAttackHints') }
  drawPlaceAngle(view: View | null): void { return untranslated('W3DInGameUI::drawPlaceAngle') }
}
