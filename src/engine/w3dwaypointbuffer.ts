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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DWaypointBuffer.h. Take this line away when the file is translated.

import { RenderInfoClass, RenderObjClass, SegmentedLineClass, TextureClass, untranslated } from './all.ts'

export class W3DWaypointBuffer {
  m_waypointNodeRobj: RenderObjClass | null = null
  m_line: SegmentedLineClass | null = null
  m_texture: TextureClass | null = null
  constructor() {  }
  destroy(): void { return untranslated('W3DWaypointBuffer::~W3DWaypointBuffer') }
  drawWaypoints(rinfo: RenderInfoClass): void { return untranslated('W3DWaypointBuffer::drawWaypoints') }
  freeWaypointBuffers(): void { return untranslated('W3DWaypointBuffer::freeWaypointBuffers') }
  setDefaultLineStyle(): void { return untranslated('W3DWaypointBuffer::setDefaultLineStyle') }
}
