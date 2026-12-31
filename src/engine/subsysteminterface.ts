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

// Translated to TypeScript and changed: SubsystemInterface.h and SubsystemInterface.cpp.

import { G, INI, INILoadType, type Xfer } from './all.ts'

/** The base of all parts of the engine. TheSubsystemList knows them only where times are measured (DUMP_PERF_STATS), which a release does not do. */
export abstract class SubsystemInterface {
  m_name: string = ''

  constructor() {
    if (G.TheSubsystemList) G.TheSubsystemList.addSubsystem(this)
  }

  destroy(): void {
    if (G.TheSubsystemList) G.TheSubsystemList.removeSubsystem(this)
  }

  /** Assign any default values to data required for the class */
  abstract init(): void
  /** Called for all subsystems after all other Subsystems are inited. */
  postProcessLoad(): void {}
  /** Go back to an empty state that is ready to accept a completely new set of data */
  abstract reset(): void
  /** Called once each time through the game loop */
  abstract update(): void
  draw(): void {}

  UPDATE(): void { this.update() }
  DRAW(): void { this.draw() }

  getName(): string { return this.m_name }
  setName(name: string): void { this.m_name = name }
}

export class SubsystemInterfaceList {
  m_subsystems: SubsystemInterface[] = []

  destroy(): void {
    this.shutdownAll()
  }

  addSubsystem(sys: SubsystemInterface): void {}
  removeSubsystem(sys: SubsystemInterface): void {}

  /** A part that this machine does not have is null: the reference passes over it. */
  initSubsystem(sys: SubsystemInterface | null, path1: string | null, path2: string | null, dirpath: string | null, pXfer: Xfer | null, name = ''): void {
    if (sys === null) return

    sys.setName(name)
    sys.init()

    const ini = new INI()
    if (path1 !== null) ini.load(path1, INILoadType.INI_LOAD_OVERWRITE, pXfer)
    if (path2 !== null) ini.load(path2, INILoadType.INI_LOAD_OVERWRITE, pXfer)
    if (dirpath !== null) ini.loadDirectory(dirpath, true, INILoadType.INI_LOAD_OVERWRITE, pXfer)

    this.m_subsystems.push(sys)
  }

  postProcessLoadAll(): void {
    for (const sys of this.m_subsystems) sys.postProcessLoad()
  }

  resetAll(): void {
    for (let i = this.m_subsystems.length - 1; i >= 0; i--) this.m_subsystems[i]!.reset()
  }

  shutdownAll(): void {
    // must go in reverse order!
    for (let i = this.m_subsystems.length - 1; i >= 0; i--) this.m_subsystems[i]!.destroy()
    this.m_subsystems.length = 0
  }
}
