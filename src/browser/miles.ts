// The Miles Sound System of the game, in the worker. It keeps where each sample and stream stands by its own clock, so every question is answered at once, and tells the page
// what to play (miles-page.ts). When a sound ends its callback comes from a timer, that is between two frames of the engine.

import type { IDirectSound } from '../engine/dsound.ts'
import { DSSPEAKER_STEREO } from '../engine/dsound.ts'
import { type File, StreamingArchiveFile, findDiskFile } from '../engine/all.ts'
import {
  type AILSOUNDINFO, type AIL_file_close_callback, type AIL_file_open_callback, type AIL_file_read_callback, type AIL_file_seek_callback, M3D_NOERR, MSS32, type MilesSoundSystem,
  WAVE_FORMAT_IMA_ADPCM,
} from '../engine/mss.ts'
import type { Ref } from '../engine/ref.ts'
import { mp3Milliseconds, mp3Reckoned } from '../formats/mp3.ts'
import { soundSeconds } from '../formats/soundlength.ts'
import { type Wav, decodeWav, encodeWav, isOurs, parseWav } from '../formats/wav.ts'
import type { FilesFolder } from './disk.ts'
import type { Link } from './link.ts'
import type { Order, Orders } from './miles-orders.ts'
import type { Place } from './speakers.ts'

const DIGITAL_DRIVER = 1
const PROVIDERS = ['Miles Fast 2D Positional Audio']
const FILTERS = ['Mono Delay Filter']
const DEFAULT_RATE = 11025

/** The timer comes so often, in milliseconds. */
const SERVE = 20
/** A sound has ended for the engine so long before its end, in milliseconds. What its callback starts on the same handle then follows without a gap, and the end is still heard. */
const AHEAD = 80
/** When frames take long the timer comes late, and an effect has to end for the engine earlier, but never more than this. */
const MOST_AHEAD = 400
/** A change of the volume or of the direction below this is not told. */
const CHANGE = 1 / 1024
/** Volumes are linear in loudness since Miles 6.5: a half is 10 decibels down. */
const LOUDNESS = 10 / 6

const near = (a: number, b: number): boolean => Math.abs(a - b) < CHANGE

const DONE = 0
const PLAYING = 1
const STOPPED = 2

/** A file image and what the page knows it by */
interface Sound {
  readonly number: number
  readonly wav: Wav
  told: boolean
}

/** What samples, 3D samples and streams have in common: a place in their sound, which goes on with the clock. */
abstract class Voice {
  declare readonly handle: number
  status = DONE
  volume = 1
  callback: ((handle: number) => void) | null = null
  readonly userData: number[] = []
  /** Milliseconds: where it stood, and at which time of the clock */
  place = 0
  since = 0
  /** The time at which it ends, only while its callback runs. */
  ends: number | null = null
  /** Where it is heard, and what the page knows of it */
  readonly heard: Place = { isFlat: true, volume: 0, x: 0, ahead: 0, up: 0 }
  told: Place | null = null
  toldRate = 0

  constructor(handle: number) { this.handle = handle }

  /** Milliseconds */
  abstract length(): number
  /** Computes where it is heard. */
  abstract mix(listener: Listener): void

  protected setFlat(pan: number): void {
    this.heard.volume = this.volume ** LOUDNESS
    this.heard.x = pan
  }

  /** What follows another sound begins in the future. */
  position(now: number): number { return this.status === PLAYING ? this.place + Math.max(0, now - this.since) : this.place }
}

class Sample extends Voice {
  image: Uint8Array | null = null
  sound: Sound | null = null
  pan = 0.5
  rate = DEFAULT_RATE
  length(): number { return this.sound ? (this.sound.wav.samples * 1000) / this.rate : 0 }
  mix(_listener: Listener): void { this.setFlat(this.pan) }
  muffle(): number { return 0 }
}

class Sample3D extends Sample {
  readonly at = { x: 0, y: 0, z: 0 }
  occlusion = 0
  max_dist = 0
  min_dist = 0

  /** Up to min_dist the volume is whole, then it falls as the distance grows, and beyond max_dist there is silence. */
  override mix(listener: Listener): void {
    const x = this.at.x - listener.at.x
    const y = this.at.y - listener.at.y
    const z = this.at.z - listener.at.z
    const distance = Math.hypot(x, y, z)
    const { face, right, up } = listener
    const { heard } = this
    heard.isFlat = false
    heard.volume = this.volume ** LOUDNESS * (distance <= this.min_dist ? 1 : distance > this.max_dist ? 0 : this.min_dist / distance)
    const length = distance || 1
    heard.x = (x * right.x + y * right.y + z * right.z) / length
    heard.ahead = (x * face.x + y * face.y + z * face.z) / length
    heard.up = (x * up.x + y * up.y + z * up.z) / length
  }

