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

// Translated to TypeScript and changed: MilesAudioManager.cpp and MilesAudioManager.h.
// Left out: what only debug builds have, and the mutex of the cache, since here everything runs in one thread.

import {
  AudioAffect, AudioControl, type AudioEventInfo, AudioEventRTS, AudioHandleSpecialValues, AudioManager, AudioPriority, type AudioRequest, AudioType, Coord3D, type File,
  File_access, ICoord2D, MAX_HW_PROVIDERS, MSEC_PER_LOGICFRAME_REAL, PROVIDER_ERROR, PortionToPlay, RequestType, SoundType, ref,
} from './all.ts'
import {
  DSSPEAKER_5POINT1, DSSPEAKER_7POINT1, DSSPEAKER_CONFIG, DSSPEAKER_DIRECTOUT, DSSPEAKER_HEADPHONE, DSSPEAKER_MONO, DSSPEAKER_QUAD, DSSPEAKER_STEREO, DSSPEAKER_SURROUND,
  type IDirectSound,
} from './dsound.ts'
import { G } from './globals.ts'
import {
  AILSOUNDINFO, AIL_3D_2_SPEAKER, AIL_3D_4_SPEAKER, AIL_3D_51_SPEAKER, AIL_3D_71_SPEAKER, AIL_3D_HEADPHONE, AIL_3D_SURROUND, type AIL_file_close_callback, type AIL_file_open_callback,
  type AIL_file_read_callback, type AIL_file_seek_callback, DP_FILTER, type H3DPOBJECT, type H3DSAMPLE, type HAUDIO, type HDIGDRIVER, HPROENUM_FIRST, type HPROVIDER, type HSAMPLE, type HSTREAM, MSS32,
  WAVE_FORMAT_IMA_ADPCM, WAVE_FORMAT_PCM,
} from './mss.ts'

const fround = Math.fround
const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const { AHSV_StopTheMusic, AHSV_StopTheMusicFade } = AudioHandleSpecialValues
const { AudioAffect_All, AudioAffect_Music, AudioAffect_Sound, AudioAffect_Sound3D, AudioAffect_Speech } = AudioAffect
const { AT_Music, AT_SoundEffect, AT_Streaming } = AudioType
const { PP_Attack, PP_Sound, PP_Decay, PP_Done } = PortionToPlay

const INFINITE_LOOP_COUNT = 1000000
const MAXPROVIDERS = 64
/** An UnsignedInt */
const NO_PROVIDER = PROVIDER_ERROR >>> 0

export const PlayingAudioType = { PAT_Sample: 0, PAT_3DSample: 1, PAT_Stream: 2, PAT_INVALID: 3 } as const
export type PlayingAudioType = (typeof PlayingAudioType)[keyof typeof PlayingAudioType]
const { PAT_Sample, PAT_3DSample, PAT_Stream, PAT_INVALID } = PlayingAudioType

export const PlayingStatus = { PS_Playing: 0, PS_Stopped: 1, PS_Paused: 2 } as const
export type PlayingStatus = (typeof PlayingStatus)[keyof typeof PlayingStatus]
const { PS_Playing, PS_Stopped } = PlayingStatus

export class PlayingAudio {
  m_sample: HSAMPLE = 0
  m_3DSample: H3DSAMPLE = 0
  m_stream: HSTREAM = 0

  m_type: PlayingAudioType = PAT_INVALID
  m_status: PlayingStatus = PS_Playing
  m_audioEventRTS: AudioEventRTS | null = null
  /** The file that was opened to play this */
  m_file: Uint8Array | null = null
  m_requestStop = false
  m_cleanupAudioEventRTS = true
  m_framesFaded = 0
}

export class ProviderInfo {
  name = ''
  id: HPROVIDER = 0
  m_isValid = false
}

export class OpenAudioFile {
  m_soundInfo = new AILSOUNDINFO()
  m_file: Uint8Array | null = null
  m_openCount = 0
  m_fileSize = 0

  /** if the file was compressed, then we need to free it with a miles function. */
  m_compressed = false

  /** Note: OpenAudioFile does not own this m_eventInfo, and should not delete it. */
  m_eventInfo: AudioEventInfo | null = null
}

// Callback functions useful for Miles

function setSampleCompleted(sampleCompleted: HSAMPLE): void { G.TheAudio!.notifyOfAudioCompletion(sampleCompleted, PAT_Sample) }
function set3DSampleCompleted(sample3DCompleted: H3DSAMPLE): void { G.TheAudio!.notifyOfAudioCompletion(sample3DCompleted, PAT_3DSample) }
function setStreamCompleted(streamCompleted: HSTREAM): void { G.TheAudio!.notifyOfAudioCompletion(streamCompleted, PAT_Stream) }

const streamingFileOpen: AIL_file_open_callback = (fileName, file_handle) => {
  file_handle.value = G.TheFileSystem!.openFile(fileName, File_access.READ | File_access.STREAMING)
  return file_handle.value !== null ? 1 : 0
}
const streamingFileClose: AIL_file_close_callback = (fileHandle: File) => fileHandle.close()
const streamingFileSeek: AIL_file_seek_callback = (fileHandle: File, offset, type) => fileHandle.seek(offset, type as Parameters<File['seek']>[1])
const streamingFileRead: AIL_file_read_callback = (file_handle: File, buffer, bytes) => file_handle.read(buffer, bytes)

const pan = ref(0)
const distance = new Coord3D()
const dummy = new ICoord2D()

export class MilesAudioManager extends AudioManager {
  private readonly mss = MSS32.dll!

  m_provider3D: ProviderInfo[] = []
  m_providerCount = 0
  m_selectedProvider = NO_PROVIDER
  m_lastProvider = NO_PROVIDER
  m_selectedSpeakerType = 0
  m_pref3DProvider = ''
  m_prefSpeaker = ''

  m_digitalHandle: HDIGDRIVER = 0
  m_listener: H3DPOBJECT = 0
  m_delayFilter: HPROVIDER = 0

  /** This is a list of all handles that are forcibly played. They always play as UI sounds. */
  m_audioForcePlayed: HAUDIO[] = []

  // Available handles for play. Note that there aren't handles open in advance for
  // streaming things, only 2-D and 3-D sounds.
  m_availableSamples: HSAMPLE[] = []
  m_available3DSamples: H3DSAMPLE[] = []

  // Currently Playing stuff. Useful if we have to preempt it.
  // This should rarely if ever happen, as we mirror this in Sounds, and attempt to
  // keep preemption from taking place here.
  m_playingSounds: PlayingAudio[] = []
  m_playing3DSounds: PlayingAudio[] = []
  m_playingStreams: PlayingAudio[] = []

  /** Currently fading stuff. At this point, we just want to let it finish fading */
  m_fadingAudio: PlayingAudio[] = []

  /** Stuff that is done playing (either because it has finished or because it was killed). Nobody puts anything in. */
  m_stoppedAudio: PlayingAudio[] = []

  m_audioCache: AudioFileCache | null = new AudioFileCache()
  m_binkHandle: PlayingAudio | null = null
  m_num2DSamples = 0
  m_num3DSamples = 0
  m_numStreams = 0

  override destroy(): void {
    this.releaseHandleForBink()
    this.closeDevice()
    this.m_audioCache!.destroy()
    this.m_audioCache = null

    G.TheAudio = null
    super.destroy()
  }

  override init(): void {
    super.init()

    // We should now know how many samples we want to load
    this.openDevice()
    this.m_audioCache!.setMaxSize(this.getAudioSettings()!.m_maxCacheSize)

    // Now, set the file callbacks to load the streams from Biggie files
    this.mss.AIL_set_file_callbacks(streamingFileOpen, streamingFileClose, streamingFileSeek, streamingFileRead)
  }

  override postProcessLoad(): void { super.postProcessLoad() }

  override reset(): void {
    super.reset()
    this.stopAllAudioImmediately()
    this.removeAllAudioRequests()
    // This must come after stopAllAudioImmediately() and removeAllAudioRequests(), to ensure that
    // sounds pointing to the temporary AudioEventInfo handles are deleted before their info is deleted
    this.removeLevelSpecificAudioEventInfos()
  }

  override update(): void {
    super.update()
    this.setDeviceListenerPosition()
    this.processRequestList()
    this.processPlayingList()
    this.processFadingList()
    this.processStoppedList()
  }

  /** Is this stream one that `which` means? */
  private isStreamAffected(playing: PlayingAudio, which: AudioAffect): boolean {
    return BitTest(which, playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music ? AudioAffect_Music : AudioAffect_Speech)
  }

