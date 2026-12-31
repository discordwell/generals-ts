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

// Translated to TypeScript and changed: AudioEventRTS.cpp and AudioEventRTS.h.

import {
  AudioControl, type AudioEventInfo, AudioPriority, AudioType, Coord3D, DrawableID, GameAudioRandomValue, GameAudioRandomValueReal, GameLogicRandomValue,
  GetRegistryLanguage, ObjectID, OwnerType, PortionToPlay, type Ref, SoundType, TimeOfDay, refTo, RTS,
} from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround

export class AudioEventRTS {
  m_filenameToLoad: string = ''
  m_eventInfo: AudioEventInfo | null = null
  m_playingHandle: number = 0

  /** Sometimes sounds will canabilize other sounds in order to take their handle away. This is one of those instances. */
  m_killThisHandle: number = 0

  /** This should correspond with an entry in Dialog.ini, Speech.ini, or Audio.ini */
  m_eventName: string
  /** This is the filename that should be used during the attack. */
  m_attackName: string = ''
  /** This is the filename that should be used during the decay. */
  m_decayName: string = ''

  /** This should be the priority as given by the event info, or the overrided priority. */
  m_priority: AudioPriority = AudioPriority.AP_NORMAL
  /** This is the override for the volume. -1 if there is none. */
  m_volume: number = -1
  m_timeOfDay: TimeOfDay = TimeOfDay.TIME_OF_DAY_AFTERNOON

  /** Position of the sound if no further positional updates are necessary */
  m_positionOfAudio: Coord3D = new Coord3D()
  /** ObjectID of the object that this sound is tied to. Position can be automatically updated from this. In the C++ a union with m_drawableID. */
  m_objectID: ObjectID = ObjectID.INVALID_ID
  m_ownerType: OwnerType = OwnerType.OT_INVALID

  m_shouldFade: boolean = false
  /** Should probably only be true for scripted sounds */
  m_isLogicalAudio: boolean = false
  m_uninterruptable: boolean = false

  m_pitchShift: number = 1
  m_volumeShift: number = 0
  /** Amount to delay before playing this sound */
  m_delay: number = 0
  /** The current loop count value. Only valid if this is a looping type event or the override has been set. */
  m_loopCount: number = 1
  /** The sound index we are currently playing. In the case of non-random, we increment this to move to the next sound */
  m_playingAudioIndex: number = -1
  /** If this sound is an ALL type, then this is how many sounds we have played so far. */
  m_allCount: number = 0

  /** The index of the player who owns this sound. Used for sounds that should have an owner, but don't have an object, etc. */
  m_playerIndex: number = -1

  /** Which portion (attack, sound, decay) should be played next? No constructor sets it. */
  m_portionToPlayNext: PortionToPlay = PortionToPlay.PP_Attack

  constructor(eventName = '') {
    this.m_eventName = eventName
  }

  static of_ObjectID(eventName: string, ownerID: ObjectID): AudioEventRTS {
    const event = new AudioEventRTS(eventName)
    event.m_objectID = ownerID
    if (event.m_objectID) event.m_ownerType = OwnerType.OT_Object
    return event
  }

  static of_DrawableID(eventName: string, drawableID: DrawableID): AudioEventRTS {
    const event = new AudioEventRTS(eventName)
    event.m_drawableID = drawableID
    if (event.m_drawableID) event.m_ownerType = OwnerType.OT_Drawable
    return event
  }

  static of_Coord3D(eventName: string, positionOfAudio: Coord3D | null): AudioEventRTS {
    const event = new AudioEventRTS(eventName)
    event.m_ownerType = OwnerType.OT_Positional
    event.m_positionOfAudio.set(positionOfAudio!)
    return event
  }

  destroy(): void {}

