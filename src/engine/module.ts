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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Module.h. Take this line away when the file is translated.

import { Drawable, INI, MultiIniFieldParse, NameKeyType, Object, Player, Snapshot, StaticGameLODLevel, Thing, TimeOfDay, Xfer, untranslated } from './all.ts'

export class ModuleData extends Snapshot {
  m_moduleTagNameKey: NameKeyType = 0 as NameKeyType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('ModuleData::~ModuleData') }
  setModuleTagNameKey(key: NameKeyType): void { return untranslated('ModuleData::setModuleTagNameKey') }
  getModuleTagNameKey(): NameKeyType { return untranslated('ModuleData::getModuleTagNameKey') }
  isAiModuleData(): boolean { return untranslated('ModuleData::isAiModuleData') }
  getAsW3DModelDrawModuleData(): unknown { return untranslated('ModuleData::getAsW3DModelDrawModuleData') }
  getAsW3DTreeDrawModuleData(): unknown { return untranslated('ModuleData::getAsW3DTreeDrawModuleData') }
  getMinimumRequiredGameLOD(): StaticGameLODLevel { return untranslated('ModuleData::getMinimumRequiredGameLOD') }
  static buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ModuleData::buildFieldParse') }
  override crc(xfer: Xfer | null): void { return untranslated('ModuleData::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ModuleData::xfer') }
  override loadPostProcess(): void { return untranslated('ModuleData::loadPostProcess') }
}

export class Module extends Snapshot {
  m_moduleData: ModuleData | null = null
  constructor(moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Module::Module') }
  override destroy(): void { return untranslated('Module::~Module') }
  static friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('Module::friend_newModuleData') }
  getModuleNameKey(): NameKeyType { return untranslated('Module::getModuleNameKey = 0') }
  getModuleTagNameKey(): NameKeyType { return untranslated('Module::getModuleTagNameKey') }
  onObjectCreated(): void { return untranslated('Module::onObjectCreated') }
  onDrawableBoundToObject(): void { return untranslated('Module::onDrawableBoundToObject') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('Module::preloadAssets') }
  onDelete(): void { return untranslated('Module::onDelete') }
  getModuleData(): ModuleData | null { return untranslated('Module::getModuleData') }
  override crc(xfer: Xfer | null): void { return untranslated('Module::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Module::xfer') }
  override loadPostProcess(): void { return untranslated('Module::loadPostProcess') }
}

export class ObjectModule extends Module {
  m_object: Object | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof Module>)); untranslated('ObjectModule::ObjectModule') }
  override destroy(): void { return untranslated('ObjectModule::~ObjectModule') }
  onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('ObjectModule::onCapture') }
  onDisabledEdge(nowDisabled: boolean): void { return untranslated('ObjectModule::onDisabledEdge') }
  getObject(): Object | null { return untranslated('ObjectModule::getObject') }
  override crc(xfer: Xfer | null): void { return untranslated('ObjectModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ObjectModule::xfer') }
  override loadPostProcess(): void { return untranslated('ObjectModule::loadPostProcess') }
}

export class DrawableModule extends Module {
  m_drawable: Drawable | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof Module>)); untranslated('DrawableModule::DrawableModule') }
  override destroy(): void { return untranslated('DrawableModule::~DrawableModule') }
  getDrawable(): Drawable | null { return untranslated('DrawableModule::getDrawable') }
  override crc(xfer: Xfer | null): void { return untranslated('DrawableModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DrawableModule::xfer') }
  override loadPostProcess(): void { return untranslated('DrawableModule::loadPostProcess') }
}
