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

// Translated to TypeScript and changed: FloatUpdate.cpp and FloatUpdate.h.

import {
  Coord3D, type FieldParse, G, INI, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WWMath,
  type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('FloatUpdate')

/** Of update, which only GameLogic calls. */
const waterZ = ref(0)
const newPos = new Coord3D()
const mx = new Matrix3D()

const dataFieldParse: readonly FieldParse<FloatUpdateModuleData>[] = [
  ['Enabled', INI.parseBool, null, 'm_enabled'],
  [null, null, null, 0],
]

export class FloatUpdateModuleData extends UpdateModuleData {
  m_enabled = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Float on top of da water!!! */
export class FloatUpdate extends UpdateModule {
  m_enabled: boolean

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    // save our initial enabled status based on INI settings
    this.m_enabled = (moduleData as FloatUpdateModuleData).m_enabled
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FloatUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFloatUpdateModuleData(): FloatUpdateModuleData { return this.getModuleData() as FloatUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FloatUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FloatUpdateModuleData.buildFieldParse)
    return data
  }

  setEnabled(enabled: boolean): void { this.m_enabled = enabled }

  override update(): UpdateSleepTime {
    // if we're not enabled, do nothing
    if (this.m_enabled === true) {
      const pos = this.getObject()!.getPosition()!

      // get the height of the water here. The C++ does not set it before, and isUnderwater leaves it where there is no water: 0, as docs/order.md says.
      waterZ.value = 0
      G.TheTerrainLogic!.isUnderwater(pos.x, pos.y, waterZ)

      // snap to the water surface
      newPos.x = pos.x
      newPos.y = pos.y
      newPos.z = waterZ.value
      this.getObject()!.setPosition(newPos)
    }

    const draw = this.getObject()!.getDrawable()
    if (draw) {
      const angle = fround(G.TheGameLogic!.getFrame())
      const yaw = fround(WWMath.Sin(fround(angle * fround(0.0291))) * fround(0.05))
      const pitch = fround(WWMath.Sin(fround(angle * fround(0.0515))) * fround(0.05))

      mx.set(draw.getInstanceMatrix()!)

      const zRot = mx.Get_Z_Rotation()
      mx.Make_Identity()
      mx.Rotate_Z(zRot)
      mx.Rotate_Y(yaw)
      mx.Rotate_X(pitch)

      draw.setInstanceMatrix(mx)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_enabled'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
