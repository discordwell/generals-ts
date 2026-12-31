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

// Translated to TypeScript and changed: RailedTransportAIUpdate.cpp and RailedTransportAIUpdate.h.

import {
  type AICommandParms, AICommandType, AIUpdateInterface, AIUpdateModuleData, CommandSourceType, Coord3D, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type RailedTransportDockUpdateInterface, RailedTransportAIUpdate_MAX_WAYPOINT_PATHS, StaticNameKey, type Thing, UpdateSleepTime, type Waypoint, type Xfer, format, ref, refTo,
} from './all.ts'

const fround = Math.fround

const { AICMD_EXECUTE_RAILED_TRANSPORT, AICMD_EVACUATE } = AICommandType
const { CMD_FROM_PLAYER, CMD_FROM_AI } = CommandSourceType
const MAX_WAYPOINT_PATHS = RailedTransportAIUpdate_MAX_WAYPOINT_PATHS

const INVALID_PATH = -1

const nk = new StaticNameKey('RailedTransportAIUpdate')

/** from us to a waypoint */
const v = new Coord3D()

const RailedTransportAIUpdateModuleData_dataFieldParse: readonly FieldParse<RailedTransportAIUpdateModuleData>[] = [
  ['PathPrefixName', INI.parseAsciiString, null, 'm_pathPrefixName'],
  [null, null, null, 0],
]

export class RailedTransportAIUpdateModuleData extends AIUpdateModuleData {
  /** prefix to use for waypoint start and end points we'll look for */
  m_pathPrefixName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(RailedTransportAIUpdateModuleData_dataFieldParse)
  }
}

export class RailedTransportAIUpdate_WaypointPathInfo {
  startWaypointID = 0
  endWaypointID = 0
}