  override stopAudio(which: AudioAffect): void {
    // All we really need to do is:
    // 1) Remove the EOS callback.
    // 2) Stop the sample, (so that when we later unload it, bad stuff doesn't happen)
    // 3) Set the status to stopped, so that when we next process the playing list, we will
    //    correctly clean up the sample.
    const { mss } = this

    if (BitTest(which, AudioAffect_Sound)) {
      for (const playing of this.m_playingSounds) {
        mss.AIL_register_EOS_callback(playing.m_sample, null)
        mss.AIL_stop_sample(playing.m_sample)
        playing.m_status = PS_Stopped
      }
    }

    if (BitTest(which, AudioAffect_Sound3D)) {
      for (const playing of this.m_playing3DSounds) {
        mss.AIL_register_3D_EOS_callback(playing.m_3DSample, null)
        mss.AIL_stop_3D_sample(playing.m_3DSample)
        playing.m_status = PS_Stopped
      }
    }

    if (BitTest(which, AudioAffect_Speech | AudioAffect_Music)) {
      for (const playing of this.m_playingStreams) {
        if (!this.isStreamAffected(playing, which)) continue
        mss.AIL_register_stream_callback(playing.m_stream, null)
        mss.AIL_pause_stream(playing.m_stream, 1)
        playing.m_status = PS_Stopped
      }
    }
  }

  override pauseAudio(which: AudioAffect): void {
    const { mss } = this
    if (BitTest(which, AudioAffect_Sound)) for (const playing of this.m_playingSounds) mss.AIL_stop_sample(playing.m_sample)

    if (BitTest(which, AudioAffect_Sound3D)) for (const playing of this.m_playing3DSounds) mss.AIL_stop_3D_sample(playing.m_3DSample)

    if (BitTest(which, AudioAffect_Speech | AudioAffect_Music)) {
      for (const playing of this.m_playingStreams) if (this.isStreamAffected(playing, which)) mss.AIL_pause_stream(playing.m_stream, 1)
    }

    // Get rid of PLAY audio requests when pausing audio.
    for (let ait = 0; ait < this.m_audioRequests.length; /* empty */) {
      const req = this.m_audioRequests[ait]!
      if (req.m_request === RequestType.AR_Play) {
        req.destroy()
        this.m_audioRequests.splice(ait, 1)
      } else {
        ait++
      }
    }
  }

  override resumeAudio(which: AudioAffect): void {
    const { mss } = this
    if (BitTest(which, AudioAffect_Sound)) for (const playing of this.m_playingSounds) mss.AIL_resume_sample(playing.m_sample)

    if (BitTest(which, AudioAffect_Sound3D)) for (const playing of this.m_playing3DSounds) mss.AIL_resume_3D_sample(playing.m_3DSample)

    if (BitTest(which, AudioAffect_Speech | AudioAffect_Music)) {
      for (const playing of this.m_playingStreams) if (this.isStreamAffected(playing, which)) mss.AIL_pause_stream(playing.m_stream, 0)
    }
  }

  override pauseAmbient(_shouldPause: boolean): void {}

  /** Release this channel immediately because we are going to play another sound in its place. Says whether the sound was there. */
  private releaseHandleToKill(list: PlayingAudio[], handleToKill: number): boolean {
    for (let it = 0; it < list.length; ++it) {
      const playing = list[it]!
      if (playing.m_audioEventRTS && playing.m_audioEventRTS.getPlayingHandle() === handleToKill) {
        this.releasePlayingAudio(playing)
        list.splice(it, 1)
        return true
      }
    }
    return false
  }

  playAudioEvent(event: AudioEventRTS): void {
    const { mss } = this
    const info = event.getAudioEventInfo()
    if (!info) return

    const handleToKill = event.getHandleToKill()

    const fileToPlay = event.getFilename()
    let audio: PlayingAudio | null = this.allocatePlayingAudio()
    switch (info.m_soundType) {
      case AT_Music:
      case AT_Streaming: {
        if (info.m_soundType === AT_Streaming && event.getUninterruptable()) this.stopAllSpeech()

        let curVolume = info.m_soundType === AT_Music ? this.m_musicVolume : this.m_speechVolume
        curVolume = fround(curVolume * event.getVolume())

        const foundSoundToReplace = handleToKill !== 0 && this.releaseHandleToKill(this.m_playingStreams, handleToKill)

        const stream = !handleToKill || foundSoundToReplace ? mss.AIL_open_stream(this.m_digitalHandle, fileToPlay, 0) : 0

        // Put this on here, so that the audio event RTS will be cleaned up regardless.
        audio.m_audioEventRTS = event
        audio.m_stream = stream
        audio.m_type = PAT_Stream

        if (stream) {
          if (info.m_soundType === AT_Streaming && event.getUninterruptable()) this.setDisallowSpeech(true)
          mss.AIL_set_stream_volume_pan(stream, curVolume, 0.5)
          this.playStream(event, stream)
          this.m_playingStreams.push(audio)
          audio = null
        }
        break
      }

      case AT_SoundEffect: {
        if (event.isPositionalAudio()) {
          // Sounds that are non-global are positional 3-D sounds. Deal with them accordingly
          const foundSoundToReplace = handleToKill !== 0 && this.releaseHandleToKill(this.m_playing3DSounds, handleToKill)

          let sample3D: H3DSAMPLE = 0
          if (!handleToKill || foundSoundToReplace) {
            sample3D = this.getFirst3DSample(event)
            if (!sample3D) {
              // If we don't have an available sample, kill the lowest priority assuming we have one that is lower
              // than the sound we are trying to add. One possibility for strangeness is when an interrupt sound
              // that wants to kill a handle to replace it, it's possible that another request already killed it,
              // in which case we need to attempt to find another sound to kill.
              if (this.killLowestPrioritySoundImmediately(event)) sample3D = this.getFirst3DSample(event)
            }
          }
          // Push it onto the list of playing things
          audio.m_audioEventRTS = event
          audio.m_3DSample = sample3D
          audio.m_file = null
          audio.m_type = PAT_3DSample
          this.m_playing3DSounds.push(audio)

          if (sample3D) {
            audio.m_file = this.playSample3D(event, sample3D)
            this.m_sound!.notifyOf3DSampleStart()
          }

          if (!audio.m_file) this.m_playing3DSounds.pop()
          else audio = null
        } else {
          // UI sounds are always 2-D. All other sounds should be Positional
          // Unit acknowledgement, etc, falls into the UI category of sound.
          const foundSoundToReplace = handleToKill !== 0 && this.releaseHandleToKill(this.m_playingSounds, handleToKill)

          let sample: HSAMPLE = 0
          if (!handleToKill || foundSoundToReplace) {
            sample = this.getFirst2DSample(event)
            // As above
            if (!sample) if (this.killLowestPrioritySoundImmediately(event)) sample = this.getFirst2DSample(event)
          }

          // Push it onto the list of playing things
          audio.m_audioEventRTS = event
          audio.m_sample = sample
          audio.m_file = null
          audio.m_type = PAT_Sample
          this.m_playingSounds.push(audio)

          if (sample) {
            audio.m_file = this.playSample(event, sample)
            this.m_sound!.notifyOf2DSampleStart()
          }

          if (!audio.m_file) this.m_playingSounds.pop()
          else audio = null
        }
        break
      }
    }

    // If we were able to successfully play audio, then we set it to null above. (And it will be freed
    // later. However, if audio is non-null at this point, then it must be freed.
    if (audio) this.releasePlayingAudio(audio)
  }

  stopAudioEvent(handle: number): void {
    if (handle === AHSV_StopTheMusic || handle === AHSV_StopTheMusicFade) {
      // for music, just find the currently playing music stream and kill it.
      for (let it = 0; it < this.m_playingStreams.length; ++it) {
        const audio = this.m_playingStreams[it]!
        if (audio.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music) {
          if (handle === AHSV_StopTheMusicFade) this.m_fadingAudio.push(audio)
          else this.releasePlayingAudio(audio)
          this.m_playingStreams.splice(it, 1)
          break
        }
      }
    }

    for (const audio of this.m_playingStreams) {
      if (audio.m_audioEventRTS!.getPlayingHandle() === handle) {
        // found it
        audio.m_requestStop = true
        this.notifyOfAudioCompletion(audio.m_stream, PAT_Stream)
        break
      }
    }

    for (const audio of this.m_playingSounds) {
      if (audio.m_audioEventRTS!.getPlayingHandle() === handle) {
        audio.m_requestStop = true
        break
      }
    }

    for (const audio of this.m_playing3DSounds) {
      if (audio.m_audioEventRTS!.getPlayingHandle() === handle) {
        audio.m_requestStop = true
        break
      }
    }
  }

