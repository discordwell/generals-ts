// The sound of films, on the page: a worker has no loudspeakers. bink.ts sends the samples about 0.75 seconds before they are heard.

import type { BinkSound } from './bink.ts'
import type { Link } from './link.ts'
import { GLIDE, SILENT } from './miles-page.ts'

/** Pieces that would begin this close to the end of the one before are put next to it, in seconds: the clocks of page and sound are not read at the same moment, and a cut can be heard. */
const CLOSE = 0.07

interface Playing {
  gain: GainNode
  /** Each piece with a volume of its own, for cuts that do not click. */
  pieces: Map<AudioBufferSourceNode, GainNode>
  /** When the last piece ends, by the clock of the AudioContext. */
  end: number
}

/** `output` is where the sounds of the game go in as well. */
export function attachBink(link: Link, { context, output }: { context: AudioContext; output: AudioNode }): void {
  const films = new Map<number, Playing>()
  const playing = (film: number): Playing => {
    let found = films.get(film)
    if (!found) {
      found = { gain: new GainNode(context), pieces: new Map(), end: 0 }
      found.gain.connect(output)
      films.set(film, found)
    }
    return found
  }

  link.on<{ film: number; volume: number }>('bink volume', ({ film, volume }) => {
    playing(film).gain.gain.value = volume
  })
  link.on<BinkSound>('bink sound', ({ film, at, rate, channels }) => {
    // Before the first click there is no sound, and its clock stands still.
    if (context.state !== 'running') return
    const to = playing(film)
    const now = context.currentTime
    let when = now + (at - performance.timeOrigin - performance.now()) / 1000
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
    if (!found) return
    films.delete(film)
    found.gain.gain.setTargetAtTime(0, context.currentTime, GLIDE)
    for (const source of found.pieces.keys()) source.stop(context.currentTime + SILENT)
  })
}
