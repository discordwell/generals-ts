// How a sound is shared out among the loudspeakers. The laws for two of them are those of the original's own mss32.dll 6.5c, as it answers when it is asked through its published
// functions: tones played through it and measured on both sides. The others are ours. What lies above or below comes from everywhere at once, the more the steeper.

/** What there is to listen with. `surround` is two channels from which a receiver makes its loudspeakers at the back. */
export type Layout = 'stereo' | 'headphones' | 'surround' | '4' | '5.1' | '7.1'
/** The page's setting. `auto`: what the machine says it has. */
export type Speakers = Layout | 'auto'

export const CHANNELS: Record<Layout, number> = { stereo: 2, headphones: 2, surround: 2, 4: 4, 5.1: 6, 7.1: 8 }

/** What a machine cannot do falls back to what it can. One with 4 channels, or with more than 8, is mostly for making music, and at its other sockets there is nothing to be heard. */
export function layoutOf(chosen: Speakers, channels: number): Layout {
  if (chosen !== 'auto' && CHANNELS[chosen] <= Math.max(2, channels)) return chosen
  return channels === 8 ? '7.1' : channels === 6 ? '5.1' : 'stereo'
}

/** Where a sound comes from, and how loud it is as an amplitude. */
export interface Place {
  /** Without a direction: music, speech, sounds of the windows. Then x is the pan, from 0, left, to 1. */
  isFlat: boolean
  volume: number
  /** To the right, ahead and up: together of the length 1, or 0 where the listener is himself. */
  x: number
  ahead: number
  up: number
}

/** The angle of each channel, in degrees to the right of what is ahead. The one that only booms has none: receivers send the depths there by themselves. */
const ANGLES: Record<'4' | '5.1' | '7.1', readonly (number | null)[]> = {
  4: [-45, 45, -135, 135],
  5.1: [-30, 30, 0, null, -110, 110],
  7.1: [-30, 30, 0, null, -150, 150, -90, 90],
}
/** The channels in the order in which they stand around the listener, from the back on. */
const RINGS = Object.fromEntries(Object.entries(ANGLES).map(([layout, angles]) => [
  layout, angles.flatMap((angle, channel) => (angle === null ? [] : [{ channel, angle: (angle * Math.PI) / 180 }])).sort((a, b) => a.angle - b.angle),
])) as Record<keyof typeof ANGLES, { channel: number; angle: number }[]>

/** What is ahead has half the power of its samples, as with Miles: 0.5 on each of two sides. */
const POWER = 0.5
const BEHIND = 0.75

/** The amplitude for each channel. Headphones have none for a sound with a direction, since the browser computes both ears. */
export function shares(layout: Layout, { isFlat, volume, x, ahead, up }: Place): number[] {
  const out = new Array<number>(CHANNELS[layout]).fill(0)
  if (isFlat) {
    out[0] = volume * (1 - x) ** 0.3
    out[1] = volume * x ** 0.3
    return out
  }
  const level = Math.min(1, Math.hypot(x, ahead))
  const angle = Math.atan2(x, ahead)
  switch (layout) {
    case 'headphones': break
    case 'stereo': {
      const right = 0.5 + Math.asin(Math.max(-1, Math.min(1, x))) / Math.PI
      const amplitude = ahead < 0 ? volume * BEHIND : volume
      out[0] = amplitude * (1 - right)
      out[1] = amplitude * right
      break
    }
    case 'surround': {
      // The middle ahead is the same on both sides, the middle behind is the opposite.
      const turned = Math.PI / 4 + (angle / 2) * level
      out[0] = volume * Math.sqrt(POWER) * Math.cos(turned)
      out[1] = volume * Math.sqrt(POWER) * Math.sin(turned)
      break
    }
    default: {
      const ring = RINGS[layout]
      const next = ring.findIndex(speaker => speaker.angle >= angle)
      const right = ring[next === -1 ? 0 : next]!
      const left = ring[(next === -1 ? ring.length : next || ring.length) - 1]!
      const turn = 2 * Math.PI
      const part = ((angle - left.angle + turn) % turn) / ((right.angle - left.angle + turn) % turn)
      const everywhere = (1 - level) / ring.length
      for (const { channel } of ring) {
        const own = channel === left.channel ? Math.cos((part * Math.PI) / 2) ** 2 : channel === right.channel ? Math.sin((part * Math.PI) / 2) ** 2 : 0
        out[channel] = volume * Math.sqrt(POWER * (level * own + everywhere))
      }
    }
  }
  return out
}
