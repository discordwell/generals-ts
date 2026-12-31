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

// Translated to TypeScript and changed: INIAnimation.cpp.

import { G, type INI, theTypeTable } from './all.ts'

/** INI::parseAnim2DDefinition */
export function parseAnim2DDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  //
  // find existing item if present, note that we do not support overrides
  // in the animations like we do in systems that are more "design" oriented, images
  // are assets as they are
  //
  if (!G.TheAnim2DCollection) {
    //We don't need it if we're in the builder... which doesn't have this.
    return
  }

  // find existing animation template if present
  let animTemplate = G.TheAnim2DCollection.findTemplate(name)
  if (animTemplate === null) {
    // item not found, create a new one
    animTemplate = G.TheAnim2DCollection.newTemplate(name)
  } else {
    // we're loading over an existing animation template ... something is probably wrong
    return
  }

  // parse the ini definition
  ini.initFromINI(animTemplate, animTemplate!.getFieldParse())
}
theTypeTable.Animation = parseAnim2DDefinition
