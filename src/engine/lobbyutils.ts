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

// Translated in part to TypeScript and changed: the two tooltips of LobbyUtils.cpp that the menu of a skirmish uses. The rest belongs to GameSpy.

import {
  G, GadgetComboBoxGetItemData, GadgetComboBoxGetSelectedPos, GadgetListBoxGetEntryBasedOnXY, GadgetListBoxGetItemData, type GameWindow, HILONGTOSHORT, LOLONGTOSHORT, type WinInstanceData, ref,
} from './all.ts'

function armyTooltip(templateNum: number): string {
  // the "Random" template is always first
  if (templateNum === -1) return G.TheGameText!.fetch('TOOLTIP:BioStrategyLong_Random')

  const playerTemplate = G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)
  return playerTemplate ? G.TheGameText!.fetch(playerTemplate.getTooltip()) : ''
}

/** for use by GameWindow::winSetTooltipFunc: displays the Army Tooltip for the player templates */
export function playerTemplateComboBoxTooltip(wndComboBox: GameWindow, instData: WinInstanceData, mouse: number): void {
  const index = ref(0)
  GadgetComboBoxGetSelectedPos(wndComboBox, index)
  G.TheMouse!.setCursorTooltip(armyTooltip((GadgetComboBoxGetItemData(wndComboBox, index.value) ?? 0) as number))
}

/** for use by GameWindow::winSetTooltipFunc: displays the Army Tooltip for the player templates */
export function playerTemplateListBoxTooltip(wndListBox: GameWindow, instData: WinInstanceData, mouse: number): void {
  const row = ref(0)
  const col = ref(0)
  GadgetListBoxGetEntryBasedOnXY(wndListBox, LOLONGTOSHORT(mouse), HILONGTOSHORT(mouse), row, col)
  if (row.value === -1 || col.value === -1) return

  // use no tooltip delay here
  G.TheMouse!.setCursorTooltip(armyTooltip((GadgetListBoxGetItemData(wndListBox, row.value, col.value) ?? 0) as number), 0)
}
