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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Smudge.h. Take this line away when the file is translated.

import { SmudgeManager_HardwareSmudgeSupport, Vector2, Vector3, blank, untranslated } from './all.ts'

export class Smudge {
  m_pos: Vector3 = blank(() => new Vector3())
  m_offset: Vector2 = blank(() => new Vector2())
  m_size: number = 0
  m_opacity: number = 0
  m_verts: (Smudge_smudgeVertex)[] = Array.from({ length: 5 }, () => blank(() => new Smudge_smudgeVertex()))
  glueEnforcer(): number { return untranslated('Smudge::glueEnforcer') }
}

export class Smudge_smudgeVertex {
  pos: Vector3 = blank(() => new Vector3())
  uv: Vector2 = blank(() => new Vector2())
}

export class SmudgeSet {
  m_usedSmudgeList: unknown = null
  static m_freeSmudgeList: unknown = null
  m_usedSmudgeCount: number = 0
  constructor() {  }
  glueEnforcer(): number { return untranslated('SmudgeSet::glueEnforcer') }
  destroy(): void { return untranslated('SmudgeSet::~SmudgeSet') }
  reset(): void { return untranslated('SmudgeSet::reset') }
  addSmudgeToSet(): Smudge | null { return untranslated('SmudgeSet::addSmudgeToSet') }
  removeSmudgeFromSet(mySmudge: Smudge): void { return untranslated('SmudgeSet::removeSmudgeFromSet') }
  getUsedSmudgeList(): unknown { return untranslated('SmudgeSet::getUsedSmudgeList') }
  getUsedSmudgeCount(): number { return untranslated('SmudgeSet::getUsedSmudgeCount') }
}

export class SmudgeManager {
  m_hardwareSupportStatus: SmudgeManager_HardwareSmudgeSupport = 0 as SmudgeManager_HardwareSmudgeSupport
  m_usedSmudgeSetList: unknown = null
  m_freeSmudgeSetList: unknown = null
  m_smudgeCountLastFrame: number = 0
  constructor() {  }
  destroy(): void { return untranslated('SmudgeManager::~SmudgeManager') }
  init(): void { return untranslated('SmudgeManager::init') }
  reset(): void { return untranslated('SmudgeManager::reset') }
  ReleaseResources(): void { return untranslated('SmudgeManager::ReleaseResources') }
  ReAcquireResources(): void { return untranslated('SmudgeManager::ReAcquireResources') }
  addSmudgeSet(): SmudgeSet | null { return untranslated('SmudgeManager::addSmudgeSet') }
  removeSmudgeSet(mySmudge: SmudgeSet): void { return untranslated('SmudgeManager::removeSmudgeSet') }
  getSmudgeCountLastFrame(): number { return untranslated('SmudgeManager::getSmudgeCountLastFrame') }
  setSmudgeCountLastFrame(count: number): void { return untranslated('SmudgeManager::setSmudgeCountLastFrame') }
  getHardwareSupport(): boolean { return untranslated('SmudgeManager::getHardwareSupport') }
}