  /** Miles lets through what is below this, by a filter of two poles. */
  override muffle(): number { return this.occlusion === 0 ? 0 : ((1.01 - this.occlusion) * this.rate) / 2 }
}

class Stream extends Voice {
  declare readonly file: File
  declare readonly type: string
  declare readonly milliseconds: number
  /** What Miles answers when it is asked for the length. Scripts of missions wait by it. */
  declare readonly reckoned: number
  pan = 0.5
  loops = 1
  constructor(handle: number, file: File, type: string, milliseconds: number, reckoned: number) {
    super(handle)
    this.file = file
    this.type = type
    this.milliseconds = milliseconds
    this.reckoned = reckoned
  }
  length(): number { return this.milliseconds * this.loops }
  mix(_listener: Listener): void { this.setFlat(this.pan) }
}

interface Listener {
  readonly at: { x: number; y: number; z: number }
  readonly face: { x: number; y: number; z: number }
  readonly right: { x: number; y: number; z: number }
  readonly up: { x: number; y: number; z: number }
}

export class Miles implements MilesSoundSystem {
  private declare readonly send: (orders: Orders, transfer: Transferable[]) => void
  private declare readonly now: () => number
  private declare readonly pieceOf: (file: File) => Blob
  private readonly voices = new Map<number, Voice>()
  private readonly sounds = new WeakMap<Uint8Array, Sound>()
  private readonly listener: Listener = { at: { x: 0, y: 0, z: 0 }, face: { x: 0, y: 0, z: 1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } }
  private listenerHandle = 0
  private lastHandle = DIGITAL_DRIVER
  private lastSound = 0
  private orders: Order[] = []
  private transfer: Transferable[] = []
  private readonly changes: number[] = []
  private waiting = false
  /** When the timer came last, and how long it was kept from coming of late */
  private served = 0
  private busy = 0
  private files: { open: AIL_file_open_callback; close: AIL_file_close_callback; seek: AIL_file_seek_callback; read: AIL_file_read_callback } | null = null

  constructor(send: (orders: Orders, transfer: Transferable[]) => void, now: () => number, pieceOf: (file: File) => Blob) {
    this.send = send
    this.now = now
    this.pieceOf = pieceOf
  }

  /** Ends what has ended, in the order of the handles. */
  serve(ahead = AHEAD): void {
    const now = this.now()
    this.busy = Math.min(Math.max(now - this.served, this.busy * 0.998), MOST_AHEAD / 2)
    this.served = now
    const aheadOfEffects = ahead && Math.max(ahead, Math.min(2 * this.busy, MOST_AHEAD))
    for (const voice of this.voices.values()) {
      if (voice.status !== PLAYING) continue
      const ends = voice.since + voice.length() - voice.place
      if (ends - now > (voice instanceof Stream ? ahead : aheadOfEffects)) continue
      voice.status = DONE
      voice.place = 0
      voice.ends = ends
      voice.callback?.(voice.handle)
      voice.ends = null
    }
    this.flush()
  }

  /** What begins is told at once, and what changes when the frame is done. */
  private order(order: Order, transfer?: Transferable): void {
    this.orders.push(order)
    if (transfer) this.transfer.push(transfer)
    this.touch()
  }

  private touch(): void {
    if (this.waiting) return
    this.waiting = true
    queueMicrotask(() => this.flush())
  }

  private flush(): void {
    this.waiting = false
    const { changes } = this
    for (const voice of this.voices.values()) {
      if (voice.status !== PLAYING) continue
      voice.mix(this.listener)
      const rate = voice instanceof Sample ? voice.rate : 0
      const { heard, told } = voice
      if (told && rate === voice.toldRate && near(heard.volume, told.volume) && near(heard.x, told.x) && near(heard.ahead, told.ahead) && near(heard.up, told.up)) continue
      changes.push(voice.handle, heard.volume, heard.x, heard.ahead, heard.up, rate)
      this.tell(voice, rate)
    }
    if (this.orders.length === 0 && changes.length === 0) return
    this.send({ orders: this.orders, changes }, this.transfer)
    if (this.orders.length > 0) {
      this.orders = []
      this.transfer = []
    }
    changes.length = 0
  }

