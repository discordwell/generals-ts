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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/GenerateMinefieldBehavior.h. Take this line away when the file is translated.

import { BehaviorModuleData, Coord3D, DamageInfo, DieModuleInterface, FXList, GeometryInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Team, Thing, ThingTemplate, UpdateModule, UpdateSleepTime, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Xfer, blank, mixin, untranslated } from './all.ts'

export class GenerateMinefieldBehaviorModuleData extends BehaviorModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_mineName: string = ''
  m_mineNameUpgraded: string = ''
  m_mineUpgradeTrigger: string = ''
  m_genFX: FXList | null = null
  m_distanceAroundObject: number = 0
  m_minesPerSquareFoot: number = 0
  m_randomJitter: number = 0
  m_skipIfThisMuchUnderStructure: number = 0
  m_onDeath: boolean = false
  m_borderOnly: boolean = false
  m_alwaysCircular: boolean = false
  m_upgradable: boolean = false
  m_smartBorder: boolean = false
  m_smartBorderSkipInterior: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('GenerateMinefieldBehaviorModuleData::buildFieldParse') }
}

export interface GenerateMinefieldBehavior extends UpgradeMux {}
export class GenerateMinefieldBehavior extends UpdateModule implements DieModuleInterface, UpgradeMux {
  m_target: Coord3D = blank(() => new Coord3D())
  m_hasTarget: boolean = false
  m_generated: boolean = false
  m_upgraded: boolean = false
  m_mineList: (ObjectID)[] = []
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('GenerateMinefieldBehavior::GenerateMinefieldBehavior') }
  override destroy(): void { return untranslated('GenerateMinefieldBehavior::~GenerateMinefieldBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('GenerateMinefieldBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('GenerateMinefieldBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('GenerateMinefieldBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GenerateMinefieldBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('GenerateMinefieldBehavior::loadPostProcess') }
  getGenerateMinefieldBehaviorModuleData(): GenerateMinefieldBehaviorModuleData | null { return untranslated('GenerateMinefieldBehavior::getGenerateMinefieldBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('GenerateMinefieldBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('GenerateMinefieldBehavior::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('GenerateMinefieldBehavior::getDie') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('GenerateMinefieldBehavior::getUpgrade') }
  override update(): UpdateSleepTime { return untranslated('GenerateMinefieldBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('GenerateMinefieldBehavior::onDie') }
  setMinefieldTarget(pos: Coord3D | null): void { return untranslated('GenerateMinefieldBehavior::setMinefieldTarget') }
  upgradeImplementation(): void { return untranslated('GenerateMinefieldBehavior::upgradeImplementation') }
  isSubObjectsUpgrade(): boolean { return untranslated('GenerateMinefieldBehavior::isSubObjectsUpgrade') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('GenerateMinefieldBehavior::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('GenerateMinefieldBehavior::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('GenerateMinefieldBehavior::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('GenerateMinefieldBehavior::requiresAllActivationUpgrades') }
  getMinefieldTarget(): Coord3D | null { return untranslated('GenerateMinefieldBehavior::getMinefieldTarget') }
  placeMines(): void { return untranslated('GenerateMinefieldBehavior::placeMines') }
  placeMinesInFootprint(geom: GeometryInfo, mineTemplate: ThingTemplate | null): void { return untranslated('GenerateMinefieldBehavior::placeMinesInFootprint') }
  placeMinesAroundCircle(pos: Coord3D, radius: number, mineTemplate: ThingTemplate | null): void { return untranslated('GenerateMinefieldBehavior::placeMinesAroundCircle') }
  placeMinesAlongLine(posStart: Coord3D, posEnd: Coord3D, mineTemplate: ThingTemplate | null, skipOneAtStart: boolean): void { return untranslated('GenerateMinefieldBehavior::placeMinesAlongLine') }
  placeMinesAroundRect(pos: Coord3D, majorRadius: number, minorRadius: number, mineTemplate: ThingTemplate | null): void { return untranslated('GenerateMinefieldBehavior::placeMinesAroundRect') }
  placeMineAt(pt: Coord3D, mineTemplate: ThingTemplate | null, team: Team | null, producer: Object | null): Object | null { return untranslated('GenerateMinefieldBehavior::placeMineAt') }
}
mixin(GenerateMinefieldBehavior, UpgradeMux)
