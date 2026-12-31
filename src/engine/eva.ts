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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Eva.h. Take this line away when the file is translated.

import { type AudioEventRTS, EvaMessage, type FieldParse, INI, Player, SubsystemInterface, untranslated } from './all.ts'

export class EvaSideSounds {
  m_side: string = ''
  m_soundNames: (string)[] = []
  static s_evaSideSounds: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  getFieldParse(): FieldParse | null { return untranslated('EvaSideSounds::getFieldParse') }
}

export class EvaCheckInfo {
  m_message: EvaMessage = 0 as EvaMessage
  m_framesBetweenChecks: number = 0
  m_framesToExpire: number = 0
  m_priority: number = 0
  m_evaSideSounds: (EvaSideSounds)[] = []
  static s_evaEventInfo: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('EvaCheckInfo::~EvaCheckInfo') }
  getFieldParse(): FieldParse | null { return untranslated('EvaCheckInfo::getFieldParse') }
}

export class EvaCheck {
  m_evaInfo: EvaCheckInfo | null = null
  m_triggeredOnFrame: number = 0
  m_timeForNextCheck: number = 0
  m_alreadyPlayed: boolean = false
  constructor() {  }
}

export class Eva extends SubsystemInterface {
  static s_shouldPlayFuncs: (((...args: any[]) => any) | null)[] = Array.from({ length: 0 }, () => null)
  m_allCheckInfos: (EvaCheckInfo | null)[] = []
  m_checks: (EvaCheck)[] = []
  m_evaSpeech: AudioEventRTS = null as unknown as AudioEventRTS
  m_localPlayer: Player | null = null
  m_previousBuildingCount: number = 0
  m_previousUnitCount: number = 0
  m_messageBeingTested: EvaMessage = 0 as EvaMessage
  m_shouldPlay: (boolean)[] = Array.from({ length: 53 }, () => false)
  m_enabled: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Eva::~Eva') }
  override init(): void { return untranslated('Eva::init') }
  override reset(): void { return untranslated('Eva::reset') }
  override update(): void { return untranslated('Eva::update') }
  static nameToMessage(name: string): EvaMessage { return untranslated('Eva::nameToMessage') }
  static messageToName(message: EvaMessage): string { return untranslated('Eva::messageToName') }
  newEvaCheckInfo(name: string): EvaCheckInfo | null { return untranslated('Eva::newEvaCheckInfo') }
  getEvaCheckInfo(name: string): EvaCheckInfo | null { return untranslated('Eva::getEvaCheckInfo') }
  setShouldPlay(messageToPlay: EvaMessage): void { return untranslated('Eva::setShouldPlay') }
  setEvaEnabled(enabled: boolean): void { return untranslated('Eva::setEvaEnabled') }
  static parseEvaMessageFromIni(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('Eva::parseEvaMessageFromIni') }
  isTimeForCheck(messageToTest: EvaMessage, currentFrame: number): boolean { return untranslated('Eva::isTimeForCheck') }
  messageShouldPlay(messageToTest: EvaMessage, currentFrame: number): boolean { return untranslated('Eva::messageShouldPlay') }
  static shouldPlayLowPower(localPlayer: Player | null): boolean { return untranslated('Eva::shouldPlayLowPower') }
  static shouldPlayGenericHandler(arg0: Player | null): boolean { return untranslated('Eva::shouldPlayGenericHandler') }
  playMessage(messageToTest: EvaMessage, currentFrame: number): void { return untranslated('Eva::playMessage') }
  processPlayingMessages(currentFrame: number): void { return untranslated('Eva::processPlayingMessages') }
}
