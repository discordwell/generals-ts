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

// Translated to TypeScript and changed: HackInternetAIUpdate.cpp and HackInternetAIUpdate.h.
// State machine that handles internet hacking (free cash)

import {
  AICommandParms, AICommandParmsStorage, AICommandType, AIStateMachine, AIStateType, AIUpdateInterface, AIUpdateModuleData, CommandSourceType, Coord3D, DisabledType, type FieldParse, G, GameClientRandomValue,
  GameLogicRandomValueReal, GameMakeColor, HACK_INTERNET, INI, MAKE_MODELCONDITION_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes,
  PACKING, State, type StateExitType, type StateMachine, StateReturnType, StaticNameKey, type Thing, UNPACKING, UpdateSleepTime, VeterancyLevel, type Xfer, format, ref, refTo, toInt, Pro,
} from './all.ts'

const fround = Math.fround

const { AI_IDLE } = AIStateType
const { CMD_FROM_AI } = CommandSourceType
const { MODELCONDITION_FIRING_A, MODELCONDITION_PACKING, MODELCONDITION_UNPACKING } = ModelConditionFlagType
const { OBJECT_STATUS_DETECTED, OBJECT_STATUS_STEALTHED } = ObjectStatusTypes
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType

const FIRING_A = MAKE_MODELCONDITION_MASK(MODELCONDITION_FIRING_A)
const PACKING_MASK = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING)
const UNPACKING_MASK = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING)
const ALL_THREE = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING, MODELCONDITION_FIRING_A, MODELCONDITION_UNPACKING)

const nk = new StaticNameKey('HackInternetAIUpdate')

export class HackInternetStateMachine extends AIStateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, 'HackInternetStateMachine')

    // order matters: first state is the default state.
    this.defineState(UNPACKING, new UnpackingState(this), HACK_INTERNET, HACK_INTERNET)
    this.defineState(HACK_INTERNET, new HackInternetState(this), PACKING, PACKING)
    this.defineState(PACKING, new PackingState(this), AI_IDLE, AI_IDLE)
  }
}

export class HackInternetState extends State {
  /** frames till next cash update */
  m_framesRemaining: number = 0

  constructor(machine: StateMachine | null) {
    super(machine, 'HackInternetState')
  }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    xfer!.xferUnsignedInt(refTo(this, 'm_framesRemaining'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    // Go into the hack internet stance.
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as HackInternetAIUpdate | null
    if (!ai) return STATE_FAILURE

    owner.clearAndSetModelConditionFlags(UNPACKING_MASK, FIRING_A)

    this.m_framesRemaining = ai.getCashUpdateDelay()

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as HackInternetAIUpdate | null
    if (!ai) return STATE_FAILURE

    // Don't hack while hacked, hehe.
    if (owner.isDisabledByType(DisabledType.DISABLED_HACKED)) return STATE_CONTINUE

    if (this.m_framesRemaining > 0) {
      this.m_framesRemaining--
    } else {
      // We have waited the full amount of the delay, so hack some cash from the heavens!
      const money = owner.getControllingPlayer()!.getMoney()
      if (money) {
        const xp = owner.getExperienceTracker()
        if (xp) {
          let amount = 0
          switch (xp.getVeterancyLevel()) {
            case VeterancyLevel.LEVEL_HEROIC:
              amount = ai.getHeroicCashAmount()
              if (amount) break
              // If entry missing, fall through!
            case VeterancyLevel.LEVEL_ELITE:
              amount = ai.getEliteCashAmount()
              if (amount) break
              // If entry missing, fall through!
            case VeterancyLevel.LEVEL_VETERAN:
              amount = ai.getVeteranCashAmount()
              if (amount) break
              // If entry missing, fall through!
            case VeterancyLevel.LEVEL_REGULAR:
              amount = ai.getRegularCashAmount()
              if (amount) break
              // If entry missing, fall through!
            default:
              amount = 1
              break
          }
          money.deposit(amount)
          owner.getControllingPlayer()!.getScoreKeeper().addMoneyEarned(amount | 0)

          // Grant the unit some experience for a successful hack.
          xp.addExperiencePoints(ai.getXpPerCashUpdate() | 0)

          let displayMoney = true
          if (owner.testStatus(OBJECT_STATUS_STEALTHED)) {
            // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
            if (!owner.isLocallyControlled() && !owner.testStatus(OBJECT_STATUS_DETECTED)) displayMoney = false
          }
          if (owner.getContainedBy() && owner.getContainedBy()!.testStatus(OBJECT_STATUS_STEALTHED)) {
            // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
            if (!owner.getContainedBy()!.isLocallyControlled() && !owner.getContainedBy()!.testStatus(OBJECT_STATUS_DETECTED)) displayMoney = false
          }

          if (displayMoney) {
            // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
            // Display cash income floating over the hacker.
            const moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), amount)
            const pos = new Coord3D()
            pos.zero()
            pos.add(owner.getPosition()!)
            pos.z = fround(pos.z + 20) // add a little z to make it show up above the unit.

            const internetCenter = owner.getContainedBy()
            if (internetCenter) {
              const width = fround(internetCenter.getGeometryInfo().getMajorRadius() * fround(0.3))
              const depth = fround(internetCenter.getGeometryInfo().getMinorRadius() * fround(0.3))
              // The function takes whole numbers.
              pos.x = fround(pos.x + GameClientRandomValue(toInt(-width), toInt(width)))
              pos.y = fround(pos.y + GameClientRandomValue(toInt(-depth), toInt(depth)))
            }

            G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(0, 255, 0, 255))
          }

          const sound = owner.getTemplate()!.getPerUnitSound('UnitCashPing').clone()
          sound.setObjectID(owner.getID())
          G.TheAudio!.addAudioEvent(sound)
        }
      }

