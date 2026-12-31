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

// Translated to TypeScript and changed: TransportAIUpdate.cpp and TransportAIUpdate.h.
// Needs to check legality of evacuate, and may move to a place that is better to evacuate at

import {
  AIFreeToExitType, AIStateMachine, AIUpdateInterface, CommandSourceType, type Coord3D, DisabledType, KindOfType, type Module, type ModuleData, type NameKeyType, type Object, StaticNameKey,
  type Thing, type Xfer, ref,
} from './all.ts'

const { CMD_FROM_PLAYER, CMD_FROM_SCRIPT } = CommandSourceType

const nk = new StaticNameKey('TransportAIUpdate')

/** If I am an overlord with a gattling upgrade, I do not tell it to fire if it is disabled */
function isDisabledPortable(passenger: Object): boolean {
  return passenger.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) && (
    passenger.isDisabledByType(DisabledType.DISABLED_HACKED)
    || passenger.isDisabledByType(DisabledType.DISABLED_EMP)
    || passenger.isDisabledByType(DisabledType.DISABLED_SUBDUED)
    || passenger.isDisabledByType(DisabledType.DISABLED_PARALYZED)
  )
}

export class TransportAIUpdate extends AIUpdateInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new TransportAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override makeStateMachine(): AIStateMachine | null {
    return new AIStateMachine(this.getObject(), 'TransportAIUpdateMachine')
  }

  /** Extension.  Also tell occupants to attackObject */
  override privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const contain = this.getObject()!.getContain()
    if (contain !== null && contain.isPassengerAllowedToFire()) {
      // As an extension of the normal attack, I may want to tell my passengers to attack
      // too, but only if this is a direct command.  (As opposed to a passive aquire)
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (isDisabledPortable(passenger!)) continue

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiAttackObject(victim, maxShotsToFire, cmdSource)
        }
      }
    }

    super.privateAttackObject(victim, maxShotsToFire, cmdSource)
  }

  /** Extension.  Also tell occupants to forceAttackObject */
  override privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const contain = this.getObject()!.getContain()
    if (contain !== null && contain.isPassengerAllowedToFire()) {
      // only if this is a direct command, as above
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (isDisabledPortable(passenger!)) continue

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiForceAttackObject(victim, maxShotsToFire, cmdSource)
        }
      }
    }

    super.privateForceAttackObject(victim, maxShotsToFire, cmdSource)
  }

  /** Extension.  Also tell occupants to attackPosition */
  override privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const contain = this.getObject()!.getContain()
    if (contain !== null && contain.isPassengerAllowedToFire()) {
      // only if this is a direct command, as above
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (isDisabledPortable(passenger!)) continue

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiAttackPosition(pos, maxShotsToFire, cmdSource)
        }
      }
    }

    super.privateAttackPosition(pos, maxShotsToFire, cmdSource)
  }

  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType {
    // Transports have a speed at which you can exit.
    return AIFreeToExitType.FREE_TO_EXIT
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
