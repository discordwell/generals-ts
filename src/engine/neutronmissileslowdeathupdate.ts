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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/NeutronMissileSlowDeathUpdate.h. Take this line away when the file is translated.

import { FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, SlowDeathBehavior, SlowDeathBehaviorModuleData, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class BlastInfo {
  enabled: boolean = false
  delay: number = 0
  scorchDelay: number = 0
  innerRadius: number = 0
  outerRadius: number = 0
  maxDamage: number = 0
  minDamage: number = 0
  toppleSpeed: number = 0
  pushForceMag: number = 0
}

export class NeutronMissileSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  m_blastInfo: (BlastInfo)[] = Array.from({ length: 9 }, () => blank(() => new BlastInfo()))
  m_scorchSize: number = 0
  m_fxList: FXList | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('NeutronMissileSlowDeathBehaviorModuleData::buildFieldParse') }
}

export class NeutronMissileSlowDeathBehavior extends SlowDeathBehavior {
  m_activationFrame: number = 0
  m_completedBlasts: (boolean)[] = Array.from({ length: 9 }, () => false)
  m_completedScorchBlasts: (boolean)[] = Array.from({ length: 9 }, () => false)
  m_scorchPlaced: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehavior>)); untranslated('NeutronMissileSlowDeathBehavior::NeutronMissileSlowDeathBehavior') }
  override destroy(): void { return untranslated('NeutronMissileSlowDeathBehavior::~NeutronMissileSlowDeathBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('NeutronMissileSlowDeathBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('NeutronMissileSlowDeathBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('NeutronMissileSlowDeathBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('NeutronMissileSlowDeathBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('NeutronMissileSlowDeathBehavior::loadPostProcess') }
  getNeutronMissileSlowDeathBehaviorModuleData(): NeutronMissileSlowDeathBehaviorModuleData | null { return untranslated('NeutronMissileSlowDeathBehavior::getNeutronMissileSlowDeathBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('NeutronMissileSlowDeathBehavior::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('NeutronMissileSlowDeathBehavior::update') }
  doBlast(blastInfo: BlastInfo | null): void { return untranslated('NeutronMissileSlowDeathBehavior::doBlast') }
  doScorchBlast(blastInfo: BlastInfo | null): void { return untranslated('NeutronMissileSlowDeathBehavior::doScorchBlast') }
}
