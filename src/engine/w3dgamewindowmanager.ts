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

// Translated to TypeScript and changed: W3DGameWindowManager.cpp and W3DGameWindowManager.h.

import {
  type GameWinDrawFunc, type GameWindow, GameWindowManager, W3DGadgetCheckBoxDraw, W3DGadgetCheckBoxImageDraw, W3DGadgetComboBoxDraw, W3DGadgetComboBoxImageDraw, W3DGadgetHorizontalSliderDraw,
  W3DGadgetHorizontalSliderImageDraw, W3DGadgetListBoxDraw, W3DGadgetListBoxImageDraw, W3DGadgetProgressBarDraw, W3DGadgetProgressBarImageDraw, W3DGadgetPushButtonDraw,
  W3DGadgetPushButtonImageDraw, W3DGadgetRadioButtonDraw, W3DGadgetRadioButtonImageDraw, W3DGadgetStaticTextDraw, W3DGadgetStaticTextImageDraw, W3DGadgetTabControlDraw,
  W3DGadgetTabControlImageDraw, W3DGadgetTextEntryDraw, W3DGadgetTextEntryImageDraw, W3DGadgetVerticalSliderDraw, W3DGadgetVerticalSliderImageDraw, W3DGameWinDefaultDraw, W3DGameWindow,
} from './all.ts'

/** W3D implementation of the game window manager which controls all windows and user interface controls */
export class W3DGameWindowManager extends GameWindowManager {
  override allocateNewWindow(): GameWindow { return new W3DGameWindow() }
  override getDefaultDraw(): GameWinDrawFunc { return W3DGameWinDefaultDraw }
  override getPushButtonImageDrawFunc(): GameWinDrawFunc { return W3DGadgetPushButtonImageDraw }
  override getPushButtonDrawFunc(): GameWinDrawFunc { return W3DGadgetPushButtonDraw }
  override getCheckBoxImageDrawFunc(): GameWinDrawFunc { return W3DGadgetCheckBoxImageDraw }
  override getCheckBoxDrawFunc(): GameWinDrawFunc { return W3DGadgetCheckBoxDraw }
  override getRadioButtonImageDrawFunc(): GameWinDrawFunc { return W3DGadgetRadioButtonImageDraw }
  override getRadioButtonDrawFunc(): GameWinDrawFunc { return W3DGadgetRadioButtonDraw }
  override getTabControlImageDrawFunc(): GameWinDrawFunc { return W3DGadgetTabControlImageDraw }
  override getTabControlDrawFunc(): GameWinDrawFunc { return W3DGadgetTabControlDraw }
  override getListBoxImageDrawFunc(): GameWinDrawFunc { return W3DGadgetListBoxImageDraw }
  override getListBoxDrawFunc(): GameWinDrawFunc { return W3DGadgetListBoxDraw }
  override getComboBoxImageDrawFunc(): GameWinDrawFunc { return W3DGadgetComboBoxImageDraw }
  override getComboBoxDrawFunc(): GameWinDrawFunc { return W3DGadgetComboBoxDraw }
  override getHorizontalSliderImageDrawFunc(): GameWinDrawFunc { return W3DGadgetHorizontalSliderImageDraw }
  override getHorizontalSliderDrawFunc(): GameWinDrawFunc { return W3DGadgetHorizontalSliderDraw }
  override getVerticalSliderImageDrawFunc(): GameWinDrawFunc { return W3DGadgetVerticalSliderImageDraw }
  override getVerticalSliderDrawFunc(): GameWinDrawFunc { return W3DGadgetVerticalSliderDraw }
  override getProgressBarImageDrawFunc(): GameWinDrawFunc { return W3DGadgetProgressBarImageDraw }
  override getProgressBarDrawFunc(): GameWinDrawFunc { return W3DGadgetProgressBarDraw }
  override getStaticTextImageDrawFunc(): GameWinDrawFunc { return W3DGadgetStaticTextImageDraw }
  override getStaticTextDrawFunc(): GameWinDrawFunc { return W3DGadgetStaticTextDraw }
  override getTextEntryImageDrawFunc(): GameWinDrawFunc { return W3DGadgetTextEntryImageDraw }
  override getTextEntryDrawFunc(): GameWinDrawFunc { return W3DGadgetTextEntryDraw }
}
