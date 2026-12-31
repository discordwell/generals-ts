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

// Translated to TypeScript and changed: WellKnownKeys.h, by a script. In place of `TheKey_X` for a number stands `TheKey_X.key()`: the name gets its number when it is first asked for.

import { StaticNameKey } from './namekeygenerator.ts'

// well-known keys in Team dicts.
export const TheKey_teamName = new StaticNameKey('teamName')
export const TheKey_teamOwner = new StaticNameKey('teamOwner')
export const TheKey_teamIsSingleton = new StaticNameKey('teamIsSingleton')
export const TheKey_teamHome = new StaticNameKey('teamHome')
export const TheKey_teamUnitType1 = new StaticNameKey('teamUnitType1')
export const TheKey_teamUnitMinCount1 = new StaticNameKey('teamUnitMinCount1')
export const TheKey_teamUnitMaxCount1 = new StaticNameKey('teamUnitMaxCount1')
export const TheKey_teamUnitType2 = new StaticNameKey('teamUnitType2')
export const TheKey_teamUnitMinCount2 = new StaticNameKey('teamUnitMinCount2')
export const TheKey_teamUnitMaxCount2 = new StaticNameKey('teamUnitMaxCount2')
export const TheKey_teamUnitType3 = new StaticNameKey('teamUnitType3')
export const TheKey_teamUnitMinCount3 = new StaticNameKey('teamUnitMinCount3')
export const TheKey_teamUnitMaxCount3 = new StaticNameKey('teamUnitMaxCount3')
export const TheKey_teamUnitType4 = new StaticNameKey('teamUnitType4')
export const TheKey_teamUnitMinCount4 = new StaticNameKey('teamUnitMinCount4')
export const TheKey_teamUnitMaxCount4 = new StaticNameKey('teamUnitMaxCount4')
export const TheKey_teamUnitType5 = new StaticNameKey('teamUnitType5')
export const TheKey_teamUnitMinCount5 = new StaticNameKey('teamUnitMinCount5')
export const TheKey_teamUnitMaxCount5 = new StaticNameKey('teamUnitMaxCount5')
export const TheKey_teamUnitType6 = new StaticNameKey('teamUnitType6')
export const TheKey_teamUnitMinCount6 = new StaticNameKey('teamUnitMinCount6')
export const TheKey_teamUnitMaxCount6 = new StaticNameKey('teamUnitMaxCount6')
export const TheKey_teamUnitType7 = new StaticNameKey('teamUnitType7')
export const TheKey_teamUnitMinCount7 = new StaticNameKey('teamUnitMinCount7')
export const TheKey_teamUnitMaxCount7 = new StaticNameKey('teamUnitMaxCount7')
export const TheKey_teamOnCreateScript = new StaticNameKey('teamOnCreateScript')
export const TheKey_teamOnIdleScript = new StaticNameKey('teamOnIdleScript')
export const TheKey_teamInitialIdleFrames = new StaticNameKey('teamInitialIdleFrames')
export const TheKey_teamOnUnitDestroyedScript = new StaticNameKey('teamOnUnitDestroyedScript')
export const TheKey_teamOnDestroyedScript = new StaticNameKey('teamOnDestroyedScript')
export const TheKey_teamDestroyedThreshold = new StaticNameKey('teamDestroyedThreshold')
export const TheKey_teamEnemySightedScript = new StaticNameKey('teamEnemySightedScript')
export const TheKey_teamAllClearScript = new StaticNameKey('teamAllClearScript')
export const TheKey_teamAutoReinforce = new StaticNameKey('teamAutoReinforce')
export const TheKey_teamIsAIRecruitable = new StaticNameKey('teamIsAIRecruitable')
export const TheKey_teamIsBaseDefense = new StaticNameKey('teamIsBaseDefense')
export const TheKey_teamIsPerimeterDefense = new StaticNameKey('teamIsPerimeterDefense')
export const TheKey_teamAggressiveness = new StaticNameKey('teamAggressiveness')
export const TheKey_teamTransportsReturn = new StaticNameKey('teamTransportsReturn')
export const TheKey_teamAvoidThreats = new StaticNameKey('teamAvoidThreats')
export const TheKey_teamAttackCommonTarget = new StaticNameKey('teamAttackCommonTarget')
export const TheKey_teamMaxInstances = new StaticNameKey('teamMaxInstances')
export const TheKey_teamProductionCondition = new StaticNameKey('teamProductionCondition')
export const TheKey_teamProductionPriority = new StaticNameKey('teamProductionPriority')
export const TheKey_teamProductionPrioritySuccessIncrease = new StaticNameKey('teamProductionPrioritySuccessIncrease')
export const TheKey_teamProductionPriorityFailureDecrease = new StaticNameKey('teamProductionPriorityFailureDecrease')
export const TheKey_teamTransport = new StaticNameKey('teamTransport')
export const TheKey_teamReinforcementOrigin = new StaticNameKey('teamReinforcementOrigin')
export const TheKey_teamStartsFull = new StaticNameKey('teamStartsFull')
export const TheKey_teamTransportsExit = new StaticNameKey('teamTransportsExit')
export const TheKey_teamVeterancy = new StaticNameKey('teamVeterancy')
export const TheKey_teamExecutesActionsOnCreate = new StaticNameKey('teamExecutesActionsOnCreate')
export const TheKey_teamGenericScriptHook = new StaticNameKey('teamGenericScriptHook')

