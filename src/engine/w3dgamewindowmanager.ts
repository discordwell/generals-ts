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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DGameWindowManager.h. Take this line away when the file is translated.

import { type GameWinDrawFunc, GameWindow, GameWindowManager, untranslated } from './all.ts'

export class W3DGameWindowManager extends GameWindowManager {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameWindowManager>));  }
  override destroy(): void { return untranslated('W3DGameWindowManager::~W3DGameWindowManager') }
  override init(): void { return untranslated('W3DGameWindowManager::init') }
  override allocateNewWindow(): GameWindow | null { return untranslated('W3DGameWindowManager::allocateNewWindow') }
  override getDefaultDraw(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getDefaultDraw') }
  override getPushButtonImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getPushButtonImageDrawFunc') }
  override getPushButtonDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getPushButtonDrawFunc') }
  override getCheckBoxImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getCheckBoxImageDrawFunc') }
  override getCheckBoxDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getCheckBoxDrawFunc') }
  override getRadioButtonImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getRadioButtonImageDrawFunc') }
  override getRadioButtonDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getRadioButtonDrawFunc') }
  override getTabControlImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getTabControlImageDrawFunc') }
  override getTabControlDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getTabControlDrawFunc') }
  override getListBoxImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getListBoxImageDrawFunc') }
  override getListBoxDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getListBoxDrawFunc') }
  override getComboBoxImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getComboBoxImageDrawFunc') }
  override getComboBoxDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getComboBoxDrawFunc') }
  override getHorizontalSliderImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getHorizontalSliderImageDrawFunc') }
  override getHorizontalSliderDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getHorizontalSliderDrawFunc') }
  override getVerticalSliderImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getVerticalSliderImageDrawFunc') }
  override getVerticalSliderDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getVerticalSliderDrawFunc') }
  override getProgressBarImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getProgressBarImageDrawFunc') }
  override getProgressBarDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getProgressBarDrawFunc') }
  override getStaticTextImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getStaticTextImageDrawFunc') }
  override getStaticTextDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getStaticTextDrawFunc') }
  override getTextEntryImageDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getTextEntryImageDrawFunc') }
  override getTextEntryDrawFunc(): GameWinDrawFunc { return untranslated('W3DGameWindowManager::getTextEntryDrawFunc') }
}
