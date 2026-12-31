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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RailroadGuideAIUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, PhysicsBehavior, PhysicsBehaviorModuleData, RailroadBehavior_ConductorState, RailroadBehavior_StationTask, type Ref, Thing, UpdateSleepTime, WaypointID, Xfer, blank, untranslated } from './all.ts'

export class RailroadBehaviorModuleData extends PhysicsBehaviorModuleData {
  m_carriageTemplateNameData: (string)[] = []
  m_pathPrefixName: string = ''
  m_CrashFXTemplateName: string = ''
  m_isLocomotive: boolean = false
  m_runningGarrisonSpeedMax: number = 0
  m_killSpeedMin: number = 0
  m_speedMax: number = 0
  m_acceleration: number = 0
  m_braking: number = 0
  m_friction: number = 0
  m_waitAtStationTime: number = 0
  m_runningSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_clicketyClackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_bigMetalImpactDefaultSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_smallMetalImpactDefaultSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_meatyImpactDefaultSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_whistleSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PhysicsBehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RailroadBehaviorModuleData::buildFieldParse') }
}

export class TrackPoint {
  m_position: Coord3D = blank(() => new Coord3D())
  m_distanceFromPrev: number = 0
  m_distanceFromFirst: number = 0
  m_handle: number = 0
  m_isFirstPoint: boolean = false
  m_isLastPoint: boolean = false
  m_isTunnelOrBridge: boolean = false
  m_isStation: boolean = false
  m_isDisembark: boolean = false
  m_isPingPong: boolean = false
  constructor() {  }
  clear(): void { return untranslated('TrackPoint::clear') }
  getHandle(): number { return untranslated('TrackPoint::getHandle') }
}

export class TrainTrack {
  m_isLooping: boolean = false
  m_isValid: boolean = false
  m_length: number = 0
  m_pointList: (TrackPoint)[] = []
  m_refCount: number = 0
  constructor() {  }
  clear(): void { return untranslated('TrainTrack::clear') }
  incReference(): void { return untranslated('TrainTrack::incReference') }
  releaseReference(): boolean { return untranslated('TrainTrack::releaseReference') }
  getWritablePointList(): (TrackPoint)[] | null { return untranslated('TrainTrack::getWritablePointList') }
  getPointList(): (TrackPoint)[] | null { return untranslated('TrainTrack::getPointList') }
}

export class RailroadBehavior extends PhysicsBehavior {
  m_carriageTemplateNameIterator: number = 0
  m_nextStationTask: RailroadBehavior_StationTask = 0 as RailroadBehavior_StationTask
  m_trailerID: ObjectID = 0 as ObjectID
  conductorPullInfo: RailroadBehavior_PullInfo = blank(() => new RailroadBehavior_PullInfo())
  m_pullInfo: RailroadBehavior_PullInfo = blank(() => new RailroadBehavior_PullInfo())
  m_whistleSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_clicketyClackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_runningSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_runningSoundHandle: number = 0
  m_track: TrainTrack | null = null
  m_currentPointHandle: number = 0
  m_waitAtStationTimer: number = 0
  m_carriagesCreated: boolean = false
  m_hasEverBeenHitched: boolean = false
  m_trackDataLoaded: boolean = false
  m_waitingInWings: boolean = false
  m_endOfLine: boolean = false
  m_isLocomotive: boolean = false
  m_isLeadCarraige: boolean = false
  m_wantsToBeLeadCarraige: number = 0
  m_disembark: boolean = false
  m_inTunnel: boolean = false
  m_held: boolean = false
  m_conductorState: RailroadBehavior_ConductorState = 0 as RailroadBehavior_ConductorState
  m_anchorWaypointID: WaypointID = 0 as WaypointID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof PhysicsBehavior>)); untranslated('RailroadBehavior::RailroadBehavior') }
  override destroy(): void { return untranslated('RailroadBehavior::~RailroadBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RailroadBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RailroadBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RailroadBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RailroadBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('RailroadBehavior::loadPostProcess') }
  getRailroadBehaviorModuleData(): RailroadBehaviorModuleData | null { return untranslated('RailroadBehavior::getRailroadBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RailroadBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('RailroadBehavior::getInterfaceMask') }
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('RailroadBehavior::onCollide') }
  override isRailroad(): boolean { return untranslated('RailroadBehavior::isRailroad') }
  override update(): UpdateSleepTime { return untranslated('RailroadBehavior::update') }
  getPulled(info: RailroadBehavior_PullInfo | null): void { return untranslated('RailroadBehavior::getPulled') }
  destroyTheWholeTrainNow(): void { return untranslated('RailroadBehavior::destroyTheWholeTrainNow') }
  hitchNewCarriagebyTemplate(parentID: ObjectID, list: (string)[], iter: Ref<number>, trackPointList: TrainTrack | null): void { return untranslated('RailroadBehavior::hitchNewCarriagebyTemplate') }
  hitchNewCarriagebyProximity(parentID: ObjectID, trackPointList: TrainTrack | null): void { return untranslated('RailroadBehavior::hitchNewCarriagebyProximity') }
  disembark(): void { return untranslated('RailroadBehavior::disembark') }
  hasEverBeenHitched(): boolean { return untranslated('RailroadBehavior::hasEverBeenHitched') }
  setHeld(held: boolean): void { return untranslated('RailroadBehavior::setHeld') }
  makeAWallOutOfThisTrain(on: boolean): void { return untranslated('RailroadBehavior::makeAWallOutOfThisTrain') }
  updatePositionTrackDistance(pullerInfo: RailroadBehavior_PullInfo | null, myInfo: RailroadBehavior_PullInfo | null): void { return untranslated('RailroadBehavior::updatePositionTrackDistance') }
  loadTrackData(): void { return untranslated('RailroadBehavior::loadTrackData') }
  createCarriages(): void { return untranslated('RailroadBehavior::createCarriages') }
  FindPosByPathDistance(pos: Coord3D | null, dist: number, length: number, setState?: boolean): void { return untranslated('RailroadBehavior::FindPosByPathDistance') }
  playImpactSound(victim: Object | null, impactPosition: Coord3D | null): void { return untranslated('RailroadBehavior::playImpactSound') }
}

export class RailroadBehavior_PullInfo {
  m_direction: number = 0
  speed: number = 0
  trackDistance: number = 0
  towHitchPosition: Coord3D = blank(() => new Coord3D())
  m_mostRecentSpecialPointHandle: number = 0
  previousWaypoint: number = 0
  currentWaypoint: number = 0
  xferPullInfo(xfer: Xfer | null): void { return untranslated('RailroadBehavior::PullInfo::xferPullInfo') }
}
