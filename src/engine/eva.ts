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

// Translated to TypeScript and changed: Eva.h and Eva.cpp.

import {
  AudioEventRTS, EvaCheck_NEXT_CHECK_NOW, EvaCheck_TRIGGEREDON_NOT, EvaMessage, type FieldParse, G, GameClientRandomValue, INI, INILoadType, type Player, type Ref, SubsystemInterface, TheEvaMessageNames,
  compareNoCase, theTypeTable,
} from './all.ts'

const { EVA_COUNT, EVA_FIRST, EVA_Invalid } = EvaMessage

export class EvaSideSounds {
  m_side: string = ''
  m_soundNames: string[] = []

  /** the parse table for INI definition */
  static readonly s_evaSideSounds: readonly FieldParse<EvaSideSounds>[] = [
    ['Side', INI.parseAsciiString, null, 'm_side'],
    ['Sounds', INI.parseSoundsList, null, 'm_soundNames'],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<EvaSideSounds>[] { return EvaSideSounds.s_evaSideSounds }
}

function parseSideSoundsList(ini: INI, instance: unknown, store: Ref<EvaSideSounds[]>): void {
  const newSounds = new EvaSideSounds()

  ini.initFromINI(newSounds, newSounds.getFieldParse())

  store.value.push(newSounds)
}

export class EvaCheckInfo {
  m_message: EvaMessage = EVA_COUNT
  m_framesBetweenChecks: number = 900 // 30 seconds at 30 fps
  m_framesToExpire: number = 150 // 5 seconds at 30 fps
  /** higher priority is more important, and will be played in preference to lower preference */
  m_priority: number = 1
  m_evaSideSounds: EvaSideSounds[] = []

  destroy(): void {}

  /** the parse table for INI definition */
  static readonly s_evaEventInfo: readonly FieldParse<EvaCheckInfo>[] = [
    ['Priority', INI.parseUnsignedInt, null, 'm_priority'],
    ['TimeBetweenChecksMS', INI.parseDurationUnsignedInt, null, 'm_framesBetweenChecks'],
    ['ExpirationTimeMS', INI.parseDurationUnsignedInt, null, 'm_framesToExpire'],
    ['SideSounds', parseSideSoundsList, null, 'm_evaSideSounds'],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<EvaCheckInfo>[] { return EvaCheckInfo.s_evaEventInfo }
}

export class EvaCheck {
  m_evaInfo: EvaCheckInfo | null = null
  m_triggeredOnFrame: number = EvaCheck_TRIGGEREDON_NOT >>> 0
  m_timeForNextCheck: number = EvaCheck_NEXT_CHECK_NOW
  m_alreadyPlayed: boolean = false
}

type ShouldPlayFunc = (localPlayer: Player | null) => boolean

/** The voice that tells the player what happens: low power, a building lost. */
export class Eva extends SubsystemInterface {
  /** One for each message. All but the first are the same. */
  static readonly s_shouldPlayFuncs: readonly ShouldPlayFunc[] = Array.from({ length: EVA_COUNT }, (_, message) => (message === EvaMessage.EVA_LowPower ? Eva.shouldPlayLowPower : Eva.shouldPlayGenericHandler))

  m_allCheckInfos: EvaCheckInfo[] = []

  /** This list contains things that either want to play, or have played and are waiting till they are allowed to check again to play. */
  m_checks: EvaCheck[] = []

  /** This is the one speech we're allowed to be playing. If its playing, it always has priority */
  m_evaSpeech: AudioEventRTS = new AudioEventRTS()

  m_localPlayer: Player | null = null

  m_previousBuildingCount: number = 0
  m_previousUnitCount: number = 0
  /** Used by the generic hooks so they can figure out which flag to test. */
  m_messageBeingTested: EvaMessage = 0
  /** These aren't all used, but some of them are. */
  m_shouldPlay: boolean[] = new Array<boolean>(EVA_COUNT).fill(false)