  /** operator= */
  set(right: AudioEventRTS): AudioEventRTS {
    this.m_filenameToLoad = right.m_filenameToLoad
    this.m_eventInfo = right.m_eventInfo
    this.m_playingHandle = right.m_playingHandle
    this.m_killThisHandle = right.m_killThisHandle
    this.m_eventName = right.m_eventName
    this.m_priority = right.m_priority
    this.m_volume = right.m_volume
    this.m_timeOfDay = right.m_timeOfDay
    this.m_ownerType = right.m_ownerType
    this.m_shouldFade = right.m_shouldFade
    this.m_isLogicalAudio = right.m_isLogicalAudio
    this.m_pitchShift = right.m_pitchShift
    this.m_volumeShift = right.m_volumeShift
    this.m_loopCount = right.m_loopCount
    this.m_playingAudioIndex = right.m_playingAudioIndex
    this.m_allCount = right.m_allCount
    this.m_playerIndex = right.m_playerIndex
    this.m_delay = right.m_delay
    this.m_attackName = right.m_attackName
    this.m_decayName = right.m_decayName
    this.m_portionToPlayNext = right.m_portionToPlayNext
    this.m_uninterruptable = right.m_uninterruptable

    if (this.m_ownerType === OwnerType.OT_Positional || this.m_ownerType === OwnerType.OT_Dead) {
      this.m_positionOfAudio.set(right.m_positionOfAudio)
    } else if (this.m_ownerType === OwnerType.OT_Drawable) {
      this.m_drawableID = right.m_drawableID
    } else if (this.m_ownerType === OwnerType.OT_Object) {
      this.m_objectID = right.m_objectID
    }
    return this
  }

  /** The copy constructor. It copies the same fields as operator=. */
  clone(): AudioEventRTS {
    return new AudioEventRTS().set(this)
  }

  /** DrawableID of the drawable that owns this sound */
  get m_drawableID(): DrawableID {
    return this.m_objectID
  }
  set m_drawableID(drawableID: DrawableID) {
    this.m_objectID = drawableID
  }

  setEventName(name: string): void {
    if (name !== this.m_eventName && this.m_eventInfo !== null) {
      // Clear out the audio event info, cause its not valid for the new event.
      this.m_eventInfo = null
    }

    this.m_eventName = name
  }

  getEventName(): string {
    return this.m_eventName
  }

  /**
   * generateFilename is separate from generatePlayInfo because generatePlayInfo should only be called once
   * per triggered event. generateFilename will be called once per loop, or once to get each filename if 'all' is
   * specified.
   */
  generateFilename(): void {
    // A Logic Random Value is used because we may ask "How long will it take to play this sound?"
    // In that case, we need the same answer across all pcs.

    if (!this.m_eventInfo) return

    this.m_filenameToLoad = this.generateFilenamePrefix(this.m_eventInfo.m_soundType, false)

    let which = 0

    if (this.m_eventInfo.m_soundType === AudioType.AT_Music || this.m_eventInfo.m_soundType === AudioType.AT_Streaming) {
      this.m_filenameToLoad += this.m_eventInfo.m_filename
      this.adjustForLocalization(refTo(this, 'm_filenameToLoad'))
      return
    } else {
      if (this.m_eventInfo.m_sounds.length === 0) {
        this.m_filenameToLoad = ''
        return
      }

      if (this.m_eventInfo.m_control & AudioControl.AC_RANDOM) {
        if (this.m_isLogicalAudio) {
          which = GameLogicRandomValue(0, this.m_eventInfo.m_sounds.length - 1)
        } else {
          which = GameAudioRandomValue(0, this.m_eventInfo.m_sounds.length - 1)
        }

        if (which === this.m_playingAudioIndex && this.m_eventInfo.m_sounds.length > 2) which = (which + 1) % this.m_eventInfo.m_sounds.length

        this.m_playingAudioIndex = which // caching random choice to compare next call
      } else {
        which = ++this.m_playingAudioIndex % this.m_eventInfo.m_sounds.length
      }
    }

    this.m_filenameToLoad += this.m_eventInfo.m_sounds[which]!
    this.m_filenameToLoad += this.generateFilenameExtension(this.m_eventInfo.m_soundType)
    this.adjustForLocalization(refTo(this, 'm_filenameToLoad'))

    // Note: Also generate Delay when generating a filename, cause
    // we want delay to apply between every loop of a sound.
    this.m_delay = GameAudioRandomValueReal(fround(this.m_eventInfo.m_delayMin), fround(this.m_eventInfo.m_delayMax))
  }

  getFilename(): string {
    return this.m_filenameToLoad
  }

