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

// Translated to TypeScript and changed: GameSounds.cpp and GameSounds.h.

import { AudioControl, type AudioEventRTS, AudioPriority, CellShroudStatus, Coord3D, RequestType, SoundType, SubsystemInterface } from './all.ts'
import { G } from './globals.ts'

/** For canPlayNow() */
const distance = new Coord3D()

export class SoundManager extends SubsystemInterface {
  m_num2DSamples = 0
  m_num3DSamples = 0
  m_numPlaying2DSamples = 0
  m_numPlaying3DSamples = 0

  override init(): void {}
  override postProcessLoad(): void {}
  override update(): void {}

  override reset(): void {
    this.m_numPlaying2DSamples = 0
    this.m_numPlaying3DSamples = 0
  }

  loseFocus(): void {}
  regainFocus(): void {}
  setListenerPosition(position: Coord3D | null): void {}
  setViewRadius(viewRadius: number): void {}
  setCameraAudibleDistance(audibleDistance: number): void {}
  getCameraAudibleDistance(): number { return 1 }

  /** Gives false when the event is not played and is gone, as in the reference. Electronic Arts' code does not say so. */
  addAudioEvent(eventToAdd: AudioEventRTS | null): boolean {
    if (this.m_num2DSamples === 0 && this.m_num3DSamples === 0) {
      this.m_num2DSamples = G.TheAudio!.getNum2DSamples()
      this.m_num3DSamples = G.TheAudio!.getNum3DSamples()
    }

    if (this.canPlayNow(eventToAdd)) {
      const audioRequest = G.TheAudio!.allocateAudioRequest(true)
      audioRequest.m_pendingEvent = eventToAdd
      audioRequest.m_request = RequestType.AR_Play
      G.TheAudio!.appendAudioRequest(audioRequest)
      return true
    } else {
      G.TheAudio!.releaseAudioEventRTS(eventToAdd)
      return false
    }
  }

  notifyOf2DSampleStart(): void { ++this.m_numPlaying2DSamples }
  notifyOf3DSampleStart(): void { ++this.m_numPlaying3DSamples }
  notifyOf2DSampleCompletion(): void { if (this.m_numPlaying2DSamples > 0) --this.m_numPlaying2DSamples }
  notifyOf3DSampleCompletion(): void { if (this.m_numPlaying3DSamples > 0) --this.m_numPlaying3DSamples }
  getAvailableSamples(): number { return (this.m_num2DSamples - this.m_numPlaying2DSamples) | 0 }
  getAvailable3DSamples(): number { return (this.m_num3DSamples - this.m_numPlaying3DSamples) | 0 }

  /** empty string means that this sound wasn't found or some error occurred. CHECK FOR EMPTY STRING. */
  getFilenameForPlayFromAudioEvent(eventToGetFrom: AudioEventRTS | null): string { return '' }

  /** called by this class and MilesAudioManager to determine if a sound can still be played */
  canPlayNow(event: AudioEventRTS | null): boolean {
    let retVal = false
    // 1) Are we muted because we're beyond our maximum distance?
    // 2) Are we shrouded and this is a shroud sound?
    // 3) Are we violating our voice count or are we playing above the limit? (If so, stop now)
    // 4) is there an avaiable channel open?
    // 5) if not, then determine if there is anything of lower priority that we can kill
    // 6) if not, are we an interrupt-sound type?
    // if so, are there any sounds of our type playing right now that we can interrupt?
    // potentially here: Are there any sounds that are playing that are now beyond their distance?
    // if so, kill them and start our sound
    // if not, we're done. Can't play dude.

    const info = event!.getAudioEventInfo()!
    if (event!.isPositionalAudio() && !(info.m_type & SoundType.ST_GLOBAL) && info.m_priority !== AudioPriority.AP_CRITICAL) {
      distance.set(G.TheAudio!.getListenerPosition())
      const pos = event!.getCurrentPosition()
      if (pos) {
        distance.sub(pos)
        if (distance.length() >= info.m_maxDistance) return false

        const localPlayerNdx = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
        if (info.m_type & SoundType.ST_SHROUDED && G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(localPlayerNdx, pos) !== CellShroudStatus.CELLSHROUD_CLEAR) return false
      }
    }

    if (this.violatesVoice(event)) {
      retVal = this.isInterrupting(event)
      if (retVal) return true
      else return false
    }

    if (G.TheAudio!.doesViolateLimit(event)) return false
    else if (this.isInterrupting(event)) return true

    if (event!.isPositionalAudio()) {
      if (this.m_numPlaying3DSamples < this.m_num3DSamples) return true
    } else {
      // its a UI sound (and thus, 2-D)
      if (this.m_numPlaying2DSamples < this.m_num2DSamples) return true
    }

    if (G.TheAudio!.isPlayingLowerPriority(event)) return true

    if (this.isInterrupting(event)) {
      retVal = G.TheAudio!.isPlayingAlready(event)
      if (retVal) return true
      else return false
    }
    return false
  }

  violatesVoice(event: AudioEventRTS | null): boolean {
    if (event!.getAudioEventInfo()!.m_type & SoundType.ST_VOICE) return event!.getObjectID() !== 0 && G.TheAudio!.isObjectPlayingVoice(event!.getObjectID())
    return false
  }

  isInterrupting(event: AudioEventRTS | null): boolean { return (event!.getAudioEventInfo()!.m_control & AudioControl.AC_INTERRUPT) !== 0 }
}
