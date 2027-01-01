// A sound of a pack, unpacked by the browser, which does it in the page alone (packwork.ts asks for it).

import type { Heard } from './packwork.ts'

/** As the game's own sounds are at their best */
const RATE = 44100

/** Null when this browser cannot, or the file is broken. */
export async function hearSound(sound: Uint8Array<ArrayBuffer>): Promise<Heard | null> {
  const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(sound.buffer).catch(() => null)
  if (!buffer || buffer.length === 0) return null
  const channels = Math.min(2, buffer.numberOfChannels), samples = new Int16Array(buffer.length * channels)
  for (let channel = 0; channel < channels; channel++) {
    const from = buffer.getChannelData(channel)
    for (let i = 0; i < from.length; i++) samples[i * channels + channel] = Math.max(-1, Math.min(1, from[i]!)) * 32767
  }
  return { channels, rate: buffer.sampleRate, samples }
}
