// The page's half of the Miles Sound System: plays what the worker orders (miles.ts) with Web Audio.

import { decodeWav, isOurs, parseWav } from '../formats/wav.ts'
import type { Link } from './link.ts'
import { CHANGE_SIZE, type Order, type Orders } from './miles-orders.ts'
import { CHANNELS, type Layout, type Place, type Speakers, layoutOf, shares } from './speakers.ts'
import { OggTune } from './oggtune.ts'
import { type Piece, Tune } from './tune.ts'

/** Nearly all files of the game have this rate or half of it. */
export const SAMPLE_RATE = 44100

/** What a browser counts as a deed of the player, and what can end a silence that another program has caused */
const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'focus']

/** Seconds in which a volume changes, and a sound that is cut off falls silent, so that nothing clicks. */
export const GLIDE = 0.01
/** After so many seconds of falling nothing is heard any more. */
export const SILENT = 6 * GLIDE
/** A sound that had to wait longer than this goes on where it would be by now, since for the engine it does. */
const PATIENCE = 0.25
/** Music has its place in time so long before it begins, or the first piece would come late and reach into the next one. */
const SOON = 0.03
/** Music is decoded so many seconds ahead, which is less than a piece has. */
const AHEAD = 5

/** The page looks after its sound so often, in milliseconds. */
const WATCH = 1000
/** After so many looks a clock that should go and stands is taken for dead. */
const LOOKS = 3
const MOST_LOOKS = 60
/** So many seconds the sound may be behind the engine before it leaves them out: a machine that slept or could not keep up has them. */
const BEHIND = 0.5
/** Several devices come and go together. */
const SETTLED = 500

/** In a battle all sounds together are louder than a loudspeaker can be. Up to this the sum stays as it is, and what is above comes ever closer to 1 instead of being cut off. */
const LINEAR = 0.7
/** What is above this is cut off. */
const RANGE = 4

const curve = Float32Array.from({ length: 8193 }, (_, i) => {
  const x = (i / 4096 - 1) * RANGE
  const loud = Math.abs(x)
  return loud <= LINEAR ? x : Math.sign(x) * (LINEAR + (1 - LINEAR) * Math.tanh((loud - LINEAR) / (1 - LINEAR)))
})

/** All sounds together on their way to the loudspeakers. */
class Mixer {
  declare readonly context: BaseAudioContext
  declare readonly layout: Layout
  /** What the machine had when this was laid */
  declare readonly channels: number
  /** For what has two sides and no direction. Films go in here too. */
  declare readonly front: GainNode
  declare readonly sum: GainNode
  private declare readonly bend: WaveShaperNode

  constructor(context: BaseAudioContext, layout: Layout, channels: number) {
    const { destination } = context
    this.context = context
    this.layout = layout
    this.channels = channels
    const channelCount = CHANNELS[layout]
    this.front = new GainNode(context, { channelCount: 2, channelCountMode: 'explicit' })
    this.sum = new GainNode(context, { gain: 1 / RANGE, channelCount, channelCountMode: 'explicit', channelInterpretation: 'discrete' })
    this.bend = new WaveShaperNode(context, { curve })
    const count = Math.min(channelCount, destination.maxChannelCount || channelCount)
    if (destination.channelCount !== count) destination.channelCount = count
    this.front.connect(this.sum).connect(this.bend).connect(destination)
    // Chromium begins to read what it needs for this when it is first asked, and until it has it all comes from the middle.
    if (layout === 'headphones') void new PannerNode(context, { panningModel: 'HRTF' })
  }

  isRunning(): boolean { return this.context.state === 'running' }
  /** What still sounds falls silent by itself. */
  end(): void { setTimeout(() => this.bend.disconnect(), 2 * SILENT * 1000) }
}

/** The way of one voice into the mixer, with its volume and its direction. */
class Door {
  /** All of the voice goes through here, so that it can fall silent whatever its volume is. */
  declare readonly input: GainNode
  private declare readonly mixer: Mixer
  private readonly gains: { gain: AudioParam; channel: number; amplitude: number }[] = []
  private level: AudioParam | null = null
  private panner: PannerNode | null = null

