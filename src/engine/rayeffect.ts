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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/RayEffect.h. Take this line away when the file is translated.

import { Coord3D, Drawable, SubsystemInterface, blank, untranslated } from './all.ts'

export class RayEffectData {
  draw: Drawable | null = null
  startLoc: Coord3D = blank(() => new Coord3D())
  endLoc: Coord3D = blank(() => new Coord3D())
}

export class RayEffectSystem extends SubsystemInterface {
  m_effectData: (RayEffectData)[] = Array.from({ length: 128 }, () => blank(() => new RayEffectData()))
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('RayEffectSystem::~RayEffectSystem') }
  override init(): void { return untranslated('RayEffectSystem::init') }
  override reset(): void { return untranslated('RayEffectSystem::reset') }
  override update(): void { return untranslated('RayEffectSystem::update') }
  addRayEffect(draw: Drawable | null, startLoc: Coord3D | null, endLoc: Coord3D | null): void { return untranslated('RayEffectSystem::addRayEffect') }
  deleteRayEffect(draw: Drawable | null): void { return untranslated('RayEffectSystem::deleteRayEffect') }
  getRayEffectData(draw: Drawable | null, effectData: RayEffectData | null): void { return untranslated('RayEffectSystem::getRayEffectData') }
  findEntry(draw: Drawable | null): RayEffectData | null { return untranslated('RayEffectSystem::findEntry') }
}
