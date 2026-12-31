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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/BuildAssistant.h. Take this line away when the file is translated.

import { CanMakeType, Coord3D, LegalBuildCode, Object, ObjectID, Player, SubsystemInterface, ThingTemplate, Xfer, untranslated } from './all.ts'

export class ObjectSellInfo {
  m_id: ObjectID = 0 as ObjectID
  m_sellFrame: number = 0
  constructor() {  }
  destroy(): void { return untranslated('ObjectSellInfo::~ObjectSellInfo') }
}

export class BuildAssistant extends SubsystemInterface {
  m_buildPositions: Coord3D | null = null
  m_buildPositionSize: number = 0
  m_sellList: (ObjectSellInfo | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('BuildAssistant::~BuildAssistant') }
  override init(): void { return untranslated('BuildAssistant::init') }
  override reset(): void { return untranslated('BuildAssistant::reset') }
  override update(): void { return untranslated('BuildAssistant::update') }
  iterateFootprint(build: ThingTemplate | null, buildOrientation: number, worldPos: Coord3D | null, sampleResolution: number, func: ((...args: any[]) => any) | null, funcUserData: void | null): void { return untranslated('BuildAssistant::iterateFootprint') }
  buildObjectNow(constructorObject: Object | null, what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null): Object | null { return untranslated('BuildAssistant::buildObjectNow') }
  buildObjectLineNow(constructorObject: Object | null, what: ThingTemplate | null, start: Coord3D | null, end: Coord3D | null, angle: number, owningPlayer: Player | null): void { return untranslated('BuildAssistant::buildObjectLineNow') }
  isLocationLegalToBuild(worldPos: Coord3D | null, build: ThingTemplate | null, angle: number, options: number, builderObject: Object | null, player: Player | null): LegalBuildCode { return untranslated('BuildAssistant::isLocationLegalToBuild') }
  isLocationClearOfObjects(worldPos: Coord3D | null, build: ThingTemplate | null, angle: number, builderObject: Object | null, options: number, thePlayer: Player | null): LegalBuildCode { return untranslated('BuildAssistant::isLocationClearOfObjects') }
  addBibs(worldPos: Coord3D | null, build: ThingTemplate | null): void { return untranslated('BuildAssistant::addBibs') }
  buildTiledLocations(thingBeingTiled: ThingTemplate | null, angle: number, start: Coord3D | null, end: Coord3D | null, tilingSize: number, maxTiles: number, builderObject: Object | null): BuildAssistant_TileBuildInfo | null { return untranslated('BuildAssistant::buildTiledLocations') }
  getBuildLocations(): Coord3D | null { return untranslated('BuildAssistant::getBuildLocations') }
  isLineBuildTemplate(tTemplate: ThingTemplate | null): boolean { return untranslated('BuildAssistant::isLineBuildTemplate') }
  canMakeUnit(builder: Object | null, whatToBuild: ThingTemplate | null): CanMakeType { return untranslated('BuildAssistant::canMakeUnit') }
  isPossibleToMakeUnit(builder: Object | null, whatToBuild: ThingTemplate | null): boolean { return untranslated('BuildAssistant::isPossibleToMakeUnit') }
  sellObject(obj: Object | null): void { return untranslated('BuildAssistant::sellObject') }
  xferTheSellList(xfer: Xfer | null): void { return untranslated('BuildAssistant::xferTheSellList') }
  isRemovableForConstruction(obj: Object | null): boolean { return untranslated('BuildAssistant::isRemovableForConstruction') }
  clearRemovableForConstruction(whatToBuild: ThingTemplate | null, pos: Coord3D | null, angle: number): void { return untranslated('BuildAssistant::clearRemovableForConstruction') }
  moveObjectsForConstruction(whatToBuild: ThingTemplate | null, pos: Coord3D | null, angle: number, playerToBuild: Player | null): boolean { return untranslated('BuildAssistant::moveObjectsForConstruction') }
}

export class BuildAssistant_TileBuildInfo {
  tilesUsed: number = 0
  positions: Coord3D | null = null
}
