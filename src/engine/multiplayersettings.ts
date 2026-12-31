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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/MultiplayerSettings.h. Take this line away when the file is translated.

import { type FieldParse, Money, RGBColor, SubsystemInterface, blank, untranslated } from './all.ts'

export class MultiplayerColorDefinition {
  static m_colorFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_tooltipName: string = ''
  m_rgbValue: RGBColor = blank(() => new RGBColor())
  m_color: number = 0
  m_rgbValueNight: RGBColor = blank(() => new RGBColor())
  m_colorNight: number = 0
  constructor() {  }
  getFieldParse(): readonly FieldParse<MultiplayerColorDefinition>[] { return untranslated('MultiplayerColorDefinition::getFieldParse') }
  getTooltipName(): string { return untranslated('MultiplayerColorDefinition::getTooltipName') }
  getRGBValue(): RGBColor { return untranslated('MultiplayerColorDefinition::getRGBValue') }
  getRGBNightValue(): RGBColor { return untranslated('MultiplayerColorDefinition::getRGBNightValue') }
  getColor(): number { return untranslated('MultiplayerColorDefinition::getColor') }
  getNightColor(): number { return untranslated('MultiplayerColorDefinition::getNightColor') }
  setColor(rgb: RGBColor): void { return untranslated('MultiplayerColorDefinition::setColor') }
  setNightColor(rgb: RGBColor): void { return untranslated('MultiplayerColorDefinition::setNightColor') }
  set(other: MultiplayerColorDefinition): MultiplayerColorDefinition | null { return untranslated('MultiplayerColorDefinition::operator=') }
}

export class MultiplayerSettings extends SubsystemInterface {
  static m_multiplayerSettingsFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_initialCreditsMin: number = 0
  m_initialCreditsMax: number = 0
  m_startCountdownTimerSeconds: number = 0
  m_maxBeaconsPerPlayer: number = 0
  m_isShroudInMultiplayer: boolean = false
  m_showRandomPlayerTemplate: boolean = false
  m_showRandomStartPos: boolean = false
  m_showRandomColor: boolean = false
  m_colorList: Map<number, MultiplayerColorDefinition> = new Map()
  m_numColors: number = 0
  m_observerColor: MultiplayerColorDefinition = blank(() => new MultiplayerColorDefinition())
  m_randomColor: MultiplayerColorDefinition = blank(() => new MultiplayerColorDefinition())
  m_startingMoneyList: (Money)[] = []
  m_defaultStartingMoney: Money = blank(() => new Money())
  m_gotDefaultStartingMoney: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override init(): void { return untranslated('MultiplayerSettings::init') }
  override update(): void { return untranslated('MultiplayerSettings::update') }
  override reset(): void { return untranslated('MultiplayerSettings::reset') }
  getFieldParse(): readonly FieldParse<MultiplayerSettings>[] { return untranslated('MultiplayerSettings::getFieldParse') }
  findMultiplayerColorDefinitionByName(name: string): MultiplayerColorDefinition | null { return untranslated('MultiplayerSettings::findMultiplayerColorDefinitionByName') }
  newMultiplayerColorDefinition(name: string): MultiplayerColorDefinition | null { return untranslated('MultiplayerSettings::newMultiplayerColorDefinition') }
  getStartCountdownTimerSeconds(): number { return untranslated('MultiplayerSettings::getStartCountdownTimerSeconds') }
  getMaxBeaconsPerPlayer(): number { return untranslated('MultiplayerSettings::getMaxBeaconsPerPlayer') }
  isShroudInMultiplayer(): boolean { return untranslated('MultiplayerSettings::isShroudInMultiplayer') }
  showRandomPlayerTemplate(): boolean { return untranslated('MultiplayerSettings::showRandomPlayerTemplate') }
  showRandomStartPos(): boolean { return untranslated('MultiplayerSettings::showRandomStartPos') }
  showRandomColor(): boolean { return untranslated('MultiplayerSettings::showRandomColor') }
  getNumColors(): number { return untranslated('MultiplayerSettings::getNumColors') }
  getColor(which: number): MultiplayerColorDefinition | null { return untranslated('MultiplayerSettings::getColor') }
  getDefaultStartingMoney(): Money { return untranslated('MultiplayerSettings::getDefaultStartingMoney') }
  getStartingMoneyList(): (Money)[] { return untranslated('MultiplayerSettings::getStartingMoneyList') }
  addStartingMoneyChoice(money: Money, isDefault: boolean): void { return untranslated('MultiplayerSettings::addStartingMoneyChoice') }
}
