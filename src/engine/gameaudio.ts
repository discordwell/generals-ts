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

// Translated to TypeScript and changed: GameAudio.cpp and GameAudio.h.

import {
  AudioAffect, AudioEventInfo, AudioEventRTS, AudioHandleSpecialValues, AudioRequest, AudioSettings, AudioType, Coord3D, type FieldParse, INI, INILoadType, MAX_HW_PROVIDERS, Matrix3D, MiscAudio, MusicManager,
  OSDisplayButtonType, OSDisplayOtherFlags, OSDisplayWarningBox, OptionPreferences, type Ref, Relationship, RequestType, SoundManager, SoundType, SubsystemInterface, Vector3, ref, theTypeTable,
} from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround

const { AHSV_Error, AHSV_FirstHandle, AHSV_Muted, AHSV_NoSound, AHSV_NotForLocal, AHSV_StopTheMusic, AHSV_StopTheMusicFade } = AudioHandleSpecialValues
const { AudioAffect_All, AudioAffect_Music, AudioAffect_Sound, AudioAffect_Sound3D, AudioAffect_Speech, AudioAffect_SystemSetting } = AudioAffect
const { AT_Music, AT_SoundEffect, AT_Streaming } = AudioType
const { ST_ALLIES, ST_ENEMIES, ST_EVERYONE, ST_PLAYER, ST_UI } = SoundType

const TheSpeakerTypes: readonly (string | null)[] = ['2 Speakers', 'Headphones', 'Surround Sound', '4 Speaker', '5.1 Surround', '7.1 Surround', null]
const TheSpeakerTypesCount = TheSpeakerTypes.length

// Field Parse table for Audio Settings
const audioSettingsFieldParseTable: readonly FieldParse<AudioSettings>[] = [
  ['AudioRoot', INI.parseAsciiString, null, 'm_audioRoot'],
  ['SoundsFolder', INI.parseAsciiString, null, 'm_soundsFolder'],
  ['MusicFolder', INI.parseAsciiString, null, 'm_musicFolder'],
  ['StreamingFolder', INI.parseAsciiString, null, 'm_streamingFolder'],
  ['SoundsExtension', INI.parseAsciiString, null, 'm_soundsExtension'],
  ['UseDigital', INI.parseBool, null, 'm_useDigital'],
  ['UseMidi', INI.parseBool, null, 'm_useMidi'],
  ['OutputRate', INI.parseInt, null, 'm_outputRate'],
  ['OutputBits', INI.parseInt, null, 'm_outputBits'],
  ['OutputChannels', INI.parseInt, null, 'm_outputChannels'],
  ['SampleCount2D', INI.parseInt, null, 'm_sampleCount2D'],
  ['SampleCount3D', INI.parseInt, null, 'm_sampleCount3D'],
  ['StreamCount', INI.parseInt, null, 'm_streamCount'],
  ['Preferred3DHW1', INI.parseAsciiString, null, 'm_preferred3DProvider.0'],
  ['Preferred3DHW2', INI.parseAsciiString, null, 'm_preferred3DProvider.1'],
  ['Preferred3DHW3', INI.parseAsciiString, null, 'm_preferred3DProvider.2'],
  ['Preferred3DHW4', INI.parseAsciiString, null, 'm_preferred3DProvider.3'],
  ['Preferred3DSW', INI.parseAsciiString, null, 'm_preferred3DProvider.4'],
  ['Default2DSpeakerType', parseSpeakerType, null, 'm_defaultSpeakerType2D'],
  ['Default3DSpeakerType', parseSpeakerType, null, 'm_defaultSpeakerType3D'],
  ['MinSampleVolume', INI.parsePercentToReal, null, 'm_minVolume'],
  ['GlobalMinRange', INI.parseInt, null, 'm_globalMinRange'],
  ['GlobalMaxRange', INI.parseInt, null, 'm_globalMaxRange'],
  ['TimeBetweenDrawableSounds', INI.parseDurationUnsignedInt, null, 'm_drawableAmbientFrames'],
  ['TimeToFadeAudio', INI.parseDurationUnsignedInt, null, 'm_fadeAudioFrames'],
  ['AudioFootprintInBytes', INI.parseUnsignedInt, null, 'm_maxCacheSize'],
  ['Relative2DVolume', INI.parsePercentToReal, null, 'm_relative2DVolume'],
  ['DefaultSoundVolume', INI.parsePercentToReal, null, 'm_defaultSoundVolume'],
  ['Default3DSoundVolume', INI.parsePercentToReal, null, 'm_default3DSoundVolume'],
  ['DefaultSpeechVolume', INI.parsePercentToReal, null, 'm_defaultSpeechVolume'],
  ['DefaultMusicVolume', INI.parsePercentToReal, null, 'm_defaultMusicVolume'],
  ['MicrophoneDesiredHeightAboveTerrain', INI.parseReal, null, 'm_microphoneDesiredHeightAboveTerrain'],
  ['MicrophoneMaxPercentageBetweenGroundAndCamera', INI.parsePercentToReal, null, 'm_microphoneMaxPercentageBetweenGroundAndCamera'],
  ['ZoomMinDistance', INI.parseReal, null, 'm_zoomMinDistance'],
  ['ZoomMaxDistance', INI.parseReal, null, 'm_zoomMaxDistance'],
  ['ZoomSoundVolumePercentageAmount', INI.parsePercentToReal, null, 'm_zoomSoundVolumePercentageAmount'],
  [null, null, null, 0],
]

