/*
**	Command & Conquer Generals(tm)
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

// Translated to TypeScript and changed: what the headers of Generals name otherwise than those of Zero Hour (KindOf.h, Damage.h, ControlBar.h, Eva.cpp).

import { DamageTypeFlags, DamageTypeFlags_s_bitNameList, EvaMessage, GUICommandType, KindOfMaskType, KindOfMaskType_s_bitNameList, KindOfType, RTS, TheEvaMessageNames, TheGuiCommandNames } from './all.ts'

/** DAMAGE_SUBDUAL_MISSILE of Zero Hour has this number. */
const DAMAGE_FLESHY_SNIPER = 31

/** Makes the engine play Generals instead of Zero Hour. To be called once, before the engine starts. Zero Hour's rules that differ ask RTS.GENERALS. */
export function playGenerals(): void {
  RTS.GENERALS = true

  const rename = (list: readonly unknown[], index: number, name: string): void => { (list as unknown[])[index] = name }
  for (const list of [KindOfMaskType_s_bitNameList, KindOfMaskType.getBitNames()]) rename(list, KindOfType.KINDOF_FS_AIRFIELD, 'AIRFIELD')
  for (const list of [DamageTypeFlags_s_bitNameList, DamageTypeFlags.getBitNames()]) rename(list, DAMAGE_FLESHY_SNIPER, 'FLESHY_SNIPER')
  rename(TheGuiCommandNames, GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT, 'SPECIAL_POWER_FROM_COMMAND_CENTER')

  // Generals has one message for each superweapon, whoever has it: about an enemy's that is found, and about each that is launched.
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponDetected_Enemy_ParticleCannon, 'SUPERWEAPONDETECTED_PARTICLECANNON')
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponDetected_Enemy_Nuke, 'SUPERWEAPONDETECTED_NUKE')
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponDetected_Enemy_ScudStorm, 'SUPERWEAPONDETECTED_SCUDSTORM')
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponLaunched_Own_ParticleCannon, 'SUPERWEAPONLAUNCHED_PARTICLECANNON')
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponLaunched_Own_Nuke, 'SUPERWEAPONLAUNCHED_NUKE')
  rename(TheEvaMessageNames, EvaMessage.EVA_SuperweaponLaunched_Own_ScudStorm, 'SUPERWEAPONLAUNCHED_SCUDSTORM')
}
