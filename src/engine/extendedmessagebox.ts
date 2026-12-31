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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ExtendedMessageBox.h. Take this line away when the file is translated.

import { GameWindow, untranslated } from './all.ts'

export class WindowExMessageBoxData {
  yesCallback: ((...args: any[]) => any) | null = null
  noCallback: ((...args: any[]) => any) | null = null
  okCallback: ((...args: any[]) => any) | null = null
  cancelCallback: ((...args: any[]) => any) | null = null
  userData: void | null = null
}

export function ExMessageBoxYesNo(titleString: string, bodyString: string, userData: void | null, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('ExMessageBoxYesNo') }

export function ExMessageBoxYesNoCancel(titleString: string, bodyString: string, userData: void | null, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('ExMessageBoxYesNoCancel') }

export function ExMessageBoxOkCancel(titleString: string, bodyString: string, userData: void | null, okCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('ExMessageBoxOkCancel') }

export function ExMessageBoxOk(titleString: string, bodyString: string, userData: void | null, okCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('ExMessageBoxOk') }

export function ExMessageBoxCancel(titleString: string, bodyString: string, userData: void | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('ExMessageBoxCancel') }