  override killAudioEventImmediately(audioEvent: number): void {
    // First look for it in the request list. Electronic Arts' code compares the handle with the address of the event, which share a place in the request, and never finds it.
    // The reference repairs that.
    for (let ait = 0; ait < this.m_audioRequests.length; ait++) {
      const req = this.m_audioRequests[ait]!
      if (req.m_request === RequestType.AR_Play && req.m_usePendingEvent && req.m_pendingEvent!.getPlayingHandle() === audioEvent) {
        req.destroy()
        this.m_audioRequests.splice(ait, 1)
        return
      }
    }

    // Look for matching 3D sound to kill
    if (this.releaseHandleToKill(this.m_playing3DSounds, audioEvent)) return

    // Look for matching 2D sound to kill
    if (this.releaseHandleToKill(this.m_playingSounds, audioEvent)) return

    // Look for matching steaming sound to kill
    this.releaseHandleToKill(this.m_playingStreams, audioEvent)
  }

  pauseAudioEvent(_handle: number): void {
    // pause audio
  }

  loadFileForRead(eventToLoadFrom: AudioEventRTS): Uint8Array | null { return this.m_audioCache!.openFile(eventToLoadFrom) }
  closeFile(fileRead: Uint8Array | null): void { this.m_audioCache!.closeFile(fileRead) }

  allocatePlayingAudio(): PlayingAudio {
    const aud = new PlayingAudio()
    aud.m_status = PS_Playing
    return aud
  }

  releaseMilesHandles(release: PlayingAudio): void {
    const { mss } = this
    switch (release.m_type) {
      case PAT_Sample:
        if (release.m_sample) {
          mss.AIL_register_EOS_callback(release.m_sample, null)
          mss.AIL_stop_sample(release.m_sample)
          this.m_availableSamples.push(release.m_sample)
        }
        break
      case PAT_3DSample:
        if (release.m_3DSample) {
          mss.AIL_register_3D_EOS_callback(release.m_3DSample, null)
          mss.AIL_stop_3D_sample(release.m_3DSample)
          this.m_available3DSamples.push(release.m_3DSample)
        }
        break
      case PAT_Stream:
        if (release.m_stream) {
          mss.AIL_register_stream_callback(release.m_stream, null)
          mss.AIL_close_stream(release.m_stream)
        }
        break
    }
    release.m_type = PAT_INVALID
  }

  releasePlayingAudio(release: PlayingAudio): void {
    if (release.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_SoundEffect) {
      if (release.m_type === PAT_Sample) {
        if (release.m_sample) this.m_sound!.notifyOf2DSampleCompletion()
      } else {
        if (release.m_3DSample) this.m_sound!.notifyOf3DSampleCompletion()
      }
    }
    this.releaseMilesHandles(release) // forces stop of this audio
    this.closeFile(release.m_file)
    if (release.m_cleanupAudioEventRTS) this.releaseAudioEventRTS(release.m_audioEventRTS)
  }

  private releaseAll(list: PlayingAudio[]): void {
    for (const playing of list) this.releasePlayingAudio(playing)
    list.length = 0
  }

  stopAllAudioImmediately(): void {
    this.releaseAll(this.m_playingSounds)
    this.releaseAll(this.m_playing3DSounds)
    this.releaseAll(this.m_playingStreams)
    this.releaseAll(this.m_fadingAudio)

    for (const hit of this.m_audioForcePlayed) if (hit) this.mss.AIL_quick_unload(hit)
    this.m_audioForcePlayed.length = 0
  }

  freeAllMilesHandles(): void {
    // First, we need to ensure that we don't have any sample handles open. To that end, we must stop
    // all of our currently playing audio.
    this.stopAllAudioImmediately()

    // Walks through the available 2-D and 3-D handles and releases them
    for (const sample of this.m_availableSamples) this.mss.AIL_release_sample_handle(sample)
    this.m_availableSamples.length = 0
    this.m_num2DSamples = 0

    for (const sample3D of this.m_available3DSamples) this.mss.AIL_release_3D_sample_handle(sample3D)
    this.m_available3DSamples.length = 0
    this.m_num3DSamples = 0

    this.m_numStreams = 0
  }

  getFirst2DSample(_event: AudioEventRTS): HSAMPLE { return this.m_availableSamples.shift() ?? 0 }
  getFirst3DSample(_event: AudioEventRTS): H3DSAMPLE { return this.m_available3DSamples.shift() ?? 0 }

  adjustPlayingVolume(audio: PlayingAudio): void {
    const { mss } = this
    const event = audio.m_audioEventRTS!
    const desiredVolume = fround(event.getVolume() * event.getVolumeShift())
    if (audio.m_type === PAT_Sample) {
      mss.AIL_sample_volume_pan(audio.m_sample, null, pan)
      mss.AIL_set_sample_volume_pan(audio.m_sample, fround(this.m_soundVolume * desiredVolume), pan.value)
    } else if (audio.m_type === PAT_3DSample) {
      mss.AIL_set_3D_sample_volume(audio.m_3DSample, fround(this.m_sound3DVolume * desiredVolume))
    } else if (audio.m_type === PAT_Stream) {
      mss.AIL_stream_volume_pan(audio.m_stream, null, pan)
      if (event.getAudioEventInfo()!.m_soundType === AT_Music) {
        mss.AIL_set_stream_volume_pan(audio.m_stream, fround(this.m_musicVolume * desiredVolume), pan.value)
      } else {
        mss.AIL_set_stream_volume_pan(audio.m_stream, fround(this.m_speechVolume * desiredVolume), pan.value)
      }
    }
  }