      // Reset timer and start a new cycle.
      this.m_framesRemaining = ai.getCashUpdateDelay()
    }

    // This is a persistent state until told otherwise.
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const owner = this.getMachineOwner()!
    owner.clearModelConditionState(MODELCONDITION_FIRING_A)
  }
}

export class PackingState extends State {
  /** frames till packing animation complete */
  m_framesRemaining: number = 0

  constructor(machine: StateMachine | null) {
    super(machine, 'PackingState')
  }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    xfer!.xferUnsignedInt(refTo(this, 'm_framesRemaining'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as HackInternetAIUpdate | null
    if (!ai) return STATE_FAILURE

    owner.clearAndSetModelConditionFlags(FIRING_A, PACKING_MASK)

    const sound = owner.getTemplate()!.getPerUnitSound('UnitPack').clone()
    sound.setObjectID(owner.getID())
    G.TheAudio!.addAudioEvent(sound)

    const variationFactor = ai.getPackUnpackVariationFactor()
    const variation = GameLogicRandomValueReal(fround(1 - variationFactor), fround(1 + variationFactor))
    this.m_framesRemaining = fround(fround(ai.getPackTime()) * variation) >>> 0 // In frames
    owner.getDrawable()!.setAnimationLoopDuration(this.m_framesRemaining)
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    if (this.m_framesRemaining > 0) this.m_framesRemaining--
    else return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const owner = this.getMachineOwner()!
    owner.clearModelConditionState(MODELCONDITION_PACKING)
  }
}

export class UnpackingState extends State {
  /** frames till unpacking animation complete */
  m_framesRemaining: number = 0

  constructor(machine: StateMachine | null) {
    super(machine, 'UnpackingState')
  }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    xfer!.xferUnsignedInt(refTo(this, 'm_framesRemaining'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as HackInternetAIUpdate | null
    if (!ai) return STATE_FAILURE

    owner.clearModelConditionFlags(ALL_THREE)

    owner.setModelConditionState(MODELCONDITION_UNPACKING)

    const sound = owner.getTemplate()!.getPerUnitSound('UnitUnpack').clone()
    sound.setObjectID(owner.getID())
    G.TheAudio!.addAudioEvent(sound)

    const variationFactor = ai.getPackUnpackVariationFactor()
    const variation = GameLogicRandomValueReal(fround(1 - variationFactor), fround(1 + variationFactor))
    this.m_framesRemaining = fround(fround(ai.getUnpackTime()) * variation) >>> 0 // In frames
    owner.getDrawable()!.setAnimationLoopDuration(this.m_framesRemaining)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!

    // This is a bit hacky, no pun intended, but if this Update is engeged specialability (disablebuilding)
    // The unpacking modelconditionflag gets cleared by specialability::cleanup() after my onEnter() sets it!
    // Why HackInterent wasn't included within specialability I can't figure out, but... too late to change now.
    owner.setModelConditionState(MODELCONDITION_UNPACKING)

    if (this.m_framesRemaining > 0) this.m_framesRemaining--
    else return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const owner = this.getMachineOwner()!
    owner.clearModelConditionState(MODELCONDITION_UNPACKING)
  }
}

const dataFieldParse: readonly FieldParse<HackInternetAIUpdateModuleData>[] = [
  ['UnpackTime', INI.parseDurationUnsignedInt, null, 'm_unpackTime'],
  ['PackTime', INI.parseDurationUnsignedInt, null, 'm_packTime'],
  ['PackUnpackVariationFactor', INI.parseReal, null, 'm_packUnpackVariationFactor'],
  ['CashUpdateDelay', INI.parseDurationUnsignedInt, null, 'm_cashUpdateDelay'],
  ['CashUpdateDelayFast', INI.parseDurationUnsignedInt, null, 'm_cashUpdateDelayFast'],
  ['RegularCashAmount', INI.parseUnsignedInt, null, 'm_regularCashAmount'],
  ['VeteranCashAmount', INI.parseUnsignedInt, null, 'm_veteranCashAmount'],
  ['EliteCashAmount', INI.parseUnsignedInt, null, 'm_eliteCashAmount'],
  ['HeroicCashAmount', INI.parseUnsignedInt, null, 'm_heroicCashAmount'],
  ['XpPerCashUpdate', INI.parseUnsignedInt, null, 'm_xpPerCashUpdate'],
  [null, null, null, 0],
]

export class HackInternetAIUpdateModuleData extends AIUpdateModuleData {
  m_unpackTime: number = 0
  m_packTime: number = 0
  m_cashUpdateDelay: number = 0
  m_cashUpdateDelayFast: number = 0
  m_regularCashAmount: number = 0
  m_veteranCashAmount: number = 0
  m_eliteCashAmount: number = 0
  m_heroicCashAmount: number = 0
  m_xpPerCashUpdate: number = 0
  m_packUnpackVariationFactor: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export abstract class HackInternetAIInterface {
  abstract isHackingPackingOrUnpacking(): boolean
}

export class HackInternetAIUpdate extends AIUpdateInterface implements HackInternetAIInterface {
  m_pendingCommand: AICommandParmsStorage = new AICommandParmsStorage()
  m_hasPendingCommand: boolean = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HackInternetAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getHackInternetAIUpdateModuleData(): HackInternetAIUpdateModuleData { return this.getModuleData() as HackInternetAIUpdateModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HackInternetAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, HackInternetAIUpdateModuleData.buildFieldParse)
    return data
  }

