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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DDynamicLight.h. Take this line away when the file is translated.

import type { RenderInfoClass } from './all.ts'
import type { RenderObjClass } from './all.ts'
import { LightClass, Vector3, blank, untranslated } from './all.ts'

export class W3DDynamicLight extends LightClass {
  m_priorEnable: boolean = false
  m_processMe: boolean = false
  m_prevMinX: number = 0
  m_prevMinY: number = 0
  m_prevMaxX: number = 0
  m_prevMaxY: number = 0
  m_minX: number = 0
  m_minY: number = 0
  m_maxX: number = 0
  m_maxY: number = 0
  m_enabled: boolean = false
  m_decayRange: boolean = false
  m_decayColor: boolean = false
  m_curDecayFrameCount: number = 0
  m_curIncreaseFrameCount: number = 0
  m_decayFrameCount: number = 0
  m_increaseFrameCount: number = 0
  m_targetRange: number = 0
  m_targetAmbient: Vector3 = blank(() => new Vector3())
  m_targetDiffuse: Vector3 = blank(() => new Vector3())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LightClass>));  }
  override destroy(): void { return untranslated('W3DDynamicLight::~W3DDynamicLight') }
  override On_Frame_Update(): void { return untranslated('W3DDynamicLight::On_Frame_Update') }
  setEnabled(enabled: boolean): void { return untranslated('W3DDynamicLight::setEnabled') }
  isEnabled(): boolean { return untranslated('W3DDynamicLight::isEnabled') }
  setFrameFade(frameIncreaseTime: number, decayFrameTime: number): void { return untranslated('W3DDynamicLight::setFrameFade') }
  setDecayRange(): void { return untranslated('W3DDynamicLight::setDecayRange') }
  setDecayColor(): void { return untranslated('W3DDynamicLight::setDecayColor') }
  cull(x: number, y: number): boolean { return untranslated('W3DDynamicLight::cull') }
  override Clone(): RenderObjClass { return untranslated('W3DDynamicLight::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('W3DDynamicLight::Render') }
}