  m_enabled: boolean = true

  override destroy(): void {
    for (const it of this.m_allCheckInfos) it.destroy()
    super.destroy()
  }

  override init(): void {
    // parse the INI here, etc.
    const ini = new INI()
    ini.load('Data\\INI\\Eva.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  override reset(): void {
    this.m_previousUnitCount = 0
    this.m_previousBuildingCount = 0

    // remove all pending counters, etc, here.
    this.m_checks.length = 0

    // remove all things flagged as "need to play"
    this.m_shouldPlay.fill(false)

    // If we were previously disabled, re-enable ourselves.
    this.m_enabled = true
  }

  override update(): void {
    if (!this.m_enabled) return

    this.m_localPlayer = G.ThePlayerList!.getLocalPlayer()
    const frame = G.TheGameLogic!.getFrame()

    // Don't update for the first few frames. This way, we don't have to deal with our initial power
    // being 0, etc.
    if (frame < 2) return

    for (let mesg: number = EVA_FIRST; mesg < EVA_COUNT; ++mesg) {
      if (this.isTimeForCheck(mesg as EvaMessage, frame)) {
        if (this.messageShouldPlay(mesg as EvaMessage, frame)) this.playMessage(mesg as EvaMessage, frame)
      }
    }

    this.processPlayingMessages(frame)
    this.m_localPlayer = null

    // Reset all of the flags that have been set to true that haven't actually been probed, because
    // they will need to trigger again to be valid messages.
    this.m_shouldPlay.fill(false)
  }

  static nameToMessage(name: string): EvaMessage {
    for (let i: number = EVA_FIRST; i < EVA_COUNT; ++i) {
      if (compareNoCase(name, TheEvaMessageNames[i]!) === 0) return i as EvaMessage
    }

    return EVA_Invalid
  }

  static messageToName(message: EvaMessage): string {
    if (message >= EVA_FIRST && message < EVA_COUNT) return TheEvaMessageNames[message as number]!

    return ''
  }

  newEvaCheckInfo(name: string): EvaCheckInfo | null {
    const mesg = Eva.nameToMessage(name)

    // Only return a new one if there isn't an existing one.
    for (const it of this.m_allCheckInfos) {
      if (it.m_message === mesg) return null
    }

    const checkInfo = new EvaCheckInfo()
    this.m_allCheckInfos.push(checkInfo)
    checkInfo.m_message = mesg
    return checkInfo
  }

  getEvaCheckInfo(name: string): EvaCheckInfo | null {
    const mesg = Eva.nameToMessage(name)

    for (const it of this.m_allCheckInfos) {
      if (it.m_message === mesg) return it
    }

    return null
  }

  setShouldPlay(messageToPlay: EvaMessage): void {
    this.m_shouldPlay[messageToPlay] = true
  }

  setEvaEnabled(enabled: boolean): void {
    // clear out any waiting messages.
    this.m_shouldPlay.fill(false)
    this.m_enabled = enabled
  }

  isTimeForCheck(messageToTest: EvaMessage, currentFrame: number): boolean {
    for (const it of this.m_checks) {
      if (it.m_evaInfo!.m_message === messageToTest) return false
    }

    return true
  }

  messageShouldPlay(messageToTest: EvaMessage, currentFrame: number): boolean {
    if (this.m_localPlayer === null) return false

    this.m_messageBeingTested = messageToTest
    return Eva.s_shouldPlayFuncs[messageToTest]!(this.m_localPlayer)
  }

  static shouldPlayLowPower(localPlayer: Player | null): boolean {
    return !localPlayer!.getEnergy().hasSufficientPower()
  }

  static shouldPlayGenericHandler(): boolean {
    const TheEva = G.TheEva!
    if (TheEva.m_shouldPlay[TheEva.m_messageBeingTested]) {
      TheEva.m_shouldPlay[TheEva.m_messageBeingTested] = false
      return true
    }
    return false
  }

  playMessage(messageToTest: EvaMessage, currentFrame: number): void {
    const check = new EvaCheck()
    check.m_evaInfo = this.getEvaCheckInfo(Eva.messageToName(messageToTest))
    if (!check.m_evaInfo) return

    check.m_timeForNextCheck = (currentFrame + check.m_evaInfo.m_framesBetweenChecks) >>> 0
    check.m_triggeredOnFrame = currentFrame
    check.m_alreadyPlayed = false

    this.m_checks.push(check)
  }

  processPlayingMessages(currentFrame: number): void {
    // First pass, remove all the objects that can check after this frame.
    for (let i = 0; i < this.m_checks.length; ) {
      const it = this.m_checks[i]!
      // These are requests that will be available next frame because they've played.
      if (it.m_timeForNextCheck <= (currentFrame + 1) >>> 0 && it.m_alreadyPlayed) {
        this.m_checks.splice(i, 1)
        continue
      }

      // These are requests that never got a chance to play and have since expired.
      if ((it.m_triggeredOnFrame + it.m_evaInfo!.m_framesToExpire) >>> 0 <= currentFrame && !it.m_alreadyPlayed) {
        this.m_checks.splice(i, 1)
        continue
      }

      ++i
    }

    // It's possible, although unlikely, that we removed everything in the list.
    if (this.m_checks.length === 0) return

    // If we're currently playing some audio, we're done.
    if (this.m_evaSpeech.isCurrentlyPlaying()) return

    // Okay. No one is currently playing anything, so lets find an event and trigger it.
    let storedIt: EvaCheck | null = null

    let highestPriority = 0
    for (const it of this.m_checks) {
      if (it.m_evaInfo!.m_priority > highestPriority && !it.m_alreadyPlayed) {
        storedIt = it
        highestPriority = it.m_evaInfo!.m_priority
      }
    }

    // There wasn't anything waiting to play.
    if (storedIt === null) return

    // We've got a winner!
    const side = G.ThePlayerList!.getLocalPlayer()!.getSide()
    const evaInfo = storedIt.m_evaInfo!
    const numSides = evaInfo.m_evaSideSounds.length

    // clear it. If we can't find the side we want, don't play anything
    this.m_evaSpeech.setEventName('')

    for (let i = 0; i < numSides; ++i) {
      const sideSounds = evaInfo.m_evaSideSounds[i]!
      if (compareNoCase(side, sideSounds.m_side) === 0) {
        // Its this one.
        if (sideSounds.m_soundNames.length > 0) {
          const soundToPlay = GameClientRandomValue(0, sideSounds.m_soundNames.length - 1)
          this.m_evaSpeech.setEventName(sideSounds.m_soundNames[soundToPlay]!)
        }
        break
      }
    }

    // Update the entry
    storedIt.m_alreadyPlayed = true
    storedIt.m_timeForNextCheck = (currentFrame + evaInfo.m_framesBetweenChecks) >>> 0

    // Now that we correctly filter messages, we need to set the player index for who should hear the
    // sound to the local player.
    this.m_evaSpeech.setPlayerIndex(this.m_localPlayer!.getPlayerIndex())

    this.m_evaSpeech.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_evaSpeech))
  }

  /** Parses the name of an Eva message from an INI file */
  static parseEvaMessageFromIni(ini: INI, instance: unknown, store: Ref<EvaMessage>, userData: unknown): void {
    const token = ini.getNextToken()

    const message = Eva.nameToMessage(token)
    if (message === EVA_Invalid) throw new Error('ERROR_BAD_INI')

    store.value = message
  }
}

/** INI::parseEvaEvent */
export function parseEvaEvent(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  const check = G.TheEva!.newEvaCheckInfo(name)
  if (!check) return // could be null because it already exists.

  // parse the ini definition
  ini.initFromINI(check, check.getFieldParse())
}
theTypeTable.EvaEvent = parseEvaEvent
