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

// Translated to TypeScript and changed: MiscAudio.h and the table of INIMiscAudio.cpp.

import { AudioEventRTS, type FieldParse, INI } from './all.ts'

export class MiscAudio {
  static readonly m_fieldParseTable: readonly FieldParse<MiscAudio>[] = [
    ['RadarNotifyUnitUnderAttackSound', INI.parseAudioEventRTS, null, 'm_radarUnitUnderAttackSound'],
    ['RadarNotifyHarvesterUnderAttackSound', INI.parseAudioEventRTS, null, 'm_radarHarvesterUnderAttackSound'],
    ['RadarNotifyStructureUnderAttackSound', INI.parseAudioEventRTS, null, 'm_radarStructureUnderAttackSound'],
    ['RadarNotifyUnderAttackSound', INI.parseAudioEventRTS, null, 'm_radarUnderAttackSound'],
    ['RadarNotifyInfiltrationSound', INI.parseAudioEventRTS, null, 'm_radarInfiltrationSound'],
    ['RadarNotifyOnlineSound', INI.parseAudioEventRTS, null, 'm_radarOnlineSound'],
    ['RadarNotifyOfflineSound', INI.parseAudioEventRTS, null, 'm_radarOfflineSound'],
    ['DefectorTimerTickSound', INI.parseAudioEventRTS, null, 'm_defectorTimerTickSound'],
    ['DefectorTimerDingSound', INI.parseAudioEventRTS, null, 'm_defectorTimerDingSound'],
    ['LockonTickSound', INI.parseAudioEventRTS, null, 'm_lockonTickSound'],
    ['AllCheerSound', INI.parseAudioEventRTS, null, 'm_allCheerSound'],
    ['BattleCrySound', INI.parseAudioEventRTS, null, 'm_battleCrySound'],
    ['GUIClickSound', INI.parseAudioEventRTS, null, 'm_guiClickSound'],
    ['NoCanDoSound', INI.parseAudioEventRTS, null, 'm_noCanDoSound'],
    ['StealthDiscoveredSound', INI.parseAudioEventRTS, null, 'm_stealthDiscoveredSound'],
    ['StealthNeutralizedSound', INI.parseAudioEventRTS, null, 'm_stealthNeutralizedSound'],
    ['MoneyDepositSound', INI.parseAudioEventRTS, null, 'm_moneyDepositSound'],
    ['MoneyWithdrawSound', INI.parseAudioEventRTS, null, 'm_moneyWithdrawSound'],
    ['BuildingDisabled', INI.parseAudioEventRTS, null, 'm_buildingDisabled'],
    ['BuildingReenabled', INI.parseAudioEventRTS, null, 'm_buildingReenabled'],
    ['VehicleDisabled', INI.parseAudioEventRTS, null, 'm_vehicleDisabled'],
    ['VehicleReenabled', INI.parseAudioEventRTS, null, 'm_vehicleReenabled'],
    ['SplatterVehiclePilotsBrain', INI.parseAudioEventRTS, null, 'm_splatterVehiclePilotsBrain'],
    ['TerroristInCarMoveVoice', INI.parseAudioEventRTS, null, 'm_terroristInCarMoveVoice'],
    ['TerroristInCarAttackVoice', INI.parseAudioEventRTS, null, 'm_terroristInCarAttackVoice'],
    ['TerroristInCarSelectVoice', INI.parseAudioEventRTS, null, 'm_terroristInCarSelectVoice'],
    ['CrateHeal', INI.parseAudioEventRTS, null, 'm_crateHeal'],
    ['CrateShroud', INI.parseAudioEventRTS, null, 'm_crateShroud'],
    ['CrateSalvage', INI.parseAudioEventRTS, null, 'm_crateSalvage'],
    ['CrateFreeUnit', INI.parseAudioEventRTS, null, 'm_crateFreeUnit'],
    ['CrateMoney', INI.parseAudioEventRTS, null, 'm_crateMoney'],
    ['UnitPromoted', INI.parseAudioEventRTS, null, 'm_unitPromoted'],
    ['RepairSparks', INI.parseAudioEventRTS, null, 'm_repairSparks'],
    ['SabotageShutDownBuilding', INI.parseAudioEventRTS, null, 'm_sabotageShutDownBuilding'],
    ['SabotageResetTimeBuilding', INI.parseAudioEventRTS, null, 'm_sabotageResetTimerBuilding'],
    ['AircraftWheelScreech', INI.parseAudioEventRTS, null, 'm_aircraftWheelScreech'],
    [null, null, null, 0],
  ]