export class RailedTransportAIUpdate extends AIUpdateInterface {
  m_inTransit = false
  /** transit paths we can use */
  m_path_RailedTransportAIUpdate = Array.from({ length: MAX_WAYPOINT_PATHS }, () => new RailedTransportAIUpdate_WaypointPathInfo())
  /** how many waypoint paths are in m_path */
  m_numPaths = 0
  /** index into m_path for our current path */
  m_currentPath = INVALID_PATH
  /** TRUE once we've searched the map to load m_path */
  m_waypointDataLoaded = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RailedTransportAIUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getRailedTransportAIUpdateModuleData(): RailedTransportAIUpdateModuleData { return this.getModuleData() as RailedTransportAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RailedTransportAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, RailedTransportAIUpdateModuleData.buildFieldParse)
    return data
  }

  loadWaypointData(): void {
    const modData = this.getRailedTransportAIUpdateModuleData()

    // find all the possible waypoint paths we can use
    for (let i = 0; i < MAX_WAYPOINT_PATHS; ++i) {
      const start = G.TheTerrainLogic!.getWaypointByName(format('%sStart%02d', modData.m_pathPrefixName, i + 1))
      const end = G.TheTerrainLogic!.getWaypointByName(format('%sEnd%02d', modData.m_pathPrefixName, i + 1))

      // if we have a start and an end, we have a valid path. A number that the map leaves out leaves a hole here, and as many paths at the end are never used.
      if (start && end) {
        this.m_path_RailedTransportAIUpdate[i]!.startWaypointID = start.getID()
        this.m_path_RailedTransportAIUpdate[i]!.endWaypointID = end.getID()
        this.m_numPaths++
      }
    }

    this.m_waypointDataLoaded = true
  }

  pickAndMoveToInitialLocation(): void {
    const us = this.getObject()!
    const ourPos = us.getPosition()!

    // select the path with the closest ending waypoint to our location
    let closestEndWaypoint: Waypoint | null = null
    let closestPath = INVALID_PATH
    let closestDist = fround(99999999.9)
    for (let i = 0; i < this.m_numPaths; ++i) {
      const waypoint = G.TheTerrainLogic!.getWaypointByID(this.m_path_RailedTransportAIUpdate[i]!.endWaypointID)
      if (waypoint) {
        // vector from us to waypoint
        v.x = fround(waypoint.getLocation()!.x - ourPos.x)
        v.y = fround(waypoint.getLocation()!.y - ourPos.y)
        v.z = fround(waypoint.getLocation()!.z - ourPos.z)

        const dist = v.length()

        // if this distance is smaller, use this one
        if (dist < closestDist) {
          closestDist = dist
          closestPath = i
          closestEndWaypoint = waypoint
        }
      }
    }

    // follow the waypoint path to its destination end point
    this.aiFollowWaypointPath(closestEndWaypoint, CMD_FROM_AI)

    // this is now our current path
    this.m_currentPath = closestPath

    // we are now "in transit"
    this.setInTransit(true)
  }

  override update(): UpdateSleepTime {
    const us = this.getObject()!

    // load the waypoint data if not loaded
    if (this.m_waypointDataLoaded === false) this.loadWaypointData()

    super.update()

    // railed transports move ultra accurate like
    const currentLocomotor = this.getCurLocomotor()
    if (currentLocomotor) currentLocomotor.setUltraAccurate(true)

    //
    // if we have no current path selected pick one and move to the end waypoint of that
    // path.  this will set us up in an initial position at the end of the closest path
    // so that stuff can be loaded into us
    //
    if (this.m_currentPath === INVALID_PATH && this.m_numPaths > 0) this.pickAndMoveToInitialLocation()

    //
    // if we're in transit, see if we're close enough to the destination waypoint to be
    // considered as "there" and open up the dock
    //
    if (this.m_inTransit) {
      // Without a current path the C++ reads m_path[-1].endWaypointID. m_inTransit lies there, so it asks for waypoint 1.
      const waypoint = G.TheTerrainLogic!.getWaypointByID(this.m_currentPath === INVALID_PATH ? 1 : this.m_path_RailedTransportAIUpdate[this.m_currentPath]!.endWaypointID)

      // Electronic Arts' code ends the game here without a waypoint. This is the reference's repair.
      if (waypoint) {
        // how far away are we from the target waypoint
        const start = us.getPosition()!
        const end = waypoint.getLocation()!
        v.x = fround(end.x - start.x)
        v.y = fround(end.y - start.y)
        v.z = fround(end.z - start.z)
        const dist = v.length()
        if (dist <= 5 || this.isIdle()) this.setInTransit(false)
      } else {
        this.setInTransit(false)
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override aiDoCommand(parms: AICommandParms): void {
    // if not allowed to respond to any command get out of here
    if (this.isAllowedToRespondToAiCommands(parms) === false) return

    // we ignore all commands from the player except the one to start a transit and to unload
    if (parms.m_cmdSource === CMD_FROM_PLAYER && parms.m_cmd !== AICMD_EXECUTE_RAILED_TRANSPORT && parms.m_cmd !== AICMD_EVACUATE) return

    super.aiDoCommand(parms)
  }

  setInTransit(inTransit: boolean): void {
    const us = this.getObject()!
    const dui = us.getDockUpdateInterface()

    // open up the dock
    if (dui) dui.setDockOpen(!inTransit)

    this.m_inTransit = inTransit
  }

  override privateExecuteRailedTransport(_cmdSource: CommandSourceType): void {
    const us = this.getObject()!

    //
    // find us our railed dock interface, note that we MUST go through the modules here because
    // if we just call the method getRailedTransportDockUpdateInterface, it will execute
    // the method for *THIS AI UPDATE MODULE* which of course is not our dock update
    //
    let rtdui: RailedTransportDockUpdateInterface | null = null
    for (const u of us.getBehaviorModules()) {
      if ((rtdui = u.getRailedTransportDockUpdateInterface()) !== null) break
    }

    // if we're in the process of loading or unloading anything we can't do a transport sequence
    if (rtdui === null || rtdui.isLoadingOrUnloading()) return

    // pick the next path
    if (++this.m_currentPath >= this.m_numPaths) this.m_currentPath = 0

    // find the start waypoint for our current path
    const startWaypoint = G.TheTerrainLogic!.getWaypointByID(this.m_path_RailedTransportAIUpdate[this.m_currentPath]!.startWaypointID)

    // follow this waypoint path
    this.aiFollowWaypointPath(startWaypoint, CMD_FROM_AI)

    // we are now in transit
    this.setInTransit(true)
  }

  override privateEvacuate(_exposeStealthUnits: number, _cmdSource: CommandSourceType): void {
    const us = this.getObject()!

    // through the modules, as in privateExecuteRailedTransport
    let rtdui: RailedTransportDockUpdateInterface | null = null
    for (const u of us.getBehaviorModules()) {
      if ((rtdui = u.getRailedTransportDockUpdateInterface()) !== null) break
    }

    // sanity
    if (rtdui === null) return

    // can't unload when in transit
    if (this.m_inTransit === true) return

    // cannot evacuate when we're loading or unloading anything
    if (rtdui.isLoadingOrUnloading()) return

    // start the manual undocking process
    rtdui.unloadAll()
  }

  override crc(xfer: Xfer): void { super.crc(xfer) }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_inTransit'))
    xfer.xferInt(refTo(this, 'm_numPaths'))
    if (this.m_numPaths > MAX_WAYPOINT_PATHS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < this.m_numPaths; i++) {
      xfer.xferUnsignedInt(refTo(this.m_path_RailedTransportAIUpdate[i]!, 'startWaypointID'))
      xfer.xferUnsignedInt(refTo(this.m_path_RailedTransportAIUpdate[i]!, 'endWaypointID'))
    }
    xfer.xferInt(refTo(this, 'm_currentPath'))
    xfer.xferBool(refTo(this, 'm_waypointDataLoaded'))
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
