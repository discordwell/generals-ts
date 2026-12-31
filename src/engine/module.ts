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

// Translated to TypeScript and changed: Module.h and Module.cpp. The four functions of UpgradeMuxData in Module.cpp stand with their class in upgrademodule.ts.
//
// The macros MAKE_STANDARD_MODULE_... are written out in each module: friend_newModuleInstance, friend_newModuleData and getModuleNameKey.

import { AsDrawable, AsObject, type Drawable, type INI, type MultiIniFieldParse, type NameKeyType, type Object, type Player, Snapshot, type StaticGameLODLevel, type Thing, type TimeOfDay, type Xfer, ref } from './all.ts'

/** Base class for data-read-from-INI for modules. */
export class ModuleData extends Snapshot {
  /** module tag key, unique among all modules for an object instance */
  m_moduleTagNameKey: NameKeyType = 0 as NameKeyType

  setModuleTagNameKey(key: NameKeyType): void { this.m_moduleTagNameKey = key }
  getModuleTagNameKey(): NameKeyType { return this.m_moduleTagNameKey }

  isAiModuleData(): boolean { return false }

  /** The C++ gives a W3DModelDrawModuleData. */
  getAsW3DModelDrawModuleData(): ModuleData | null { return null }
  /** The C++ gives a W3DTreeDrawModuleData. */
  getAsW3DTreeDrawModuleData(): ModuleData | null { return null }
  getMinimumRequiredGameLOD(): StaticGameLODLevel { return 0 as StaticGameLODLevel }

  static buildFieldParse(p: MultiIniFieldParse): void {
    // nothing
  }

  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {}
  override loadPostProcess(): void {}
}

/** Common interface for thing modules, we want a single common base class for all the modules (either object or drawable) so that we can use a single module factory. */
export abstract class Module extends Snapshot {
  m_moduleData: ModuleData | null

  constructor(moduleData: ModuleData | null) {
    super()
    this.m_moduleData = moduleData
  }

  override destroy(): void { super.destroy() }

  /** For a module without data of its own. It is only for use by ModuleFactory. */
  static friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ModuleData()
    if (ini) ini.initFromINI(data, null) // this is just so that an "end" token is required
    return data
  }

  /** Each module that can be made has its own. */
  getModuleNameKey(): NameKeyType { throw new Error('Module::getModuleNameKey is pure virtual') }

  getModuleTagNameKey(): NameKeyType { return this.getModuleData()!.getModuleTagNameKey() }

  /** this is called after all the Modules for a given Thing are created; it allows Modules to resolve any inter-Module dependencies. */
  onObjectCreated(): void {}

  /** this is called whenever a drawable is bound to the object. drawable is NOT guaranteed to be non-null. */
  onDrawableBoundToObject(): void {}

  /** preload any assets we might have for this time of day */
  preloadAssets(timeOfDay: TimeOfDay): void {}

  /** onDelete() will be called on all modules contained by an object or drawable before the actual deletion of each of those modules happens */
  onDelete(): void {}

  getModuleData(): ModuleData | null { return this.m_moduleData }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {}
}

/** Module interface specific for Objects. */
export abstract class ObjectModule extends Module {
  /** the object this module is a part of */
  m_object: Object | null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(moduleData)
    if (!moduleData) throw new Error('INI_INVALID_DATA: module data may not be null')

    this.m_object = AsObject(thing)
  }

  override destroy(): void { super.destroy() }

  onCapture(oldOwner: Player | null, newOwner: Player | null): void {}
  onDisabledEdge(nowDisabled: boolean): void {}

  getObject(): Object | null { return this.m_object }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}

/** Module interface specific for Drawables. */
export abstract class DrawableModule extends Module {
  /** the drawable this module is a part of */
  m_drawable: Drawable | null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(moduleData)
    if (!moduleData) throw new Error('INI_INVALID_DATA: module data may not be null')

    this.m_drawable = AsDrawable(thing)
  }

  override destroy(): void { super.destroy() }

  getDrawable(): Drawable | null { return this.m_drawable }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
