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

// Translated to TypeScript and changed: INIMappedImage.cpp.

import { G, type INI, Image, theTypeTable } from './all.ts'

/** INI::parseMappedImageDefinition */
export function parseMappedImageDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  //
  // find existing item if present, note that we do not support overrides
  // in the images like we do in systems that are more "design" oriented, images
  // are assets as they are
  //
  if (!G.TheMappedImageCollection) {
    //We don't need it if we're in the builder... which doesn't have this.
    return
  }
  let image = G.TheMappedImageCollection.findImageByName(name)

  if (image === null) {
    // image not found, create a new one
    image = new Image()
    image.setName(name)
    G.TheMappedImageCollection.addImage(image)
  }

  // parse the ini definition
  ini.initFromINI(image, image.getFieldParse())
}
theTypeTable.MappedImage = parseMappedImageDefinition
