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

// Translated to TypeScript and changed: CreateModule.cpp and CreateModule.h.

import { BehaviorModule, BehaviorModuleData, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type Thing, type Xfer, ref, refTo } from './all.ts'

export abstract class CreateModuleInterface {
  /** This is called when you become a code Object */
  abstract onCreate(): void
  /** This is called when you are a finished game object */
  abstract onBuildComplete(): void
  abstract shouldDoOnBuildComplete(): boolean
}

export class CreateModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
  }
}

/** OBJECT CREATE MODULE base class */
export abstract class CreateModule extends BehaviorModule implements CreateModuleInterface {
  /** Prevent the multiple calling of onBuildComplete */
  m_needToRunOnBuildComplete: boolean = true

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_CREATE }

  override getCreate(): CreateModuleInterface | null { return this }

  abstract onCreate(): void
  onBuildComplete(): void { this.m_needToRunOnBuildComplete = false }
  shouldDoOnBuildComplete(): boolean { return this.m_needToRunOnBuildComplete }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // need to run on build complete
    xfer!.xferBool(refTo(this, 'm_needToRunOnBuildComplete'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
