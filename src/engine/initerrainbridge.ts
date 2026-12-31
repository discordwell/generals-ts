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

// Translated to TypeScript and changed: INITerrainBridge.cpp.

import { G, type INI, theTypeTable } from './all.ts'

/** INI::parseTerrainBridgeDefinition */
export function parseTerrainBridgeDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present or allocate new one
  let bridge = G.TheTerrainRoads!.findBridge(name)

  // a bridge that is there already is an error, too
  if (bridge) throw new Error('INI_INVALID_DATA')

  if (bridge === null) bridge = G.TheTerrainRoads!.newBridge(name)

  // parse the ini definition
  ini.initFromINI(bridge, bridge!.getBridgeFieldParse())
}
theTypeTable.Bridge = parseTerrainBridgeDefinition
