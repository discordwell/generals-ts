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

// Translated to TypeScript and changed: ContainModule.h. Its two enums stand in enums.ts.

import type {
  CommandSourceType, Coord3D, DamageInfo, EvacDisposition, ExitInterface, Object, ObjectEnterExitType, ObjectID, OpenContain, Player, Ref, Weapon,
} from './all.ts'

/** The C++ declares each function that is abstract here as = 0. */
export abstract class ContainModuleInterface {
  abstract asOpenContain(): OpenContain | null
  abstract containReactToTransformChange(): void
  abstract isGarrisonable(): boolean
  abstract isBustable(): boolean
  abstract isSpecialZeroSlotContainer(): boolean
  abstract isHealContain(): boolean
  abstract isTunnelContain(): boolean
  abstract isRiderChangeContain(): boolean
  abstract isImmuneToClearBuildingAttacks(): boolean
  abstract isSpecialOverlordStyleContainer(): boolean
  abstract isAnyRiderAttacking(): boolean
  abstract clientVisibleContainedFlashAsSelected(): void
  abstract onObjectWantsToEnterOrExit(obj: Object | null, wants: ObjectEnterExitType): void
  abstract hasObjectsWantingToEnterOrExit(): boolean
  /** return the player that *appears* to control this unit, given an observing player. if null, use getObject().getControllingPlayer() instead. */
  abstract getApparentControllingPlayer(observingPlayer: Player | null): Player | null
  abstract recalcApparentControllingPlayer(): void
  /** Its last part, which is only seen. */
  abstract showApparentControllingPlayer(): void
  abstract onContaining(obj: Object | null, wasSelected: boolean): void
  abstract onRemoving(obj: Object | null): void
  abstract onCapture(oldOwner: Player | null, newOwner: Player | null): void
  abstract onSelling(): void
  /** -1 means "I don't care". */
  abstract getContainMax(): number
  abstract getContainExitInterface(): ExitInterface | null
  abstract orderAllPassengersToExit(arg0: CommandSourceType, instantly: boolean): void
  abstract orderAllPassengersToIdle(arg0: CommandSourceType): void
  abstract orderAllPassengersToHackInternet(arg0: CommandSourceType): void
  abstract markAllPassengersDetected(): void
  /** can this container contain this kind of object? and, if checkCapacity is true, does this container have enough space left to hold the given unit? */
  abstract isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean
  abstract addToContain(obj: Object | null): void
  abstract addToContainList(obj: Object | null): void
  abstract removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void
  abstract removeAllContained(exposeStealthUnits?: boolean): void
  abstract killAllContained(): void
  abstract harmAndForceExitAllContained(info: DamageInfo | null): void
  abstract isEnclosingContainerFor(obj: Object | null): boolean
  abstract isPassengerAllowedToFire(id?: ObjectID): boolean
  abstract setPassengerAllowedToFire(permission?: boolean): void
  abstract setOverrideDestination(arg0: Coord3D | null): void
  abstract isDisplayedOnControlBar(): boolean
  abstract getExtraSlotsInUse(): number
  abstract isKickOutOnCapture(): boolean
  abstract iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void
  abstract getContainCount(): number
  abstract getContainedItemsList(): (Object | null)[] | null
  abstract friend_getRider(): Object | null
  abstract getContainedItemsMass(): number
  abstract getStealthUnitsContained(): number
  abstract calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean
  abstract attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean
  abstract attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean
  abstract getPlayerWhoEntered(): number
  abstract processDamageToContained(percentDamage: number): void
  abstract getClosestRider(pos: Coord3D | null): Object | null
  abstract enableLoadSounds(enable: boolean): void
  abstract setEvacDisposition(disp: EvacDisposition): void
  abstract isWeaponBonusPassedToPassengers(): boolean
  abstract getWeaponBonusPassedToPassengers(): number

  /** this exists really just so someone can override it to prevent pip showings... */
  getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean {
    numTotal.value = this.getContainMax()
    numFull.value = (this.getContainCount() + this.getExtraSlotsInUse()) | 0
    return true
  }
}
