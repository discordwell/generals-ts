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

// Skeleton written by tools/skeletons.ts from a header. Take this line away when the file is translated.

import { GameWindow, untranslated } from './all.ts'

export function MessageBoxYesNo(titleString: string, bodyString: string, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('MessageBoxYesNo') }

export function QuitMessageBoxYesNo(titleString: string, bodyString: string, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('QuitMessageBoxYesNo') }

export function MessageBoxYesNoCancel(titleString: string, bodyString: string, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('MessageBoxYesNoCancel') }

export function MessageBoxOkCancel(titleString: string, bodyString: string, okCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('MessageBoxOkCancel') }

export function MessageBoxOk(titleString: string, bodyString: string, okCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('MessageBoxOk') }

export function MessageBoxCancel(titleString: string, bodyString: string, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('MessageBoxCancel') }
