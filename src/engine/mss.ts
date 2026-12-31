// The Miles Sound System, mss32.dll, as MilesAudioManager calls it. src/browser/miles.ts plays. Without a screen there is none: then MSS32.dll is null.
//
// - A handle is a number, and 0 is NULL. Each function lets a 0 pass and does nothing.
// - `F32 *volume` and the like are a Ref or null.
// - A file image is the Uint8Array of a whole WAV file. The same array is the same sound: whoever plays keeps what it made of it until AIL_mem_free_lock or freeImage says that it is gone.
// - A callback comes between two frames of the engine, never inside of a call. In the original it comes from another thread at any time.

import type { File } from './all.ts'
import type { IDirectSound } from './dsound.ts'
import type { Ref } from './ref.ts'

export type HSAMPLE = number
export type HSTREAM = number
export type HAUDIO = number
export type HPROVIDER = number
export type HPROENUM = number
export type HDIGDRIVER = number
export type H3DPOBJECT = number
export type H3DSAMPLE = H3DPOBJECT

export const HPROENUM_FIRST = 0
export const M3D_NOERR = 0

export const WAVE_FORMAT_PCM = 1
export const WAVE_FORMAT_IMA_ADPCM = 0x11

export const DP_ASI_DECODER = 0
export const DP_FILTER = 1
export const DP_MERGE = 2

export const AIL_3D_2_SPEAKER = 0
export const AIL_3D_HEADPHONE = 1
export const AIL_3D_SURROUND = 2
export const AIL_3D_4_SPEAKER = 3
export const AIL_3D_51_SPEAKER = 4
export const AIL_3D_71_SPEAKER = 5

export class AILSOUNDINFO {
  format = 0
  data_ptr: Uint8Array | null = null
  data_len = 0
  rate = 0
  bits = 0
  channels = 0
  samples = 0
  block_size = 0
  initial_ptr: Uint8Array | null = null

  set(that: AILSOUNDINFO): void { Object.assign(this, that) }
}

export type AILSAMPLECB = (sample: HSAMPLE) => void
export type AIL3DSAMPLECB = (sample: H3DSAMPLE) => void
export type AILSTREAMCB = (stream: HSTREAM) => void
export type AIL_file_open_callback = (filename: string, file_handle: Ref<File | null>) => number
export type AIL_file_close_callback = (file_handle: File) => void
export type AIL_file_seek_callback = (file_handle: File, offset: number, type: number) => number
export type AIL_file_read_callback = (file_handle: File, buffer: Uint8Array, bytes: number) => number

export interface MilesSoundSystem {
  AIL_set_redist_directory(dir: string): void
  AIL_startup(): number
  AIL_shutdown(): void
  AIL_quick_startup(use_digital: boolean, use_MIDI: boolean, output_rate: number, output_bits: number, output_channels: number): number
  AIL_quick_handles(pdig: Ref<HDIGDRIVER> | null, pmdi: null, pdls: null): void
  AIL_quick_load_and_play(filename: string, loop_count: number, wait_request: number): HAUDIO
  AIL_quick_set_volume(audio: HAUDIO, volume: number, extravol: number): void
  AIL_quick_unload(audio: HAUDIO): void
  AIL_get_DirectSound_info(sample: HSAMPLE, lplpDS: Ref<IDirectSound | null> | null, lplpDSB: null): void
  AIL_set_file_callbacks(opencb: AIL_file_open_callback, closecb: AIL_file_close_callback, seekcb: AIL_file_seek_callback, readcb: AIL_file_read_callback): void

  AIL_WAV_info(data: Uint8Array, info: AILSOUNDINFO): number
  /** Makes a WAV file of 16 bits. */
  AIL_decompress_ADPCM(info: AILSOUNDINFO, outdata: Ref<Uint8Array | null>, outsize: Ref<number>): number
  AIL_mem_free_lock(ptr: Uint8Array): void
  /** `delete []` of the C++, for a file image that the game has made itself. */
  freeImage(ptr: Uint8Array): void

