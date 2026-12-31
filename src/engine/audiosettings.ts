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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/AudioSettings.h. Take this line away when the file is translated.

export class AudioSettings {
  m_audioRoot: string = ''
  m_soundsFolder: string = ''
  m_musicFolder: string = ''
  m_streamingFolder: string = ''
  m_soundsExtension: string = ''
  m_useDigital: boolean = false
  m_useMidi: boolean = false
  m_outputRate: number = 0
  m_outputBits: number = 0
  m_outputChannels: number = 0
  m_sampleCount2D: number = 0
  m_sampleCount3D: number = 0
  m_streamCount: number = 0
  m_globalMinRange: number = 0
  m_globalMaxRange: number = 0
  m_drawableAmbientFrames: number = 0
  m_fadeAudioFrames: number = 0
  m_maxCacheSize: number = 0
  m_minVolume: number = 0
  m_preferred3DProvider: (string)[] = Array.from({ length: 5 }, () => '')
  m_relative2DVolume: number = 0
  m_defaultSoundVolume: number = 0
  m_default3DSoundVolume: number = 0
  m_defaultSpeechVolume: number = 0
  m_defaultMusicVolume: number = 0
  m_defaultSpeakerType2D: number = 0
  m_defaultSpeakerType3D: number = 0
  m_preferredSoundVolume: number = 0
  m_preferred3DSoundVolume: number = 0
  m_preferredSpeechVolume: number = 0
  m_preferredMusicVolume: number = 0
  m_microphoneDesiredHeightAboveTerrain: number = 0
  m_microphoneMaxPercentageBetweenGroundAndCamera: number = 0
  m_zoomMinDistance: number = 0
  m_zoomMaxDistance: number = 0
  m_zoomSoundVolumePercentageAmount: number = 0
}
