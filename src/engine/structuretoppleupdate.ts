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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StructureToppleUpdate.h. Take this line away when the file is translated.

import { Coord2D, Coord3D, DamageInfo, DamageTypeFlags, DieModuleInterface, DieMuxData, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectCreationList, ParticleSystemTemplate, StructureTopplePhaseType, StructureToppleUpdate_StructureToppleStateType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class FXBoneInfo {
  boneName: string = ''
  particleSystemTemplate: ParticleSystemTemplate | null = null
}

export class AngleFXInfo {
  angle: number = 0
  fxList: FXList | null = null
}

export class StructureToppleUpdateModuleData extends UpdateModuleData {
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  m_minToppleDelay: number = 0
  m_maxToppleDelay: number = 0
  m_structuralIntegrity: number = 0
  m_structuralDecay: number = 0
  m_damageFXTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_toppleStartFXList: FXList | null = null
  m_toppleDelayFXList: FXList | null = null
  m_toppleFXList: FXList | null = null
  m_toppleDoneFXList: FXList | null = null
  m_crushingFXList: FXList | null = null
  m_crushingWeaponName: string = ''
  m_minToppleBurstDelay: number = 0
  m_maxToppleBurstDelay: number = 0
  m_ocls: ((ObjectCreationList | null)[])[] = Array.from({ length: 3 }, () => [])
  m_oclCount: (number)[] = Array.from({ length: 3 }, () => 0)
  fxbones: (FXBoneInfo)[] = []
  angleFX: (AngleFXInfo)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StructureToppleUpdateModuleData::buildFieldParse') }
}

export class StructureToppleUpdate extends UpdateModule implements DieModuleInterface {
  m_toppleFrame: number = 0
  m_toppleDirection: Coord2D = blank(() => new Coord2D())
  m_toppleState: StructureToppleUpdate_StructureToppleStateType = 0 as StructureToppleUpdate_StructureToppleStateType
  m_toppleVelocity: number = 0
  m_accumulatedAngle: number = 0
  m_structuralIntegrity: number = 0
  m_lastCrushedLocation: number = 0
  m_nextBurstFrame: number = 0
  m_delayBurstLocation: Coord3D = blank(() => new Coord3D())
  m_buildingHeight: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('StructureToppleUpdate::StructureToppleUpdate') }
  override destroy(): void { return untranslated('StructureToppleUpdate::~StructureToppleUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StructureToppleUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StructureToppleUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StructureToppleUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StructureToppleUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('StructureToppleUpdate::loadPostProcess') }
  getStructureToppleUpdateModuleData(): StructureToppleUpdateModuleData | null { return untranslated('StructureToppleUpdate::getStructureToppleUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StructureToppleUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('StructureToppleUpdate::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('StructureToppleUpdate::getDie') }
  override update(): UpdateSleepTime { return untranslated('StructureToppleUpdate::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('StructureToppleUpdate::onDie') }
  beginStructureTopple(damageInfo: DamageInfo | null): void { return untranslated('StructureToppleUpdate::beginStructureTopple') }
  applyCrushingDamage(theta: number): void { return untranslated('StructureToppleUpdate::applyCrushingDamage') }
  doDamageLine(building: Object | null, wt: WeaponTemplate | null, jcos: number, jsin: number, facingWidth: number, toppleAngle: number): void { return untranslated('StructureToppleUpdate::doDamageLine') }
  doToppleStartFX(building: Object | null, damageInfo: DamageInfo | null): void { return untranslated('StructureToppleUpdate::doToppleStartFX') }
  doToppleDelayBurstFX(): void { return untranslated('StructureToppleUpdate::doToppleDelayBurstFX') }
  doToppleDoneStuff(): void { return untranslated('StructureToppleUpdate::doToppleDoneStuff') }
  doAngleFX(curAngle: number, newAngle: number): void { return untranslated('StructureToppleUpdate::doAngleFX') }
  doPhaseStuff(stphase: StructureTopplePhaseType, target: Coord3D | null): void { return untranslated('StructureToppleUpdate::doPhaseStuff') }
}