  /** What the page is told now. */
  private tell(voice: Voice, rate: number): Place {
    voice.toldRate = rate
    return (voice.told = { ...voice.heard })
  }

  private sample(handle: number): Sample | null { return (this.voices.get(handle) as Sample | undefined) ?? null }
  private sample3D(handle: number): Sample3D | null { return (this.voices.get(handle) as Sample3D | undefined) ?? null }
  private stream(handle: number): Stream | null { return (this.voices.get(handle) as Stream | undefined) ?? null }

  private add<T extends Voice>(make: (handle: number) => T): T {
    const voice = make(++this.lastHandle)
    this.voices.set(voice.handle, voice)
    return voice
  }

  private release(handle: number): void {
    const voice = this.voices.get(handle)
    if (!voice) return
    this.halt(voice)
    this.voices.delete(handle)
  }

  /** What has ended for the engine still sounds to its end. */
  private halt(voice: Voice): void {
    if (voice.status === PLAYING || (voice instanceof Stream && voice.status === STOPPED)) this.order({ do: 'stop', handle: voice.handle })
    voice.place = voice.position(this.now())
    voice.status = voice.status === PLAYING ? STOPPED : voice.status
  }

  private soundOf(image: Uint8Array): Sound | null {
    let sound = this.sounds.get(image)
    if (!sound) {
      const wav = parseWav((offset, count) => image.subarray(offset, offset + count), image.length)
      if (!wav || !isOurs(wav)) return null
      sound = { number: ++this.lastSound, wav, told: false }
      this.sounds.set(image, sound)
    }
    return sound
  }

  private setFile(voice: Sample | null, image: Uint8Array): number {
    const sound = this.soundOf(image)
    if (!voice || !sound) return 0
    voice.image = image
    voice.sound = sound
    voice.rate = sound.wav.rate
    voice.place = 0
    return 1
  }

  private play(voice: Sample): void {
    const { image, sound, ends } = voice
    if (!image || !sound) return
    if (!sound.told) {
      const { offset, length, channels, rate } = sound.wav
      const samples = decodeWav(sound.wav, image.subarray(offset, offset + length))
      this.order({ do: 'sound', sound: sound.number, channels, rate, samples }, samples.buffer)
      sound.told = true
    }
    const now = this.now()
    voice.since = ends === null ? now : Math.max(ends, now)
    voice.status = PLAYING
    voice.mix(this.listener)
    const from = Math.round((voice.place * voice.rate) / 1000)
    this.order({ do: 'play', handle: voice.handle, sound: sound.number, rate: voice.rate, from, after: ends !== null, muffle: voice.muffle(), place: this.tell(voice, voice.rate) })
    this.flush() // Before the frame is drawn, which can take long.
  }

  private start(voice: Sample | null): void {
    if (!voice) return
    if (voice.status === PLAYING) this.halt(voice)
    voice.place = 0
    this.play(voice)
  }

  private setRate(voice: Sample | null, rate: number): void {
    if (!voice) return
    const now = this.now()
    // It goes on from the same sample.
    voice.place = (voice.position(now) * voice.rate) / rate
    voice.since = now
    voice.rate = rate
    if (voice.status === PLAYING) this.touch()
  }

  private setVolume(voice: Voice | null, volume: number): void {
    if (!voice) return
    voice.volume = Math.max(0, Math.min(1, volume))
    if (voice.status === PLAYING) this.touch()
  }

  AIL_set_redist_directory(_dir: string): void {}
  AIL_startup(): number { return 1 }
  AIL_shutdown(): void { for (const handle of [...this.voices.keys()]) this.release(handle) }
  AIL_quick_startup(use_digital: boolean): number { return use_digital ? 1 : 0 }
  AIL_quick_handles(pdig: Ref<number> | null): void { if (pdig) pdig.value = DIGITAL_DRIVER }

  AIL_quick_load_and_play(filename: string, loop_count: number): number {
    const handle = this.AIL_open_stream(DIGITAL_DRIVER, filename)
    this.AIL_set_stream_loop_count(handle, loop_count)
    this.AIL_start_stream(handle)
    return handle
  }
  AIL_quick_set_volume(audio: number, volume: number, extravol: number): void { this.AIL_set_stream_volume_pan(audio, volume, extravol) }
  AIL_quick_unload(audio: number): void { this.AIL_close_stream(audio) }