  stopAllSpeech(): void {
    for (let it = 0; it < this.m_playingStreams.length; /* empty */) {
      const playing = this.m_playingStreams[it]!
      if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Streaming) {
        this.releasePlayingAudio(playing)
        this.m_playingStreams.splice(it, 1)
      } else {
        ++it
      }
    }
  }

  initFilters(sample: HSAMPLE, event: AudioEventRTS): void {
    const { mss } = this
    // set the sample volume
    const volume = fround(fround(event.getVolume() * event.getVolumeShift()) * this.m_soundVolume)
    mss.AIL_set_sample_volume_pan(sample, volume, 0.5)

    // pitch shift. AIL_set_sample_file, which comes after this, sets the rate of the file again.
    const pitchShift = event.getPitchShift()
    if (pitchShift !== 0) mss.AIL_set_sample_playback_rate(sample, Math.trunc(fround(mss.AIL_sample_playback_rate(sample) * pitchShift)))

    // set up delay filter, if applicable
    if (event.getDelay() > 0) {
      mss.AIL_set_sample_processor(sample, DP_FILTER, this.m_delayFilter)
      mss.AIL_set_filter_sample_preference(sample, 'Mono Delay Time', event.getDelay())
      mss.AIL_set_filter_sample_preference(sample, 'Mono Delay', 0)
      mss.AIL_set_filter_sample_preference(sample, 'Mono Delay Mix', 0)
    }
  }

  initFilters3D(sample: H3DSAMPLE, event: AudioEventRTS, pos: Coord3D): void {
    const { mss } = this
    // set the sample volume
    const volume = fround(fround(event.getVolume() * event.getVolumeShift()) * this.m_sound3DVolume)
    mss.AIL_set_3D_sample_volume(sample, volume)

    // pitch shift
    const pitchShift = event.getPitchShift()
    if (pitchShift !== 0) mss.AIL_set_3D_sample_playback_rate(sample, Math.trunc(fround(mss.AIL_3D_sample_playback_rate(sample) * pitchShift)))

    // Low pass filter
    const { m_lowPassFreq } = event.getAudioEventInfo()!
    if (m_lowPassFreq > 0 && !this.isOnScreen(pos)) mss.AIL_set_3D_sample_occlusion(sample, fround(1 - m_lowPassFreq))
  }

  /** Of the music that plays, the C++ takes the last. */
  private playingTrackName(): string {
    let trackName = ''
    for (const playing of this.m_playingStreams) {
      if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music) trackName = playing.m_audioEventRTS!.getEventName()
    }
    return trackName
  }

  override nextMusicTrack(): void {
    const trackName = this.playingTrackName()

    // Stop currently playing music
    G.TheAudio!.removeAudioEvent(AHSV_StopTheMusic)

    const newTrack = new AudioEventRTS(this.nextTrackName(trackName))
    G.TheAudio!.addAudioEvent(newTrack)
  }

  override prevMusicTrack(): void {
    const trackName = this.playingTrackName()

    // Stop currently playing music
    G.TheAudio!.removeAudioEvent(AHSV_StopTheMusic)

    const newTrack = new AudioEventRTS(this.prevTrackName(trackName))
    G.TheAudio!.addAudioEvent(newTrack)
  }

  override isMusicPlaying(): boolean {
    for (const playing of this.m_playingStreams) if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music) return true
    return false
  }

  override hasMusicTrackCompleted(trackName: string, numberOfTimes: number): boolean {
    for (const playing of this.m_playingStreams) {
      if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music) {
        if (playing.m_audioEventRTS!.getEventName() === trackName) {
          if (INFINITE_LOOP_COUNT - this.mss.AIL_stream_loop_count(playing.m_stream) >= numberOfTimes) return true
        }
      }
    }
    return false
  }

  override getMusicTrackName(): string {
    // First check the requests. If there's one there, then report that as the currently playing track.
    for (const req of this.m_audioRequests) {
      if (req.m_request !== RequestType.AR_Play) continue
      if (!req.m_usePendingEvent) continue
      if (req.m_pendingEvent!.getAudioEventInfo()!.m_soundType === AT_Music) return req.m_pendingEvent!.getEventName()
    }

    for (const playing of this.m_playingStreams) {
      if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType === AT_Music) return playing.m_audioEventRTS!.getEventName()
    }
    return ''
  }

  override openDevice(): void {
    if (!G.TheWritableGlobalData!.m_audioOn) return

    const { mss } = this
    mss.AIL_set_redist_directory('MSS\\')

    mss.AIL_startup()

    // AIL_quick_startup should be replaced later with a call to actually pick which device to use, etc
    const audioSettings = this.getAudioSettings()!
    this.m_selectedSpeakerType = G.TheAudio!.translateSpeakerTypeToUnsignedInt(this.m_prefSpeaker)

    const retval = mss.AIL_quick_startup(
      audioSettings.m_useDigital, audioSettings.m_useMidi, audioSettings.m_outputRate, audioSettings.m_outputBits, audioSettings.m_outputChannels,
    )

    // Quick handles tells us where to store the various devices. For now, we're only interested in the digital handle.
    const digitalHandle = ref(this.m_digitalHandle)
    mss.AIL_quick_handles(digitalHandle, null, null)
    this.m_digitalHandle = digitalHandle.value

    if (retval) {
      this.buildProviderList()
    } else {
      // if we couldn't initialize any devices, turn sound off (fail silently)
      this.setOn(false, AudioAffect_All)
    }

    this.selectProvider(G.TheAudio!.getProviderIndex(this.m_pref3DProvider))

    // Now that we're all done, update the cached variables so that everything is in sync.
    G.TheAudio!.refreshCachedVariables()

    if (!this.isValidProvider()) return

    this.initDelayFilter()
  }

  override closeDevice(): void {
    this.freeAllMilesHandles()
    this.unselectProvider()
    this.mss.AIL_shutdown()
  }

  override getDevice(): unknown { return this.m_digitalHandle }

  override isCurrentlyPlaying(handle: number): boolean {
    for (const playing of this.m_playingSounds) if (playing.m_audioEventRTS!.getPlayingHandle() === handle) return true
    for (const playing of this.m_playing3DSounds) if (playing.m_audioEventRTS!.getPlayingHandle() === handle) return true
    for (const playing of this.m_playingStreams) if (playing.m_audioEventRTS!.getPlayingHandle() === handle) return true

    // if something is requested, it is also considered playing
    for (const req of this.m_audioRequests) if (req.m_usePendingEvent && req.m_pendingEvent!.getPlayingHandle() === handle) return true

    return false
  }

  override notifyOfAudioCompletion(audioCompleted: number, flags: number): void {
    const playing = this.findPlayingAudioFrom(audioCompleted, flags)
    if (!playing) return

    const event = playing.m_audioEventRTS!
    if (this.getDisallowSpeech() && event.getAudioEventInfo()!.m_soundType === AT_Streaming) this.setDisallowSpeech(false)

    if (event.getAudioEventInfo()!.m_control & AudioControl.AC_LOOP) {
      if (event.getNextPlayPortion() === PP_Attack) event.setNextPlayPortion(PP_Sound)
      if (event.getNextPlayPortion() === PP_Sound) {
        // First, decrease the loop count.
        event.decreaseLoopCount()

        // Now, try to start the next loop
        if (this.startNextLoop(playing)) return
      }
    }

    event.advanceNextPlayPortion()
    if (event.getNextPlayPortion() !== PP_Done) {
      if (playing.m_type === PAT_Sample) {
        this.closeFile(playing.m_file) // close it so as not to leak it.
        playing.m_file = this.playSample(event, playing.m_sample)

        // If we don't have a file now, then we should drop to the stopped status so that
        // We correctly close this handle.
        if (playing.m_file) return
      } else if (playing.m_type === PAT_3DSample) {
        this.closeFile(playing.m_file) // close it so as not to leak it.
        playing.m_file = this.playSample3D(event, playing.m_3DSample)

        // As above
        if (playing.m_file) return
      }
    }

    if (playing.m_type === PAT_Stream) {
      if (event.getAudioEventInfo()!.m_soundType === AT_Music) {
        this.playStream(event, playing.m_stream)
        return
      }
    }

    playing.m_status = PS_Stopped // it will be cleaned up on the next frame update
  }

  findPlayingAudioFrom(audioCompleted: number, flags: number): PlayingAudio | null {
    if (flags === PAT_Sample) for (const playing of this.m_playingSounds) if (playing.m_sample === audioCompleted) return playing
    if (flags === PAT_3DSample) for (const playing of this.m_playing3DSounds) if (playing.m_3DSample === audioCompleted) return playing
    if (flags === PAT_Stream) for (const playing of this.m_playingStreams) if (playing.m_stream === audioCompleted) return playing
    return null
  }

  override getProviderCount(): number { return this.m_providerCount }

  override getProviderName(providerNum: number): string {
    if (this.isOn(AudioAffect_Sound3D) && providerNum < this.m_providerCount) return this.m_provider3D[providerNum]!.name
    return ''
  }

  override getProviderIndex(providerName: string): number {
    for (let i = 0; i < this.m_providerCount; ++i) if (providerName === this.m_provider3D[i]!.name) return i
    return NO_PROVIDER
  }

  override selectProvider(providerNdx: number): void {
    if (!this.isOn(AudioAffect_Sound3D)) return

    if (providerNdx === this.m_selectedProvider) return

    if (this.isValidProvider()) {
      this.freeAllMilesHandles()
      this.unselectProvider()
    }

    const lpDirectSoundInfo = ref<IDirectSound | null>(null)
    this.mss.AIL_get_DirectSound_info(0, lpDirectSoundInfo, null)
    let useDolby = false
    if (lpDirectSoundInfo.value) {
      const speakerConfig = ref(0)
      lpDirectSoundInfo.value.GetSpeakerConfig(speakerConfig)
      switch (DSSPEAKER_CONFIG(speakerConfig.value)) {
        case DSSPEAKER_DIRECTOUT:
          this.m_selectedSpeakerType = AIL_3D_2_SPEAKER
          break
        case DSSPEAKER_MONO:
          this.m_selectedSpeakerType = AIL_3D_2_SPEAKER
          break
        case DSSPEAKER_STEREO:
          this.m_selectedSpeakerType = AIL_3D_2_SPEAKER
          break
        case DSSPEAKER_HEADPHONE:
          this.m_selectedSpeakerType = AIL_3D_HEADPHONE
          useDolby = true
          break
        case DSSPEAKER_QUAD:
          this.m_selectedSpeakerType = AIL_3D_4_SPEAKER
          useDolby = true
          break
        case DSSPEAKER_SURROUND:
          this.m_selectedSpeakerType = AIL_3D_SURROUND
          useDolby = true
          break
        case DSSPEAKER_5POINT1:
          this.m_selectedSpeakerType = AIL_3D_51_SPEAKER
          useDolby = true
          break
        case DSSPEAKER_7POINT1:
          this.m_selectedSpeakerType = AIL_3D_71_SPEAKER
          useDolby = true
          break
      }
    }

    if (useDolby) providerNdx = this.getProviderIndex('Dolby Surround')
    else providerNdx = this.getProviderIndex('Miles Fast 2D Positional Audio')
    // The reference asks first whether there is such a provider.
    let success = providerNdx < this.m_providerCount && this.mss.AIL_open_3D_provider(this.m_provider3D[providerNdx]!.id) === 0

    if (!success) {
      this.m_selectedProvider = NO_PROVIDER
      // try to select a failsafe
      providerNdx = this.getProviderIndex('Miles Fast 2D Positional Audio')
      success = providerNdx < this.m_providerCount && this.mss.AIL_open_3D_provider(this.m_provider3D[providerNdx]!.id) === 0
    }

    if (success) {
      this.m_selectedProvider = providerNdx

      this.initSamplePools()

      this.createListener()
      this.setSpeakerType(this.m_selectedSpeakerType)
      if (G.TheVideoPlayer) G.TheVideoPlayer.notifyVideoPlayerOfNewProvider(true)
    }
  }

  override unselectProvider(): void {
    if (!(this.isOn(AudioAffect_Sound3D) && this.isValidProvider())) return

    if (G.TheVideoPlayer) G.TheVideoPlayer.notifyVideoPlayerOfNewProvider(false)
    this.mss.AIL_close_3D_listener(this.m_listener)
    this.m_listener = 0

    this.mss.AIL_close_3D_provider(this.m_provider3D[this.m_selectedProvider]!.id)
    this.m_lastProvider = this.m_selectedProvider

    this.m_selectedProvider = NO_PROVIDER
  }

  override getSelectedProvider(): number { return this.m_selectedProvider }

  override setSpeakerType(speakerType: number): void {
    if (!this.isValidProvider()) return

    this.mss.AIL_set_3D_speaker_type(this.m_provider3D[this.m_selectedProvider]!.id, speakerType)
    this.m_selectedSpeakerType = speakerType
  }

  override getSpeakerType(): number { return this.isValidProvider() ? this.m_selectedSpeakerType : 0 }

  override getNum2DSamples(): number { return this.m_num2DSamples }
  override getNum3DSamples(): number { return this.m_num3DSamples }
  override getNumStreams(): number { return this.m_numStreams }

  override doesViolateLimit(event: AudioEventRTS): boolean {
    const limit = event.getAudioEventInfo()!.m_limit
    if (limit === 0) return false

    let totalCount = 0
    let totalRequestCount = 0

    // 2-D or 3-D
    for (const it of event.isPositionalAudio() ? this.m_playing3DSounds : this.m_playingSounds) {
      if (it.m_audioEventRTS!.getEventName() === event.getEventName()) {
        if (totalCount === 0) {
          // This is the oldest audio of this type playing.
          event.setHandleToKill(it.m_audioEventRTS!.getPlayingHandle())
        }
        ++totalCount
      }
    }

    // Also check the request list in case we've requested to play this sound.
    for (const req of this.m_audioRequests) {
      if (req.m_usePendingEvent) {
        if (req.m_pendingEvent!.getEventName() === event.getEventName()) {
          totalRequestCount++
          totalCount++
        }
      }
    }

    // If our event is an interrupting type, then normally we would always add it. The exception is when we have requested
    // multiple sounds in the same frame and those requests violate the limit. Because we don't have any "old" sounds to
    // remove in the case of an interrupt, we need to catch it early and prevent the sound from being added if we already
    // reached the limit
    if (event.getAudioEventInfo()!.m_control & AudioControl.AC_INTERRUPT) {
      if (totalRequestCount < limit) {
        const totalPlayingCount = totalCount - totalRequestCount
        if (totalRequestCount + totalPlayingCount < limit) {
          // We aren't exceeding the actual limit, then clear the kill handle.
          event.setHandleToKill(0)
          return false
        }

        // We are exceeding the limit - the kill handle will kill the
        // oldest playing sound to enforce the actual limit.
        return false
      }
    }

    if (totalCount < limit) {
      event.setHandleToKill(0)
      return false
    }

    return true
  }

  override isPlayingAlready(event: AudioEventRTS): boolean {
    for (const it of event.isPositionalAudio() ? this.m_playing3DSounds : this.m_playingSounds) if (it.m_audioEventRTS!.getEventName() === event.getEventName()) return true
    return false
  }

  override isObjectPlayingVoice(objID: number): boolean {
    if (objID === 0) return false

    for (const { m_audioEventRTS } of this.m_playingSounds) {
      if (m_audioEventRTS!.getObjectID() === objID && m_audioEventRTS!.getAudioEventInfo()!.m_type & SoundType.ST_VOICE) return true
    }
    for (const { m_audioEventRTS } of this.m_playing3DSounds) {
      if (m_audioEventRTS!.getObjectID() === objID && m_audioEventRTS!.getAudioEventInfo()!.m_type & SoundType.ST_VOICE) return true
    }
    return false
  }

  findLowestPrioritySound(event: AudioEventRTS): AudioEventRTS | null {
    const priority = event.getAudioEventInfo()!.m_priority
    // If the event we pass in is the lowest priority, don't bother checking because
    // there is nothing lower priority than lowest.
    if (priority === AudioPriority.AP_LOWEST) return null

    let lowestPriorityEvent: AudioEventRTS | null = null
    let lowestPriority: AudioPriority = priority

    for (const it of event.isPositionalAudio() ? this.m_playing3DSounds : this.m_playingSounds) {
      const itEvent = it.m_audioEventRTS!
      const itPriority = itEvent.getAudioEventInfo()!.m_priority
      if (itPriority < priority) {
        if (!lowestPriorityEvent || lowestPriority > itPriority) {
          lowestPriorityEvent = itEvent
          lowestPriority = itPriority
          if (lowestPriority === AudioPriority.AP_LOWEST) return lowestPriorityEvent
        }
      }
    }
    return lowestPriorityEvent
  }

  override isPlayingLowerPriority(event: AudioEventRTS): boolean {
    // We don't actually want to do anything to this CONST function. Remember, we're
    // just checking to see if there is a lower priority sound.
    const priority = event.getAudioEventInfo()!.m_priority
    if (priority === AudioPriority.AP_LOWEST) return false

    for (const it of event.isPositionalAudio() ? this.m_playing3DSounds : this.m_playingSounds) if (it.m_audioEventRTS!.getAudioEventInfo()!.m_priority < priority) return true
    return false
  }

  killLowestPrioritySoundImmediately(event: AudioEventRTS): boolean {
    // Actually, we want to kill the LOWEST PRIORITY SOUND, not the first "lower" priority
    // sound we find, because it could easily be
    const lowestPriorityEvent = this.findLowestPrioritySound(event)
    if (!lowestPriorityEvent) return false

    // The C++ takes a 2-D sound out of the list of the 3-D sounds, which a std::list does not mind.
    const list = event.isPositionalAudio() ? this.m_playing3DSounds : this.m_playingSounds
    for (let it = 0; it < list.length; ++it) {
      const playing = list[it]!
      if (playing.m_audioEventRTS === lowestPriorityEvent) {
        // Release this sound channel immediately because we are going to play another sound in its place.
        this.releasePlayingAudio(playing)
        list.splice(it, 1)
        return true
      }
    }
    return false
  }

  /** The volume that the player has chosen is not in the new one until it changes, as in the C++. */
  override adjustVolumeOfPlayingAudio(eventName: string, newVolume: number): void {
    const { mss } = this
    for (const playing of this.m_playingSounds) {
      const event = playing.m_audioEventRTS!
      if (event.getEventName() === eventName) {
        // Adjust it
        event.setVolume(newVolume)
        const desiredVolume = fround(event.getVolume() * event.getVolumeShift())
        mss.AIL_sample_volume_pan(playing.m_sample, null, pan)
        mss.AIL_set_sample_volume_pan(playing.m_sample, desiredVolume, pan.value)
      }
    }

    for (const playing of this.m_playing3DSounds) {
      const event = playing.m_audioEventRTS!
      if (event.getEventName() === eventName) {
        // Adjust it
        event.setVolume(newVolume)
        const desiredVolume = fround(event.getVolume() * event.getVolumeShift())
        mss.AIL_set_3D_sample_volume(playing.m_3DSample, desiredVolume)
      }
    }

    for (const playing of this.m_playingStreams) {
      const event = playing.m_audioEventRTS!
      if (event.getEventName() === eventName) {
        // Adjust it
        event.setVolume(newVolume)
        const desiredVolume = fround(event.getVolume() * event.getVolumeShift())
        mss.AIL_stream_volume_pan(playing.m_stream, null, pan)
        mss.AIL_set_stream_volume_pan(playing.m_stream, desiredVolume, pan.value)
      }
    }
  }

  private releaseNamed(list: PlayingAudio[], eventName: string): void {
    for (let it = 0; it < list.length; /* empty */) {
      const playing = list[it]!
      if (playing.m_audioEventRTS!.getEventName() === eventName) {
        this.releasePlayingAudio(playing)
        list.splice(it, 1)
      } else {
        it++
      }
    }
  }

  override removePlayingAudio(eventName: string): void {
    this.releaseNamed(this.m_playingSounds, eventName)
    this.releaseNamed(this.m_playing3DSounds, eventName)
    this.releaseNamed(this.m_playingStreams, eventName)
  }

  private releaseDisabled(list: PlayingAudio[]): void {
    for (let it = 0; it < list.length; /* empty */) {
      const playing = list[it]!
      if (playing.m_audioEventRTS!.getVolume() === 0) {
        this.releasePlayingAudio(playing)
        list.splice(it, 1)
      } else {
        it++
      }
    }
  }

  override removeAllDisabledAudio(): void {
    this.releaseDisabled(this.m_playingSounds)
    this.releaseDisabled(this.m_playing3DSounds)
    this.releaseDisabled(this.m_playingStreams)
  }

  override processRequestList(): void {
    // What is asked for meanwhile comes at the end of the list and has its turn too.
    for (let it = 0; it < this.m_audioRequests.length; /* empty */) {
      const req = this.m_audioRequests[it]!

      if (!this.shouldProcessRequestThisFrame(req)) {
        this.adjustRequest(req)
        ++it
        continue
      }

      if (!req.m_requiresCheckForSample || this.checkForSample(req)) this.processRequest(req)
      req.destroy()
      this.m_audioRequests.splice(it, 1)
    }
  }

  processPlayingList(): void {
    // There are two types of processing we have to do here.
    // 1. Move the item to the stopped list if it has become stopped.
    // 2. Update the position of the audio if it is positional
    const { mss } = this

    for (let it = 0; it < this.m_playingSounds.length; /* empty */) {
      const playing = this.m_playingSounds[it]!

      if (playing.m_status === PS_Stopped) {
        this.releasePlayingAudio(playing)
        this.m_playingSounds.splice(it, 1)
      } else {
        if (this.m_volumeHasChanged) this.adjustPlayingVolume(playing)
        ++it
      }
    }

    for (let it = 0; it < this.m_playing3DSounds.length; /* empty */) {
      const playing = this.m_playing3DSounds[it]!

      if (playing.m_status === PS_Stopped) {
        this.releasePlayingAudio(playing)
        this.m_playing3DSounds.splice(it, 1)
      } else {
        if (this.m_volumeHasChanged) this.adjustPlayingVolume(playing)

        const event = playing.m_audioEventRTS!
        const pos = this.getCurrentPositionFromEvent(event)
        if (pos) {
          if (event.isDead()) {
            this.stopAudioEvent(event.getPlayingHandle())
            it++
            continue
          } else {
            let volForConsideration = this.getEffectiveVolume(event)
            volForConsideration = fround(volForConsideration / (this.m_sound3DVolume > 0 ? this.m_soundVolume : 1))
            const playAnyways = BitTest(event.getAudioEventInfo()!.m_type, SoundType.ST_GLOBAL) || event.getAudioEventInfo()!.m_priority === AudioPriority.AP_CRITICAL
            if (volForConsideration < this.m_audioSettings!.m_minVolume && !playAnyways) {
              // don't want to get an additional callback for this sample
              mss.AIL_register_3D_EOS_callback(playing.m_3DSample, null)
              this.releasePlayingAudio(playing)
              this.m_playing3DSounds.splice(it, 1)
              continue
            } else {
              mss.AIL_set_3D_position(playing.m_3DSample, pos.x, pos.y, pos.z)
            }
          }
        } else {
          mss.AIL_register_3D_EOS_callback(playing.m_3DSample, null)
          this.releasePlayingAudio(playing)
          this.m_playing3DSounds.splice(it, 1)
          continue
        }

        ++it
      }
    }

    for (let it = 0; it < this.m_playingStreams.length; /* empty */) {
      const playing = this.m_playingStreams[it]!

      if (playing.m_status === PS_Stopped) {
        this.releasePlayingAudio(playing)
        this.m_playingStreams.splice(it, 1)
      } else {
        if (this.m_volumeHasChanged) this.adjustPlayingVolume(playing)
        ++it
      }
    }

    if (this.m_volumeHasChanged) this.m_volumeHasChanged = false
  }

  // Patch for a rare bug (only on about 5% of in-studio machines suffer, and not all the time) .
  // The actual mechanics of this problem are still elusive as of the date of this comment. 8/21/03
  // but the cause is clear. Some cinematics do a radical change in the microphone position, which
  // calls for a radical 3DSoundVolume adjustment. If this happens while a stereo stream is *ENDING*,
  // low-level code gets caught in a tight loop. (Hangs) on some machines.
  // To prevent this condition, we just suppress the updating of 3DSoundVolume while one of these
  // is on the list. Since the music tracks play continuously, they never *END* during these cinematics.
  // so we filter them out as, *NOT SENSITIVE*... we do want to update 3DSoundVolume during music,
  // which is almost all of the time.
  override has3DSensitiveStreamsPlaying(): boolean {
    for (const playing of this.m_playingStreams) {
      if (playing.m_audioEventRTS!.getAudioEventInfo()!.m_soundType !== AT_Music) return true
      if (!playing.m_audioEventRTS!.getEventName().startsWith('Game_')) return true
    }
    return false
  }

  processFadingList(): void {
    const { mss } = this
    for (let it = 0; it < this.m_fadingAudio.length; /* empty */) {
      const playing = this.m_fadingAudio[it]!
      const { m_fadeAudioFrames } = this.getAudioSettings()!

      if (playing.m_framesFaded >= m_fadeAudioFrames) {
        playing.m_status = PS_Stopped
        playing.m_requestStop = true
        this.releasePlayingAudio(playing)
        this.m_fadingAudio.splice(it, 1)
        continue
      }

      ++playing.m_framesFaded
      let volume = this.getEffectiveVolume(playing.m_audioEventRTS!)
      volume = fround(volume * fround(1 - fround(fround(playing.m_framesFaded) / fround(m_fadeAudioFrames))))
      switch (playing.m_type) {
        case PAT_Sample:
          mss.AIL_set_sample_volume_pan(playing.m_sample, volume, 0.5)
          break
        case PAT_3DSample:
          mss.AIL_set_3D_sample_volume(playing.m_3DSample, volume)
          break
        case PAT_Stream:
          mss.AIL_set_stream_volume_pan(playing.m_stream, volume, 0.5)
          break
      }

      ++it
    }
  }

  processStoppedList(): void { this.releaseAll(this.m_stoppedAudio) }

  shouldProcessRequestThisFrame(req: AudioRequest): boolean {
    if (!req.m_usePendingEvent) return true
    return req.m_pendingEvent!.getDelay() < MSEC_PER_LOGICFRAME_REAL
  }

  adjustRequest(req: AudioRequest): void {
    if (!req.m_usePendingEvent) return

    req.m_pendingEvent!.decrementDelay(MSEC_PER_LOGICFRAME_REAL)
    req.m_requiresCheckForSample = true
  }

  checkForSample(req: AudioRequest): boolean {
    if (!req.m_usePendingEvent) return true

    // Fill in event info
    if (req.m_pendingEvent!.getAudioEventInfo() === null) this.getInfoForAudioEvent(req.m_pendingEvent)

    // The C++ asks for m_type, and not for m_soundType.
    if (req.m_pendingEvent!.getAudioEventInfo()!.m_type !== AT_SoundEffect) return true

    return this.m_sound!.canPlayNow(req.m_pendingEvent)
  }

  override setHardwareAccelerated(accel: boolean): void {
    // Extends
    const retEarly = accel === this.m_hardwareAccel
    super.setHardwareAccelerated(accel)

    if (retEarly) return

    if (this.m_hardwareAccel) {
      for (let i = 0; i < MAX_HW_PROVIDERS; ++i) {
        const providerNdx = G.TheAudio!.getProviderIndex(G.TheAudio!.getAudioSettings()!.m_preferred3DProvider[i]!)
        G.TheAudio!.selectProvider(providerNdx)
        if (this.getSelectedProvider() === providerNdx) return
      }
    }

    // set it false
    super.setHardwareAccelerated(false)
    const providerNdx = G.TheAudio!.getProviderIndex(G.TheAudio!.getAudioSettings()!.m_preferred3DProvider[MAX_HW_PROVIDERS]!)
    G.TheAudio!.selectProvider(providerNdx)
  }

  override setSpeakerSurround(surround: boolean): void {
    // Extends
    const retEarly = surround === this.m_surroundSpeakers
    super.setSpeakerSurround(surround)

    if (retEarly) return

    const settings = G.TheAudio!.getAudioSettings()!
    G.TheAudio!.setSpeakerType(this.m_surroundSpeakers ? settings.m_defaultSpeakerType3D : settings.m_defaultSpeakerType2D)
  }

  override setPreferredProvider(provider: string): void { this.m_pref3DProvider = provider }
  override setPreferredSpeaker(speakerType: string): void { this.m_prefSpeaker = speakerType }

  override getFileLengthMS(strToLoad: string): number {
    if (strToLoad === '') return 0

    // Load it as a stream to get the file info without actually opening the file.
    const stream = this.mss.AIL_open_stream(this.m_digitalHandle, strToLoad, 0)
    if (!stream) return 0

    const retVal = ref(0)
    this.mss.AIL_stream_ms_position(stream, retVal, null)

    // Now close the stream
    this.mss.AIL_close_stream(stream)

    return fround(retVal.value)
  }

  private releaseUsers(list: PlayingAudio[], file: unknown): void {
    for (let it = 0; it < list.length; /* empty */) {
      const playing = list[it]!
      if (playing.m_file === file) {
        this.releasePlayingAudio(playing)
        list.splice(it, 1)
      } else {
        ++it
      }
    }
  }

  override closeAnySamplesUsingFile(fileToClose: unknown): void {
    this.releaseUsers(this.m_playingSounds, fileToClose)
    this.releaseUsers(this.m_playing3DSounds, fileToClose)
  }

  override setDeviceListenerPosition(): void {
    if (this.m_listener) {
      const { m_listenerOrientation, m_listenerPosition } = this
      this.mss.AIL_set_3D_orientation(this.m_listener, m_listenerOrientation.x, m_listenerOrientation.y, m_listenerOrientation.z, 0, 0, -1)
      this.mss.AIL_set_3D_position(this.m_listener, m_listenerPosition.x, m_listenerPosition.y, m_listenerPosition.z)
    }
  }

  getCurrentPositionFromEvent(event: AudioEventRTS): Coord3D | null {
    if (!event.isPositionalAudio()) return null

    return event.getCurrentPosition()
  }

  /** WorldToScreen will return True if the point is onscreen and false if it is offscreen. */
  isOnScreen(pos: Coord3D): boolean { return G.TheTacticalView!.worldToScreen(pos, dummy) }

  getEffectiveVolume(event: AudioEventRTS): number {
    let volume = fround(event.getVolume() * event.getVolumeShift())
    const info = event.getAudioEventInfo()!
    if (info.m_soundType === AT_Music) {
      volume = fround(volume * this.m_musicVolume)
    } else if (info.m_soundType === AT_Streaming) {
      volume = fround(volume * this.m_speechVolume)
    } else {
      if (event.isPositionalAudio()) {
        volume = fround(volume * this.m_sound3DVolume)
        distance.set(this.m_listenerPosition)
        const pos = event.getCurrentPosition()
        if (pos) {
          distance.sub(pos)
          let objMinDistance: number
          let objMaxDistance: number

          if (info.m_type & SoundType.ST_GLOBAL) {
            objMinDistance = fround(G.TheAudio!.getAudioSettings()!.m_globalMinRange)
            objMaxDistance = fround(G.TheAudio!.getAudioSettings()!.m_globalMaxRange)
          } else {
            objMinDistance = info.m_minDistance
            objMaxDistance = info.m_maxDistance
          }

          const objDistance = distance.length()
          if (objDistance > objMinDistance) volume = fround(volume * fround(1 / fround(objDistance / objMinDistance)))
          if (objDistance >= objMaxDistance) volume = 0
        }
      } else {
        volume = fround(volume * this.m_soundVolume)
      }
    }

    return volume
  }

  startNextLoop(looping: PlayingAudio): boolean {
    const event = looping.m_audioEventRTS!
    this.closeFile(looping.m_file)
    looping.m_file = null

    if (looping.m_requestStop) return false

    if (event.hasMoreLoops()) {
      // generate a new filename, and test to see whether we can play with it now
      event.generateFilename()

      if (event.getDelay() > MSEC_PER_LOGICFRAME_REAL) {
        // fake it out so that this sound appears done, but also so that it will not
        // delete the sound on completion (which would suck)
        looping.m_cleanupAudioEventRTS = false
        looping.m_requestStop = true
        looping.m_status = PS_Stopped

        const req = this.allocateAudioRequest(true)
        req.m_pendingEvent = event
        req.m_requiresCheckForSample = true
        this.appendAudioRequest(req)
        return true
      }

      if (looping.m_type === PAT_3DSample) looping.m_file = this.playSample3D(event, looping.m_3DSample)
      else looping.m_file = this.playSample(event, looping.m_sample)

      return looping.m_file !== null
    }
    return false
  }

  playStream(event: AudioEventRTS, stream: HSTREAM): void {
    // Force it to the beginning
    if (event.getAudioEventInfo()!.m_soundType === AT_Music) this.mss.AIL_set_stream_loop_count(stream, INFINITE_LOOP_COUNT)

    this.mss.AIL_register_stream_callback(stream, setStreamCompleted)
    this.mss.AIL_start_stream(stream)
  }

  /** Returns the file handle for attachment to the PlayingAudio structure */
  playSample(event: AudioEventRTS, sample: HSAMPLE): Uint8Array | null {
    this.mss.AIL_init_sample(sample)

    // Prep any sort of filtering, etc, here
    this.mss.AIL_register_EOS_callback(sample, setSampleCompleted)
    this.initFilters(sample, event)

    // Load the file in
    const fileBuffer = this.loadFileForRead(event)
    if (fileBuffer) {
      this.mss.AIL_set_sample_file(sample, fileBuffer, 0)

      // Start playback
      this.mss.AIL_start_sample(sample)
    }

    return fileBuffer
  }

  playSample3D(event: AudioEventRTS, sample3D: H3DSAMPLE): Uint8Array | null {
    const { mss } = this
    const pos = this.getCurrentPositionFromEvent(event)
    if (!pos) return null

    // Load the file in
    const fileBuffer = this.loadFileForRead(event)
    if (fileBuffer) {
      mss.AIL_set_3D_sample_file(sample3D, fileBuffer)

      // Prep any sort of filtering, etc, here
      mss.AIL_register_3D_EOS_callback(sample3D, set3DSampleCompleted)

      // Set the position values of the sample here. Miles wants the greater distance first, but takes them the other way round too.
      const info = event.getAudioEventInfo()!
      if (info.m_type & SoundType.ST_GLOBAL) {
        mss.AIL_set_3D_sample_distances(sample3D, G.TheAudio!.getAudioSettings()!.m_globalMinRange, G.TheAudio!.getAudioSettings()!.m_globalMaxRange)
      } else {
        mss.AIL_set_3D_sample_distances(sample3D, info.m_minDistance, info.m_maxDistance)
      }

      // Set the position of the sample here
      mss.AIL_set_3D_position(sample3D, pos.x, pos.y, pos.z)
      this.initFilters3D(sample3D, event, pos)

      // Start playback
      mss.AIL_start_3D_sample(sample3D)
    }
    return fileBuffer
  }

  buildProviderList(): void {
    const next = ref(HPROENUM_FIRST)

    const name = ref('')
    const id = ref(0)
    let index = 0
    while (index < MAXPROVIDERS && this.mss.AIL_enumerate_3D_providers(next, id, name)) {
      const provider = (this.m_provider3D[index] ??= new ProviderInfo())
      provider.id = id.value
      provider.name = name.value
      ++index
    }
    this.m_providerCount = index
  }

  createListener(): void {
    if (!(this.isOn(AudioAffect_Sound3D) && this.isValidProvider())) return

    this.m_listener = this.mss.AIL_open_3D_listener(this.m_provider3D[this.m_selectedProvider]!.id)
    // initial listener position will be (0, 0, 0)
  }

  initDelayFilter(): void {
    if (this.m_delayFilter !== 0) return

    const filterName = ref('')
    const enumFLTs = ref(HPROENUM_FIRST)

    const currentProvider = ref(0)
    while (this.mss.AIL_enumerate_filters(enumFLTs, currentProvider, filterName)) {
      if (filterName.value === 'Mono Delay Filter') {
        this.m_delayFilter = currentProvider.value
        break
      }
    }
  }

  isValidProvider(): boolean { return this.m_selectedProvider < this.m_providerCount }

  initSamplePools(): void {
    if (!(this.isOn(AudioAffect_Sound3D) && this.isValidProvider())) return

    const { mss } = this
    for (let i = 0; i < this.getAudioSettings()!.m_sampleCount2D; ++i) {
      const sample = mss.AIL_allocate_sample_handle(this.m_digitalHandle)
      if (sample) {
        mss.AIL_init_sample(sample)
        mss.AIL_set_sample_user_data(sample, 0, i + 1)
        this.m_availableSamples.push(sample)
        ++this.m_num2DSamples
      }
    }

    for (let i = 0; i < this.getAudioSettings()!.m_sampleCount3D; ++i) {
      const sample = mss.AIL_allocate_3D_sample_handle(this.m_provider3D[this.m_selectedProvider]!.id)
      if (sample) {
        mss.AIL_set_3D_user_data(sample, 0, i + 1)
        this.m_available3DSamples.push(sample)
        ++this.m_num3DSamples
      }
    }

    // Streams are basically free, so we can just allocate the appropriate number
    this.m_numStreams = this.getAudioSettings()!.m_streamCount
  }

  processRequest(req: AudioRequest): void {
    switch (req.m_request) {
      case RequestType.AR_Play:
        this.playAudioEvent(req.m_pendingEvent!)
        break
      case RequestType.AR_Pause:
        this.pauseAudioEvent(req.m_handleToInteractOn)
        break
      case RequestType.AR_Stop:
        this.stopAudioEvent(req.m_handleToInteractOn)
        break
    }
  }

  override getHandleForBink(): IDirectSound | null {
    if (this.m_binkHandle === null) {
      const aud = this.allocatePlayingAudio()
      aud.m_audioEventRTS = new AudioEventRTS('BinkHandle')
      this.getInfoForAudioEvent(aud.m_audioEventRTS)
      aud.m_sample = this.getFirst2DSample(aud.m_audioEventRTS)
      aud.m_type = PAT_Sample

      if (!aud.m_sample) {
        this.releasePlayingAudio(aud)
        return null
      }

      this.m_binkHandle = aud
    }

    const lpDS = ref<IDirectSound | null>(null)
    this.mss.AIL_get_DirectSound_info(this.m_binkHandle.m_sample, lpDS, null)
    return lpDS.value
  }

  override releaseHandleForBink(): void {
    if (this.m_binkHandle) {
      this.releasePlayingAudio(this.m_binkHandle)
      this.m_binkHandle = null
    }
  }

  override friend_forcePlayAudioEventRTS(eventToPlay: AudioEventRTS): void {
    if (!eventToPlay.getAudioEventInfo()) {
      this.getInfoForAudioEvent(eventToPlay)

      if (!eventToPlay.getAudioEventInfo()) return
    }

    switch (eventToPlay.getAudioEventInfo()!.m_soundType) {
      case AT_Music:
        if (!this.isOn(AudioAffect_Music)) return
        break
      case AT_SoundEffect:
        if (!this.isOn(AudioAffect_Sound) || !this.isOn(AudioAffect_Sound3D)) return
        break
      case AT_Streaming:
        if (!this.isOn(AudioAffect_Speech)) return
        break
    }

    const event = eventToPlay.clone()

    event.generateFilename()
    event.generatePlayInfo()

    for (const it of this.m_adjustedVolumes) {
      if (it[0] === event.getEventName()) {
        event.setVolume(it[1])
        break
      }
    }

    const haud = this.mss.AIL_quick_load_and_play(event.getFilename(), 1, 0)

    // Even though the event type is not Speech, this is used only for mission briefings, so use the
    // speech slider to adjust the volume.
    // Get the volume from the event, and pass 0.5 to play the audio in the middle. (0.0 is full left, 1.0 is full right)
    this.mss.AIL_quick_set_volume(haud, fround(event.getVolume() * this.getVolume(AudioAffect_Speech)), 0.5)
    this.m_audioForcePlayed.push(haud)
  }
}