  /**
   * The attack and decay sounds are generated in generatePlayInfo, because they will never be played more
   * than once during a given sound event.
   */
  generatePlayInfo(): void {
    const eventInfo = this.m_eventInfo!
    this.m_pitchShift = GameAudioRandomValueReal(eventInfo.m_pitchShiftMin, eventInfo.m_pitchShiftMax)
    this.m_volumeShift = GameAudioRandomValueReal(fround(1 + eventInfo.m_volumeShift), 1) // volume shifts are between 0 and 1
    this.m_loopCount = eventInfo.m_loopCount

    this.m_portionToPlayNext = PortionToPlay.PP_Attack
    const attackSize = eventInfo.m_attackSounds.length
    if (attackSize > 0) {
      this.m_attackName = this.generateFilenamePrefix(eventInfo.m_soundType, false)
      // needs to be logic because it needs to be the same on all systems.
      let attackToPlay: number
      if (this.m_isLogicalAudio) {
        attackToPlay = GameLogicRandomValue(0, attackSize - 1)
      } else {
        attackToPlay = GameAudioRandomValue(0, attackSize - 1)
      }

      this.m_attackName += eventInfo.m_attackSounds[attackToPlay]!
      this.m_attackName += this.generateFilenameExtension(eventInfo.m_soundType)
      this.adjustForLocalization(refTo(this, 'm_attackName'))
    } else {
      this.m_portionToPlayNext = PortionToPlay.PP_Sound
    }

    const decaySize = eventInfo.m_decaySounds.length
    if (decaySize > 0) {
      this.m_decayName = this.generateFilenamePrefix(eventInfo.m_soundType, false)
      // needs to be logic because it needs to be the same on all systems.
      let decayToPlay: number
      if (this.m_isLogicalAudio) {
        decayToPlay = GameLogicRandomValue(0, decaySize - 1)
      } else {
        decayToPlay = GameAudioRandomValue(0, decaySize - 1)
      }

      this.m_decayName += eventInfo.m_decaySounds[decayToPlay]!
      this.m_decayName += this.generateFilenameExtension(eventInfo.m_soundType)
      this.adjustForLocalization(refTo(this, 'm_decayName'))
    }

    this.m_isLogicalAudio = false
  }

  getPitchShift(): number {
    return this.m_pitchShift
  }

  getVolumeShift(): number {
    return this.m_volumeShift
  }

  getAttackFilename(): string {
    return this.m_attackName
  }

  getDecayFilename(): string {
    return this.m_decayName
  }

  getDelay(): number {
    return this.m_delay
  }

  decrementDelay(timeToDecrement: number): void {
    this.m_delay = fround(this.m_delay - timeToDecrement)
  }

  getNextPlayPortion(): PortionToPlay {
    return this.m_portionToPlayNext
  }

  advanceNextPlayPortion(): void {
    switch (this.m_portionToPlayNext) {
      case PortionToPlay.PP_Attack:
        this.m_portionToPlayNext = PortionToPlay.PP_Sound
        break
      case PortionToPlay.PP_Sound:
        if (this.m_eventInfo && this.m_eventInfo.m_control & AudioControl.AC_ALL) {
          // Overwritten below, as in the C++.
          if (this.m_allCount === this.m_eventInfo.m_sounds.length) this.m_portionToPlayNext = PortionToPlay.PP_Decay

          // Advance the all count so that we move to the next sound.
          ++this.m_allCount
        }
        if (this.m_decayName !== '') {
          this.m_portionToPlayNext = PortionToPlay.PP_Decay
        } else {
          this.m_portionToPlayNext = PortionToPlay.PP_Done
        }
        break
      case PortionToPlay.PP_Decay:
        this.m_portionToPlayNext = PortionToPlay.PP_Done
        break
    }
  }

  setNextPlayPortion(ptp: PortionToPlay): void {
    this.m_portionToPlayNext = ptp
  }

  decreaseLoopCount(): void {
    if (this.m_loopCount === 1) {
      this.m_loopCount = -1
    } else if (this.m_loopCount > 1) {
      --this.m_loopCount
    }
  }

  hasMoreLoops(): boolean {
    return this.m_loopCount >= 0
  }

  setAudioEventInfo(eventInfo: AudioEventInfo | null): void {
    this.m_eventInfo = eventInfo
  }

