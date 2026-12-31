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

// Translated to TypeScript and changed: W3DFunctionLexicon.cpp and W3DFunctionLexicon.h.

import {
  FunctionLexicon, FunctionLexicon_TableIndex, GameWinDefaultDraw, W3DCameoMovieDraw, W3DClockDraw, W3DCommandBarBackgroundDraw, W3DCommandBarForegroundDraw, W3DCommandBarGenExpDraw,
  W3DCommandBarGridDraw, W3DCommandBarHelpPopupDraw, W3DCommandBarTopDraw, W3DCreditsMenuDraw, W3DDrawMapPreview, W3DGadgetCheckBoxDraw, W3DGadgetCheckBoxImageDraw, W3DGadgetComboBoxDraw,
  W3DGadgetComboBoxImageDraw, W3DGadgetHorizontalSliderDraw, W3DGadgetHorizontalSliderImageDraw, W3DGadgetListBoxDraw, W3DGadgetListBoxImageDraw, W3DGadgetProgressBarDraw,
  W3DGadgetProgressBarImageDraw, W3DGadgetPushButtonDraw, W3DGadgetPushButtonImageDraw, W3DGadgetRadioButtonDraw, W3DGadgetRadioButtonImageDraw, W3DGadgetStaticTextDraw,
  W3DGadgetStaticTextImageDraw, W3DGadgetTabControlDraw, W3DGadgetTabControlImageDraw, W3DGadgetTextEntryDraw, W3DGadgetTextEntryImageDraw, W3DGadgetVerticalSliderDraw,
  W3DGadgetVerticalSliderImageDraw, W3DGameWinDefaultDraw, W3DLeftHUDDraw, W3DMainMenuButtonDropShadowDraw, W3DMainMenuDraw, W3DMainMenuFourDraw, W3DMainMenuInit, W3DMainMenuMapBorder,
  W3DMainMenuRandomTextDraw, W3DMetalBarMenuDraw, W3DNoDraw, W3DPowerDraw, W3DRightHUDDraw, W3DShellMenuSchemeDraw, W3DThinBorderDraw, functionTable,
} from './all.ts'

const gameWinDrawTable = functionTable({
  GameWinDefaultDraw, W3DGameWinDefaultDraw,

  W3DGadgetPushButtonDraw, W3DGadgetPushButtonImageDraw, W3DGadgetCheckBoxDraw, W3DGadgetCheckBoxImageDraw, W3DGadgetRadioButtonDraw, W3DGadgetRadioButtonImageDraw,
  W3DGadgetTabControlDraw, W3DGadgetTabControlImageDraw, W3DGadgetListBoxDraw, W3DGadgetListBoxImageDraw, W3DGadgetComboBoxDraw, W3DGadgetComboBoxImageDraw,
  W3DGadgetHorizontalSliderDraw, W3DGadgetHorizontalSliderImageDraw, W3DGadgetVerticalSliderDraw, W3DGadgetVerticalSliderImageDraw, W3DGadgetProgressBarDraw,
  W3DGadgetProgressBarImageDraw, W3DGadgetStaticTextDraw, W3DGadgetStaticTextImageDraw, W3DGadgetTextEntryDraw, W3DGadgetTextEntryImageDraw,

  W3DLeftHUDDraw, W3DCameoMovieDraw, W3DRightHUDDraw, W3DPowerDraw, W3DMainMenuDraw, W3DMainMenuFourDraw, W3DMetalBarMenuDraw, W3DCreditsMenuDraw, W3DClockDraw, W3DMainMenuMapBorder,
  W3DMainMenuButtonDropShadowDraw, W3DMainMenuRandomTextDraw, W3DThinBorderDraw, W3DShellMenuSchemeDraw, W3DCommandBarBackgroundDraw, W3DCommandBarTopDraw, W3DCommandBarGenExpDraw,
  W3DCommandBarHelpPopupDraw, W3DCommandBarGridDraw, W3DCommandBarForegroundDraw, W3DNoDraw, W3DDrawMapPreview,
})

const layoutInitTable = functionTable({ W3DMainMenuInit })

export class W3DFunctionLexicon extends FunctionLexicon {
  /** Initialize the function table specific for our implementations of the w3d device */
  override init(): void {
    // extend functionality
    super.init()

    // load our own tables
    this.loadTable(gameWinDrawTable, FunctionLexicon_TableIndex.TABLE_GAME_WIN_DEVICEDRAW)
    this.loadTable(layoutInitTable, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_DEVICEINIT)
  }
}
