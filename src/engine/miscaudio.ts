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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/MiscAudio.h. Take this line away when the file is translated.

import { type AudioEventRTS, type FieldParse } from './all.ts'

export class MiscAudio {
  static m_fieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_radarUnitUnderAttackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarHarvesterUnderAttackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarStructureUnderAttackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarUnderAttackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarInfiltrationSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarOnlineSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_radarOfflineSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_defectorTimerTickSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_defectorTimerDingSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_lockonTickSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_allCheerSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_battleCrySound: AudioEventRTS = null as unknown as AudioEventRTS
  m_guiClickSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_noCanDoSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_stealthDiscoveredSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_stealthNeutralizedSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_moneyDepositSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_moneyWithdrawSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_buildingDisabled: AudioEventRTS = null as unknown as AudioEventRTS
  m_buildingReenabled: AudioEventRTS = null as unknown as AudioEventRTS
  m_vehicleDisabled: AudioEventRTS = null as unknown as AudioEventRTS
  m_vehicleReenabled: AudioEventRTS = null as unknown as AudioEventRTS
  m_splatterVehiclePilotsBrain: AudioEventRTS = null as unknown as AudioEventRTS
  m_terroristInCarMoveVoice: AudioEventRTS = null as unknown as AudioEventRTS
  m_terroristInCarAttackVoice: AudioEventRTS = null as unknown as AudioEventRTS
  m_terroristInCarSelectVoice: AudioEventRTS = null as unknown as AudioEventRTS
  m_crateHeal: AudioEventRTS = null as unknown as AudioEventRTS
  m_crateShroud: AudioEventRTS = null as unknown as AudioEventRTS
  m_crateSalvage: AudioEventRTS = null as unknown as AudioEventRTS
  m_crateFreeUnit: AudioEventRTS = null as unknown as AudioEventRTS
  m_crateMoney: AudioEventRTS = null as unknown as AudioEventRTS
  m_unitPromoted: AudioEventRTS = null as unknown as AudioEventRTS
  m_repairSparks: AudioEventRTS = null as unknown as AudioEventRTS
  m_sabotageShutDownBuilding: AudioEventRTS = null as unknown as AudioEventRTS
  m_sabotageResetTimerBuilding: AudioEventRTS = null as unknown as AudioEventRTS
  m_aircraftWheelScreech: AudioEventRTS = null as unknown as AudioEventRTS
}