  getAudioEventInfo(): AudioEventInfo | null {
    if (this.m_eventInfo) {
      if (this.m_eventInfo.m_audioName === this.m_eventName) {
        return this.m_eventInfo
      } else {
        this.m_eventInfo = null
      }
    }

    return this.m_eventInfo
  }

  setPlayingHandle(handle: number): void {
    this.m_playingHandle = handle
  }

  getPlayingHandle(): number {
    return this.m_playingHandle
  }

  setPosition(pos: Coord3D | null): void {
    if (!pos) return

    if (!(this.m_ownerType === OwnerType.OT_Positional || this.m_ownerType === OwnerType.OT_INVALID)) return

    this.m_positionOfAudio.set(pos)
    this.m_ownerType = OwnerType.OT_Positional
  }

  getPosition(): Coord3D | null {
    if (this.m_ownerType !== OwnerType.OT_INVALID) return this.m_positionOfAudio

    return null
  }

  setObjectID(objID: ObjectID): void {
    if (!(this.m_ownerType === OwnerType.OT_Object || this.m_ownerType === OwnerType.OT_INVALID)) return

    this.m_objectID = objID
    this.m_ownerType = OwnerType.OT_Object
  }

  getObjectID(): ObjectID {
    if (this.m_ownerType === OwnerType.OT_Object) return this.m_objectID

    return ObjectID.INVALID_ID
  }

  isDead(): boolean {
    return this.m_ownerType === OwnerType.OT_Dead
  }

  getOwnerType(): OwnerType {
    return this.m_ownerType
  }

  setDrawableID(drawID: DrawableID): void {
    if (!(this.m_ownerType === OwnerType.OT_Drawable || this.m_ownerType === OwnerType.OT_INVALID)) return

    this.m_drawableID = drawID
    this.m_ownerType = OwnerType.OT_Drawable
  }

  getDrawableID(): DrawableID {
    if (this.m_ownerType === OwnerType.OT_Drawable) return this.m_drawableID

    return DrawableID.INVALID_DRAWABLE_ID
  }

  setTimeOfDay(tod: TimeOfDay): void {
    this.m_timeOfDay = tod
  }

  getTimeOfDay(): TimeOfDay {
    return this.m_timeOfDay
  }

  setHandleToKill(handleToKill: number): void {
    this.m_killThisHandle = handleToKill
  }

  getHandleToKill(): number {
    return this.m_killThisHandle
  }

  setShouldFade(shouldFade: boolean): void {
    this.m_shouldFade = shouldFade
  }

  getShouldFade(): boolean {
    return this.m_shouldFade
  }

  setIsLogicalAudio(isLogicalAudio: boolean): void {
    this.m_isLogicalAudio = isLogicalAudio
  }

  getIsLogicalAudio(): boolean {
    return this.m_isLogicalAudio
  }

  isPositionalAudio(): boolean {
    if (this.m_eventInfo) {
      if (!(this.m_eventInfo.m_type & SoundType.ST_WORLD)) return false
    }
    if (this.m_ownerType !== OwnerType.OT_INVALID) {
      if (this.m_drawableID !== DrawableID.INVALID_DRAWABLE_ID || this.m_objectID !== ObjectID.INVALID_ID || this.m_ownerType === OwnerType.OT_Positional) return true
    }
    return false
  }

  isCurrentlyPlaying(): boolean {
    return G.TheAudio!.isCurrentlyPlaying(this.m_playingHandle)
  }

  getAudioPriority(): AudioPriority {
    return this.m_priority
  }

  setAudioPriority(newPriority: AudioPriority): void {
    this.m_priority = newPriority
  }

  getVolume(): number {
    if (this.m_volume === -1) {
      if (this.m_eventInfo) return this.m_eventInfo.m_volume
      return 0.5
    }

    return this.m_volume
  }

  setVolume(vol: number): void {
    this.m_volume = vol
  }