  AIL_allocate_sample_handle(dig: HDIGDRIVER): HSAMPLE
  AIL_release_sample_handle(sample: HSAMPLE): void
  AIL_init_sample(sample: HSAMPLE): void
  AIL_set_sample_file(sample: HSAMPLE, file_image: Uint8Array, block: number): number
  AIL_start_sample(sample: HSAMPLE): void
  AIL_stop_sample(sample: HSAMPLE): void
  AIL_resume_sample(sample: HSAMPLE): void
  AIL_sample_volume_pan(sample: HSAMPLE, volume: Ref<number> | null, pan: Ref<number> | null): void
  AIL_set_sample_volume_pan(sample: HSAMPLE, volume: number, pan: number): void
  AIL_sample_playback_rate(sample: HSAMPLE): number
  AIL_set_sample_playback_rate(sample: HSAMPLE, playback_rate: number): void
  AIL_set_sample_processor(sample: HSAMPLE, pipeline_stage: number, provider: HPROVIDER): HPROVIDER
  AIL_set_filter_sample_preference(sample: HSAMPLE, name: string, val: number): void
  AIL_set_sample_user_data(sample: HSAMPLE, index: number, value: number): void
  AIL_sample_user_data(sample: HSAMPLE, index: number): number
  AIL_register_EOS_callback(sample: HSAMPLE, EOS: AILSAMPLECB | null): void

  AIL_open_stream(dig: HDIGDRIVER, filename: string, stream_mem: number): HSTREAM
  AIL_close_stream(stream: HSTREAM): void
  AIL_start_stream(stream: HSTREAM): void
  AIL_pause_stream(stream: HSTREAM, onoff: number): void
  AIL_stream_volume_pan(stream: HSTREAM, volume: Ref<number> | null, pan: Ref<number> | null): void
  AIL_set_stream_volume_pan(stream: HSTREAM, volume: number, pan: number): void
  AIL_set_stream_loop_count(stream: HSTREAM, count: number): void
  AIL_stream_loop_count(stream: HSTREAM): number
  AIL_stream_ms_position(stream: HSTREAM, total_milliseconds: Ref<number> | null, current_milliseconds: Ref<number> | null): void
  AIL_register_stream_callback(stream: HSTREAM, callback: AILSTREAMCB | null): void

  AIL_enumerate_3D_providers(next: Ref<HPROENUM>, dest: Ref<HPROVIDER>, name: Ref<string>): number
  AIL_open_3D_provider(lib: HPROVIDER): number
  AIL_close_3D_provider(lib: HPROVIDER): void
  AIL_set_3D_speaker_type(lib: HPROVIDER, speaker_type: number): void
  AIL_enumerate_filters(next: Ref<HPROENUM>, dest: Ref<HPROVIDER>, name: Ref<string>): number
  AIL_open_3D_listener(lib: HPROVIDER): H3DPOBJECT
  AIL_close_3D_listener(listener: H3DPOBJECT): void
  AIL_set_3D_position(obj: H3DPOBJECT, X: number, Y: number, Z: number): void
  AIL_set_3D_orientation(obj: H3DPOBJECT, X_face: number, Y_face: number, Z_face: number, X_up: number, Y_up: number, Z_up: number): void
  AIL_set_3D_user_data(obj: H3DPOBJECT, index: number, value: number): void
  AIL_3D_user_data(obj: H3DPOBJECT, index: number): number

  AIL_allocate_3D_sample_handle(lib: HPROVIDER): H3DSAMPLE
  AIL_release_3D_sample_handle(sample: H3DSAMPLE): void
  AIL_set_3D_sample_file(sample: H3DSAMPLE, file_image: Uint8Array): number
  AIL_start_3D_sample(sample: H3DSAMPLE): void
  AIL_stop_3D_sample(sample: H3DSAMPLE): void
  AIL_resume_3D_sample(sample: H3DSAMPLE): void
  AIL_set_3D_sample_volume(sample: H3DSAMPLE, volume: number): void
  AIL_3D_sample_playback_rate(sample: H3DSAMPLE): number
  AIL_set_3D_sample_playback_rate(sample: H3DSAMPLE, playback_rate: number): void
  AIL_set_3D_sample_occlusion(sample: H3DSAMPLE, occlusion: number): void
  AIL_set_3D_sample_distances(sample: H3DSAMPLE, max_dist: number, min_dist: number): void
  AIL_register_3D_EOS_callback(sample: H3DSAMPLE, EOS: AIL3DSAMPLECB | null): void
}

export const MSS32: { dll: MilesSoundSystem | null } = { dll: null }
