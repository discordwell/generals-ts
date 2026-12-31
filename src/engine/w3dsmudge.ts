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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DSmudge.h. Take this line away when the file is translated.

import { DX8IndexBufferClass, RenderInfoClass, SmudgeManager, untranslated } from './all.ts'

export class W3DSmudgeManager extends SmudgeManager {
  m_smudgeGroup: unknown = null
  m_posBuffer: unknown = null
  m_RGBABuffer: unknown = null
  m_sizeBuffer: unknown = null
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_backBufferWidth: number = 0
  m_backBufferHeight: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SmudgeManager>));  }
  override destroy(): void { return untranslated('W3DSmudgeManager::~W3DSmudgeManager') }
  override init(): void { return untranslated('W3DSmudgeManager::init') }
  override reset(): void { return untranslated('W3DSmudgeManager::reset') }
  render(rinfo: RenderInfoClass): void { return untranslated('W3DSmudgeManager::render') }
  override ReleaseResources(): void { return untranslated('W3DSmudgeManager::ReleaseResources') }
  override ReAcquireResources(): void { return untranslated('W3DSmudgeManager::ReAcquireResources') }
  testHardwareSupport(): boolean { return untranslated('W3DSmudgeManager::testHardwareSupport') }
}
