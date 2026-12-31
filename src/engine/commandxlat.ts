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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/CommandXlat.h. Take this line away when the file is translated.

import { CommandButton, CommandTranslator_CommandEvaluateType, Coord3D, Drawable, GUICommandType, GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D, Object, SpecialPowerType, WeaponSlotType, blank, untranslated } from './all.ts'

export class CommandTranslator extends GameMessageTranslator {
  m_objective: number = 0
  m_teamExists: boolean = false
  m_mouseRightDragAnchor: ICoord2D = blank(() => new ICoord2D())
  m_mouseRightDragLift: ICoord2D = blank(() => new ICoord2D())
  m_mouseRightDown: number = 0
  m_mouseRightUp: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameMessageTranslator>));  }
  override destroy(): void { return untranslated('CommandTranslator::~CommandTranslator') }
  evaluateForceAttack(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::evaluateForceAttack') }
  evaluateContextCommand(draw: Drawable | null, pos: Coord3D | null, type: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::evaluateContextCommand') }
  createMoveToLocationMessage(draw: Drawable | null, dest: Coord3D | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createMoveToLocationMessage') }
  createAttackMessage(draw: Drawable | null, other: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createAttackMessage') }
  createEnterMessage(enter: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::createEnterMessage') }
  issueMoveToLocationCommand(pos: Coord3D | null, drawableInWay: Drawable | null, commandType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('CommandTranslator::issueMoveToLocationCommand') }
  issueAttackCommand(target: Drawable | null, commandType: CommandTranslator_CommandEvaluateType, command?: GUICommandType): GameMessage_Type { return untranslated('CommandTranslator::issueAttackCommand') }
  issueSpecialPowerCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null, ignoreSelObj: Object | null): GameMessage_Type { return untranslated('CommandTranslator::issueSpecialPowerCommand') }
  issueFireWeaponCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type { return untranslated('CommandTranslator::issueFireWeaponCommand') }
  issueCombatDropCommand(command: CommandButton | null, commandType: CommandTranslator_CommandEvaluateType, target: Drawable | null, pos: Coord3D | null): GameMessage_Type { return untranslated('CommandTranslator::issueCombatDropCommand') }
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('CommandTranslator::translateGameMessage') }
}

export class PickAndPlayInfo {
  m_air: boolean = false
  m_drawTarget: Drawable | null = null
  m_weaponSlot: WeaponSlotType | null = null
  m_specialPowerType: SpecialPowerType = 0 as SpecialPowerType
  constructor() {  }
}

export function pickAndPlayUnitVoiceResponse(list: (Drawable | null)[] | null, msgType: GameMessage_Type, info?: PickAndPlayInfo | null): void { return untranslated('pickAndPlayUnitVoiceResponse') }