  constructor(mixer: Mixer, place: Place, isSudden: boolean) {
    const { context, layout } = mixer
    this.mixer = mixer
    this.input = new GainNode(context, { channelCount: place.isFlat ? 2 : 1, channelCountMode: 'explicit' })
    if (layout === 'headphones' && !place.isFlat) {
      const level = new GainNode(context, { gain: place.volume })
      this.level = level.gain
      this.panner = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0 })
      this.turn(place)
      this.input.connect(level).connect(this.panner).connect(mixer.sum)
    } else {
      const amplitudes = shares(layout, place)
      const merge = new ChannelMergerNode(context, { numberOfInputs: place.isFlat ? 2 : amplitudes.length })
      const split = place.isFlat ? this.input.connect(new ChannelSplitterNode(context, { numberOfOutputs: 2 })) : this.input
      for (let channel = 0; channel < merge.numberOfInputs; channel++) {
        const node = new GainNode(context, { gain: amplitudes[channel] })
        this.gains.push({ gain: node.gain, channel, amplitude: amplitudes[channel]! })
        split.connect(node, place.isFlat ? channel : 0).connect(merge, 0, channel)
      }
      merge.connect(place.isFlat ? mixer.front : mixer.sum)
    }
    if (isSudden) this.unmute()
  }

  /** The browser lets one direction pass over into the next. */
  private turn({ x, ahead, up }: Place): void {
    const { positionX, positionY, positionZ } = this.panner!
    positionX.value = x
    positionY.value = up
    positionZ.value = x === 0 && ahead === 0 && up === 0 ? -1 : -ahead
  }

  set(place: Place): void {
    const { currentTime } = this.mixer.context
    this.level?.setTargetAtTime(place.volume, currentTime, GLIDE)
    if (this.panner) this.turn(place)
    if (this.gains.length === 0) return
    const amplitudes = shares(this.mixer.layout, place)
    for (const side of this.gains) {
      const amplitude = amplitudes[side.channel]!
      if (amplitude === side.amplitude) continue // Most of eight stay silent.
      side.gain.setTargetAtTime(amplitude, currentTime, GLIDE)
      side.amplitude = amplitude
    }
  }

  mute(): void { this.input.gain.setTargetAtTime(0, this.mixer.context.currentTime, GLIDE) }
  private unmute(): void {
    const { currentTime } = this.mixer.context
    this.input.gain.setValueAtTime(0, currentTime)
    this.input.gain.setTargetAtTime(1, currentTime, GLIDE)
  }
}

/** What a voice asks its page. */
interface Desk {
  /** Null as long as the browser has no sound to give. */
  readonly mixer: Mixer | null
  /** Seconds, by a clock that goes on while the sound stands still, as the engine's does */
  readonly now: () => number
}

abstract class Voice {
  protected declare readonly desk: Desk
  protected declare place: Place
  protected door: Door | null = null
  /** Seconds of the sound: where it stood, and at which time that was. The time is still to come for what waits. */
  protected at = 0
  protected declare since: number
  protected rate = 1
  protected paused = false
  protected stopped = false

  constructor(desk: Desk, place: Place) {
    this.desk = desk
    this.place = place
    this.since = desk.now()
  }

  /** Where the engine believes it to be */
  protected here(): number { return this.paused ? this.at : this.at + Math.max(0, this.desk.now() - this.since) * this.rate }

  /** Before it begins: it does not lose its first moment to the way of the order, but keeps up with the engine after a longer wait. */
  protected settle(): void {
    const late = this.desk.now() - this.since
    if (late > PATIENCE) this.at += late * this.rate
    if (late > 0) this.since += late
  }

  /** From now on it can be heard. */
  abstract begin(): void
  protected abstract endSources(when: number): void
  get isFlat(): boolean { return this.place.isFlat }
  setRate(_rate: number): void {}
  tend(): void {}

  setPlace(place: Place): void {
    this.place = place
    this.door?.set(place)
  }

