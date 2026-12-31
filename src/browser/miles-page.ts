// The page's half of the Miles Sound System: plays what the worker orders (miles.ts) with Web Audio.

import { decodeWav, parseWav } from '../formats/wav.ts'
import type { Link } from './link.ts'
import type { Order, Orders } from './miles-orders.ts'

/** Nearly all files of the game have this rate or half of it. */
export const SAMPLE_RATE = 44100

/** What a browser counts as a deed of the player */
const GESTURES = ['pointerdown', 'pointerup', 'keydown']

/** Seconds in which a volume changes, and a sound that is cut off falls silent, so that nothing clicks. */
const GLIDE = 0.01

/** The volumes of the two sides of a voice. */
class Sides {
  readonly input: GainNode
  private readonly gains: readonly GainNode[]
  private readonly context: BaseAudioContext
  constructor(context: BaseAudioContext, output: AudioNode, left: number, right: number) {
    this.context = context
    this.input = new GainNode(context, { channelCount: 2, channelCountMode: 'explicit' })
    this.gains = [new GainNode(context, { gain: left }), new GainNode(context, { gain: right })]
    const split = new ChannelSplitterNode(context, { numberOfOutputs: 2 })
    const merge = new ChannelMergerNode(context, { numberOfInputs: 2 })
    this.input.connect(split)
    this.gains.forEach((gain, side) => split.connect(gain, side).connect(merge, 0, side))
    merge.connect(output)
  }
  set(left: number, right: number): void {
    const { currentTime } = this.context
    this.gains[0]!.gain.setTargetAtTime(left, currentTime, GLIDE)
    this.gains[1]!.gain.setTargetAtTime(right, currentTime, GLIDE)
  }
}

interface Voice {
  readonly sides: Sides
  /** The time in the context at which it ends, or 0 when it has not begun. */
  ends: number
  /** The browser lets the page sound from now on. */
  begin(): void
  setRate(rate: number): void
  pause(pause: boolean): void
  stop(): void
}

/** A sound in memory: an effect, or speech. */
class Clip implements Voice {
  readonly sides: Sides
  ends = 0
  private readonly context: BaseAudioContext
  private readonly loop: boolean
  private readonly muffle: number
  /** When it was asked for, by the clock on the wall. */
  private readonly asked = performance.now()
  private buffer: AudioBuffer | null = null
  private source: AudioBufferSourceNode | null = null
  private rate: number
  /** Seconds of the buffer: where it begins or goes on */
  private place: number
  private paused = false
  private stopped = false
  private readonly earliest: number

  constructor(context: BaseAudioContext, sides: Sides, options: { rate?: number; place?: number; muffle?: number; earliest?: number; loop?: boolean }) {
    this.context = context
    this.sides = sides
    this.rate = options.rate ?? 1
    this.place = options.place ?? 0
    this.muffle = options.muffle ?? 0
    this.earliest = options.earliest ?? 0
    this.loop = options.loop ?? false
  }

  setBuffer(buffer: AudioBuffer): void {
    this.buffer = buffer
    this.begin()
  }

  begin(): void {
    const { context, buffer, loop, muffle } = this
    if (!buffer || this.source || this.paused || this.stopped || context.state !== 'running') return
    // Until the first click no page may sound. What was asked for before goes on where it would be by now.
    if (this.ends === 0) {
      const late = (performance.now() - this.asked) / 1000
      if (late > 0.25) this.place += late * this.rate
    }
    if (loop) this.place %= buffer.duration
    if (this.place >= buffer.duration) return
    this.source = new AudioBufferSourceNode(context, { buffer, loop, playbackRate: this.rate })
    if (muffle > 0 && muffle < context.sampleRate / 2) this.source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: muffle })).connect(this.sides.input)
    else this.source.connect(this.sides.input)
    const start = Math.max(this.earliest, context.currentTime)
    this.source.start(start, this.place)
    this.ends = loop ? Infinity : start + (buffer.duration - this.place) / this.rate
  }

  setRate(rate: number): void {
    if (rate === 0 || !this.buffer) return
    const { currentTime } = this.context
    const ratio = rate / this.buffer.sampleRate
    if (this.source) {
      this.source.playbackRate.value = ratio
      this.ends = currentTime + ((this.ends - currentTime) * this.rate) / ratio
    }
    this.rate = ratio
  }

  pause(pause: boolean): void {
    if (this.paused === pause) return
    this.paused = pause
    if (pause && this.source) {
      const left = (this.ends - this.context.currentTime) * this.rate
      this.place = this.loop ? 0 : Math.max(0, this.buffer!.duration - left)
      this.source.stop()
      this.source = null
    }
    if (!pause) this.begin()
  }

  stop(): void {
    this.stopped = true
    this.sides.set(0, 0)
    this.source?.stop(this.context.currentTime + 6 * GLIDE)
  }
}