  /** radar sounds to play when unit under attack */
  readonly m_radarUnitUnderAttackSound = new AudioEventRTS()
  /** radar sounds to play when harvester under attack */
  readonly m_radarHarvesterUnderAttackSound = new AudioEventRTS()
  /** radar sounds to play when structure under attack */
  readonly m_radarStructureUnderAttackSound = new AudioEventRTS()
  /** radar sounds to play when ? under attack */
  readonly m_radarUnderAttackSound = new AudioEventRTS()
  /** radar sounds to play when something is infiltrated */
  readonly m_radarInfiltrationSound = new AudioEventRTS()
  /** radar sounds to play when radar goes online */
  readonly m_radarOnlineSound = new AudioEventRTS()
  /** radar sounds to play when radar goes offline */
  readonly m_radarOfflineSound = new AudioEventRTS()
  /** snd to play during transient invulnerability while defecting // lorenzen */
  readonly m_defectorTimerTickSound = new AudioEventRTS()
  /** snd to play when you become vulnerable again // lorenzen */
  readonly m_defectorTimerDingSound = new AudioEventRTS()
  /** snd to play during stealth-fighter-lockon period */
  readonly m_lockonTickSound = new AudioEventRTS()
  /** snd to play when user presses 'cheer' key */
  readonly m_allCheerSound = new AudioEventRTS()
  /** snd to play when user presses 'battlecry' key */
  readonly m_battleCrySound = new AudioEventRTS()
  /** snd to play when user presses button in GUI */
  readonly m_guiClickSound = new AudioEventRTS()
  /** Global "No Can Do" sound */
  readonly m_noCanDoSound = new AudioEventRTS()
  /** I have just discovered an enemy stealth unit */
  readonly m_stealthDiscoveredSound = new AudioEventRTS()
  /** One of my stealthed units has just been discovered by the enemy */
  readonly m_stealthNeutralizedSound = new AudioEventRTS()
  /** Money was deposited in my bank */
  readonly m_moneyDepositSound = new AudioEventRTS()
  /** Money was withdrawn from my bank */
  readonly m_moneyWithdrawSound = new AudioEventRTS()
  /** Building has lost power, been hit with an EMP, or disable hacked. */
  readonly m_buildingDisabled = new AudioEventRTS()
  /** Building has recovered from being disabled. */
  readonly m_buildingReenabled = new AudioEventRTS()
  /** Vehicle has been disabled via EMP or hacker attack. */
  readonly m_vehicleDisabled = new AudioEventRTS()
  /** Vehicle has recovered from being disabled. */
  readonly m_vehicleReenabled = new AudioEventRTS()
  /** Pilot has been sniped by Jarmen Kell. */
  readonly m_splatterVehiclePilotsBrain = new AudioEventRTS()
  /** Terrorist issues a move order while in a car. */
  readonly m_terroristInCarMoveVoice = new AudioEventRTS()
  /** Terrorist issues attack order while in a car. */
  readonly m_terroristInCarAttackVoice = new AudioEventRTS()
  /** Terrorist is selected while in a car. */
  readonly m_terroristInCarSelectVoice = new AudioEventRTS()
  /** When heal crate is picked up. */
  readonly m_crateHeal = new AudioEventRTS()
  /** When shroud crate is picked up. */
  readonly m_crateShroud = new AudioEventRTS()
  /** When salvage crate is picked up. */
  readonly m_crateSalvage = new AudioEventRTS()
  /** When free unit crate is picked up. */
  readonly m_crateFreeUnit = new AudioEventRTS()
  /** When money crate is picked up. */
  readonly m_crateMoney = new AudioEventRTS()
  /** Unit is promoted. */
  readonly m_unitPromoted = new AudioEventRTS()
  /** Battle drone repairs unit. */
  readonly m_repairSparks = new AudioEventRTS()
  /** When Saboteur hits a building */
  readonly m_sabotageShutDownBuilding = new AudioEventRTS()
  /** When Saboteur hits a building */
  readonly m_sabotageResetTimerBuilding = new AudioEventRTS()
  /** When a jet lands on a runway. */
  readonly m_aircraftWheelScreech = new AudioEventRTS()
}
