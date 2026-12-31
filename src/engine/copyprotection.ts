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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/CopyProtection.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class CopyProtect {
  static s_protectedData: unknown = null
  static isLauncherRunning(): boolean { return untranslated('CopyProtect::isLauncherRunning') }
  static notifyLauncher(): boolean { return untranslated('CopyProtect::notifyLauncher') }
  static checkForMessage(message: number, lParam: number): void { return untranslated('CopyProtect::checkForMessage') }
  static validate(): boolean { return untranslated('CopyProtect::validate') }
  static shutdown(): void { return untranslated('CopyProtect::shutdown') }
}
