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

// Translated to TypeScript and changed: SpecialPowerUpdateModule.cpp and SpecialPowerUpdateModule.h.

import { type CommandButton, type CommandOption, type Coord3D, type Object, RTS, ScienceType, type SpecialPowerTemplate, UpdateModule, type Waypoint, type Xfer, ref } from './all.ts'

export abstract class SpecialPowerUpdateInterface {
  abstract doesSpecialPowerUpdatePassScienceTest(): boolean
  /** Does this object have more than one special power module with the same spTemplate? */
  abstract getExtraRequiredScience(): ScienceType
  abstract initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean
  abstract isSpecialAbility(): boolean
  abstract isSpecialPower(): boolean
  abstract isActive(): boolean
  abstract getCommandOption(): CommandOption
  /** Is it active now? */
  abstract doesSpecialPowerHaveOverridableDestinationActive(): boolean
  /** Does it have it, even if it's not active? */
  abstract doesSpecialPowerHaveOverridableDestination(): boolean
  abstract setSpecialPowerOverridableDestination(loc: Coord3D | null): void
  abstract isPowerCurrentlyInUse(command?: CommandButton | null): boolean
}

export abstract class SpecialPowerUpdateModule extends UpdateModule implements SpecialPowerUpdateInterface {
  doesSpecialPowerUpdatePassScienceTest(): boolean {
    // An additional optional check for objects with multiple SpecialPowerModules referencing the same SpecialPowerTemplate but with special ScienceType checks.
    // An example of this is the three SpectreGunshipDeploymentUpdate modules inside AirF_AmericaCommandCenter.
    const science = this.getExtraRequiredScience()
    if (science !== ScienceType.SCIENCE_INVALID) return this.getObject()!.getControllingPlayer()!.hasScience(science)
    return true
  }
  getExtraRequiredScience(): ScienceType { return ScienceType.SCIENCE_INVALID }

  abstract initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean
  abstract isSpecialAbility(): boolean
  abstract isSpecialPower(): boolean
  abstract isActive(): boolean
  abstract getCommandOption(): CommandOption
  abstract doesSpecialPowerHaveOverridableDestinationActive(): boolean
  abstract doesSpecialPowerHaveOverridableDestination(): boolean
  abstract setSpecialPowerOverridableDestination(loc: Coord3D | null): void
  abstract isPowerCurrentlyInUse(command?: CommandButton | null): boolean

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    if (RTS.GENERALS) return super.xfer(xfer) // It lacks this class.
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