// For update()
const groundPos = new Coord3D()
const microphonePos = new Coord3D()
const rot = new Matrix3D()
const forward = new Vector3()
const lookTo = new Coord3D()
const groundToCameraVector = new Coord3D()
const vector = new Coord3D()

/** The device independent functions. The abstract ones are those of the device. */
export abstract class AudioManager extends SubsystemInterface {
  m_audioSettings: AudioSettings | null = new AudioSettings()
  m_miscAudio: MiscAudio | null = new MiscAudio()
  m_music: MusicManager | null = null
  m_sound: SoundManager | null = null
  m_listenerPosition = new Coord3D()
  m_listenerOrientation = new Coord3D(0, 1, 0)
  m_audioRequests: AudioRequest[] = []
  m_musicTracks: string[] = []
  m_allAudioEventInfo: Map<string, AudioEventInfo | null> = new Map()
  theAudioHandlePool: number = AHSV_FirstHandle
  m_adjustedVolumes: [first: string, second: number][] = []
  m_musicVolume = 0
  m_soundVolume = 0
  m_sound3DVolume = 0
  m_speechVolume = 0
  m_scriptMusicVolume = 0
  m_scriptSoundVolume = 0
  m_scriptSound3DVolume = 0
  m_scriptSpeechVolume = 0
  m_systemMusicVolume = 0
  m_systemSoundVolume = 0
  m_systemSound3DVolume = 0
  m_systemSpeechVolume = 0
  m_zoomVolume = 0
  m_silentAudioEvent: AudioEventRTS | null = new AudioEventRTS()
  m_savedValues: number[] | null = null
  m_speechOn = true
  m_soundOn = true
  m_sound3DOn = true
  m_musicOn = true
  m_volumeHasChanged = false
  m_hardwareAccel = false
  m_surroundSpeakers = false
  m_musicPlayingFromCD = false
  m_disallowSpeech = false

  override destroy(): void {
    // cleanup all of the loaded AudioEventInfos
    for (const eventInfo of this.m_allAudioEventInfo.values()) eventInfo?.destroy()
    this.m_allAudioEventInfo.clear()

    this.m_silentAudioEvent?.destroy()
    this.m_silentAudioEvent = null

    this.m_music?.destroy()
    this.m_music = null

    this.m_sound?.destroy()
    this.m_sound = null

    this.m_miscAudio = null
    this.m_audioSettings = null
    this.m_savedValues = null
    super.destroy()
  }