// well-known keys in MapObject dicts.
export const TheKey_originalOwner = new StaticNameKey('originalOwner')
export const TheKey_lightHeightAboveTerrain = new StaticNameKey('lightHeightAboveTerrain')
export const TheKey_lightOuterRadius = new StaticNameKey('lightOuterRadius')
export const TheKey_lightInnerRadius = new StaticNameKey('lightInnerRadius')
export const TheKey_lightAmbientColor = new StaticNameKey('lightAmbientColor')
export const TheKey_lightDiffuseColor = new StaticNameKey('lightDiffuseColor')
export const TheKey_waypointName = new StaticNameKey('waypointName')
export const TheKey_waypointID = new StaticNameKey('waypointID')
export const TheKey_waypointPathLabel1 = new StaticNameKey('waypointPathLabel1')
export const TheKey_waypointPathLabel2 = new StaticNameKey('waypointPathLabel2')
export const TheKey_waypointPathLabel3 = new StaticNameKey('waypointPathLabel3')
export const TheKey_waypointPathBiDirectional = new StaticNameKey('waypointPathBiDirectional')
export const TheKey_objectName = new StaticNameKey('objectName')
export const TheKey_objectInitialHealth = new StaticNameKey('objectInitialHealth')
export const TheKey_objectMaxHPs = new StaticNameKey('objectMaxHPs')
export const TheKey_objectEnabled = new StaticNameKey('objectEnabled')
export const TheKey_objectIndestructible = new StaticNameKey('objectIndestructible')
export const TheKey_objectUnsellable = new StaticNameKey('objectUnsellable')
export const TheKey_objectTargetable = new StaticNameKey('objectTargetable')
export const TheKey_objectPowered = new StaticNameKey('objectPowered')
export const TheKey_objectScriptAttachment = new StaticNameKey('objectScriptAttachment')
export const TheKey_objectAggressiveness = new StaticNameKey('objectAggressiveness')
export const TheKey_objectVisualRange = new StaticNameKey('objectVisualRange')
export const TheKey_objectShroudClearingDistance = new StaticNameKey('objectShroudClearingDistance')
export const TheKey_objectRecruitableAI = new StaticNameKey('objectRecruitableAI')
export const TheKey_objectSelectable = new StaticNameKey('objectSelectable')
export const TheKey_objectVeterancy = new StaticNameKey('objectVeterancy')
export const TheKey_objectTime = new StaticNameKey('objectTime')
export const TheKey_objectWeather = new StaticNameKey('objectWeather')
export const TheKey_objectRadius = new StaticNameKey('objectRadius')
export const TheKey_scorchType = new StaticNameKey('scorchType')
export const TheKey_objectStoppingDistance = new StaticNameKey('objectStoppingDistance')
export const TheKey_objectGrantUpgrade = new StaticNameKey('objectGrantUpgrade')
export const TheKey_objectSoundAmbient = new StaticNameKey('objectSoundAmbient')
export const TheKey_objectSoundAmbientCustomized = new StaticNameKey('objectSoundAmbientCustomized')
export const TheKey_objectSoundAmbientEnabled = new StaticNameKey('objectSoundAmbientEnabled')
export const TheKey_objectSoundAmbientLooping = new StaticNameKey('objectSoundAmbientLooping')
export const TheKey_objectSoundAmbientLoopCount = new StaticNameKey('objectSoundAmbientLoopCount')
export const TheKey_objectSoundAmbientMinVolume = new StaticNameKey('objectSoundAmbientMinVolume')
export const TheKey_objectSoundAmbientVolume = new StaticNameKey('objectSoundAmbientVolume')
export const TheKey_objectSoundAmbientMinRange = new StaticNameKey('objectSoundAmbientMinRange')
export const TheKey_objectSoundAmbientMaxRange = new StaticNameKey('objectSoundAmbientMaxRange')
export const TheKey_objectSoundAmbientPriority = new StaticNameKey('objectSoundAmbientPriority')

// well-known keys in Player dicts.
export const TheKey_playerName = new StaticNameKey('playerName')
export const TheKey_playerIsHuman = new StaticNameKey('playerIsHuman')
export const TheKey_playerIsSkirmish = new StaticNameKey('playerIsSkirmish')
export const TheKey_playerDisplayName = new StaticNameKey('playerDisplayName')
export const TheKey_playerFaction = new StaticNameKey('playerFaction')
export const TheKey_playerEnemies = new StaticNameKey('playerEnemies')
export const TheKey_playerAllies = new StaticNameKey('playerAllies')
export const TheKey_playerStartMoney = new StaticNameKey('playerStartMoney')
export const TheKey_playerColor = new StaticNameKey('playerColor')
export const TheKey_playerNightColor = new StaticNameKey('playerNightColor')
export const TheKey_multiplayerStartIndex = new StaticNameKey('multiplayerStartIndex')
export const TheKey_skirmishDifficulty = new StaticNameKey('skirmishDifficulty')
export const TheKey_multiplayerIsLocal = new StaticNameKey('multiplayerIsLocal')
export const TheKey_playerIsPreorder = new StaticNameKey('playerIsPreorder')

// well-known keys in the World dict.
export const TheKey_weather = new StaticNameKey('weather')
export const TheKey_mapName = new StaticNameKey('mapName')
export const TheKey_InitialCameraPosition = new StaticNameKey('InitialCameraPosition')
