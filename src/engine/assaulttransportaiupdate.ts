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

// Translated to TypeScript and changed: AssaultTransportAIUpdate.cpp and AssaultTransportAIUpdate.h.

import {
  type AICommandParms, AICommandType, AIStateType, AIUpdateInterface, AIUpdateModuleData, AssaultStateTypes, CommandSourceType, Coord3D, type FieldParse, G, INI, MAX_TRANSPORT_SLOTS, type Module,
  type ModuleData, type MultiIniFieldParse, NO_MAX_SHOTS_LIMIT, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const { AI_ENTER, AI_ATTACK_MOVE_TO } = AIStateType
const { CMD_FROM_PLAYER, CMD_FROM_AI } = CommandSourceType
const { INVALID_ID } = ObjectID
const { UPDATE_SLEEP_NONE, UPDATE_SLEEP_FOREVER } = UpdateSleepTime

const nk = new StaticNameKey('AssaultTransportAIUpdate')

export class AssaultTransportAIUpdateModuleData extends AIUpdateModuleData {
  m_membersGetHealedAtLifeRatio: number = 0
  m_clearRangeRequiredToContinueAttackMove: number = 50

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<AssaultTransportAIUpdateModuleData>[] = [
  ['MembersGetHealedAtLifeRatio', INI.parseReal, null, 'm_membersGetHealedAtLifeRatio'],
  ['ClearRangeRequiredToContinueAttackMove', INI.parseReal, null, 'm_clearRangeRequiredToContinueAttackMove'],
  [null, null, null, 0],
]

export abstract class AssaultTransportAIInterface {
  abstract beginAssault(designatedTarget: Object | null): void
}

/**
 * State machine that allows assault transports (troop crawler) to deploy troops, order them to attack, then return.
 * Can do extra things like ordering injured troops to return to the transport for healing purposes.
 */
export class AssaultTransportAIUpdate extends AIUpdateInterface implements AssaultTransportAIInterface {
  m_memberIDs: ObjectID[] = new Array<ObjectID>(MAX_TRANSPORT_SLOTS).fill(INVALID_ID)
  m_memberHealing: boolean[] = new Array<boolean>(MAX_TRANSPORT_SLOTS).fill(false)
  m_newMember: boolean[] = new Array<boolean>(MAX_TRANSPORT_SLOTS).fill(false)
  m_attackMoveGoalPos: Coord3D = new Coord3D()
  m_designatedTarget: ObjectID = INVALID_ID
  m_state: AssaultStateTypes = AssaultStateTypes.IDLE
  m_framesRemaining: number = 0
  m_currentMembers: number = 0
  m_isAttackMove: boolean = false
  m_isAttackObject: boolean = false
  m_newOccupantsAreNewMembers: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_currentMembers = MAX_TRANSPORT_SLOTS // First time, max it out, to ensure clearing arrays in reset.
    this.reset()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AssaultTransportAIUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAssaultTransportAIUpdateModuleData(): AssaultTransportAIUpdateModuleData { return this.getModuleData() as AssaultTransportAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AssaultTransportAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AssaultTransportAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getAssaultTransportAIInterface(): AssaultTransportAIInterface | null { return this }

  reset(): void {
    for (let i = 0; i < this.m_currentMembers; i++) {
      this.m_memberIDs[i] = INVALID_ID
      this.m_memberHealing[i] = false
      this.m_newMember[i] = false
    }
    this.m_currentMembers = 0
    this.m_attackMoveGoalPos.zero()
    this.m_designatedTarget = INVALID_ID
    this.m_state = AssaultStateTypes.IDLE
    this.m_framesRemaining = 0
    this.m_isAttackMove = false
    this.m_isAttackObject = false
    this.m_newOccupantsAreNewMembers = false
  }

  override aiDoCommand(parms: AICommandParms | null): void {
    // Inspect the command and reset everything when necessary.
    if (parms!.m_cmdSource !== CMD_FROM_AI) {
      // Now the only time we care about anything is if we were ordered to attack something or attack move.
      switch (parms!.m_cmd) {
        case AICommandType.AICMD_ATTACKMOVE_TO_POSITION:
          this.reset()
          this.m_attackMoveGoalPos.set(parms!.m_pos)
          this.m_isAttackMove = true
          break
        case AICommandType.AICMD_ATTACK_OBJECT:
          this.reset()
          this.m_isAttackObject = true
          break
        case AICommandType.AICMD_IDLE:
          this.m_designatedTarget = INVALID_ID
          // Order all outside members back inside!
          this.retrieveMembers()
          this.reset()
          break
        default:
          // Reset because we have been ordered to do something we're not handling.
          this.reset()
          break
      }
    }

    // Note, in both cases, the transport will fire a dummy DEPLOY weapon that will trigger the
    // evacuation of the troops.
    super.aiDoCommand(parms)
  }

  beginAssault(designatedTarget: Object | null): void {
    // The transport has determined it is in range to begin the assault (via weapon system).
    // Now order the evacuation of healthy troops, and let the update handle moving them.
    if (designatedTarget) this.m_designatedTarget = designatedTarget.getID()
  }

  override isIdle(): boolean { return super.isIdle() }

  /** Its body stands in the C++ without the name of the class. Nobody calls it. */
  calcSleepTime(): UpdateSleepTime { return UPDATE_SLEEP_NONE }

  override update(): UpdateSleepTime {
    const transport = this.getObject()!

    if (transport.isEffectivelyDead()) {
      this.giveFinalOrders()
      return UPDATE_SLEEP_FOREVER
    }

    // First removing dead members or members that have been ordered to do something outside of this AI.
    // The member that moves into the gap is not looked at before the next frame: so in the original.
    if (this.m_currentMembers) {
      for (let i = 0; i < this.m_currentMembers; i++) {
        const member = G.TheGameLogic!.findObjectByID(this.m_memberIDs[i]!)
        const ai = member ? member.getAI() : null
        if (!member || member.isEffectivelyDead() || ai!.getLastCommandSource() !== CMD_FROM_AI) {
          // Member is toast -- so remove him from our list!
          if (this.m_currentMembers - 1 > i) {
            // Move the last slot to this slot to keep array contiguous.
            this.m_memberIDs[i] = this.m_memberIDs[this.m_currentMembers - 1]!
            this.m_memberHealing[i] = this.m_memberHealing[this.m_currentMembers - 1]!
            this.m_newMember[i] = this.m_newMember[this.m_currentMembers - 1]!
          } else {
            // Just clean out last slot.
            this.m_memberIDs[i] = INVALID_ID
            this.m_memberHealing[i] = false
            this.m_newMember[i] = false
          }
          if (ai) {
            // Important! Members of our assault transport must be allowed to chase down designated enemies.
            // Generally only player commands allow this, so this flag allows AI commands to do the same.
            // We need to turn this off though, because this ex-member is no longer under transport control.
            ai.setAllowedToChase(false)
          }
          this.m_currentMembers--
        }
      }
    }

    // Now add any potentially new members to the group.
    const contain = transport.getContain()
    if (contain) {
      for (const passenger of contain.getContainedItemsList()!) {
        // Make sure it isn't in our list already.
        let found = false
        for (let i = 0; i < this.m_currentMembers; i++) {
          if (passenger!.getID() === this.m_memberIDs[i]) {
            found = true
            break
          }
        }
        if (found) continue

        // It's possible to add members manually -- but if we already have 10 members, then wait!
        if (this.m_currentMembers < MAX_TRANSPORT_SLOTS) {
          this.m_memberIDs[this.m_currentMembers] = passenger!.getID()
          if (passenger!.getAI()) {
            // Members must be allowed to chase down designated enemies, see above.
            passenger!.getAI()!.setAllowedToChase(true)
          }

          // Check if the passenger is wounded below threshold (if so make sure we heal him before ordering him to fight!)
          if (this.isMemberWounded(passenger!)) this.m_memberHealing[this.m_currentMembers] = true
          // New members won't eject out until a new attack order is issued.
          if (this.m_newOccupantsAreNewMembers) this.m_newMember[this.m_currentMembers] = true

          this.m_currentMembers++
        }
      }
      this.m_newOccupantsAreNewMembers = true
    }

    if (this.isAttackPointless()) {
      this.aiIdle(CMD_FROM_AI)
      return UPDATE_SLEEP_NONE
    }

    // The C++ also counts the fighters here and adds up their positions. What used them is commented out there.

    // If we're already in the process, reacquire the designated target again... see if
    // it's still alive.
    let designatedTarget = G.TheGameLogic!.findObjectByID(this.m_designatedTarget)
    if (designatedTarget && designatedTarget.isEffectivelyDead()) designatedTarget = null
    if (designatedTarget) {
      // Look for members not currently attacking this target.
      for (let i = 0; i < this.m_currentMembers; i++) {
        const member = G.TheGameLogic!.findObjectByID(this.m_memberIDs[i]!)
        const ai = member ? member.getAI() : null

        if (member && ai) {
          const contained = member.isContained()
          const wounded = this.isMemberWounded(member)
          if (contained && this.isMemberHealthy(member) && !this.m_newMember[i]) {
            // This contained member is healthy so order him to exit to start fighting!
            // New members are exempt!
            ai.aiExit(transport, CMD_FROM_AI)
          }
          if (!contained) {
            if (wounded) {
              // Order wounded members back to get healed.
              if (RTS.GENERALS || ai.getAIStateType() !== AI_ENTER) ai.aiEnter(transport, CMD_FROM_AI)
            } else if (!ai.isMoving()) {
              // Okay, this dude is outside and waiting... order him to attack the designated target
              if (ai.getGoalObject() !== designatedTarget) ai.aiAttackObject(designatedTarget, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
            }
          }
        }
      }
    } else {
      if (this.m_isAttackMove && this.getAIStateType() !== AI_ATTACK_MOVE_TO) {
        // Continue to move towards the attackmove area.
        this.aiAttackMoveToPosition(this.m_attackMoveGoalPos, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
      } else if (this.m_isAttackObject) {
        this.retrieveMembers()
      }
    }

    super.update()
    return UPDATE_SLEEP_NONE
  }

  isAttackPointless(): boolean {
    // If all members are new members (thus can't attack), and the transport itself
    // is still attacking, stop!
    const transport = this.getObject()!
    if (transport.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) {
      for (let i = 0; i < this.m_currentMembers; i++) {
        // We have a non-new member, so attack is valid.
        if (!this.m_newMember[i]) return false
      }

      // We are trying to attack, but can't because all our members are new.
      return true
    }

    // We aren't trying to attack, so everything is good.
    return false
  }

  /** Member requires medical attention? */
  isMemberWounded(member: Object): boolean {
    const data = this.getAssaultTransportAIUpdateModuleData()
    const body = member.getBodyModule()
    if (body) {
      const ratio = fround(body.getHealth() / body.getMaxHealth())
      if (ratio < data.m_membersGetHealedAtLifeRatio) return true
    }
    return false
  }

  /** Member has full health? */
  isMemberHealthy(member: Object): boolean {
    const body = member.getBodyModule()
    if (body) {
      if (body.getHealth() === body.getMaxHealth()) return true
    }
    return false
  }

  /** Order all outside members back inside! */
  retrieveMembers(): void {
    for (let i = 0; i < this.m_currentMembers; i++) {
      const member = G.TheGameLogic!.findObjectByID(this.m_memberIDs[i]!)
      const ai = member ? member.getAI() : null
      if (member && ai) {
        const contained = member.isContained()
        if (!contained) {
          if (RTS.GENERALS || ai.getAIStateType() !== AI_ENTER) ai.aiEnter(this.getObject(), CMD_FROM_AI)
        }
      }
    }
  }

  /** All members have been ejected outside already -- transfer the original order to the troops */
  giveFinalOrders(): void {
    for (let i = 0; i < this.m_currentMembers; i++) {
      const member = G.TheGameLogic!.findObjectByID(this.m_memberIDs[i]!)
      const ai = member ? member.getAI() : null
      if (member && ai) {
        const designatedTarget = G.TheGameLogic!.findObjectByID(this.m_designatedTarget)

        if (this.m_isAttackObject && designatedTarget) {
          ai.aiAttackObject(designatedTarget, NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER)
        } else if (this.m_isAttackMove) {
          ai.aiAttackMoveToPosition(this.m_attackMoveGoalPos, NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER)
        }

        ai.setAllowedToChase(false)
      }
    }
  }

  override crc(xfer: Xfer): void { super.crc(xfer) }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_currentMembers'))

    for (let i = 0; i < this.m_currentMembers; i++) {
      xfer.xferObjectID(refTo(this.m_memberIDs, i))
      xfer.xferBool(refTo(this.m_memberHealing, i))
    }

    xfer.xferCoord3D(this.m_attackMoveGoalPos)
    xfer.xferObjectID(refTo(this, 'm_designatedTarget'))

    const state = ref<number>(this.m_state)
    xfer.xferInt(state)
    this.m_state = state.value as AssaultStateTypes

    xfer.xferUnsignedInt(refTo(this, 'm_framesRemaining'))
    xfer.xferBool(refTo(this, 'm_isAttackMove'))
    xfer.xferBool(refTo(this, 'm_isAttackObject'))
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
