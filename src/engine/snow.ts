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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Snow.h. Take this line away when the file is translated.

import { type FieldParse, Overridable, SubsystemInterface, untranslated } from './all.ts'

export class WeatherSetting extends Overridable {
  m_snowTexture: string = ''
  m_snowFrequencyScaleX: number = 0
  m_snowFrequencyScaleY: number = 0
  m_snowAmplitude: number = 0
  m_snowPointSize: number = 0
  m_snowMaxPointSize: number = 0
  m_snowMinPointSize: number = 0
  m_snowQuadSize: number = 0
  m_snowBoxDimensions: number = 0
  m_snowBoxDensity: number = 0
  m_snowVelocity: number = 0
  m_usePointSprites: boolean = false
  m_snowEnabled: boolean = false
  static m_weatherSettingFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('WeatherSetting::~WeatherSetting') }
  getFieldParse(): FieldParse | null { return untranslated('WeatherSetting::getFieldParse') }
}

export abstract class SnowManager extends SubsystemInterface {
  m_startingHeights: number | null = null
  m_time: number = 0
  m_velocity: number = 0
  m_fullTimePeriod: number = 0
  m_frequencyScaleX: number = 0
  m_frequencyScaleY: number = 0
  m_amplitude: number = 0
  m_pointSize: number = 0
  m_maxPointSize: number = 0
  m_minPointSize: number = 0
  m_quadSize: number = 0
  m_boxDimensions: number = 0
  m_emitterSpacing: number = 0
  m_isVisible: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('SnowManager::~SnowManager') }
  override init(): void { return untranslated('SnowManager::init') }
  override reset(): void { return untranslated('SnowManager::reset') }
  updateIniSettings(): void { return untranslated('SnowManager::updateIniSettings') }
  setVisible(showWeather: boolean): void { return untranslated('SnowManager::setVisible') }
}