/** An MP3. The browser reads it from the player's file as it goes. */
class Track implements Voice {
  readonly sides: Sides
  readonly ends = 0
  private readonly context: AudioContext
  private readonly element: HTMLAudioElement
  private paused = false
  constructor(context: AudioContext, sides: Sides, file: Blob, loop: boolean) {
    this.context = context
    this.sides = sides
    this.element = new Audio(URL.createObjectURL(file))
    this.element.loop = loop
    new MediaElementAudioSourceNode(context, { mediaElement: this.element }).connect(sides.input)
    this.element.addEventListener('ended', () => this.stop())
    this.begin()
  }
  begin(): void {
    if (this.paused || this.context.state !== 'running' || !this.element.paused || !this.element.src) return
    // It is refused when the voice is stopped meanwhile.
    this.element.play().catch(() => {})
  }
  setRate(): void {}
  pause(pause: boolean): void {
    this.paused = pause
    if (pause) this.element.pause()
    else this.begin()
  }
  stop(): void {
    this.element.pause()
    URL.revokeObjectURL(this.element.src)
    this.element.removeAttribute('src')
    this.element.load()
  }
}

export class MilesPage {
  readonly context: AudioContext
  /** Everything that sounds goes through here. */
  readonly output: AudioNode
  private readonly sounds = new Map<number, AudioBuffer>()
  private readonly voices = new Map<number, Voice>()

  constructor(context: AudioContext) {
    this.context = context
    this.output = new GainNode(context)
    this.output.connect(context.destination)
    context.addEventListener('statechange', () => {
      if (context.state === 'running') for (const voice of this.voices.values()) voice.begin()
    })
    // A browser may also stop the sound later, as a telephone does for a call.
    const resume = (): void => {
      if (context.state === 'closed') for (const event of GESTURES) removeEventListener(event, resume, { capture: true })
      else if (context.state !== 'running') context.resume().catch(() => {}) // It fails when the game ends before.
    }
    for (const event of GESTURES) addEventListener(event, resume, { capture: true })
    resume()
  }

  handle({ orders, changes }: Orders): void {
    for (const order of orders) this.obey(order)
    for (let i = 0; i < changes.length; i += 4) {
      const voice = this.voices.get(changes[i]!)
      voice?.sides.set(changes[i + 1]!, changes[i + 2]!)
      voice?.setRate(changes[i + 3]!)
    }
  }

  private obey(order: Order): void {
    const { context, output, sounds, voices } = this
    switch (order.do) {
      case 'sound': {
        const { channels, samples } = order
        const length = samples.length / channels
        if (length === 0) break
        sounds.set(order.sound, bufferOf(samples, channels, order.rate))
        break
      }
      case 'forget':
        sounds.delete(order.sound)
        break
      case 'play': {
        const buffer = sounds.get(order.sound)
        if (!buffer) break
        const earliest = order.after ? voices.get(order.handle)?.ends : 0
        const clip = new Clip(context, new Sides(context, output, order.left, order.right), { rate: order.rate / buffer.sampleRate, place: order.from / buffer.sampleRate, muffle: order.muffle, earliest })
        voices.set(order.handle, clip)
        clip.setBuffer(buffer)
        break
      }
      case 'stream':
        this.stream(order.handle, order.file, order.loop, new Sides(context, output, order.left, order.right))
        break
      case 'pause':
        voices.get(order.handle)?.pause(order.pause)
        break
      case 'stop':
        voices.get(order.handle)?.stop()
        voices.delete(order.handle)
        break
    }
  }

  close(): void {
    for (const voice of this.voices.values()) voice.stop()
    void this.context.close()
  }

  private stream(handle: number, file: Blob, loop: boolean, sides: Sides): void {
    const { context, voices } = this
    if (file.type === 'audio/mpeg') {
      voices.set(handle, new Track(context, sides, file, loop))
      return
    }
    const clip = new Clip(context, sides, { loop })
    voices.set(handle, clip)
    void file.arrayBuffer().then(content => { // Speech lasts seconds. Music comes as an MP3.
      const bytes = new Uint8Array(content)
      const wav = parseWav((offset, count) => bytes.subarray(offset, offset + count), bytes.length)
      if (wav && wav.samples > 0) clip.setBuffer(bufferOf(decodeWav(wav, bytes.subarray(wav.offset, wav.offset + wav.length)), wav.channels, wav.rate))
    })
  }
}

function bufferOf(samples: Int16Array, channels: number, rate: number): AudioBuffer {
  const buffer = new AudioBuffer({ length: samples.length / channels, numberOfChannels: channels, sampleRate: rate })
  for (let channel = 0; channel < channels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = channel, o = 0; i < samples.length; i += channels, o++) data[o] = samples[i]! / 32768
  }
  return buffer
}

/** On the page's thread. The sound begins with the first key or click of the player, as browsers demand. */
export function attachMiles(link: Link): MilesPage {
  const page = new MilesPage(new AudioContext({ sampleRate: SAMPLE_RATE }))
  link.on<Orders>('miles', orders => page.handle(orders))
  return page
}
