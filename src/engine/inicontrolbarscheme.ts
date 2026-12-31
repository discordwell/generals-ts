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

// Translated to TypeScript and changed: INIControlBarScheme.cpp.

import { G, type INI, theTypeTable } from './all.ts'

/** INI::parseControlBarSchemeDefinition */
export function parseControlBarSchemeDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  const CBSchemeManager = G.TheControlBar!.getControlBarSchemeManager()
  if (!CBSchemeManager) return

  // If we have a previously allocated control bar, this will return a cleared out pointer to it so we
  // can overwrite it
  const CBScheme = CBSchemeManager.newControlBarScheme(name)

  // parse the ini definition
  ini.initFromINI(CBScheme, CBSchemeManager.getFieldParse())
}
theTypeTable.ControlBarScheme = parseControlBarSchemeDefinition
