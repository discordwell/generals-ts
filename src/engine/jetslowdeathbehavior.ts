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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/JetSlowDeathBehavior.h. Take this line away when the file is translated.

import { type AudioEventRTS, DamageInfo, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, SlowDeathBehavior, SlowDeathBehaviorModuleData, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class JetSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  m_fxOnGroundDeath: FXList | null = null
  m_oclOnGroundDeath: ObjectCreationList | null = null
  m_fxInitialDeath: FXList | null = null
  m_oclInitialDeath: ObjectCreationList | null = null
  m_delaySecondaryFromInitialDeath: number = 0
  m_fxSecondary: FXList | null = null
  m_oclSecondary: ObjectCreationList | null = null
  m_fxHitGround: FXList | null = null
  m_oclHitGround: ObjectCreationList | null = null
  m_delayFinalBlowUpFromHitGround: number = 0
  m_fxFinalBlowUp: FXList | null = null
  m_oclFinalBlowUp: ObjectCreationList | null = null
  m_rollRate: number = 0
  m_rollRateDelta: number = 0
  m_pitchRate: number = 0
  m_fallHowFast: number = 0
  m_deathLoopSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('JetSlowDeathBehaviorModuleData::buildFieldParse') }
}

export class JetSlowDeathBehavior extends SlowDeathBehavior {
  m_timerDeathFrame: number = 0
  m_timerOnGroundFrame: number = 0
  m_rollRate: number = 0
  m_deathLoopSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehavior>)); untranslated('JetSlowDeathBehavior::JetSlowDeathBehavior') }
  override destroy(): void { return untranslated('JetSlowDeathBehavior::~JetSlowDeathBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('JetSlowDeathBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('JetSlowDeathBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('JetSlowDeathBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('JetSlowDeathBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('JetSlowDeathBehavior::loadPostProcess') }
  getJetSlowDeathBehaviorModuleData(): JetSlowDeathBehaviorModuleData | null { return untranslated('JetSlowDeathBehavior::getJetSlowDeathBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('JetSlowDeathBehavior::friend_newModuleData') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('JetSlowDeathBehavior::onDie') }
  override beginSlowDeath(damageInfo: DamageInfo | null): void { return untranslated('JetSlowDeathBehavior::beginSlowDeath') }
  override update(): UpdateSleepTime { return untranslated('JetSlowDeathBehavior::update') }
}