  getPlayerIndex(): number {
    if (this.m_ownerType === OwnerType.OT_Object) {
      const obj = G.TheGameLogic!.findObjectByID(this.m_objectID)
      if (obj) return obj.getControllingPlayer()!.getPlayerIndex()
    } else if (this.m_ownerType === OwnerType.OT_Drawable) {
      const draw = G.TheGameClient!.findDrawableByID(this.m_drawableID)
      if (draw) {
        const obj = draw.getObject()
        if (obj) return obj.getControllingPlayer()!.getPlayerIndex()
      }
    }

    return this.m_playerIndex
  }

  setPlayerIndex(playerNdx: number): void {
    this.m_playerIndex = playerNdx
  }

  getPlayingAudioIndex(): number {
    return this.m_playingAudioIndex
  }

  setPlayingAudioIndex(pai: number): void {
    this.m_playingAudioIndex = pai
  }

  getUninterruptable(): boolean {
    return this.m_uninterruptable
  }

  setUninterruptable(uninterruptable: boolean): void {
    this.m_uninterruptable = uninterruptable
  }

  /** This will retrieve the appropriate position based on type. */
  getCurrentPosition(): Coord3D | null {
    if (this.m_ownerType === OwnerType.OT_Positional) {
      return this.m_positionOfAudio
    } else if (this.m_ownerType === OwnerType.OT_Object) {
      const obj = G.TheGameLogic!.findObjectByID(this.m_objectID)
      if (obj) {
        this.m_positionOfAudio.set(obj.getPosition()!)
      } else {
        this.m_ownerType = OwnerType.OT_Dead
      }
      return this.m_positionOfAudio
    } else if (this.m_ownerType === OwnerType.OT_Drawable) {
      const draw = G.TheGameClient!.findDrawableByID(this.m_drawableID)
      if (draw) {
        this.m_positionOfAudio.set(draw.getPosition()!)
      } else {
        this.m_ownerType = OwnerType.OT_Dead
      }
      return this.m_positionOfAudio
    } else if (this.m_ownerType === OwnerType.OT_Dead) {
      return this.m_positionOfAudio
    }

    return null
  }

  /**
   * This will return the directory leading up to the appropriate type, including the trailing '\\'
   * If localized is true, we'll append a language specifc directory to the end of the path.
   */
  generateFilenamePrefix(audioTypeToPlay: AudioType, localized: boolean): string {
    let retStr = G.TheAudio!.getAudioSettings()!.m_audioRoot
    retStr += '\\'
    if (audioTypeToPlay === AudioType.AT_Music) {
      retStr += G.TheAudio!.getAudioSettings()!.m_musicFolder
    } else if (audioTypeToPlay === AudioType.AT_Streaming) {
      retStr += G.TheAudio!.getAudioSettings()!.m_streamingFolder
    } else {
      retStr += G.TheAudio!.getAudioSettings()!.m_soundsFolder
    }
    retStr += '\\'

    if (localized) {
      retStr += GetRegistryLanguage()
      retStr += '\\'
    }

    return retStr
  }

  generateFilenameExtension(audioTypeToPlay: AudioType): string {
    let retStr = ''
    if (audioTypeToPlay !== AudioType.AT_Music) {
      retStr = '.'
      retStr += G.TheAudio!.getAudioSettings()!.m_soundsExtension
    }

    return retStr
  }

  adjustForLocalization(strToAdjust: Ref<string>): void {
    if (RTS.GENERALS && G.TheFileSystem!.doesFileExist(strToAdjust.value)) return
    const str = strToAdjust.value.lastIndexOf('\\')
    if (str < 0) return

    // try the localized version first so that we're guarenteed to get it
    // even if the generic data directory holds a version of the file
    let localizedFilePath = this.generateFilenamePrefix(this.m_eventInfo!.m_soundType, true)
    const filename = strToAdjust.value.slice(str) // With its backslash, so the path has two in a row.
    localizedFilePath += filename

    if (RTS.GENERALS || G.TheFileSystem!.doesFileExist(localizedFilePath)) strToAdjust.value = localizedFilePath
    // else there was no localized version, so leave the path we received unchanged
  }
}

export class DynamicAudioEventRTS {
  m_event: AudioEventRTS
  constructor(a: AudioEventRTS | null = null) {
    this.m_event = a ? a.clone() : new AudioEventRTS()
  }
  destroy(): void {}
}

G.DynamicAudioEventRTS = DynamicAudioEventRTS