  pause(pause: boolean): void {
    if (this.paused === pause) return
    if (pause) this.at = this.here()
    this.since = this.desk.now()
    this.paused = pause
    if (pause) this.fall()
    else this.begin()
  }

  stop(): void {
    this.stopped = true
    this.fall()
  }

  /** To the mixer that the page has now, at the place where the engine believes it to be. */
  move(): void {
    if (this.door && this.since <= this.desk.now()) {
      this.at = this.here()
      this.since = this.desk.now()
    }
    this.fall()
    this.begin()
  }

  private fall(): void {
    if (!this.door) return
    this.door.mute()
    this.endSources(SILENT)
    this.door = null
  }
}

/** A sound in memory: an effect, or speech. */
class Clip extends Voice {
  /** The time in the context at which it ends, or 0 when it has not begun. */
  private ends = 0
  private declare readonly loop: boolean
  private declare readonly muffle: number
  private buffer: AudioBuffer | null = null
  private source: AudioBufferSourceNode | null = null
  /** What the same handle still plays. This one comes behind it, and both are one for the engine. */
  private after: Clip | null = null

  constructor(desk: Desk, place: Place, options: { rate?: number; at?: number; muffle?: number; after?: Clip | null; loop?: boolean } = {}) {
    super(desk, place)
    this.rate = options.rate ?? 1
    this.at = options.at ?? 0
    this.muffle = options.muffle ?? 0
    this.loop = options.loop ?? false
    const { after } = options
    if (!after) return
    after.forget()
    this.after = after
    this.since += Math.max(0, after.left())
  }

  private get context(): BaseAudioContext | undefined { return this.desk.mixer?.context }
  /** Seconds that are still to be heard */
  private left(): number { return this.ends - (this.context?.currentTime ?? this.ends) }

  /** Else each sound of a loop would keep all those before it. */
  private forget(): void {
    if (this.after && this.after.left() <= 0) this.after = null
  }

  setBuffer(buffer: AudioBuffer): void {
    this.buffer = buffer
    this.begin()
  }

  override begin(): void {
    const { buffer, loop, muffle, desk: { mixer } } = this
    if (!buffer || this.source || this.paused || this.stopped || !mixer?.isRunning()) return
    this.settle()
    if (loop) this.at %= buffer.duration
    if (this.at >= buffer.duration) return
    const { context } = mixer
    this.door = new Door(mixer, this.place, this.at > 0)
    this.source = new AudioBufferSourceNode(context, { buffer, loop, playbackRate: this.rate })
    const isMuffled = muffle > 0 && muffle < context.sampleRate / 2
    // Two poles without a rise before they fall, which is 3 decibels below 1 here
    ;(isMuffled ? this.source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: muffle, Q: -3.01 })) : this.source).connect(this.door.input)
    const start = Math.max(this.after?.ends ?? 0, context.currentTime)
    this.source.start(start, this.at)
    this.ends = loop ? Infinity : start + (buffer.duration - this.at) / this.rate
  }

  protected override endSources(when: number): void {
    this.source!.stop(this.source!.context.currentTime + when)
    this.source = null
  }

  override setPlace(place: Place): void {
    super.setPlace(place)
    this.after?.setPlace(place)
  }

  override setRate(rate: number): void {
    if (rate === 0 || !this.buffer) return
    const ratio = rate / this.buffer.sampleRate
    if (ratio === this.rate) return
    if (this.since <= this.desk.now()) {
      this.at = this.here()
      this.since = this.desk.now()
    }
    if (this.source) {
      const { currentTime } = this.source.context
      this.source.playbackRate.value = ratio
      this.ends = currentTime + ((this.ends - currentTime) * this.rate) / ratio
    }
    this.rate = ratio
  }

  override stop(): void {
    super.stop()
    this.after?.stop()
  }

  override move(): void {
    this.after?.move()
    this.ends = 0
    super.move()
  }
}

