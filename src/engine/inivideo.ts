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

// Translated to TypeScript and changed: INIVideo.cpp.

import { G, type INI, theTypeTable, Video } from './all.ts'

/** INI::parseVideoDefinition */
export function parseVideoDefinition(ini: INI): void {
  // read the name
  const c = ini.getNextToken()

  const video = new Video()
  video.m_internalName = c

  ini.initFromINI(video, G.TheVideoPlayer!.getFieldParse())
  G.TheVideoPlayer!.addVideo(video)
}
theTypeTable.Video = parseVideoDefinition
