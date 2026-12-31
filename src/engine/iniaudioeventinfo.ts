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

// Translated to TypeScript and changed: INIAudioEventInfo.cpp. What belongs to the class AudioEventInfo stands in audioeventinfo.ts.

import { AudioType, G, type INI, theTypeTable } from './all.ts'

/** INI::parseMusicTrackDefinition */
export function parseMusicTrackDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  const track = G.TheAudio!.newAudioEventInfo(name)
  if (!track) {
    return
  }

  const defaultInfo = G.TheAudio!.findAudioEventInfo('DefaultMusicTrack')
  if (defaultInfo) {
    track.set(defaultInfo)
    G.TheAudio!.addTrackName(name)
  }

  track.m_audioName = name
  track.m_soundType = AudioType.AT_Music

  // parse the ini definition
  ini.initFromINI(track, track.getFieldParse())
}
theTypeTable.MusicTrack = parseMusicTrackDefinition

/** INI::parseAudioEventDefinition */
export function parseAudioEventDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  const track = G.TheAudio!.newAudioEventInfo(name)
  if (!track) {
    return
  }

  const defaultInfo = G.TheAudio!.findAudioEventInfo('DefaultSoundEffect')
  if (defaultInfo) {
    track.set(defaultInfo)
  }

  track.m_audioName = name
  track.m_soundType = AudioType.AT_SoundEffect

  // parse the ini definition
  ini.initFromINI(track, track.getFieldParse())
}
theTypeTable.AudioEvent = parseAudioEventDefinition

/** INI::parseDialogDefinition */
export function parseDialogDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  const track = G.TheAudio!.newAudioEventInfo(name)
  if (!track) {
    return
  }

  const defaultInfo = G.TheAudio!.findAudioEventInfo('DefaultDialog')
  if (defaultInfo) {
    track.set(defaultInfo)
  }

  track.m_audioName = name
  track.m_soundType = AudioType.AT_Streaming

  // parse the ini definition
  ini.initFromINI(track, track.getFieldParse())
}
theTypeTable.DialogEvent = parseDialogDefinition