/** Keeps the sound effects of late in memory, unpacked. */
export class AudioFileCache {
  /** By name. The C++ walks a hash map, here the file that was opened first comes first. */
  m_openFiles: Map<string, OpenAudioFile> = new Map()
  m_currentlyUsedSize = 0
  m_maxSize = 0

  destroy(): void {
    // Free all the samples that are open.
    // Don't erase it from the map, cause it makes this whole process way more complicated, and
    // we're about to go away anyways.
    for (const it of this.m_openFiles.values()) this.releaseOpenAudioFile(it)
  }

  openFile(eventToOpenFrom: AudioEventRTS): Uint8Array | null {
    let strToFind = ''
    switch (eventToOpenFrom.getNextPlayPortion()) {
      case PP_Attack:
        strToFind = eventToOpenFrom.getAttackFilename()
        break
      case PP_Sound:
        strToFind = eventToOpenFrom.getFilename()
        break
      case PP_Decay:
        strToFind = eventToOpenFrom.getDecayFilename()
        break
      case PP_Done:
        return null
    }

    const it = this.m_openFiles.get(strToFind)
    if (it) {
      ++it.m_openCount
      return it.m_file
    }

    // Couldn't find the file, so actually open it.
    const file = G.TheFileSystem!.openFile(strToFind)
    if (!file) return null

    let fileSize = file.size()
    const buffer = file.readEntireAndClose()

    const openedAudioFile = new OpenAudioFile()
    openedAudioFile.m_eventInfo = eventToOpenFrom.getAudioEventInfo()

    const mss = MSS32.dll!
    const soundInfo = openedAudioFile.m_soundInfo
    mss.AIL_WAV_info(buffer, soundInfo)

    if (eventToOpenFrom.isPositionalAudio()) if (soundInfo.channels > 1) return null

    if (soundInfo.format === WAVE_FORMAT_IMA_ADPCM) {
      const decompressFileBuffer = ref<Uint8Array | null>(null)
      const newFileSize = ref(0)
      mss.AIL_decompress_ADPCM(soundInfo, decompressFileBuffer, newFileSize)
      fileSize = newFileSize.value
      openedAudioFile.m_compressed = true
      openedAudioFile.m_file = decompressFileBuffer.value
      openedAudioFile.m_openCount = 1
    } else if (soundInfo.format === WAVE_FORMAT_PCM) {
      openedAudioFile.m_compressed = false
      openedAudioFile.m_file = buffer
      openedAudioFile.m_openCount = 1
    } else {
      return null
    }

    openedAudioFile.m_fileSize = fileSize
    this.m_currentlyUsedSize += openedAudioFile.m_fileSize
    if (this.m_currentlyUsedSize > this.m_maxSize) {
      // We need to free some samples, or we're not going to be able to play this sound.
      if (!this.freeEnoughSpaceForSample(openedAudioFile)) {
        this.m_currentlyUsedSize -= openedAudioFile.m_fileSize
        this.releaseOpenAudioFile(openedAudioFile)
        return null
      }
    }

    this.m_openFiles.set(strToFind, openedAudioFile)
    return openedAudioFile.m_file
  }