  private readonly directSound: IDirectSound = { GetSpeakerConfig: pdwSpeakerConfig => { pdwSpeakerConfig.value = DSSPEAKER_STEREO } }
  AIL_get_DirectSound_info(_sample: number, lplpDS: Ref<IDirectSound | null> | null): void { if (lplpDS) lplpDS.value = this.directSound }

  AIL_set_file_callbacks(open: AIL_file_open_callback, close: AIL_file_close_callback, seek: AIL_file_seek_callback, read: AIL_file_read_callback): void {
    this.files = { open, close, seek, read }
  }

  AIL_WAV_info(data: Uint8Array, info: AILSOUNDINFO): number {
    const wav = this.soundOf(data)?.wav
    if (!wav) return 0
    info.format = wav.format
    info.data_ptr = data.subarray(wav.offset, wav.offset + wav.length)
    info.data_len = wav.length
    info.rate = wav.rate
    info.bits = wav.bits
    info.channels = wav.channels
    info.samples = wav.samples
    info.block_size = wav.blockAlign
    info.initial_ptr = data
    return 1
  }

  AIL_decompress_ADPCM(info: AILSOUNDINFO, outdata: Ref<Uint8Array | null>, outsize: Ref<number>): number {
    const wav = info.initial_ptr && this.soundOf(info.initial_ptr)?.wav
    if (!wav || wav.format !== WAVE_FORMAT_IMA_ADPCM) return 0
    outdata.value = encodeWav(wav.channels, wav.rate, decodeWav(wav, info.data_ptr!))
    outsize.value = outdata.value.length
    return 1
  }

  AIL_mem_free_lock(ptr: Uint8Array): void { this.freeImage(ptr) }
  freeImage(ptr: Uint8Array): void {
    const sound = this.sounds.get(ptr)
    if (sound?.told) this.order({ do: 'forget', sound: sound.number })
    this.sounds.delete(ptr)
  }

  AIL_allocate_sample_handle(): number { return this.add(handle => new Sample(handle)).handle }
  AIL_release_sample_handle(sample: number): void { this.release(sample) }

  AIL_init_sample(sample: number): void {
    const voice = this.sample(sample)
    if (!voice) return
    if (voice.status === PLAYING) this.halt(voice)
    voice.status = DONE
    voice.image = null
    voice.sound = null
    voice.callback = null
    voice.volume = 1
    voice.pan = 0.5
    voice.rate = DEFAULT_RATE
    voice.place = 0
  }

  AIL_set_sample_file(sample: number, file_image: Uint8Array): number { return this.setFile(this.sample(sample), file_image) }
  AIL_start_sample(sample: number): void { this.start(this.sample(sample)) }
  AIL_stop_sample(sample: number): void {
    const voice = this.sample(sample)
    if (voice?.status === PLAYING) this.halt(voice)
  }
  AIL_resume_sample(sample: number): void {
    const voice = this.sample(sample)
    if (voice?.status === STOPPED) this.play(voice)
  }

  AIL_sample_volume_pan(sample: number, volume: Ref<number> | null, pan: Ref<number> | null): void {
    const voice = this.sample(sample)
    if (volume) volume.value = voice?.volume ?? 0
    if (pan) pan.value = voice?.pan ?? 0
  }
  AIL_set_sample_volume_pan(sample: number, volume: number, pan: number): void {
    const voice = this.sample(sample)
    if (voice) voice.pan = pan
    this.setVolume(voice, volume)
  }
  AIL_sample_playback_rate(sample: number): number { return this.sample(sample)?.rate ?? 0 }
  AIL_set_sample_playback_rate(sample: number, playback_rate: number): void { this.setRate(this.sample(sample), playback_rate) }

  /** The game sets up the only filter with an echo of the volume 0. */
  AIL_set_sample_processor(_sample: number, _pipeline_stage: number, _provider: number): number { return 0 }
  AIL_set_filter_sample_preference(_sample: number, _name: string, _val: number): void {}

  AIL_set_sample_user_data(sample: number, index: number, value: number): void { this.AIL_set_3D_user_data(sample, index, value) }
  AIL_sample_user_data(sample: number, index: number): number { return this.AIL_3D_user_data(sample, index) }

  AIL_register_EOS_callback(sample: number, EOS: ((sample: number) => void) | null): void {
    const voice = this.voices.get(sample)
    if (voice) voice.callback = EOS
  }

