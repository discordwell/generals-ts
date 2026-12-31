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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HelicopterSlowDeathUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, DamageInfo, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, ParticleSystemTemplate, SlowDeathBehavior, SlowDeathBehaviorModuleData, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class HelicopterSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  m_spiralOrbitTurnRate: number = 0
  m_spiralOrbitForwardSpeed: number = 0
  m_spiralOrbitForwardSpeedDamping: number = 0
  m_minSelfSpin: number = 0
  m_maxSelfSpin: number = 0
  m_selfSpinUpdateDelay: number = 0
  m_selfSpinUpdateAmount: number = 0
  m_fallHowFast: number = 0
  m_minBladeFlyOffDelay: number = 0
  m_maxBladeFlyOffDelay: number = 0
  m_attachParticleSystem: ParticleSystemTemplate | null = null
  m_attachParticleBone: string = ''
  m_attachParticleLoc: Coord3D = blank(() => new Coord3D())
  m_bladeObjectName: string = ''
  m_bladeBone: string = ''
  m_oclEjectPilot: ObjectCreationList | null = null
  m_fxBlade: FXList | null = null
  m_oclBlade: ObjectCreationList | null = null
  m_fxHitGround: FXList | null = null
  m_oclHitGround: ObjectCreationList | null = null
  m_fxFinalBlowUp: FXList | null = null
  m_oclFinalBlowUp: ObjectCreationList | null = null
  m_delayFromGroundToFinalDeath: number = 0
  m_finalRubbleObject: string = ''
  m_maxBraking: number = 0
  m_deathSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HelicopterSlowDeathBehaviorModuleData::buildFieldParse') }
}

export class HelicopterSlowDeathBehavior extends SlowDeathBehavior {
  m_orbitDirection: number = 0
  m_forwardAngle: number = 0
  m_forwardSpeed: number = 0
  m_selfSpin: number = 0
  m_selfSpinTowardsMax: boolean = false
  m_lastSelfSpinUpdateFrame: number = 0
  m_bladeFlyOffFrame: number = 0
  m_hitGroundFrame: number = 0
  m_deathSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehavior>)); untranslated('HelicopterSlowDeathBehavior::HelicopterSlowDeathBehavior') }
  override destroy(): void { return untranslated('HelicopterSlowDeathBehavior::~HelicopterSlowDeathBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HelicopterSlowDeathBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HelicopterSlowDeathBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HelicopterSlowDeathBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HelicopterSlowDeathBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('HelicopterSlowDeathBehavior::loadPostProcess') }
  getHelicopterSlowDeathBehaviorModuleData(): HelicopterSlowDeathBehaviorModuleData | null { return untranslated('HelicopterSlowDeathBehavior::getHelicopterSlowDeathBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HelicopterSlowDeathBehavior::friend_newModuleData') }
  override beginSlowDeath(damageInfo: DamageInfo | null): void { return untranslated('HelicopterSlowDeathBehavior::beginSlowDeath') }
  override update(): UpdateSleepTime { return untranslated('HelicopterSlowDeathBehavior::update') }
}
