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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AISkirmishPlayer.h. Take this line away when the file is translated.

import { AIPlayer, BuildListInfo, Coord3D, Object, Player, SpecialPowerTemplate, TeamPrototype, Waypoint, WorkOrder, Xfer, untranslated } from './all.ts'

export class AISkirmishPlayer extends AIPlayer {
  m_curFrontBaseDefense: number = 0
  m_curFlankBaseDefense: number = 0
  m_curFrontLeftDefenseAngle: number = 0
  m_curFrontRightDefenseAngle: number = 0
  m_curLeftFlankLeftDefenseAngle: number = 0
  m_curLeftFlankRightDefenseAngle: number = 0
  m_curRightFlankLeftDefenseAngle: number = 0
  m_curRightFlankRightDefenseAngle: number = 0
  m_frameToCheckEnemy: number = 0
  m_currentEnemy: Player | null = null
  constructor(p: Player | null) { super(...([] as unknown as ConstructorParameters<typeof AIPlayer>)); untranslated('AISkirmishPlayer::AISkirmishPlayer') }
  override destroy(): void { return untranslated('AISkirmishPlayer::~AISkirmishPlayer') }
  override computeSuperweaponTarget(power: SpecialPowerTemplate | null, pos: Coord3D | null, playerNdx: number, weaponRadius: number): boolean { return untranslated('AISkirmishPlayer::computeSuperweaponTarget') }
  override update(): void { return untranslated('AISkirmishPlayer::update') }
  override newMap(): void { return untranslated('AISkirmishPlayer::newMap') }
  override onUnitProduced(factory: Object | null, unit: Object | null): void { return untranslated('AISkirmishPlayer::onUnitProduced') }
  override buildSpecificAITeam(teamProto: TeamPrototype | null, priorityBuild: boolean): void { return untranslated('AISkirmishPlayer::buildSpecificAITeam') }
  override buildSpecificAIBuilding(thingName: string): void { return untranslated('AISkirmishPlayer::buildSpecificAIBuilding') }
  override buildAIBaseDefense(flank: boolean): void { return untranslated('AISkirmishPlayer::buildAIBaseDefense') }
  override buildAIBaseDefenseStructure(thingName: string, flank: boolean): void { return untranslated('AISkirmishPlayer::buildAIBaseDefenseStructure') }
  override recruitSpecificAITeam(teamProto: TeamPrototype | null, recruitRadius: number): void { return untranslated('AISkirmishPlayer::recruitSpecificAITeam') }
  override isSkirmishAI(): boolean { return untranslated('AISkirmishPlayer::isSkirmishAI') }
  override checkBridges(unit: Object | null, way: Waypoint | null): boolean { return untranslated('AISkirmishPlayer::checkBridges') }
  override getAiEnemy(): Player | null { return untranslated('AISkirmishPlayer::getAiEnemy') }
  override crc(xfer: Xfer | null): void { return untranslated('AISkirmishPlayer::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AISkirmishPlayer::xfer') }
  override loadPostProcess(): void { return untranslated('AISkirmishPlayer::loadPostProcess') }
  override doBaseBuilding(): void { return untranslated('AISkirmishPlayer::doBaseBuilding') }
  override checkReadyTeams(): void { return untranslated('AISkirmishPlayer::checkReadyTeams') }
  override checkQueuedTeams(): void { return untranslated('AISkirmishPlayer::checkQueuedTeams') }
  override doTeamBuilding(): void { return untranslated('AISkirmishPlayer::doTeamBuilding') }
  override findDozer(pos: Coord3D | null): Object | null { return untranslated('AISkirmishPlayer::findDozer') }
  override queueDozer(): void { return untranslated('AISkirmishPlayer::queueDozer') }
  override selectTeamToBuild(): boolean { return untranslated('AISkirmishPlayer::selectTeamToBuild') }
  override selectTeamToReinforce(minPriority: number): boolean { return untranslated('AISkirmishPlayer::selectTeamToReinforce') }
  override startTraining(order: WorkOrder | null, busyOK: boolean, teamName: string): boolean { return untranslated('AISkirmishPlayer::startTraining') }
  override isAGoodIdeaToBuildTeam(proto: TeamPrototype | null): boolean { return untranslated('AISkirmishPlayer::isAGoodIdeaToBuildTeam') }
  override processBaseBuilding(): void { return untranslated('AISkirmishPlayer::processBaseBuilding') }
  override processTeamBuilding(): void { return untranslated('AISkirmishPlayer::processTeamBuilding') }
  adjustBuildList(list: BuildListInfo | null): void { return untranslated('AISkirmishPlayer::adjustBuildList') }
  getMyEnemyPlayerIndex(): number { return untranslated('AISkirmishPlayer::getMyEnemyPlayerIndex') }
  acquireEnemy(): void { return untranslated('AISkirmishPlayer::acquireEnemy') }
}
