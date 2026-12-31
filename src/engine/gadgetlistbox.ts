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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GadgetListBox.h. Take this line away when the file is translated.

import { GameFont, GameWindow, Image, type Ref, untranslated } from './all.ts'

export class _RightClickStruct {
  mouseX: number = 0
  mouseY: number = 0
  pos: number = 0
}

export function GadgetListBoxGetEntryBasedOnXY(listbox: GameWindow | null, x: number, y: number, row: Ref<number>, column: Ref<number>): number { return untranslated('GadgetListBoxGetEntryBasedOnXY') }

export function GadgetListboxCreateScrollbar(listbox: GameWindow | null): void { return untranslated('GadgetListboxCreateScrollbar') }

export function GadgetListBoxAddMultiSelect(listbox: GameWindow | null): void { return untranslated('GadgetListBoxAddMultiSelect') }

export function GadgetListBoxRemoveMultiSelect(listbox: GameWindow | null): void { return untranslated('GadgetListBoxRemoveMultiSelect') }

export function GadgetListBoxSetListLength(listbox: GameWindow | null, newLength: number): void { return untranslated('GadgetListBoxSetListLength') }

export function GadgetListBoxGetListLength(listbox: GameWindow | null): number { return untranslated('GadgetListBoxGetListLength') }

export function GadgetListBoxGetNumEntries(listbox: GameWindow | null): number { return untranslated('GadgetListBoxGetNumEntries') }

export function GadgetListBoxGetNumColumns(listbox: GameWindow | null): number { return untranslated('GadgetListBoxGetNumColumns') }

export function GadgetListBoxGetColumnWidth(listbox: GameWindow | null, column: number): number { return untranslated('GadgetListBoxGetColumnWidth') }

export function GadgetListBoxSetFont(listbox: GameWindow | null, font: GameFont | null): void { return untranslated('GadgetListBoxSetFont') }

export function GadgetListBoxGetText(listbox: GameWindow | null, row: number, column?: number): string { return untranslated('GadgetListBoxGetText') }

export function GadgetListBoxGetTextAndColor(listbox: GameWindow | null, color: number | null, row: number, column?: number): string { return untranslated('GadgetListBoxGetTextAndColor') }

export function GadgetListBoxAddEntryText(listbox: GameWindow | null, text: string, color: number, row: number, column?: number, overwrite?: boolean): number { return untranslated('GadgetListBoxAddEntryText') }

export function GadgetListBoxAddEntryImage(listbox: GameWindow | null, image: Image | null, row: number, column?: number, overwrite?: boolean, color?: number): number { return untranslated('GadgetListBoxAddEntryImage') }

export function GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(listbox: GameWindow | null, image: Image | null, row: number, column: number, hight: number, width: number, overwrite?: boolean, color?: number): number { return untranslated('GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color') }

export function GadgetListBoxSetSelected(listbox: GameWindow | null, selectIndex: number): void { return untranslated('GadgetListBoxSetSelected') }

export function GadgetListBoxSetSelected_GameWindow_Int_Int(listbox: GameWindow | null, selectList: readonly number[] | null, selectCount?: number): void { return untranslated('GadgetListBoxSetSelected_GameWindow_Int_Int') }

export function GadgetListBoxGetSelected(listbox: GameWindow | null, selectList: Ref<number> | null): void { return untranslated('GadgetListBoxGetSelected') }

export function GadgetListBoxReset(listbox: GameWindow | null): void { return untranslated('GadgetListBoxReset') }

export function GadgetListBoxSetItemData(listbox: GameWindow | null, data: unknown, row: number, column?: number): void { return untranslated('GadgetListBoxSetItemData') }

export function GadgetListBoxGetItemData(listbox: GameWindow | null, row: number, column?: number): void | null { return untranslated('GadgetListBoxGetItemData') }

export function GadgetListBoxIsFull(window: GameWindow | null): boolean { return untranslated('GadgetListBoxIsFull') }

export function GadgetListBoxGetBottomVisibleEntry(window: GameWindow | null): number { return untranslated('GadgetListBoxGetBottomVisibleEntry') }

export function GadgetListBoxSetBottomVisibleEntry(window: GameWindow | null, newPos: number): void { return untranslated('GadgetListBoxSetBottomVisibleEntry') }

export function GadgetListBoxGetTopVisibleEntry(window: GameWindow | null): number { return untranslated('GadgetListBoxGetTopVisibleEntry') }

export function GadgetListBoxSetTopVisibleEntry(window: GameWindow | null, newPos: number): void { return untranslated('GadgetListBoxSetTopVisibleEntry') }

export function GadgetListBoxSetAudioFeedback(listbox: GameWindow | null, enable: boolean): void { return untranslated('GadgetListBoxSetAudioFeedback') }

export function GadgetListBoxSetColors(listbox: GameWindow | null, enabledColor: number, enabledBorderColor: number, enabledSelectedItemColor: number, enabledSelectedItemBorderColor: number, disabledColor: number, disabledBorderColor: number, disabledSelectedItemColor: number, disabledSelectedItemBorderColor: number, hiliteColor: number, hiliteBorderColor: number, hiliteSelectedItemColor: number, hiliteSelectedItemBorderColor: number): void { return untranslated('GadgetListBoxSetColors') }