  override init(): void {
    const ini = new INI()
    ini.load('Data\\INI\\AudioSettings.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    ini.load('Data\\INI\\Default\\Music.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\Music.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    ini.load('Data\\INI\\Default\\SoundEffects.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\SoundEffects.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    ini.load('Data\\INI\\Default\\Speech.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\Speech.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    ini.load('Data\\INI\\Default\\Voice.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\Voice.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // do the miscellaneous sound files last so that we find the audioeventrts associated with the events.
    ini.load('Data\\INI\\MiscAudio.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // determine if one of the music tracks exists. If they don't exist, then attempt to load them from the CD.
    if (!this.isMusicAlreadyLoaded()) {
      this.m_musicPlayingFromCD = true
      while (true) {
        G.TheFileSystem!.loadMusicFilesFromCD()
        if (this.isMusicAlreadyLoaded()) break
        // We loop infinitely on the splash screen if we don't allow breaking out of this loop.
        if (
          OSDisplayWarningBox(
            'GUI:InsertCDPrompt', 'GUI:InsertCDMessage', OSDisplayButtonType.OSDBT_OK | OSDisplayButtonType.OSDBT_CANCEL,
            OSDisplayOtherFlags.OSDOF_SYSTEMMODAL | OSDisplayOtherFlags.OSDOF_EXCLAMATIONICON,
          ) === OSDisplayButtonType.OSDBT_CANCEL
        ) break
      }
    }

    this.m_music = new MusicManager()
    this.m_sound = new SoundManager()

    // Set our system volumes from the user's preferred settings, not the defaults.
    this.m_systemMusicVolume = this.getAudioSettings() ? this.getAudioSettings()!.m_preferredMusicVolume : fround(0.55)
    this.m_systemSoundVolume = this.getAudioSettings() ? this.getAudioSettings()!.m_preferredSoundVolume : 0.75
    this.m_systemSound3DVolume = this.getAudioSettings() ? this.getAudioSettings()!.m_preferred3DSoundVolume : 0.75
    this.m_systemSpeechVolume = this.getAudioSettings() ? this.getAudioSettings()!.m_preferredSpeechVolume : fround(0.55)

    this.m_scriptMusicVolume = 1
    this.m_scriptSoundVolume = 1
    this.m_scriptSound3DVolume = 1
    this.m_scriptSpeechVolume = 1

    this.m_musicVolume = this.m_systemMusicVolume
    this.m_soundVolume = this.m_systemSoundVolume
    this.m_sound3DVolume = this.m_systemSound3DVolume
    this.m_speechVolume = this.m_systemSpeechVolume
  }

  override postProcessLoad(): void {}

  override reset(): void {
    // clear out any adjusted volumes we might have set.
    this.m_adjustedVolumes.length = 0

    // adjust the scripted volumes
    this.m_scriptMusicVolume = 1
    this.m_scriptSoundVolume = 1
    this.m_scriptSound3DVolume = 1
    this.m_scriptSpeechVolume = 1

    // restore the final values
    this.m_musicVolume = this.m_systemMusicVolume
    this.m_soundVolume = this.m_systemSoundVolume
    this.m_sound3DVolume = this.m_systemSound3DVolume
    this.m_speechVolume = this.m_systemSpeechVolume

    this.m_disallowSpeech = false
  }

  override update(): void {
    G.TheTacticalView!.getPosition(groundPos)
    const angle = G.TheTacticalView!.getAngle()
    rot.set(Matrix3D.Identity)
    rot.Rotate_Z(angle)
    forward.Set(0, 1, 0)
    rot.mulVector3(forward)

    const desiredHeight = G.TheAudio!.getAudioSettings()!.m_microphoneDesiredHeightAboveTerrain
    const maxPercentage = G.TheAudio!.getAudioSettings()!.m_microphoneMaxPercentageBetweenGroundAndCamera

    lookTo.set_Real_Real_Real(forward.X, forward.Y, forward.Z)

    // Kris: At this point, the microphone is calculated to be at the ground position where the camera is looking at.
    // Instead we want to move the microphone towards the camera. Hopefully, it'll be a desired altitude, but if it
    // gets too close to the camera (or even past it), that would be undesirable. Therefore, we have a backup method
    // of making sure we only go a certain percentage towards the camera or the desired height, whichever occurs first.
    const cameraPos = G.TheTacticalView!.get3DCameraPosition()
    groundToCameraVector.set(cameraPos)
    groundToCameraVector.sub(groundPos)
    let bestScaleFactor: number

    if (cameraPos.z <= desiredHeight || groundToCameraVector.z <= 0) {
      // Use the percentage calculation!
      bestScaleFactor = maxPercentage
    } else {
      // Calculate the stopping position of the groundToCameraVector when we force z to be m_microphoneDesiredHeightAboveTerrain
      const zScale = fround(desiredHeight / groundToCameraVector.z)

      // Use the smallest of the two scale calculations
      bestScaleFactor = maxPercentage < zScale ? maxPercentage : zScale
    }

    // Now apply the best scalar to the ground-to-camera vector.
    groundToCameraVector.scale(bestScaleFactor)

    // Set the microphone to be the ground position adjusted for terrain plus the vector we just calculated.
    groundPos.z = G.TheTerrainLogic!.getGroundHeight(groundPos.x, groundPos.y)
    microphonePos.set(groundPos)
    microphonePos.add(groundToCameraVector)

    // Viola! A properly placed microphone.
    this.setListenerPosition(microphonePos, lookTo)

    // Now determine if we would like to boost the volume based on the camera being close to the microphone!
    const maxBoostScalar = G.TheAudio!.getAudioSettings()!.m_zoomSoundVolumePercentageAmount
    const minDist = G.TheAudio!.getAudioSettings()!.m_zoomMinDistance
    const maxDist = G.TheAudio!.getAudioSettings()!.m_zoomMaxDistance

    // We can't boost a sound above 100%, instead reduce the normal sound level.
    this.m_zoomVolume = fround(1 - maxBoostScalar)

    // Are we even using a boost?
    if (maxBoostScalar > 0) {
      // How far away is the camera from the microphone?
      vector.set(cameraPos)
      vector.sub(microphonePos)
      const dist = vector.length()

      if (dist < minDist) {
        // Max volume!
        this.m_zoomVolume = 1
      } else if (dist < maxDist) {
        // Determine what the boost amount will be.
        const scalar = fround(fround(dist - minDist) / fround(maxDist - minDist))
        this.m_zoomVolume = fround(1 - fround(scalar * maxBoostScalar))
      }
    }

    this.set3DVolumeAdjustment(this.m_zoomVolume)
  }

  abstract stopAudio(which: AudioAffect): void
  abstract pauseAudio(which: AudioAffect): void
  abstract resumeAudio(which: AudioAffect): void
  abstract pauseAmbient(shouldPause: boolean): void

  loseFocus(): void {
    // In this case, make all the audio go silent.
    this.m_savedValues = [this.m_systemMusicVolume, this.m_systemSoundVolume, this.m_systemSound3DVolume, this.m_systemSpeechVolume]

    // Now, set them all to 0.
    this.setVolume(0, (AudioAffect_All | AudioAffect_SystemSetting) as AudioAffect)
  }

  regainFocus(): void {
    if (!this.m_savedValues) return

    // We got focus back. Restore the previous audio values.
    this.setVolume(this.m_savedValues[0]!, (AudioAffect_Music | AudioAffect_SystemSetting) as AudioAffect)
    this.setVolume(this.m_savedValues[1]!, (AudioAffect_Sound | AudioAffect_SystemSetting) as AudioAffect)
    this.setVolume(this.m_savedValues[2]!, (AudioAffect_Sound3D | AudioAffect_SystemSetting) as AudioAffect)
    this.setVolume(this.m_savedValues[3]!, (AudioAffect_Speech | AudioAffect_SystemSetting) as AudioAffect)

    // Now, blow away the old volumes.
    this.m_savedValues = null
  }

  addAudioEvent(eventToAdd: AudioEventRTS | null): number {
    const event = eventToAdd!
    if (event.getEventName() === '' || event.getEventName() === 'NoSound') return AHSV_NoSound

    if (!event.getAudioEventInfo()) {
      this.getInfoForAudioEvent(event)
      if (!event.getAudioEventInfo()) return AHSV_Error
    }

    switch (event.getAudioEventInfo()!.m_soundType) {
      case AT_Music:
        if (!this.isOn(AudioAffect_Music)) return AHSV_NoSound
        break
      case AT_SoundEffect:
        if (!this.isOn(AudioAffect_Sound) || !this.isOn(AudioAffect_Sound3D)) return AHSV_NoSound
        break
      case AT_Streaming:
        if (!this.isOn(AudioAffect_Speech)) return AHSV_NoSound
        break
    }

    // if we're currently playing uninterruptable speech, then disallow the addition of this sample
    if (this.getDisallowSpeech() && event.getAudioEventInfo()!.m_soundType === AT_Streaming) return AHSV_NoSound

    const audioEvent = event.clone()
    audioEvent.setPlayingHandle(this.allocateNewHandle())
    // A logical event draws from the logic's random numbers in these two, also when it is not for this player.
    audioEvent.generateFilename() // which file are we actually going to play?
    event.setPlayingAudioIndex(audioEvent.getPlayingAudioIndex())
    audioEvent.generatePlayInfo() // generate pitch shift and volume shift now as well

    for (const it of this.m_adjustedVolumes) {
      if (it[0] === audioEvent.getEventName()) {
        audioEvent.setVolume(it[1])
        break
      }
    }

    if (!audioEvent.getUninterruptable()) {
      if (!this.shouldPlayLocally(audioEvent)) {
        this.releaseAudioEventRTS(audioEvent)
        return AHSV_NotForLocal
      }
    }

    // cull muted audio
    if (audioEvent.getVolume() < G.TheAudio!.getAudioSettings()!.m_minVolume) {
      this.releaseAudioEventRTS(audioEvent)
      return AHSV_Muted
    }

    const type = event.getAudioEventInfo()!.m_soundType
    if (type === AT_Music) {
      this.m_music!.addAudioEvent(audioEvent)
    } else if (!this.m_sound!.addAudioEvent(audioEvent)) {
      // Electronic Arts' code reads the handle of the event that the SoundManager has just deleted. The reference repairs that.
      return AHSV_NoSound
    }
    return audioEvent.getPlayingHandle()
  }

  removeAudioEvent(audioEvent: number): void {
    if (audioEvent === AHSV_StopTheMusic || audioEvent === AHSV_StopTheMusicFade) {
      this.m_music!.removeAudioEvent(audioEvent)
      return
    }

    if (audioEvent < AHSV_FirstHandle) return

    const req = this.allocateAudioRequest(false)
    req.m_handleToInteractOn = audioEvent
    req.m_request = RequestType.AR_Stop
    this.appendAudioRequest(req)
  }

  abstract killAudioEventImmediately(audioEvent: number): void

  /** The C++ has it twice, for a const event and for one that is not. */
  isValidAudioEvent(eventToCheck: AudioEventRTS | null): boolean {
    if (eventToCheck!.getEventName() === '') return false

    this.getInfoForAudioEvent(eventToCheck)

    return eventToCheck!.getAudioEventInfo() !== null
  }

  addTrackName(trackName: string): void { this.m_musicTracks.push(trackName) }

  nextTrackName(currentTrack: string): string {
    // Without the current track this gives the first one.
    const it = this.m_musicTracks.indexOf(currentTrack)
    return this.m_musicTracks[it + 1] ?? this.m_musicTracks[0] ?? ''
  }

  prevTrackName(currentTrack: string): string {
    const it = this.m_musicTracks.lastIndexOf(currentTrack)
    return this.m_musicTracks[it - 1] ?? this.m_musicTracks.at(-1) ?? ''
  }

  abstract nextMusicTrack(): void
  abstract prevMusicTrack(): void
  abstract isMusicPlaying(): boolean
  abstract hasMusicTrackCompleted(trackName: string, numberOfTimes: number): boolean
  abstract getMusicTrackName(): string

  setAudioEventEnabled(eventToAffect: string, enable: boolean): void { this.setAudioEventVolumeOverride(eventToAffect, enable ? -1 : 0) }

  setAudioEventVolumeOverride(eventToAffect: string, newVolume: number): void {
    if (eventToAffect === '') {
      this.m_adjustedVolumes.length = 0
      return
    }

    // Find any playing audio events and adjust their volume accordingly.
    if (newVolume !== -1) this.adjustVolumeOfPlayingAudio(eventToAffect, newVolume)

    for (let i = 0; i < this.m_adjustedVolumes.length; ++i) {
      const it = this.m_adjustedVolumes[i]!
      if (it[0] === eventToAffect) {
        if (newVolume === -1) this.m_adjustedVolumes.splice(i, 1)
        else it[1] = newVolume
        return
      }
    }

    if (newVolume !== -1) this.m_adjustedVolumes.unshift([eventToAffect, newVolume])
  }

  removeAudioEvent_AsciiString(eventToRemove: string): void { this.removePlayingAudio(eventToRemove) }
  removeDisabledEvents(): void { this.removeAllDisabledAudio() }

  getInfoForAudioEvent(eventToFindAndFill: AudioEventRTS | null): void {
    if (!eventToFindAndFill) return

    // already done
    if (eventToFindAndFill.getAudioEventInfo()) return

    eventToFindAndFill.setAudioEventInfo(this.findAudioEventInfo(eventToFindAndFill.getEventName()))
  }

  isCurrentlyPlaying(handle: number): boolean { return true }

  abstract openDevice(): void
  abstract closeDevice(): void
  abstract getDevice(): unknown
  abstract notifyOfAudioCompletion(audioCompleted: number, flags: number): void
  abstract getProviderCount(): number
  abstract getProviderName(providerNum: number): string
  abstract getProviderIndex(providerName: string): number
  abstract selectProvider(providerNdx: number): void
  abstract unselectProvider(): void
  abstract getSelectedProvider(): number
  abstract setSpeakerType(speakerType: number): void
  abstract getSpeakerType(): number

  translateSpeakerTypeToUnsignedInt(speakerType: string): number {
    for (let i = 0; TheSpeakerTypes[i]; ++i) if (TheSpeakerTypes[i] === speakerType) return i
    return 0
  }

  translateUnsignedIntToSpeakerType(speakerType: number): string {
    if (speakerType >>> 0 >= TheSpeakerTypesCount) return TheSpeakerTypes[0]!
    // The count has the NULL at the end in it, which makes an empty string.
    return TheSpeakerTypes[speakerType] ?? ''
  }

  abstract getNum2DSamples(): number
  abstract getNum3DSamples(): number
  abstract getNumStreams(): number
  abstract doesViolateLimit(event: AudioEventRTS | null): boolean
  abstract isPlayingLowerPriority(event: AudioEventRTS | null): boolean
  abstract isPlayingAlready(event: AudioEventRTS | null): boolean
  abstract isObjectPlayingVoice(objID: number): boolean
  abstract adjustVolumeOfPlayingAudio(eventName: string, newVolume: number): void
  abstract removePlayingAudio(eventName: string): void
  abstract removeAllDisabledAudio(): void

  isOn(whichToGet: AudioAffect): boolean {
    if (whichToGet & AudioAffect_Music) return this.m_musicOn
    else if (whichToGet & AudioAffect_Sound) return this.m_soundOn
    else if (whichToGet & AudioAffect_Sound3D) return this.m_sound3DOn

    // Speech
    return this.m_speechOn
  }

  setOn(turnOn: boolean, whichToAffect: AudioAffect): void {
    if (whichToAffect & AudioAffect_Music) this.m_musicOn = turnOn
    if (whichToAffect & AudioAffect_Sound) this.m_soundOn = turnOn
    if (whichToAffect & AudioAffect_Sound3D) this.m_sound3DOn = turnOn
    if (whichToAffect & AudioAffect_Speech) this.m_speechOn = turnOn
  }

  setVolume(volume: number, whichToAffect: AudioAffect): void {
    if (whichToAffect & AudioAffect_Music) {
      if (whichToAffect & AudioAffect_SystemSetting) this.m_systemMusicVolume = volume
      else this.m_scriptMusicVolume = volume

      this.m_musicVolume = fround(this.m_scriptMusicVolume * this.m_systemMusicVolume)
    }

    if (whichToAffect & AudioAffect_Sound) {
      if (whichToAffect & AudioAffect_SystemSetting) this.m_systemSoundVolume = volume
      else this.m_scriptSoundVolume = volume

      this.m_soundVolume = fround(this.m_scriptSoundVolume * this.m_systemSoundVolume)
    }

    if (whichToAffect & AudioAffect_Sound3D) {
      if (whichToAffect & AudioAffect_SystemSetting) this.m_systemSound3DVolume = volume
      else this.m_scriptSound3DVolume = volume

      this.m_sound3DVolume = fround(this.m_scriptSound3DVolume * this.m_systemSound3DVolume)
    }

    if (whichToAffect & AudioAffect_Speech) {
      if (whichToAffect & AudioAffect_SystemSetting) this.m_systemSpeechVolume = volume
      else this.m_scriptSpeechVolume = volume

      this.m_speechVolume = fround(this.m_scriptSpeechVolume * this.m_systemSpeechVolume)
    }

    this.m_volumeHasChanged = true
  }

  getVolume(whichToGet: AudioAffect): number {
    if (whichToGet & AudioAffect_Music) return this.m_musicVolume
    else if (whichToGet & AudioAffect_Sound) return this.m_soundVolume
    else if (whichToGet & AudioAffect_Sound3D) return this.m_sound3DVolume

    // Speech
    return this.m_speechVolume
  }

  /** To get a more 3-D feeling from the universe, we adjust the volume of the 3-D samples based on zoom. */
  set3DVolumeAdjustment(volumeAdjustment: number): void {
    this.m_sound3DVolume = fround(fround(volumeAdjustment * this.m_scriptSound3DVolume) * this.m_systemSound3DVolume)

    // clamp
    if (this.m_sound3DVolume < 0) this.m_sound3DVolume = 0
    if (this.m_sound3DVolume > 1) this.m_sound3DVolume = 1

    if (!this.has3DSensitiveStreamsPlaying()) this.m_volumeHasChanged = true
  }

  abstract has3DSensitiveStreamsPlaying(): boolean
  abstract getHandleForBink(): unknown
  abstract releaseHandleForBink(): void
  abstract friend_forcePlayAudioEventRTS(eventToPlay: AudioEventRTS | null): void

  setListenerPosition(newListenerPos: Coord3D | null, newListenerOrientation: Coord3D | null): void {
    this.m_listenerPosition.set(newListenerPos!)
    this.m_listenerOrientation.set(newListenerOrientation!)
  }

  getListenerPosition(): Coord3D { return this.m_listenerPosition }

  allocateAudioRequest(useAudioEvent: boolean): AudioRequest {
    const audioReq = new AudioRequest()
    audioReq.m_usePendingEvent = useAudioEvent
    audioReq.m_requiresCheckForSample = false
    return audioReq
  }

  releaseAudioRequest(requestToRelease: AudioRequest | null): void { requestToRelease?.destroy() }
  appendAudioRequest(m_request: AudioRequest | null): void { this.m_audioRequests.push(m_request!) }
  processRequestList(): void {}

  newAudioEventInfo(newEventName: string): AudioEventInfo {
    let eventInfo = this.findAudioEventInfo(newEventName)
    if (eventInfo) return eventInfo

    eventInfo = new AudioEventInfo()
    this.m_allAudioEventInfo.set(newEventName, eventInfo)
    return eventInfo
  }

  /** Add an AudioEventInfo structure allocated elsewhere to the audio event list */
  addAudioEventInfo(newEventInfo: AudioEventInfo | null): void {
    const newEvent = newEventInfo!
    // Warning: Don't try to copy the structure. It may be a derived class
    const eventInfo = this.findAudioEventInfo(newEvent.m_audioName)
    if (eventInfo) eventInfo.set(newEvent)
    else this.m_allAudioEventInfo.set(newEvent.m_audioName, newEvent)
  }

  findAudioEventInfo(eventName: string): AudioEventInfo | null { return this.m_allAudioEventInfo.get(eventName) ?? null }

  getAudioSettings(): AudioSettings | null { return this.m_audioSettings }
  getMiscAudio(): MiscAudio | null { return this.m_miscAudio }
  releaseAudioEventRTS(eventToRelease: AudioEventRTS | null): void { eventToRelease?.destroy() }
  friend_getAudioSettings(): AudioSettings | null { return this.m_audioSettings }
  friend_getMiscAudio(): MiscAudio | null { return this.m_miscAudio }
  getFieldParseTable(): readonly FieldParse<AudioSettings>[] { return audioSettingsFieldParseTable }
  getValidSilentAudioEvent(): AudioEventRTS | null { return this.m_silentAudioEvent }
  setHardwareAccelerated(accel: boolean): void { this.m_hardwareAccel = accel }
  getHardwareAccelerated(): boolean { return this.m_hardwareAccel }
  setSpeakerSurround(surround: boolean): void { this.m_surroundSpeakers = surround }
  getSpeakerSurround(): boolean { return this.m_surroundSpeakers }

  refreshCachedVariables(): void {
    this.m_hardwareAccel = this.isCurrentProviderHardwareAccelerated()
    this.m_surroundSpeakers = this.isCurrentSpeakerTypeSurroundSound()
  }

  abstract setPreferredProvider(providerNdx: string): void
  abstract setPreferredSpeaker(speakerType: string): void

  getAudioLengthMS(event: AudioEventRTS | null): number {
    if (!event!.getAudioEventInfo()) {
      this.getInfoForAudioEvent(event)
      if (!event!.getAudioEventInfo()) return 0
    }

    const tmpEvent = event!.clone()

    tmpEvent.generateFilename()
    tmpEvent.generatePlayInfo()
    return fround(
      fround(this.getFileLengthMS(tmpEvent.getAttackFilename()) + this.getFileLengthMS(tmpEvent.getFilename())) + this.getFileLengthMS(tmpEvent.getDecayFilename()),
    )
  }

  abstract getFileLengthMS(strToLoad: string): number
  abstract closeAnySamplesUsingFile(fileToClose: unknown): void

  /** Electronic Arts' code only looks for the track that comes last in its hash map. The reference repairs that: one that is there is enough. */
  isMusicAlreadyLoaded(): boolean {
    for (const aet of this.m_allAudioEventInfo.values()) {
      if (aet && aet.m_soundType === AT_Music) {
        const aud = new AudioEventRTS()
        aud.setAudioEventInfo(aet)
        aud.generateFilename()
        if (G.TheFileSystem!.doesFileExist(aud.getFilename())) return true
      }
    }
    return false
  }

  isMusicPlayingFromCD(): boolean { return this.m_musicPlayingFromCD }
  getDisallowSpeech(): boolean { return this.m_disallowSpeech }
  setDisallowSpeech(disallowSpeech: boolean): void { this.m_disallowSpeech = disallowSpeech }

  findAllAudioEventsOfType(audioType: AudioType, allEvents: (AudioEventInfo | null)[]): void {
    for (const aud of this.m_allAudioEventInfo.values()) if (aud!.m_soundType === audioType) allEvents.push(aud)
  }

  getAllAudioEvents(): Map<string, AudioEventInfo | null> { return this.m_allAudioEventInfo }
  getZoomVolume(): number { return this.m_zoomVolume }

  isCurrentProviderHardwareAccelerated(): boolean {
    for (let i = 0; i < MAX_HW_PROVIDERS; ++i) {
      if (this.getProviderName(this.getSelectedProvider()) === G.TheAudio!.getAudioSettings()!.m_preferred3DProvider[i]) return true
    }
    return false
  }

  isCurrentSpeakerTypeSurroundSound(): boolean { return this.getSpeakerType() === G.TheAudio!.getAudioSettings()!.m_defaultSpeakerType3D }

  shouldPlayLocally(audioEvent: AudioEventRTS | null): boolean {
    let localPlayer = G.ThePlayerList!.getLocalPlayer()
    if (!localPlayer!.isPlayerActive()) {
      // We are dead, thus are observing. Get the player we are observing. It's
      // possible that we're not looking at any player, therefore it can be NULL.
      localPlayer = G.TheControlBar!.getObserverLookAtPlayer()
    }

    const ei = audioEvent!.getAudioEventInfo()!

    // Music should always play locally.
    if (ei.m_soundType === AT_Music) return true

    if (!(ei.m_type & (ST_PLAYER | ST_ALLIES | ST_ENEMIES | ST_EVERYONE))) return true

    if (ei.m_type & ST_EVERYONE) return true

    const owningPlayer = G.ThePlayerList!.getNthPlayer(audioEvent!.getPlayerIndex())

    if (ei.m_type & ST_PLAYER && ei.m_type & ST_UI && owningPlayer === null) return true

    if (owningPlayer === null) return false

    if (!localPlayer) return false

    const localTeam = localPlayer.getDefaultTeam()
    if (localTeam === null) return false

    if (ei.m_type & ST_PLAYER) return owningPlayer === localPlayer

    if (ei.m_type & ST_ALLIES) {
      // We have to also check that the owning player isn't the local player, because PLAYER
      // wasn't specified, or we wouldn't have gotten here.
      return owningPlayer !== localPlayer && owningPlayer.getRelationship(localTeam) === Relationship.ALLIES
    }

    if (ei.m_type & ST_ENEMIES) return owningPlayer.getRelationship(localTeam) === Relationship.ENEMIES

    return false
  }

  abstract setDeviceListenerPosition(): void

  allocateNewHandle(): number {
    const handle = this.theAudioHandlePool
    this.theAudioHandlePool = (handle + 1) >>> 0
    return handle
  }

  /** Remove all AudioEventInfo's with the m_isLevelSpecific flag */
  removeLevelSpecificAudioEventInfos(): void {
    for (const [name, eventInfo] of this.m_allAudioEventInfo) {
      if (eventInfo!.isLevelSpecific()) {
        eventInfo!.destroy()
        this.m_allAudioEventInfo.delete(name)
      }
    }
  }

  /** Remove all pending audio requests */
  removeAllAudioRequests(): void {
    for (const it of this.m_audioRequests) this.releaseAudioRequest(it)
    this.m_audioRequests.length = 0
  }
}

/** INI::parseAudioSettingsDefinition */
export function parseAudioSettingsDefinition(ini: INI): void {
  ini.initFromINI(G.TheAudio!.friend_getAudioSettings(), G.TheAudio!.getFieldParseTable())

  // time to override the volume settings, default 3-D provider, and speaker setup with the
  // ones stored from the prefs
  const prefs = new OptionPreferences()

  G.TheAudio!.setPreferredProvider(prefs.getPreferred3DProvider())
  G.TheAudio!.setPreferredSpeaker(prefs.getSpeakerType())

  // The C++ limits a copy of m_relative2DVolume to -1 .. 1 here and does not use it.

  G.TheAudio!.friend_getAudioSettings()!.m_preferredSoundVolume = fround(prefs.getSoundVolume() / 100)
  G.TheAudio!.friend_getAudioSettings()!.m_preferred3DSoundVolume = fround(prefs.get3DSoundVolume() / 100)
  G.TheAudio!.friend_getAudioSettings()!.m_preferredSpeechVolume = fround(prefs.getSpeechVolume() / 100)
  G.TheAudio!.friend_getAudioSettings()!.m_preferredMusicVolume = fround(prefs.getMusicVolume() / 100)
}
theTypeTable.AudioSettings = parseAudioSettingsDefinition

function parseSpeakerType(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
  const str = ref('')
  INI.parseAsciiString(ini, instance, str, userData)

  store.value = G.TheAudio!.translateSpeakerTypeToUnsignedInt(str.value)
}
