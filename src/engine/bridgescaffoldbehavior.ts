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

// Translated to TypeScript and changed: BridgeScaffoldBehavior.cpp and BridgeScaffoldBehavior.h.

import {
  Coord3D, G, type Module, type ModuleData, type NameKeyType, type Object, ScaffoldTargetMotion, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime, type Xfer, XferType, ref, refTo, sum3,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BridgeScaffoldBehavior')

const { STM_STILL, STM_RISE, STM_BUILD_ACROSS, STM_TEAR_DOWN_ACROSS, STM_SINK } = ScaffoldTargetMotion

/** Of update, which only GameLogic calls. */
const dirV = new Coord3D()
const v = new Coord3D()
const speedVector = new Coord3D()
const newPos = new Coord3D()
const tooFarVector = new Coord3D()

export abstract class BridgeScaffoldBehaviorInterface {
  abstract setPositions(createPos: Coord3D | null, riseToPos: Coord3D | null, buildPos: Coord3D | null): void
  abstract setMotion(targetMotion: ScaffoldTargetMotion): void
  abstract getCurrentMotion(): ScaffoldTargetMotion
  abstract reverseMotion(): void
  abstract setLateralSpeed(lateralSpeed: number): void
  abstract setVerticalSpeed(verticalSpeed: number): void
}

/** Bridge scaffold. The header also declares doVerticalMotion and doLateralmotion, which no file defines. */
export class BridgeScaffoldBehavior extends UpdateModule implements BridgeScaffoldBehaviorInterface {
  /** which way our motion should be going (build up, still, tear down etc) */
  m_targetMotion: ScaffoldTargetMotion = STM_STILL
  /** initial position of object creation (in ground) */
  m_createPos: Coord3D = new Coord3D()
  /** position we "rise to" out of the ground */
  m_riseToPos: Coord3D = new Coord3D()
  /** position we move to and stop at on the bridge surface */
  m_buildPos: Coord3D = new Coord3D()
  /** speed for lateral motions */
  m_lateralSpeed: number = 1
  /** speed for vertical motions */
  m_verticalSpeed: number = 1
  /** current target position for our motion type */
  m_targetPos: Coord3D = new Coord3D()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BridgeScaffoldBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null { return this }

  getCurrentMotion(): ScaffoldTargetMotion { return this.m_targetMotion }
  setLateralSpeed(lateralSpeed: number): void { this.m_lateralSpeed = lateralSpeed }
  setVerticalSpeed(verticalSpeed: number): void { this.m_verticalSpeed = verticalSpeed }

  /** Set all of the target positions that we're care about as a moving scaffold object */
  setPositions(createPos: Coord3D | null, riseToPos: Coord3D | null, buildPos: Coord3D | null): void {
    this.m_createPos.set(createPos!)
    this.m_riseToPos.set(riseToPos!)
    this.m_buildPos.set(buildPos!)
  }

  /** Set us moving to the right target position for the requested motion type */
  setMotion(targetMotion: ScaffoldTargetMotion): void {
    // save the target motion type
    this.m_targetMotion = targetMotion

    // given the target motion, pick a destination target
    switch (this.m_targetMotion) {
      case STM_RISE:
      case STM_TEAR_DOWN_ACROSS:
        this.m_targetPos.set(this.m_riseToPos)
        break
      case STM_BUILD_ACROSS:
        this.m_targetPos.set(this.m_buildPos)
        break
      case STM_SINK:
        this.m_targetPos.set(this.m_createPos)
        break
    }
  }

  /** Whatever our current state of motion is, reverse it */
  reverseMotion(): void {
    switch (this.m_targetMotion) {
      case STM_STILL:
        this.setMotion(STM_TEAR_DOWN_ACROSS)
        break
      case STM_RISE:
        this.setMotion(STM_SINK)
        break
      case STM_BUILD_ACROSS:
        this.setMotion(STM_TEAR_DOWN_ACROSS)
        break
      case STM_TEAR_DOWN_ACROSS:
        this.setMotion(STM_BUILD_ACROSS)
        break
      case STM_SINK:
        this.setMotion(STM_RISE)
        break
    }
  }

  override update(): UpdateSleepTime {
    // do nothing if we're not in motion
    if (this.m_targetMotion === STM_STILL) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // get our info
    const us = this.getObject()!
    const ourPos = us.getPosition()!

    // compute direction vector from our position to the target position
    dirV.x = fround(this.m_targetPos.x - ourPos.x)
    dirV.y = fround(this.m_targetPos.y - ourPos.y)
    dirV.z = fround(this.m_targetPos.z - ourPos.z)

    // use normalized direction vector "v" to do the pulling movement
    v.set(dirV)
    v.normalize()

    // depending on our motion type, we move at different speeds
    let topSpeed = 1
    let start: Coord3D
    let end: Coord3D
    switch (this.m_targetMotion) {
      case STM_RISE:
        topSpeed = this.m_verticalSpeed
        start = this.m_createPos
        end = this.m_riseToPos
        break
      case STM_SINK:
        topSpeed = this.m_verticalSpeed
        start = this.m_riseToPos
        end = this.m_createPos
        break
      case STM_BUILD_ACROSS:
        topSpeed = this.m_lateralSpeed
        start = this.m_riseToPos
        end = this.m_buildPos
        break
      case STM_TEAR_DOWN_ACROSS:
        topSpeed = this.m_lateralSpeed
        start = this.m_buildPos
        end = this.m_riseToPos
        break
      default: // only in the reference
        return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // adjust speed so it's slower at the end of motion
    speedVector.x = fround(end.x - start.x)
    speedVector.y = fround(end.y - start.y)
    speedVector.z = fround(end.z - start.z)
    const totalDistance = fround(speedVector.length() * 0.25)
    speedVector.x = fround(end.x - ourPos.x)
    speedVector.y = fround(end.y - ourPos.y)
    speedVector.z = fround(end.z - ourPos.z)
    const ourDistance = speedVector.length()
    let speed = fround(fround(ourDistance / totalDistance) * topSpeed)
    const minSpeed = fround(topSpeed * fround(0.08))
    if (speed < minSpeed) speed = minSpeed
    if (speed > topSpeed) speed = topSpeed

    //
    // make sure that speed can't get so incredibly small that we never finish our
    // movement no matter what the speed and distance are
    //
    if (speed < fround(0.001)) speed = fround(0.001)

    // compute the new position given the speed
    newPos.x = fround(fround(v.x * speed) + ourPos.x)
    newPos.y = fround(fround(v.y * speed) + ourPos.y)
    newPos.z = fround(fround(v.z * speed) + ourPos.z)

    //
    // will this new position push us beyond our target destination, we will take the vector
    // from the new position to the destination and the vector from our current present position
    // to the destination and dot them together ... if the result is < 0 then we will
    // overshoot the distance if we use the new position
    //
    tooFarVector.x = fround(this.m_targetPos.x - newPos.x)
    tooFarVector.y = fround(this.m_targetPos.y - newPos.y)
    tooFarVector.z = fround(this.m_targetPos.z - newPos.z)
    if (sum3(tooFarVector.x, dirV.x, tooFarVector.y, dirV.y, tooFarVector.z, dirV.z) <= 0) {
      // use the destination position
      newPos.set(this.m_targetPos)

      //
      // we have reached our target position, switch motion to the next position in
      // the chain (which may be stay still and don't move anymore)
      //
      switch (this.m_targetMotion) {
        case STM_RISE: this.setMotion(STM_BUILD_ACROSS); break
        case STM_BUILD_ACROSS: this.setMotion(STM_STILL); break
        case STM_TEAR_DOWN_ACROSS: this.setMotion(STM_SINK); break
        case STM_SINK:
          // we are done with a sinking motion, destroy the scaffold object as our job is done
          G.TheGameLogic!.destroyObject(us)
          break
      }
    }

    // set the new position
    us.setPosition(newPos)

    // do not sleep
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Helper function to retrieve a bridge scaffold interface from an object if one is present */
  static getBridgeScaffoldBehaviorInterfaceFromObject(obj: Object | null): BridgeScaffoldBehaviorInterface | null {
    // sanity
    if (obj === null) return null

    for (const bmi of obj.getBehaviorModules()) {
      const bridgeScaffoldInterface = bmi.getBridgeScaffoldBehaviorInterface()
      if (bridgeScaffoldInterface) return bridgeScaffoldInterface
    }

    // interface not found
    return null
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferUser_Ref(refTo(this, 'm_targetMotion'), XferType.Enum as XferType<ScaffoldTargetMotion>)
    xfer!.xferCoord3D(this.m_createPos)
    xfer!.xferCoord3D(this.m_riseToPos)
    xfer!.xferCoord3D(this.m_buildPos)
    xfer!.xferReal(refTo(this, 'm_lateralSpeed'))
    xfer!.xferReal(refTo(this, 'm_verticalSpeed'))
    xfer!.xferCoord3D(this.m_targetPos)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