  AIL_open_stream(_dig: number, filename: string): number {
    const opened: Ref<File | null> = { value: null }
    if (!this.files?.open(filename, opened)) return 0
    const { close, seek, read } = this.files
    const file = opened.value!
    const size = seek(file, 0, 2)
    const bytes = (offset: number, count: number): Uint8Array => {
      const buffer = new Uint8Array(Math.max(0, Math.min(count, size - offset)))
      seek(file, offset, 0)
      return buffer.subarray(0, read(file, buffer, buffer.length))
    }
    const wav = parseWav(bytes, size), isOgg = String.fromCharCode(...bytes(0, 4)) === 'OggS' // Of a pack
    const milliseconds = isOgg ? Math.floor(soundSeconds(bytes(0, size)) * 1000) || 0 : wav ? Math.floor((wav.samples * 1000) / wav.rate) : mp3Milliseconds(bytes, size)
    if (milliseconds === 0) {
      close(file)
      return 0
    }
    const reckoned = isOgg ? milliseconds : wav ? Math.round(wav.length * 1000 / wav.bytesPerSecond) : mp3Reckoned(bytes, size)
    return this.add(handle => new Stream(handle, file, isOgg ? 'audio/ogg' : wav ? 'audio/wav' : 'audio/mpeg', milliseconds, reckoned)).handle
  }

  AIL_close_stream(stream: number): void {
    const voice = this.stream(stream)
    if (!voice) return
    this.files!.close(voice.file)
    if (voice.status === DONE && voice.told) this.order({ do: 'leave', handle: stream })
    this.release(stream)
    this.flush()
  }

  AIL_start_stream(stream: number): void {
    const voice = this.stream(stream)
    if (!voice) return
    voice.place = 0
    voice.since = this.now()
    voice.status = PLAYING
    voice.mix(this.listener)
    const piece = this.pieceOf(voice.file)
    this.order({ do: 'stream', handle: stream, file: piece.slice(0, piece.size, voice.type), loop: voice.loops !== 1, place: this.tell(voice, 0) })
    this.flush()
  }

  AIL_pause_stream(stream: number, onoff: number): void {
    const voice = this.stream(stream)
    if (!voice || voice.status !== (onoff ? PLAYING : STOPPED)) return
    const now = this.now()
    voice.place = voice.position(now)
    voice.since = now
    voice.status = onoff ? STOPPED : PLAYING
    this.order({ do: 'pause', handle: stream, pause: onoff !== 0 })
    this.flush()
  }

  AIL_stream_volume_pan(stream: number, volume: Ref<number> | null, pan: Ref<number> | null): void {
    const voice = this.stream(stream)
    if (volume) volume.value = voice?.volume ?? 0
    if (pan) pan.value = voice?.pan ?? 0
  }
  AIL_set_stream_volume_pan(stream: number, volume: number, pan: number): void {
    const voice = this.stream(stream)
    if (voice) voice.pan = pan
    this.setVolume(voice, volume)
  }

  AIL_set_stream_loop_count(stream: number, count: number): void {
    const voice = this.stream(stream)
    if (voice) voice.loops = count === 0 ? Infinity : count
  }
  AIL_stream_loop_count(stream: number): number {
    const voice = this.stream(stream)
    return voice ? voice.loops - Math.floor(voice.position(this.now()) / voice.milliseconds) : 0
  }
  AIL_stream_ms_position(stream: number, total: Ref<number> | null, current: Ref<number> | null): void {
    const voice = this.stream(stream)
    if (total) total.value = voice?.reckoned ?? 0
    if (current) current.value = voice ? Math.floor(voice.position(this.now()) % voice.milliseconds) : 0
  }
  AIL_register_stream_callback(stream: number, callback: ((stream: number) => void) | null): void { this.AIL_register_EOS_callback(stream, callback) }

  private enumerate(names: string[], next: Ref<number>, dest: Ref<number>, name: Ref<string>): number {
    if (next.value >= names.length) return 0
    name.value = names[next.value]!
    dest.value = ++next.value
    return 1
  }
  AIL_enumerate_3D_providers(next: Ref<number>, dest: Ref<number>, name: Ref<string>): number { return this.enumerate(PROVIDERS, next, dest, name) }
  AIL_open_3D_provider(_lib: number): number { return M3D_NOERR }
  AIL_close_3D_provider(_lib: number): void {}
  AIL_set_3D_speaker_type(_lib: number, _speaker_type: number): void {}
  AIL_enumerate_filters(next: Ref<number>, dest: Ref<number>, name: Ref<string>): number { return this.enumerate(FILTERS, next, dest, name) }

