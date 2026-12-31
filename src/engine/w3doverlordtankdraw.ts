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

// Translated to TypeScript and changed: W3DOverlordTankDraw.h and W3DOverlordTankDraw.cpp.

import {
  type Drawable, type FieldParse, INI, type Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, W3DTankDraw, W3DTankDrawModuleData, type Xfer,
  ref,
} from './all.ts'

const nk = new StaticNameKey('W3DOverlordTankDraw')

const dataFieldParse: readonly FieldParse<W3DOverlordTankDrawModuleData>[] = [
  [null, null, null, 0],
]

export class W3DOverlordTankDrawModuleData extends W3DTankDrawModuleData {
  // Left out: five fields of the C++ that nobody sets or reads. On the tank they have the names of those of W3DTankDrawModuleData.
  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DTankDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/**
 * Our big thing is that we get our specific passenger (the turret thing) and then wake it up and make it draw
 * It depends on us because our renderObject is only made correct in the act of drawing.
 */
export function drawRider(draw: Drawable): void {
  const riderDraw = draw.getObject()?.getContain()?.friend_getRider()?.getDrawable()
  if (riderDraw) {
    const env = draw.getColorTintEnvelope()
    if (env) riderDraw.setColorTintEnvelope(env)

    riderDraw.notifyDrawableDependencyCleared()
    riderDraw.draw(null) // What the hell?  This param isn't used for anything
  }
}

/** We need to hide our rider, since he won't realize he's being contained in a contained container */
export function hideRider(draw: Drawable, h: boolean): void {
  draw.getObject()?.getContain()?.friend_getRider()?.getDrawable()?.setDrawableHidden(h)
}

/**
 * The Overlord has a super specific special need. He needs his rider to draw explicitly after him,
 * and he needs direct access to get that rider when everyone else can't see it because of the OverlordContain.
 */
export class W3DOverlordTankDraw extends W3DTankDraw {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DOverlordTankDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DOverlordTankDrawModuleData(): W3DOverlordTankDrawModuleData { return this.getModuleData() as W3DOverlordTankDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DOverlordTankDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DOverlordTankDrawModuleData.buildFieldParse)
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
