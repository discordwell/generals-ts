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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ThingFactory.h. Take this line away when the file is translated.

import { Drawable, DrawableStatus, INI, Object, ObjectStatusMaskType, SubsystemInterface, Team, ThingTemplate, untranslated } from './all.ts'

export class ThingFactory extends SubsystemInterface {
  m_firstTemplate: ThingTemplate | null = null
  m_nextTemplateID: number = 0
  m_templateHashMap: Map<string, ThingTemplate | null> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ThingFactory::~ThingFactory') }
  override init(): void { return untranslated('ThingFactory::init') }
  override postProcessLoad(): void { return untranslated('ThingFactory::postProcessLoad') }
  override reset(): void { return untranslated('ThingFactory::reset') }
  override update(): void { return untranslated('ThingFactory::update') }
  newTemplate(name: string): ThingTemplate | null { return untranslated('ThingFactory::newTemplate') }
  firstTemplate(): ThingTemplate | null { return untranslated('ThingFactory::firstTemplate') }
  findTemplate(name: string, check?: boolean): ThingTemplate | null { return untranslated('ThingFactory::findTemplate') }
  findByTemplateID(id: number): ThingTemplate | null { return untranslated('ThingFactory::findByTemplateID') }
  newObject(tmplate: ThingTemplate | null, team: Team | null, statusMask?: ObjectStatusMaskType): Object | null { return untranslated('ThingFactory::newObject') }
  newDrawable(tmplate: ThingTemplate | null, statusBits?: DrawableStatus): Drawable | null { return untranslated('ThingFactory::newDrawable') }
  static parseObjectDefinition(ini: INI | null, name: string, reskinFrom: string): void { return untranslated('ThingFactory::parseObjectDefinition') }
  freeDatabase(): void { return untranslated('ThingFactory::freeDatabase') }
  addTemplate(thing: ThingTemplate | null): void { return untranslated('ThingFactory::addTemplate') }
  newOverride(thingTemplate: ThingTemplate | null): ThingTemplate | null { return untranslated('ThingFactory::newOverride') }
  findTemplateInternal(name: string, check?: boolean): ThingTemplate | null { return untranslated('ThingFactory::findTemplateInternal') }
}