const OGG = 'audio/ogg'
/** Music: an MP3, or an OGG of a pack, whose pieces are decoded one after the other. */
class Track extends Voice {
  private declare readonly tune: Pick<Tune, 'next'>
  private readonly pieces: Piece[] = []
  private readonly sources = new Set<AudioBufferSourceNode>()
  private isReading = false
  /** The time in the context at which the music would have begun */
  private origin = 0

  constructor(desk: Desk, place: Place, file: Blob, loop: boolean) {
    super(desk, place)
    this.tune = file.type === OGG ? new OggTune(file, loop) : new Tune(file, loop)
    this.tend()
  }

  override tend(): void {
    if (this.isReading || this.paused || this.stopped || !this.desk.mixer?.isRunning()) return
    const { pieces } = this
    const here = this.here()
    while (pieces[0] && pieces[0].from + pieces[0].seconds <= here) pieces.shift()
    const last = pieces.at(-1)
    if (last && last.from + last.seconds > here + AHEAD) return
    this.isReading = true
    void this.tune.next(here).then(piece => {
      if (!piece) return // At the end nothing is read any more.
      this.isReading = false
      pieces.push(piece)
      if (this.door) this.plan(piece)
      else this.begin()
      this.tend()
    }, error => console.warn('This music cannot be played.', error))
  }

  override begin(): void {
    const { pieces, desk: { mixer } } = this
    if (this.door || this.paused || this.stopped || !mixer?.isRunning()) return
    if (pieces.length === 0) return this.tend()
    this.settle()
    const { currentTime, sampleRate } = mixer.context
    this.door = new Door(mixer, this.place, this.at > 0)
    this.origin = currentTime + SOON - Math.round(this.at * sampleRate) / sampleRate
    for (const piece of pieces) this.plan(piece)
    this.tend()
  }

  private plan({ buffer, lead, from, seconds }: Piece): void {
    const { context } = this.desk.mixer!
    const start = Math.max(this.origin + from, this.origin + this.at, context.currentTime)
    const skipped = Math.max(0, start - this.origin - from) // The three are not exact, and a source does not start before its beginning.
    if (skipped >= seconds) return
    const source = new AudioBufferSourceNode(context, { buffer })
    source.connect(this.door!.input)
    source.start(start, lead + skipped)
    this.sources.add(source)
    source.onended = () => this.sources.delete(source)
  }

  protected override endSources(when: number): void {
    for (const source of this.sources) source.stop(source.context.currentTime + when)
    this.sources.clear()
  }
}

export class MilesPage implements Desk {
  mixer: Mixer | null = null
  declare readonly now: () => number
  private declare readonly make: () => BaseAudioContext
  private declare speakers: Speakers
  private readonly sounds = new Map<number, AudioBuffer>()
  private readonly voices = new Map<number, Voice>()
  /** Since when the sound stands still, or null */
  private halted: number | null = 0
  private looks = 0
  private patience = LOOKS
  private lastTime = -1
  /** The clock of the context against ours, when both were together */
  private apart = 0
  private hasRun = false
  /** In Firefox: the channels that the page began with */
  private first: number | null = null
  /** The game has ended. */
  readonly ended = new AbortController()

  /** `make` gives a new way to the loudspeakers, and throws when there is none. */
  constructor(make: () => BaseAudioContext, speakers: Speakers = 'auto', now: () => number = () => performance.now() / 1000) {
    this.make = make
    this.speakers = speakers
    this.now = now
    this.renew()
  }

  get context(): BaseAudioContext | null { return this.mixer?.context ?? null }
  /** Everything that sounds goes through here. */
  get output(): AudioNode | null { return this.mixer?.sum ?? null }

  private open(): BaseAudioContext | null {
    try {
      return this.make()
    } catch (error) {
      console.warn('This browser has no sound at the moment.', error)
      return null
    }
  }

  /** Everything that sounds goes over to a new context, since the old one is of no use. */
  private renew(context = this.open()): void {
    const old = this.context
    if (context) this.adopt(context)
    else this.mixer = null
    if (old && old !== context) void (old as AudioContext).close?.().catch(() => {}) // It can be closed already.
  }

