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

// Translated to TypeScript and changed: GameMusic.cpp and GameMusic.h.
// Left out: the constructor and the destructor of MusicTrack and MusicManager::setVolume, which the C++ declares and does not have.

import { type AudioEventRTS, type FieldParse, INI, RequestType } from './all.ts'
import { G } from './globals.ts'

/**
 * The MusicTrack struct holds all information about a music track.
 * Place data in TrackInfo that is useful to the game code in determining what tracks to play.
 */
export class MusicTrack {
  index = 0 // Track index
  name = '' // Logical name of track
  filename = '' // Filename with extension of music track
  volume = 0 // Mixing level for this track
  ambient = false // Game info about this track(public)
  next: MusicTrack | null = null
  prev: MusicTrack | null = null

  /** The INI data fields for music tracks */
  static readonly m_musicTrackFieldParseTable: readonly FieldParse<MusicTrack>[] = [
    ['Filename', INI.parseAsciiString, null, 'filename'],
    ['Volume', INI.parsePercentToReal, null, 'volume'],
    ['Ambient', INI.parseBool, null, 'ambient'],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<MusicTrack>[] { return MusicTrack.m_musicTrackFieldParseTable }
}

export class MusicManager {
  destroy(): void {}

  playTrack(eventToUse: AudioEventRTS | null): void {
    const audioRequest = G.TheAudio!.allocateAudioRequest(true)
    audioRequest.m_pendingEvent = eventToUse
    audioRequest.m_request = RequestType.AR_Play
    G.TheAudio!.appendAudioRequest(audioRequest)
  }

  stopTrack(eventToRemove: number): void {
    const audioRequest = G.TheAudio!.allocateAudioRequest(false)
    audioRequest.m_handleToInteractOn = eventToRemove
    audioRequest.m_request = RequestType.AR_Stop
    G.TheAudio!.appendAudioRequest(audioRequest)
  }

  addAudioEvent(eventToAdd: AudioEventRTS | null): void { this.playTrack(eventToAdd) }
  removeAudioEvent(eventToRemove: number): void { this.stopTrack(eventToRemove) }
}
