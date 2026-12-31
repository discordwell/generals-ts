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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MobMemberSlavedUpdate.h. Take this line away when the file is translated.

import { Coord3D, DamageInfo, INI, MobStates, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, RGBColor, SlavedUpdateInterface, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class MobMemberSlavedUpdateModuleData extends UpdateModuleData {
  m_mustCatchUpRadius: number = 0
  m_noNeedToCatchUpRadius: number = 0
  m_squirrellinessRatio: number = 0
  m_catchUpCrisisBailTime: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MobMemberSlavedUpdateModuleData::buildFieldParse') }
}

export class MobMemberSlavedUpdate extends UpdateModule implements SlavedUpdateInterface {
  m_slaver: ObjectID = 0 as ObjectID
  m_framesToWait: number = 0
  m_mobState: MobStates = 0 as MobStates
  m_personalColor: RGBColor = blank(() => new RGBColor())
  m_primaryVictimID: ObjectID = 0 as ObjectID
  m_squirrellinessRatio: number = 0
  m_isSelfTasking: boolean = false
  m_catchUpCrisisTimer: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('MobMemberSlavedUpdate::MobMemberSlavedUpdate') }
  override destroy(): void { return untranslated('MobMemberSlavedUpdate::~MobMemberSlavedUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MobMemberSlavedUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MobMemberSlavedUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MobMemberSlavedUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MobMemberSlavedUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('MobMemberSlavedUpdate::loadPostProcess') }
  getMobMemberSlavedUpdateModuleData(): MobMemberSlavedUpdateModuleData | null { return untranslated('MobMemberSlavedUpdate::getMobMemberSlavedUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MobMemberSlavedUpdate::friend_newModuleData') }
  override getSlavedUpdateInterface(): SlavedUpdateInterface | null { return untranslated('MobMemberSlavedUpdate::getSlavedUpdateInterface') }
  getSlaverID(): ObjectID { return untranslated('MobMemberSlavedUpdate::getSlaverID') }
  onEnslave(slaver: Object | null): void { return untranslated('MobMemberSlavedUpdate::onEnslave') }
  onSlaverDie(info: DamageInfo | null): void { return untranslated('MobMemberSlavedUpdate::onSlaverDie') }
  onSlaverDamage(info: DamageInfo | null): void { return untranslated('MobMemberSlavedUpdate::onSlaverDamage') }
  override onObjectCreated(): void { return untranslated('MobMemberSlavedUpdate::onObjectCreated') }
  isSelfTasking(): boolean { return untranslated('MobMemberSlavedUpdate::isSelfTasking') }
  doCatchUpLogic(pinnedPosition: Coord3D | null): void { return untranslated('MobMemberSlavedUpdate::doCatchUpLogic') }
  setMobState(state: MobStates): void { return untranslated('MobMemberSlavedUpdate::setMobState') }
  getMobState(): MobStates { return untranslated('MobMemberSlavedUpdate::getMobState') }
  override update(): UpdateSleepTime { return untranslated('MobMemberSlavedUpdate::update') }
  startSlavedEffects(slaver: Object | null): void { return untranslated('MobMemberSlavedUpdate::startSlavedEffects') }
  stopSlavedEffects(): void { return untranslated('MobMemberSlavedUpdate::stopSlavedEffects') }
}