  private adopt(context: BaseAudioContext): void {
    this.lastTime = -1
    this.halted = context.state === 'running' ? null : (this.halted ?? this.now())
    this.hasRun ||= context.state === 'running'
    context.addEventListener('statechange', () => context === this.context && this.hearState())
    this.lay(context)
    this.resume()
  }

  /** In Firefox all contexts of a page share one way out, and what goes beyond the channels with which that has begun is not heard. */
  private channelsOf(context: BaseAudioContext): number {
    const { maxChannelCount } = context.destination
    if (navigator.vendor !== '') return maxChannelCount
    this.first ??= maxChannelCount
    return Math.min(this.first, maxChannelCount)
  }

  private lay(context: BaseAudioContext): void {
    const old = this.mixer
    const channels = this.channelsOf(context)
    try {
      this.mixer = new Mixer(context, layoutOf(this.speakers, channels), channels)
    } catch (error) { // The device has gone between the question and the answer.
      console.warn(error)
      this.mixer = new Mixer(context, 'stereo', channels)
    }
    this.catchUp()
    old?.end()
  }

  /** What is on its way goes over to where the engine believes it to be, or speech would run into speech. */
  private catchUp(): void {
    this.apart = this.now() - this.context!.currentTime
    for (const voice of this.voices.values()) voice.move()
  }

  /** The player has chosen, or other loudspeakers are there. */
  setSpeakers(speakers = this.speakers): void {
    this.speakers = speakers
    const { mixer } = this
    if (mixer && layoutOf(speakers, mixer.channels) !== mixer.layout) this.lay(mixer.context)
  }

  private hearState(): void {
    if (!this.mixer!.isRunning()) {
      this.halted ??= this.now()
      return
    }
    this.hasRun = true
    const stood = this.halted === null ? 0 : this.now() - this.halted
    this.halted = null
    if (stood > PATIENCE) this.catchUp()
    else for (const voice of this.voices.values()) voice.begin()
  }

  /** Until the first key or click no page may sound, and a browser may also stop the sound later, as a telephone does for a call. */
  resume(): void {
    const { context } = this
    if (context && context.state !== 'running' && context.state !== 'closed') (context as AudioContext).resume?.()?.catch(() => {}) // It fails when the game ends before.
  }

  private murmur: ConstantSourceNode | null = null
  /**
   * Safari lets a tab that is hidden sleep after four minutes, 18 of each 20 seconds, unless one could hear it, and in a room the others would wait for it. So it gets a sound that nobody hears. Silence does not do
   * (tools/guests/safari.ts).
   */
  hum(is: boolean): void {
    this.murmur?.stop()
    this.murmur = null
    if (!is || !this.context) return
    this.murmur = new ConstantSourceNode(this.context, { offset: 1e-5 })
    this.murmur.connect(this.context.destination)
    this.murmur.start()
  }

  /** Other devices are there. The browser itself goes over to another one, but not to another number of channels. */
  async hearDevices(): Promise<void> {
    const fresh = this.open()
    if (!fresh) return
    this.resume()
    if (this.mixer?.channels === this.channelsOf(fresh) && this.context?.state !== 'closed') await (fresh as AudioContext).close()
    else this.renew(fresh)
  }

  /** Once in a while. A context can die with its device and still say that it runs. */
  watch(isSeen: boolean): void {
    const { context } = this
    if (!isSeen) this.looks = 0
    else if (context?.state === 'running' && context.currentTime !== this.lastTime) {
      this.looks = 0
      this.patience = LOOKS
      this.lastTime = context.currentTime
      if (this.channelsOf(context) !== this.mixer!.channels) this.lay(context) // Firefox says it to the old context, Chromium only to a new one (hearDevices).
      else if (this.now() - context.currentTime - this.apart > BEHIND) this.catchUp()
    } else if ((!context || context.state === 'running' || context.state === 'closed') && ++this.looks >= this.patience) {
      this.looks = 0
      this.patience = Math.min(2 * this.patience, MOST_LOOKS)
      this.halted ??= this.now()
      this.renew()
    } else if (this.hasRun) this.resume() // A telephone has taken the sound and is done.
    for (const voice of this.voices.values()) voice.tend()
  }

