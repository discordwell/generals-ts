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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StructureCollapseUpdate.h. Take this line away when the file is translated.

import { Coord3D, DamageInfo, DieModuleInterface, DieMuxData, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectCreationList, StructureCollapsePhaseType, StructureCollapseUpdate_StructureCollapseStateType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class StructureCollapseUpdateModuleData extends UpdateModuleData {
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  m_minCollapseDelay: number = 0
  m_maxCollapseDelay: number = 0
  m_minBurstDelay: number = 0
  m_maxBurstDelay: number = 0
  m_bigBurstFrequency: number = 0
  m_collapseDamping: number = 0
  m_maxShudder: number = 0
  m_ocls: ((ObjectCreationList | null)[])[] = Array.from({ length: 4 }, () => [])
  m_fxs: ((FXList | null)[])[] = Array.from({ length: 4 }, () => [])
  m_oclCount: (number)[] = Array.from({ length: 4 }, () => 0)
  m_fxCount: (number)[] = Array.from({ length: 4 }, () => 0)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StructureCollapseUpdateModuleData::buildFieldParse') }
}

export class StructureCollapseUpdate extends UpdateModule implements DieModuleInterface {
  m_collapseFrame: number = 0
  m_burstFrame: number = 0
  m_collapseState: StructureCollapseUpdate_StructureCollapseStateType = 0 as StructureCollapseUpdate_StructureCollapseStateType
  m_collapseVelocity: number = 0
  m_currentHeight: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('StructureCollapseUpdate::StructureCollapseUpdate') }
  override destroy(): void { return untranslated('StructureCollapseUpdate::~StructureCollapseUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StructureCollapseUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StructureCollapseUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StructureCollapseUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StructureCollapseUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('StructureCollapseUpdate::loadPostProcess') }
  getStructureCollapseUpdateModuleData(): StructureCollapseUpdateModuleData | null { return untranslated('StructureCollapseUpdate::getStructureCollapseUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StructureCollapseUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('StructureCollapseUpdate::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('StructureCollapseUpdate::getDie') }
  override update(): UpdateSleepTime { return untranslated('StructureCollapseUpdate::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('StructureCollapseUpdate::onDie') }
  applyCrushingDamage(theta: number): void { return untranslated('StructureCollapseUpdate::applyCrushingDamage') }
  beginStructureCollapse(damageInfo: DamageInfo | null): void { return untranslated('StructureCollapseUpdate::beginStructureCollapse') }
  doDamageLine(building: Object | null, wt: WeaponTemplate | null, jcos: number, jsin: number, facingWidth: number, collapseAngle: number): void { return untranslated('StructureCollapseUpdate::doDamageLine') }
  doCollapseStartFX(building: Object | null, damageInfo: DamageInfo | null): void { return untranslated('StructureCollapseUpdate::doCollapseStartFX') }
  doCollapseDelayBurstFX(): void { return untranslated('StructureCollapseUpdate::doCollapseDelayBurstFX') }
  doCollapseDoneStuff(): void { return untranslated('StructureCollapseUpdate::doCollapseDoneStuff') }
  doPhaseStuff(scphase: StructureCollapsePhaseType, target: Coord3D | null): void { return untranslated('StructureCollapseUpdate::doPhaseStuff') }
}