export function GadgetListBoxSetEnabledImage(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetEnabledImage') }

export function GadgetListBoxSetEnabledColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetEnabledColor') }

export function GadgetListBoxSetEnabledBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetEnabledBorderColor') }

export function GadgetListBoxSetEnabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetEnabledSelectedItemImageLeft') }

export function GadgetListBoxSetEnabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetEnabledSelectedItemImageRight') }

export function GadgetListBoxSetEnabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetEnabledSelectedItemImageCenter') }

export function GadgetListBoxSetEnabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetEnabledSelectedItemImageSmallCenter') }

export function GadgetListBoxSetEnabledSelectedItemColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetEnabledSelectedItemColor') }

export function GadgetListBoxSetEnabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetEnabledSelectedItemBorderColor') }

export function GadgetListBoxGetEnabledImage(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetEnabledImage') }

export function GadgetListBoxGetEnabledColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetEnabledColor') }

export function GadgetListBoxGetEnabledBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetEnabledBorderColor') }

export function GadgetListBoxGetEnabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetEnabledSelectedItemImageLeft') }

export function GadgetListBoxGetEnabledSelectedItemImageRight(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetEnabledSelectedItemImageRight') }

export function GadgetListBoxGetEnabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetEnabledSelectedItemImageCenter') }

export function GadgetListBoxGetEnabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetEnabledSelectedItemImageSmallCenter') }

export function GadgetListBoxGetEnabledSelectedItemColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetEnabledSelectedItemColor') }

export function GadgetListBoxGetEnabledSelectedItemBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetEnabledSelectedItemBorderColor') }

export function GadgetListBoxSetDisabledImage(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetDisabledImage') }

export function GadgetListBoxSetDisabledColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetDisabledColor') }

export function GadgetListBoxSetDisabledBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetDisabledBorderColor') }

export function GadgetListBoxSetDisabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetDisabledSelectedItemImageLeft') }

export function GadgetListBoxSetDisabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetDisabledSelectedItemImageRight') }

export function GadgetListBoxSetDisabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetDisabledSelectedItemImageCenter') }

export function GadgetListBoxSetDisabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetDisabledSelectedItemImageSmallCenter') }

export function GadgetListBoxSetDisabledSelectedItemColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetDisabledSelectedItemColor') }

export function GadgetListBoxSetDisabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetDisabledSelectedItemBorderColor') }

export function GadgetListBoxGetDisabledImage(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetDisabledImage') }

export function GadgetListBoxGetDisabledColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetDisabledColor') }

export function GadgetListBoxGetDisabledBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetDisabledBorderColor') }

export function GadgetListBoxGetDisabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetDisabledSelectedItemImageLeft') }

export function GadgetListBoxGetDisabledSelectedItemImageRight(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetDisabledSelectedItemImageRight') }

export function GadgetListBoxGetDisabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetDisabledSelectedItemImageCenter') }

export function GadgetListBoxGetDisabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetDisabledSelectedItemImageSmallCenter') }

export function GadgetListBoxGetDisabledSelectedItemColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetDisabledSelectedItemColor') }

export function GadgetListBoxGetDisabledSelectedItemBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetDisabledSelectedItemBorderColor') }

export function GadgetListBoxSetHiliteImage(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetHiliteImage') }

export function GadgetListBoxSetHiliteColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetHiliteColor') }

export function GadgetListBoxSetHiliteBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetHiliteBorderColor') }

export function GadgetListBoxSetHiliteSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetHiliteSelectedItemImageLeft') }

export function GadgetListBoxSetHiliteSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetHiliteSelectedItemImageRight') }

export function GadgetListBoxSetHiliteSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetHiliteSelectedItemImageCenter') }

export function GadgetListBoxSetHiliteSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { return untranslated('GadgetListBoxSetHiliteSelectedItemImageSmallCenter') }

export function GadgetListBoxSetHiliteSelectedItemColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetHiliteSelectedItemColor') }

export function GadgetListBoxSetHiliteSelectedItemBorderColor(g: GameWindow | null, color: number): void { return untranslated('GadgetListBoxSetHiliteSelectedItemBorderColor') }

export function GadgetListBoxGetHiliteImage(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetHiliteImage') }

export function GadgetListBoxGetHiliteColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetHiliteColor') }

export function GadgetListBoxGetHiliteBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetHiliteBorderColor') }

export function GadgetListBoxGetHiliteSelectedItemImageLeft(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetHiliteSelectedItemImageLeft') }

export function GadgetListBoxGetHiliteSelectedItemImageRight(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetHiliteSelectedItemImageRight') }

export function GadgetListBoxGetHiliteSelectedItemImageCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetHiliteSelectedItemImageCenter') }

export function GadgetListBoxGetHiliteSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return untranslated('GadgetListBoxGetHiliteSelectedItemImageSmallCenter') }

export function GadgetListBoxGetHiliteSelectedItemColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetHiliteSelectedItemColor') }

export function GadgetListBoxGetHiliteSelectedItemBorderColor(g: GameWindow | null): number { return untranslated('GadgetListBoxGetHiliteSelectedItemBorderColor') }

export function GadgetListBoxGetSlider(g: GameWindow | null): GameWindow | null { return untranslated('GadgetListBoxGetSlider') }

export function GadgetListBoxGetUpButton(g: GameWindow | null): GameWindow | null { return untranslated('GadgetListBoxGetUpButton') }

export function GadgetListBoxGetDownButton(g: GameWindow | null): GameWindow | null { return untranslated('GadgetListBoxGetDownButton') }
