// The sound of films, on the page: a worker has no loudspeakers. bink.ts sends the samples about 0.75 seconds before they are heard.

import type { BinkSound } from './bink.ts'
import type { Link } from './link.ts'
import { GLIDE, type MilesPage, SILENT } from './miles-page.ts'

/** Pieces that would begin this close to the end of the one before are put next to it, in seconds: the clocks of page and sound are not read at the same moment, and a cut can be heard. */
const CLOSE = 0.07
/** The way from the browser to the ear that is reckoned in already, in seconds. A headset without a cable takes several times as long. */
const USUAL = 0.04
/**
 * Whether the page may ask how long that way is. Firefox stops its sound while it asks PulseAudio, and PulseAudio answers only when it has got the next piece of that sound: on Linux both wait for each other then, and the page with them, for ever.
 * On a Mac and on Windows nobody waits for the sound there. `getOutputTimestamp` is the same question.
 */
const saysLatency = navigator.vendor !== '' || /^(Mac|Win)/.test(navigator.platform) // Only Firefox has no vendor.

interface Playing {
  mixer: MilesPage['mixer']
  volume: number
  /** Null until it sounds. Another one follows when the page has found new loudspeakers. */
  gain: GainNode | null
  /** Each piece with a volume of its own, for cuts that do not click. */
  pieces: Map<AudioBufferSourceNode, GainNode>
  /** When the last piece ends, by the clock of the AudioContext. */
  end: number
}

export function attachBink(link: Link, miles: MilesPage): void {
  const films = new Map<number, Playing>()
  const playing = (film: number): Playing => {
    let found = films.get(film)
    if (!found) {
      found = { mixer: null, volume: 1, gain: null, pieces: new Map(), end: 0 }
      films.set(film, found)
    }
    return found
  }

  link.on<{ film: number; volume: number }>('bink volume', ({ film, volume }) => {
    const to = playing(film)
    to.volume = volume
    to.gain?.gain.setTargetAtTime(volume, to.gain.context.currentTime, GLIDE)
  })
  link.on<BinkSound>('bink sound', ({ film, at, rate, channels }) => {
    // Before the first click there is no sound, and its clock stands still.
    const { mixer } = miles
    if (!mixer?.isRunning()) return
    const { context } = mixer
    const to = playing(film)
    if (to.gain?.context !== context) {
      to.gain = new GainNode(context, { gain: to.volume })
      to.pieces.clear()
      to.end = 0
    }
    if (to.mixer !== mixer) {
      to.gain.disconnect()
      to.gain.connect(mixer.front)
      to.mixer = mixer
    }
    const now = context.currentTime
    const late = saysLatency ? Math.max(0, ((context as AudioContext).outputLatency || 0) - USUAL) : 0
    let when = now + (at - performance.timeOrigin - performance.now()) / 1000 - late
    if (Math.abs(when - to.end) < CLOSE) when = to.end
    const missed = Math.max(0, now - when)
    const isCut = when !== to.end || missed > 0
    const buffer = new AudioBuffer({ length: channels[0]!.length, numberOfChannels: channels.length, sampleRate: rate })
    channels.forEach((samples, i) => buffer.copyToChannel(samples, i))
    to.end = when + buffer.duration
    if (isCut) {
      for (const [source, { gain }] of to.pieces) {
        gain.setTargetAtTime(0, Math.max(now, when), GLIDE)
        source.stop(Math.max(now, when) + SILENT)
      }
    }
    if (missed >= buffer.duration) return
    const source = new AudioBufferSourceNode(context, { buffer })
    const gain = new GainNode(context, { gain: isCut ? 0 : 1 })
    if (isCut) gain.gain.setTargetAtTime(1, when + missed, GLIDE)
    source.connect(gain).connect(to.gain)
    to.pieces.set(source, gain)
    source.onended = () => to.pieces.delete(source)
    source.start(when + missed, missed)
  })
  link.on<number>('bink close', film => {
    const found = films.get(film)
    films.delete(film)
    if (!found?.gain) return
    const { currentTime } = found.gain.context
    found.gain.gain.setTargetAtTime(0, currentTime, GLIDE)
    for (const source of found.pieces.keys()) source.stop(currentTime + SILENT)
  })
}
