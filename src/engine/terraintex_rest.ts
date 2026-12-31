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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/TerrainTex.h. Take this line away when the file is translated.

import { TextureClass, untranslated } from './all.ts'

export class LightMapTerrainTextureClass extends TextureClass {
  constructor(name: string, mipLevelCount?: unknown) { super(...([] as unknown as ConstructorParameters<typeof TextureClass>)); untranslated('LightMapTerrainTextureClass::LightMapTerrainTextureClass') }
  override glueEnforcer(): number { return untranslated('LightMapTerrainTextureClass::glueEnforcer') }
  override Apply(stage: number): void { return untranslated('LightMapTerrainTextureClass::Apply') }
}

export class ScorchTextureClass extends TextureClass {
  constructor(mipLevelCount?: unknown) { super(...([] as unknown as ConstructorParameters<typeof TextureClass>)); untranslated('ScorchTextureClass::ScorchTextureClass') }
  override glueEnforcer(): number { return untranslated('ScorchTextureClass::glueEnforcer') }
  override Apply(stage: number): void { return untranslated('ScorchTextureClass::Apply') }
}

export class CloudMapTerrainTextureClass extends TextureClass {
  m_xSlidePerSecond: number = 0
  m_ySlidePerSecond: number = 0
  m_curTick: number = 0
  m_xOffset: number = 0
  m_yOffset: number = 0
  constructor(mipLevelCount?: unknown) { super(...([] as unknown as ConstructorParameters<typeof TextureClass>)); untranslated('CloudMapTerrainTextureClass::CloudMapTerrainTextureClass') }
  override glueEnforcer(): number { return untranslated('CloudMapTerrainTextureClass::glueEnforcer') }
  override Apply(stage: number): void { return untranslated('CloudMapTerrainTextureClass::Apply') }
  restore(): void { return untranslated('CloudMapTerrainTextureClass::restore') }
}