  handle({ orders, changes }: Orders): void {
    for (const order of orders) this.obey(order)
    for (let i = 0; i < changes.length; i += CHANGE_SIZE) {
      const voice = this.voices.get(changes[i]!)
      if (!voice) continue
      voice.setPlace({ isFlat: voice.isFlat, volume: changes[i + 1]!, x: changes[i + 2]!, ahead: changes[i + 3]!, up: changes[i + 4]! })
      voice.setRate(changes[i + 5]!)
    }
  }

  private obey(order: Order): void {
    const { sounds, voices } = this
    switch (order.do) {
      case 'sound': {
        const { channels, samples } = order
        if (samples.length >= channels) sounds.set(order.sound, bufferOf(samples, channels, order.rate))
        break
      }
      case 'forget':
        sounds.delete(order.sound)
        break
      case 'play': {
        const buffer = sounds.get(order.sound)
        if (!buffer) break
        const before = voices.get(order.handle)
        const after = order.after && before instanceof Clip ? before : null
        const clip = new Clip(this, order.place, { rate: order.rate / buffer.sampleRate, at: order.from / buffer.sampleRate, muffle: order.muffle, after })
        voices.set(order.handle, clip)
        clip.setBuffer(buffer)
        break
      }
      case 'stream':
        voices.set(order.handle, order.file.type === 'audio/mpeg' || order.file.type === OGG ? new Track(this, order.place, order.file, order.loop) : this.speak(order.file, order.place, order.loop))
        break
      case 'pause':
        voices.get(order.handle)?.pause(order.pause)
        break
      case 'stop':
        voices.get(order.handle)?.stop()
        voices.delete(order.handle)
        break
      case 'leave':
        voices.delete(order.handle)
        break
    }
  }

  close(): void {
    this.ended.abort()
    for (const voice of this.voices.values()) voice.stop()
    this.voices.clear()
    void (this.context as AudioContext | null)?.close()
  }

  /** Speech lasts seconds, so it is read whole. */
  private speak(file: Blob, place: Place, loop: boolean): Clip {
    const clip = new Clip(this, place, { loop })
    void file.arrayBuffer().then(content => {
      const bytes = new Uint8Array(content)
      const wav = parseWav((offset, count) => bytes.subarray(offset, offset + count), bytes.length)
      if (wav && isOurs(wav) && wav.samples > 0) clip.setBuffer(bufferOf(decodeWav(wav, bytes.subarray(wav.offset, wav.offset + wav.length)), wav.channels, wav.rate))
    })
    return clip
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

/** How many channels go out of this machine now. */
export function channelsOfMachine(): number {
  try {
    const context = new AudioContext()
    const { maxChannelCount } = context.destination
    void context.close()
    return maxChannelCount
  } catch {
    return 2
  }
}

/** On the page's thread. The sound begins with the first key or click of the player, as browsers demand. */
export function attachMiles(link: Link, speakers: Speakers): MilesPage {
  const page = new MilesPage(() => new AudioContext({ sampleRate: SAMPLE_RATE }), speakers)
  link.on<Orders>('miles', orders => page.handle(orders))

  const { signal } = page.ended
  for (const event of GESTURES) addEventListener(event, () => page.resume(), { capture: true, signal })
  document.addEventListener('visibilitychange', () => page.resume(), { signal })
  let settled: ReturnType<typeof setTimeout> | undefined
  const hearDevices = (): void => {
    clearTimeout(settled)
    settled = setTimeout(() => signal.aborted || void page.hearDevices(), SETTLED)
  }
  navigator.mediaDevices?.addEventListener('devicechange', hearDevices, { signal })
  // Not every system tells the browser, and who chooses other loudspeakers there comes back to this window.
  addEventListener('focus', ({ target }) => target === window && hearDevices(), { signal })
  const watching = setInterval(() => page.watch(!document.hidden), WATCH)
  signal.addEventListener('abort', () => clearInterval(watching))
  return page
}
