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

// Translated to TypeScript and changed: W3DOverlordAircraftDraw.h and W3DOverlordAircraftDraw.cpp. What it does with its rider stands in w3doverlordtankdraw.ts, since the C++ repeats it.

import {
  type FieldParse, INI, type Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, W3DModelDraw, W3DModelDrawModuleData, type Xfer, drawRider,
  hideRider, ref,
} from './all.ts'

const nk = new StaticNameKey('W3DOverlordAircraftDraw')

const dataFieldParse: readonly FieldParse<W3DOverlordAircraftDrawModuleData>[] = [
  [null, null, null, 0],
]

export class W3DOverlordAircraftDrawModuleData extends W3DModelDrawModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** W3DOverlordTankDraw without treads, trackmarks and turrets, for helicopters and the like. */
export class W3DOverlordAircraftDraw extends W3DModelDraw {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DOverlordAircraftDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DOverlordAircraftDrawModuleData(): W3DOverlordAircraftDrawModuleData { return this.getModuleData() as W3DOverlordAircraftDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DOverlordAircraftDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DOverlordAircraftDrawModuleData.buildFieldParse)
    return data
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {
    super.doDrawModule(transformMtx)

    drawRider(this.getDrawable()!)
  }

  override setHidden(h: boolean): void {
    super.setHidden(h)

    hideRider(this.getDrawable()!, h)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
