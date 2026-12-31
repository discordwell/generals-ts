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

// Translated to TypeScript and changed: rddesc.h. Of the names only those that Direct3D tells: of the device and of its driver.

import { D3DADAPTER_IDENTIFIER8, D3DCAPS8 } from './d3d8.ts'

export class ResolutionDescClass {
  readonly Width: number
  readonly Height: number
  readonly BitDepth: number

  constructor(w = 0, h = 0, bits = 0) {
    this.Width = w
    this.Height = h
    this.BitDepth = bits
  }
}

export class RenderDeviceDescClass {
  private DeviceName = ''
  private DriverName = ''
  private DriverVersion = ''
  readonly Caps = new D3DCAPS8()
  readonly AdapterIdentifier = new D3DADAPTER_IDENTIFIER8()
  private readonly ResArray: ResolutionDescClass[] = []

  Get_Device_Name(): string { return this.DeviceName }
  Get_Driver_Name(): string { return this.DriverName }
  Get_Driver_Version(): string { return this.DriverVersion }
  Enumerate_Resolutions(): readonly ResolutionDescClass[] { return this.ResArray }
  Get_Caps(): D3DCAPS8 { return this.Caps }
  Get_Adapter_Identifier(): D3DADAPTER_IDENTIFIER8 { return this.AdapterIdentifier }

  set_device_name(name: string): void { this.DeviceName = name }
  set_driver_name(name: string): void { this.DriverName = name }
  set_driver_version(name: string): void { this.DriverVersion = name }

  reset_resolution_list(): void { this.ResArray.length = 0 }
  add_resolution(w: number, h: number, bits: number): void {
    if (!this.ResArray.some(r => r.Width === w && r.Height === h && r.BitDepth === bits)) this.ResArray.push(new ResolutionDescClass(w, h, bits))
  }
}
