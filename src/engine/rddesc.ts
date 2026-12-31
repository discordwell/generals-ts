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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/rddesc.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class ResolutionDescClass {
  Width: number = 0
  Height: number = 0
  BitDepth: number = 0
  RefreshRate: number = 0
  /** The C++ has others: (int, int, int) */
  constructor() {  }
  equals(src: ResolutionDescClass): boolean { return untranslated('ResolutionDescClass::operator==') }
  notEquals(src: ResolutionDescClass): boolean { return untranslated('ResolutionDescClass::operator!=') }
}

export class RenderDeviceDescClass {
  DeviceName: unknown = null
  DeviceVendor: unknown = null
  DevicePlatform: unknown = null
  DriverName: unknown = null
  DriverVendor: unknown = null
  DriverVersion: unknown = null
  HardwareName: unknown = null
  HardwareVendor: unknown = null
  HardwareChipset: unknown = null
  Caps: unknown = null
  AdapterIdentifier: unknown = null
  ResArray: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('RenderDeviceDescClass::~RenderDeviceDescClass') }
  set(src: RenderDeviceDescClass): RenderDeviceDescClass { return untranslated('RenderDeviceDescClass::operator=') }
  equals(arg0: RenderDeviceDescClass): boolean { return untranslated('RenderDeviceDescClass::operator==') }
  notEquals(arg0: RenderDeviceDescClass): boolean { return untranslated('RenderDeviceDescClass::operator!=') }
  Get_Device_Name(): string | null { return untranslated('RenderDeviceDescClass::Get_Device_Name') }
  Get_Device_Vendor(): string | null { return untranslated('RenderDeviceDescClass::Get_Device_Vendor') }
  Get_Device_Platform(): string | null { return untranslated('RenderDeviceDescClass::Get_Device_Platform') }
  Get_Driver_Name(): string | null { return untranslated('RenderDeviceDescClass::Get_Driver_Name') }
  Get_Driver_Vendor(): string | null { return untranslated('RenderDeviceDescClass::Get_Driver_Vendor') }
  Get_Driver_Version(): string | null { return untranslated('RenderDeviceDescClass::Get_Driver_Version') }
  Get_Hardware_Name(): string | null { return untranslated('RenderDeviceDescClass::Get_Hardware_Name') }
  Get_Hardware_Vendor(): string | null { return untranslated('RenderDeviceDescClass::Get_Hardware_Vendor') }
  Get_Hardware_Chipset(): string | null { return untranslated('RenderDeviceDescClass::Get_Hardware_Chipset') }
  Enumerate_Resolutions(): unknown { return untranslated('RenderDeviceDescClass::Enumerate_Resolutions') }
  Get_Caps(): unknown { return untranslated('RenderDeviceDescClass::Get_Caps') }
  Get_Adapter_Identifier(): unknown { return untranslated('RenderDeviceDescClass::Get_Adapter_Identifier') }
  set_device_name(name: string | null): void { return untranslated('RenderDeviceDescClass::set_device_name') }
  set_device_vendor(name: string | null): void { return untranslated('RenderDeviceDescClass::set_device_vendor') }
  set_device_platform(name: string | null): void { return untranslated('RenderDeviceDescClass::set_device_platform') }
  set_driver_name(name: string | null): void { return untranslated('RenderDeviceDescClass::set_driver_name') }
  set_driver_vendor(name: string | null): void { return untranslated('RenderDeviceDescClass::set_driver_vendor') }
  set_driver_version(name: string | null): void { return untranslated('RenderDeviceDescClass::set_driver_version') }
  set_hardware_name(name: string | null): void { return untranslated('RenderDeviceDescClass::set_hardware_name') }
  set_hardware_vendor(name: string | null): void { return untranslated('RenderDeviceDescClass::set_hardware_vendor') }
  set_hardware_chipset(name: string | null): void { return untranslated('RenderDeviceDescClass::set_hardware_chipset') }
  reset_resolution_list(): void { return untranslated('RenderDeviceDescClass::reset_resolution_list') }
  add_resolution(w: number, h: number, bits: number): void { return untranslated('RenderDeviceDescClass::add_resolution') }
}
