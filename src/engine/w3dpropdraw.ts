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

// Translated to TypeScript and changed: W3DPropDraw.h and W3DPropDraw.cpp.

import {
  type Coord3D, DrawModule, type FieldParse, G, INI, type Matrix3D, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('W3DPropDraw')

const dataFieldParse: readonly FieldParse<W3DPropDrawModuleData>[] = [
  ['ModelName', INI.parseAsciiString, null, 'm_modelName'],

  [null, null, null, 0],
]

export class W3DPropDrawModuleData extends ModuleData {
  m_modelName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  // ugh, hack
  getAsW3DPropDrawModuleData(): W3DPropDrawModuleData | null { return this }
}

/** W3D prop draw: hands the prop over to the ground, which draws all of them. */
export class W3DPropDraw extends DrawModule {
  m_propAdded = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DPropDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DPropDrawModuleData(): W3DPropDrawModuleData { return this.getModuleData() as W3DPropDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DPropDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DPropDrawModuleData.buildFieldParse)
    return data
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    const draw = this.getDrawable()!
    if (this.m_propAdded) return
    if (draw.getPosition()!.x === 0 && draw.getPosition()!.y === 0) return
    this.m_propAdded = true
    const moduleData = this.getW3DPropDrawModuleData()
    if (!moduleData) return
    const scale = draw.getScale()
    G.TheTerrainRenderObject?.addProp(draw.getID(), draw.getPosition()!.clone(), draw.getOrientation(), scale, moduleData.m_modelName)
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {}

  override setShadowsEnabled(enable: boolean): void {}
  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setFullyObscuredByShroud(fullyObscured: boolean): void {}
  override reactToGeometryChange(): void {}

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // no data to save here, nobody will ever notice
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