  AIL_open_3D_listener(_lib: number): number { return (this.listenerHandle = ++this.lastHandle) }
  AIL_close_3D_listener(_listener: number): void { this.listenerHandle = 0 }

  AIL_set_3D_position(obj: number, X: number, Y: number, Z: number): void {
    const at = obj === this.listenerHandle ? this.listener.at : this.sample3D(obj)?.at
    if (!at) return
    at.x = X
    at.y = Y
    at.z = Z
    this.touch()
  }

  AIL_set_3D_orientation(obj: number, X_face: number, Y_face: number, Z_face: number, X_up: number, Y_up: number, Z_up: number): void {
    if (obj !== this.listenerHandle) return
    // Miles' space is left-handed: right is up times face. In the game's, which is not, MilesAudioManager gives for up what is down.
    const { face, right, up } = this.listener
    face.x = X_face
    face.y = Y_face
    face.z = Z_face
    right.x = Y_up * Z_face - Z_up * Y_face
    right.y = Z_up * X_face - X_up * Z_face
    right.z = X_up * Y_face - Y_up * X_face
    const length = Math.hypot(right.x, right.y, right.z) || 1
    right.x /= length
    right.y /= length
    right.z /= length
    up.x = -X_up
    up.y = -Y_up
    up.z = -Z_up
  }

  AIL_set_3D_user_data(obj: number, index: number, value: number): void {
    const voice = this.voices.get(obj)
    if (voice) voice.userData[index] = value
  }
  AIL_3D_user_data(obj: number, index: number): number { return this.voices.get(obj)?.userData[index] ?? 0 }

  AIL_allocate_3D_sample_handle(): number { return this.add(handle => new Sample3D(handle)).handle }
  AIL_release_3D_sample_handle(sample: number): void { this.release(sample) }
  AIL_set_3D_sample_file(sample: number, file_image: Uint8Array): number {
    const voice = this.sample3D(sample)
    if (!voice) return 0
    if (voice.status === PLAYING) this.halt(voice)
    voice.occlusion = 0
    return this.setFile(voice, file_image)
  }
  AIL_start_3D_sample(sample: number): void { this.AIL_start_sample(sample) }
  AIL_stop_3D_sample(sample: number): void { this.AIL_stop_sample(sample) }
  AIL_resume_3D_sample(sample: number): void { this.AIL_resume_sample(sample) }
  AIL_set_3D_sample_volume(sample: number, volume: number): void { this.setVolume(this.sample3D(sample), volume) }
  AIL_3D_sample_playback_rate(sample: number): number { return this.AIL_sample_playback_rate(sample) }
  AIL_set_3D_sample_playback_rate(sample: number, playback_rate: number): void { this.AIL_set_sample_playback_rate(sample, playback_rate) }
  AIL_set_3D_sample_occlusion(sample: number, occlusion: number): void {
    const voice = this.sample3D(sample)
    if (voice) voice.occlusion = occlusion
  }
  AIL_set_3D_sample_distances(sample: number, max_dist: number, min_dist: number): void {
    const voice = this.sample3D(sample)
    if (!voice) return
    // Miles puts them right when they come the wrong way round, as MilesAudioManager gives them.
    voice.max_dist = Math.max(max_dist, min_dist)
    voice.min_dist = Math.min(max_dist, min_dist)
  }
  AIL_register_3D_EOS_callback(sample: number, EOS: ((sample: number) => void) | null): void { this.AIL_register_EOS_callback(sample, EOS) }
}

/** The part of the player's file in which this one lies, or its content if the game has written it. */
function pieceOf(file: File): Blob {
  const size = file.size()
  const inArchive = file instanceof StreamingArchiveFile
  const found = findDiskFile((inArchive ? file.m_file! : file).getName())
  if (found) return (found.folder as FilesFolder).piece(found.path, inArchive ? file.m_startingPos : 0, size)
  const bytes = new Uint8Array(size)
  file.seek(0, 0)
  file.read(bytes, size)
  return new Blob([bytes])
}

/** In the worker, before the engine is made. */
export function startMiles(link: Link): void {
  const miles = new Miles((orders, transfer) => link.send('miles', orders, transfer), () => performance.now(), pieceOf)
  MSS32.dll = miles
  setInterval(() => miles.serve(), SERVE)
}
