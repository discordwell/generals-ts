// The sound of films, on the page: a worker has no loudspeakers. bink.ts sends the samples about 0.75 seconds before they are heard.

import type { BinkSound } from './bink.ts'
import type { Link } from './link.ts'

/** Pieces that would begin this close to the end of the one before are put next to it, in seconds: the clocks of page and sound are not read at the same moment, and a cut can be heard. */
const CLOSE = 0.07

interface Playing {
  gain: GainNode
  sources: Set<AudioBufferSourceNode>
  /** When the last piece ends, by the clock of the AudioContext. */
  end: number
}

/** `output` is where the sounds of the game go in as well. */
export function attachBink(link: Link, { context, output }: { context: AudioContext; output: AudioNode }): void {
  const films = new Map<number, Playing>()
  const playing = (film: number): Playing => {
    let found = films.get(film)
    if (!found) {
      found = { gain: new GainNode(context), sources: new Set(), end: 0 }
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
    const buffer = new AudioBuffer({ length: channels[0]!.length, numberOfChannels: channels.length, sampleRate: rate })
    channels.forEach((samples, i) => buffer.copyToChannel(samples, i))
    to.end = when + buffer.duration
    for (const source of to.sources) source.stop(Math.max(0, when))
    const missed = Math.max(0, now - when)
    if (missed >= buffer.duration) return
    const source = new AudioBufferSourceNode(context, { buffer })
    source.connect(to.gain)
    to.sources.add(source)
    source.onended = () => to.sources.delete(source)
    source.start(when + missed, missed)
  })
  link.on<number>('bink close', film => {
    const found = films.get(film)
    if (!found) return
    films.delete(film)
    for (const source of found.sources) source.stop()
    found.gain.disconnect()
  })
}
