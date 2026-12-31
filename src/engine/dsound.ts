// What MilesAudioManager asks DirectSound: the loudspeakers that the player has told Windows of. src/browser/miles.ts answers.

import type { Ref } from './ref.ts'

export const DSSPEAKER_DIRECTOUT = 0
export const DSSPEAKER_HEADPHONE = 1
export const DSSPEAKER_MONO = 2
export const DSSPEAKER_QUAD = 3
export const DSSPEAKER_STEREO = 4
export const DSSPEAKER_SURROUND = 5
export const DSSPEAKER_5POINT1 = 6
export const DSSPEAKER_7POINT1 = 7

export const DSSPEAKER_CONFIG = (a: number): number => a & 0xff

export interface IDirectSound {
  GetSpeakerConfig(pdwSpeakerConfig: Ref<number>): void
}