  closeFile(fileToClose: Uint8Array | null): void {
    if (!fileToClose) return

    for (const it of this.m_openFiles.values()) {
      if (it.m_file === fileToClose) {
        --it.m_openCount
        return
      }
    }
  }

  setMaxSize(size: number): void { this.m_maxSize = size }
  getCurrentlyUsedSize(): number { return this.m_currentlyUsedSize }
  getMaxSize(): number { return this.m_maxSize }

  releaseOpenAudioFile(fileToRelease: OpenAudioFile): void {
    // This thing needs to be terminated IMMEDIATELY.
    if (fileToRelease.m_openCount > 0) G.TheAudio!.closeAnySamplesUsingFile(fileToRelease.m_file)

    if (fileToRelease.m_file) {
      // Files read in via AIL_decompress_ADPCM must be freed with AIL_mem_free_lock.
      if (fileToRelease.m_compressed) MSS32.dll!.AIL_mem_free_lock(fileToRelease.m_file)
      else MSS32.dll!.freeImage(fileToRelease.m_file)
      fileToRelease.m_file = null
      fileToRelease.m_eventInfo = null
    }
  }

  /** This function will return TRUE if it was able to free enough space, and FALSE otherwise. */
  freeEnoughSpaceForSample(sampleThatNeedsSpace: OpenAudioFile): boolean {
    const spaceRequired = this.m_currentlyUsedSize - this.m_maxSize
    let runningTotal = 0

    const filesToClose: string[] = []
    // First, search for any samples that have ref counts of 0. They are low-hanging fruit, and
    // should be considered immediately.
    for (const [name, it] of this.m_openFiles) {
      if (it.m_openCount === 0) {
        // This is said low-hanging fruit.
        filesToClose.push(name)

        runningTotal += it.m_fileSize

        if (runningTotal >= spaceRequired) break
      }
    }

    // If we don't have enough space yet, then search through the events who have a count of 1 or more
    // and who are lower priority than this sound.
    // Mical said that at this point, sounds shouldn't care if other sounds are interruptable or not.
    // Kill any files of lower priority necessary to clear our the buffer.
    if (runningTotal < spaceRequired) {
      for (const [name, it] of this.m_openFiles) {
        if (it.m_openCount > 0) {
          if (it.m_eventInfo!.m_priority < sampleThatNeedsSpace.m_eventInfo!.m_priority) {
            filesToClose.push(name)
            runningTotal += it.m_fileSize

            if (runningTotal >= spaceRequired) break
          }
        }
      }
    }

    // We weren't able to find enough sounds to truncate. Therefore, this sound is not going to play.
    if (runningTotal < spaceRequired) return false

    for (const name of filesToClose) {
      const itToErase = this.m_openFiles.get(name)
      if (itToErase) {
        this.releaseOpenAudioFile(itToErase)
        this.m_currentlyUsedSize -= itToErase.m_fileSize
        this.m_openFiles.delete(name)
      }
    }

    return true
  }
}