  override makeStateMachine(): AIStateMachine | null { return new HackInternetStateMachine(this.getObject(), 'HackInternetBasicAI') }

  override isIdle(): boolean {
    // we need to do this because we enter an idle state briefly between takeoff/landing in these cases,
    // but scripting relies on us never claiming to be "idle"...
    if (this.m_hasPendingCommand) return false

    return super.isIdle()
  }

  override getHackInternetAIInterface(): HackInternetAIInterface | null { return this }

  isHackingPackingOrUnpacking(): boolean {
    const state = this.getStateMachine()!.getCurrentStateID()
    return state === HACK_INTERNET || state === PACKING || state === UNPACKING
  }

  override update(): UpdateSleepTime {
    // have to call our parent's isIdle, because we override it to never return true
    // when we have a pending command...
    if (super.isIdle()) {
      if (this.m_hasPendingCommand) {
        const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION, CMD_FROM_AI) // values don't matter, will be wiped by next line
        this.m_pendingCommand.reconstitute(parms)
        this.m_hasPendingCommand = false

        this.aiDoCommand(parms)
      }
    }

    super.update()
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override aiDoCommand(parms: AICommandParms | null): void {
    if (!this.isAllowedToRespondToAiCommands(parms)) return

    // If our hacker is currently packing up his gear, we need to prevent him
    // from moving until completed.
    const state = this.getStateMachine()!.getCurrentStateID()
    if (Pro.repairs && (state === HACK_INTERNET || state === UNPACKING)) {
      // A closed fault: whoever is at it and is told to do it packs up first, and one in an Internet center stops for ever at the button of the center.
      if (parms!.m_cmd === AICommandType.AICMD_HACK_INTERNET) return
      if (parms!.m_cmd === AICommandType.AICMD_IDLE && parms!.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER && this.getObject()!.getContainedBy()) return
    }
    if (state === HACK_INTERNET || state === PACKING) {
      // nuke any existing pending cmd
      this.m_pendingCommand.store(parms!)
      this.m_hasPendingCommand = true

      if (state === HACK_INTERNET) {
        this.getStateMachine()!.clear()
        this.setLastCommandSource(CMD_FROM_AI)
        this.getStateMachine()!.setState(PACKING)
      }
      return
    }

    this.m_hasPendingCommand = false
    super.aiDoCommand(parms)
  }

  hackInternet(): void { this.getStateMachine()!.setState(UNPACKING) }

  getPackUnpackVariationFactor(): number { return this.getHackInternetAIUpdateModuleData().m_packUnpackVariationFactor }

  /** Not yet contained at the time this is queried */
  getUnpackTime(): number { return this.getHackInternetAIUpdateModuleData().m_unpackTime }

  getPackTime(): number {
    if (this.getObject()!.getContainedBy() !== null) return 0 // We don't need to pack if exiting a building

    return this.getHackInternetAIUpdateModuleData().m_packTime
  }

  getCashUpdateDelay(): number {
    if (this.getObject()!.getContainedBy() !== null) return this.getHackInternetAIUpdateModuleData().m_cashUpdateDelayFast
    else return this.getHackInternetAIUpdateModuleData().m_cashUpdateDelay
  }

  getRegularCashAmount(): number { return this.getHackInternetAIUpdateModuleData().m_regularCashAmount }
  getVeteranCashAmount(): number { return this.getHackInternetAIUpdateModuleData().m_veteranCashAmount }
  getEliteCashAmount(): number { return this.getHackInternetAIUpdateModuleData().m_eliteCashAmount }
  getHeroicCashAmount(): number { return this.getHackInternetAIUpdateModuleData().m_heroicCashAmount }
  getXpPerCashUpdate(): number { return this.getHackInternetAIUpdateModuleData().m_xpPerCashUpdate }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
    xfer!.xferBool(refTo(this, 'm_hasPendingCommand'))
    if (this.m_hasPendingCommand) this.m_pendingCommand.doXfer(xfer)
  }
}
