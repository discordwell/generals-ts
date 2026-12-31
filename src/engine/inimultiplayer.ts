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

// Translated to TypeScript and changed: INIMultiplayer.cpp.

import { type FieldParse, G, INI, Money, MultiplayerSettings, theTypeTable } from './all.ts'

/** INI::parseMultiplayerSettingsDefinition */
export function parseMultiplayerSettingsDefinition(ini: INI): void {
  if (!G.TheMultiplayerSettings) {
    // we don't have any multiplayer settings instance at all yet, create one
    G.TheMultiplayerSettings = new MultiplayerSettings()
  }

  // parse the ini definition
  ini.initFromINI(G.TheMultiplayerSettings, G.TheMultiplayerSettings.getFieldParse())
}
theTypeTable.MultiplayerSettings = parseMultiplayerSettingsDefinition

/** INI::parseMultiplayerColorDefinition */
export function parseMultiplayerColorDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present, but this type does not allow overrides,
  //so if it exists just overwrite it.
  let multiplayerColorDefinition = G.TheMultiplayerSettings!.findMultiplayerColorDefinitionByName(name)
  if (multiplayerColorDefinition === null) multiplayerColorDefinition = G.TheMultiplayerSettings!.newMultiplayerColorDefinition(name)!

  ini.initFromINI(multiplayerColorDefinition, multiplayerColorDefinition.getFieldParse())

  multiplayerColorDefinition.setColor(multiplayerColorDefinition.getRGBValue())
  multiplayerColorDefinition.setNightColor(multiplayerColorDefinition.getRGBNightValue())
}
theTypeTable.MultiplayerColor = parseMultiplayerColorDefinition

class MultiplayerStartingMoneySettings {
  readonly money = new Money()
  isDefault = false
}

const startingMoneyFieldParseTable: readonly FieldParse<MultiplayerStartingMoneySettings>[] = [
  ['Value', Money.parseMoneyAmount, null, 'money'],
  ['Default', INI.parseBool, null, 'isDefault'],
  [null, null, null, 0],
]

/** INI::parseMultiplayerStartingMoneyChoiceDefinition */
export function parseMultiplayerStartingMoneyChoiceDefinition(ini: INI): void {
  // Temporary data store
  const settings = new MultiplayerStartingMoneySettings()
  settings.isDefault = false

  ini.initFromINI(settings, startingMoneyFieldParseTable)

  G.TheMultiplayerSettings!.addStartingMoneyChoice(settings.money, settings.isDefault)
}
theTypeTable.MultiplayerStartingMoneyChoice = parseMultiplayerStartingMoneyChoiceDefinition

const ignoredOnlineChatColorFieldParse: readonly FieldParse<object>[] = [
  [null, INI.parseColorInt, null, 0],
]

/** INI::parseOnlineChatColorDefinition. As in the reference: the colours are those of GameSpy's lobby in Chat.cpp, which is not here, so they are read over. */
export function parseOnlineChatColorDefinition(ini: INI): void {
  ini.initFromINI({}, ignoredOnlineChatColorFieldParse)
}
theTypeTable.OnlineChatColors = parseOnlineChatColorDefinition
