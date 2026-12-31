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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DPropBuffer.h. Take this line away when the file is translated.

import { CameraClass, Coord3D, GeometryInfo, LightClass, RenderInfoClass, Snapshot, W3DShroudMaterialPassClass, Xfer, untranslated } from './all.ts'

export class W3DPropBuffer extends Snapshot {
  m_props: (unknown)[] = Array.from({ length: 4000 }, () => null)
  m_numProps: number = 0
  m_anythingChanged: boolean = false
  m_initialized: boolean = false
  m_doCull: boolean = false
  m_propTypes: (unknown)[] = Array.from({ length: 64 }, () => null)
  m_numPropTypes: number = 0
  m_propShroudMaterialPass: W3DShroudMaterialPassClass | null = null
  m_light: LightClass | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('W3DPropBuffer::~W3DPropBuffer') }
  addProp(id: number, location: Coord3D, angle: number, scale: number, modelName: string): void { return untranslated('W3DPropBuffer::addProp') }
  removeProp(id: number): void { return untranslated('W3DPropBuffer::removeProp') }
  updatePropPosition(id: number, location: Coord3D, angle: number, scale: number): boolean { return untranslated('W3DPropBuffer::updatePropPosition') }
  notifyShroudChanged(): void { return untranslated('W3DPropBuffer::notifyShroudChanged') }
  removePropsForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void { return untranslated('W3DPropBuffer::removePropsForConstruction') }
  addPropType(modelName: string): number { return untranslated('W3DPropBuffer::addPropType') }
  clearAllProps(): void { return untranslated('W3DPropBuffer::clearAllProps') }
  drawProps(rinfo: RenderInfoClass): void { return untranslated('W3DPropBuffer::drawProps') }
  doFullUpdate(): void { return untranslated('W3DPropBuffer::doFullUpdate') }
  override crc(xfer: Xfer | null): void { return untranslated('W3DPropBuffer::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('W3DPropBuffer::xfer') }
  override loadPostProcess(): void { return untranslated('W3DPropBuffer::loadPostProcess') }
  cull(camera: CameraClass | null): void { return untranslated('W3DPropBuffer::cull') }
}
