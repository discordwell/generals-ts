// What a cut of a film sounds like: the orders that the engine gave its loudspeakers (src/browser/miles.ts), with their times, mixed as the page does it (src/browser/miles-page.ts), only not while they come. Music and speech, which are
// streams, are left out.

import { CHANGE_SIZE, type Order } from '../../src/browser/miles-orders.ts'
import { type Place, shares } from '../../src/browser/speakers.ts'

export const RATE = 44100
/** As in miles-page.ts: seconds in which a volume changes, and up to where all sounds together stay as they are */
const GLIDE = 0.01, LINEAR = 0.7

interface Sound { channels: number; rate: number; samples: Int16Array }
/** A sound that plays, and what becomes of it meanwhile. Times are seconds. */
interface Voice { sound: Sound; begins: number; from: number; muffle: number; changes: { at: number; place?: Place; rate?: number; isSilent?: boolean }[]; place: Place; rate: number; stops: number }

/** The times of `heard` begin at 0 with the first picture, and may be below it. Two channels, one sample of each after the other. */
export function mix(heard: readonly { at: number; orders: { orders: Order[]; changes: number[] } }[], seconds: number): Float32Array {
  const sounds = new Map<number, Sound>(), voices = new Map<number, Voice>(), all: Voice[] = []
  for (const { at, orders: { orders, changes } } of heard) {
    for (const order of orders) {
      const voice = 'handle' in order ? voices.get(order.handle) : undefined
      switch (order.do) {
        case 'sound': sounds.set(order.sound, order); break
        case 'play': {
          const sound = sounds.get(order.sound)
          voices.delete(order.handle)
          if (!sound) break
          const begins = order.after && voice ? Math.max(at, endOf(voice)) : at
          const made: Voice = { sound, begins, from: order.from, muffle: order.muffle, changes: [], place: order.place, rate: order.rate, stops: Infinity }
          voices.set(order.handle, made)
          all.push(made)
          break
        }
        case 'pause': voice?.changes.push({ at, isSilent: order.pause }); break
        case 'stop':
          if (voice) voice.stops = Math.min(voice.stops, at)
          voices.delete(order.handle)
          break
        case 'leave': case 'stream': voices.delete(order.handle); break
        case 'forget': sounds.delete(order.sound)
      }
    }
    for (let i = 0; i < changes.length; i += CHANGE_SIZE) {
      const [handle, volume, x, ahead, up, rate] = changes.slice(i, i + CHANGE_SIZE) as [number, number, number, number, number, number], voice = voices.get(handle)
      voice?.changes.push({ at, place: { ...voice.place, volume, x, ahead, up }, ...(rate > 0 && { rate }) })
    }
  }
  const out = new Float32Array(2 * Math.ceil(seconds * RATE))
  for (const voice of all) play(voice, out)
  for (let i = 0; i < out.length; i++) {
    const loud = Math.abs(out[i]!)
    if (loud > LINEAR) out[i] = Math.sign(out[i]!) * (LINEAR + (1 - LINEAR) * Math.tanh((loud - LINEAR) / (1 - LINEAR)))
  }
  return out
}

/** By its rate at the beginning: nearly none changes it. */
const endOf = ({ sound, begins, from, rate, stops }: Voice): number => Math.min(stops, begins + (sound.samples.length / sound.channels - from) / rate)

function play({ sound: { channels, samples }, begins, from, muffle, changes, place, rate, stops }: Voice, out: Float32Array): void {
  const count = samples.length / channels, glide = 1 - Math.exp(-1 / (GLIDE * RATE)), levels = (it: Place): number[] => shares('stereo', it)
  let wanted = levels(place), [left, right] = wanted as [number, number], open = 1, at = from, step = rate / RATE, next = 0, isSilent = false
  // Two poles without a rise before they fall
  const isMuffled = muffle > 0 && muffle < RATE / 2, k = Math.tan((Math.PI * Math.min(muffle, 0.49 * RATE)) / RATE), norm = 1 / (1 + Math.SQRT2 * k + k * k)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = Math.ceil(begins * RATE); i < out.length / 2; i++) {
    const now = i / RATE
    while (next < changes.length && changes[next]!.at <= now) {
      const change = changes[next++]!
      if (change.place) wanted = levels(change.place)
      if (change.rate) step = change.rate / RATE
      if (change.isSilent !== undefined) isSilent = change.isSilent
    }
    open += ((isSilent || now >= stops ? 0 : 1) - open) * glide
    if (isSilent && open < 1e-3) continue
    if (at >= count - 1 || (now >= stops && open < 1e-3)) return
    left += (wanted[0]! - left) * glide
    right += (wanted[1]! - right) * glide
    const whole = Math.floor(at), part = at - whole, sample = (channel: number): number => (samples[channels * whole + channel]! * (1 - part) + samples[channels * (whole + 1) + channel]! * part) / 32768
    at += step
    if (i < 0) continue // Before the first picture
    let a = sample(0), b = channels > 1 ? sample(1) : a
    if (isMuffled && channels === 1) {
      const y = norm * (k * k * (a + 2 * x1 + x2) - 2 * (k * k - 1) * y1 - (1 - Math.SQRT2 * k + k * k) * y2)
      ;[x2, x1, y2, y1] = [x1, a, y1, y]
      a = b = y
    }
    out[2 * i]! += a * left * open
    out[2 * i + 1]! += b * right * open
  }
}
