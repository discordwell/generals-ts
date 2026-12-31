/**
 * Plays a recording in the port with the sound manager, but without a loudspeaker, and writes down each call to the Miles Sound System, one in a line behind the frame of the
 * logic. The reference writes the same with tools/original/sound.ts, and compare-sound.ts holds the two against each other. The clock of the sounds goes on by a 30th of a
 * second with each frame.
 *
 *   node judge/sound.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> <camera file> <output> [--last 100] [--dump file] [--orders 7]
 *
 * With --dump it also writes the state of the logic, as judge/port.ts does. The camera file has lines of three numbers, frame, x and y: from this frame on the camera looks at this place. When the file is not there it is made: the places of the fights.
 * A word behind the frame is an order to the sound manager (obey() lists them). --orders makes such lines too, with this number as the seed: a battle alone has hardly any speech and
 * sounds of the interface, and never pauses or changes a volume.
 */
import { createWriteStream, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Miles } from '../src/browser/miles.ts'
import { AudioAffect, AudioEventRTS, AudioFileCache, AudioHandleSpecialValues, type AudioManager, AudioType, Coord3D, G, HeadlessGameEngine, MilesAudioManager, RecorderModeType, mountFolder, setStringInRegistry } from '../src/engine/all.ts'
import { MSS32, type MilesSoundSystem } from '../src/engine/mss.ts'
import { nodeFolder, textFile } from './disk.ts'
import { XferJudge } from './dump.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { last: { type: 'string' }, dump: { type: 'string' }, orders: { type: 'string' } } })
const [game, recording, cameraFile, output] = positionals
if (!game || !recording || !cameraFile || !output) throw new Error('usage: node judge/sound.ts <folder of Zero Hour> <recording.rep> <camera file> <output> [--last 100] [--orders 7]')

let time = 0
const miles = new Miles(() => {}, () => time, () => new Blob([]))
const out = createWriteStream(output)
const bits = new DataView(new ArrayBuffer(4))
const write = (text: string): void => void out.write(`${G.TheGameLogic?.getFrame() ?? 0} ${text}\n`)

/** These take floats, which are written bit by bit, from the second argument on. */
const FLOATS = /volume|distances|occlusion|position|orientation|preference/
const say = (name: string, value: unknown, at: number): string => {
  if (value instanceof Uint8Array) return `[${value.length}]`
  if (value === null) return 'null'
  if (typeof value === 'object') return '&'
  if (typeof value === 'function') return 'callback'
  if (typeof value !== 'number') return String(value).replace('\\\\', '\\')
  if (at === 0 || !FLOATS.test(name)) return String(value)
  bits.setFloat32(0, value)
  return bits.getUint32(0).toString(16).padStart(8, '0')
}
MSS32.dll = new Proxy(miles, {
  get(target, name: keyof MilesSoundSystem) {
    const call = target[name] as (...args: unknown[]) => unknown
    if (!name.startsWith('AIL_')) return call
    return (...args: unknown[]) => {
      write(`${name} ${args.map((value, at) => say(name, value, at)).join(' ')}`)
      return call.apply(target, args)
    }
  },
})

const { openFile } = AudioFileCache.prototype
AudioFileCache.prototype.openFile = function (event: AudioEventRTS) {
  write(`openFile ${event.getEventName()} ${[event.getAttackFilename(), event.getFilename(), event.getDecayFilename()][event.getNextPlayPortion()]?.replace('\\\\', '\\')}`)
  return openFile.call(this, event)
}

// Each sound that the game asks for, also when nobody hears it: it may draw random numbers.
const { addAudioEvent } = MilesAudioManager.prototype
MilesAudioManager.prototype.addAudioEvent = function (event) {
  write(`addAudioEvent ${event!.getEventName()}`)
  return addAudioEvent.call(this, event)
}

mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')

class SoundEngine extends HeadlessGameEngine {
  override createAudioManager(): AudioManager { return new MilesAudioManager() }
}
const engine = new SoundEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])

mountFolder(G.TheRecorder!.getReplayDir(), nodeFolder(dirname(resolve(recording))))
if (!G.TheRecorder!.playbackFile(basename(recording))) throw new Error('the recording cannot be opened')
G.TheMessageStream!.propagateMessages()

const known = existsSync(cameraFile) ? readFileSync(cameraFile, 'utf8').trim().split('\n').map(line => line.split(' ')) : null
const made: string[] = []
let next = 0
const camera = new Coord3D()
G.TheTacticalView!.get3DCameraPosition = () => camera

/** Where somebody was hurt last. */
function fight(): Coord3D | null {
  let latest = 0
  let place: Coord3D | null = null
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    const when = object.getBodyModule()?.getLastDamageTimestamp() ?? 0
    if (when === 0xffffffff || when <= latest) continue
    latest = when
    place = object.getPosition()
  }
  return place
}

const handles: number[] = []
function obey([order = '', name = '', second = '', third = '']: string[]): void {
  const audio = G.TheAudio!
  const add = (event: AudioEventRTS): void => {
    handles.push(audio.addAudioEvent(event))
    write(`handle ${handles.at(-1)}`)
  }
  const event = new AudioEventRTS(name)
  const which = Number(name) as AudioAffect
  switch (order) {
    case 'play': return add(event)
    case 'insist':
      event.setUninterruptable(true)
      return add(event)
    case 'at': return add(AudioEventRTS.of_Coord3D(name, new Coord3D(Number(second), Number(third), 0)))
    case 'force': return audio.friend_forcePlayAudioEventRTS(event)
    case 'remove': return audio.removeAudioEvent(handles.at(-1 - which) ?? 0)
    case 'kill': return audio.killAudioEventImmediately(handles.at(-1 - which) ?? 0)
    case 'drop': return audio.removeAudioEvent_AsciiString(name)
    case 'music': return audio.removeAudioEvent(which)
    case 'next': return audio.nextMusicTrack()
    case 'previous': return audio.prevMusicTrack()
    case 'override': return audio.setAudioEventVolumeOverride(name, Number(second) / 4)
    case 'muted': return audio.removeDisabledEvents()
    case 'volume': return audio.setVolume(Number(second) / 4, which)
    case 'stop': return audio.stopAudio(which)
    case 'pause': return audio.pauseAudio(which)
    case 'resume': return audio.resumeAudio(which)
    case 'reset': return audio.reset()
    case 'ask': {
      bits.setFloat32(0, audio.getAudioLengthMS(event))
      const length = bits.getUint32(0).toString(16).padStart(8, '0')
      const playing = handles.filter(handle => audio.isCurrentlyPlaying(handle)).map(handle => ` ${handle}`).join('')
      const track = audio.getMusicTrackName()
      return write(`ask ${length} ${audio.isMusicPlaying() ? 1 : 0} ${track} ${audio.hasMusicTrackCompleted(track, 1) ? 1 : 0}${playing}`)
    }
  }
  throw new Error(`the camera file has an unknown order: ${order}`)
}

let seed = Number(values.orders ?? 0)
const random = (count: number): number => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) % 65521 % count
const pick = <T>(list: readonly T[]): T => list[random(list.length)]!
let events: Record<AudioType, string[]> | null = null

/** One order or a pair of them, most often a new sound. */
function invent(place: Coord3D | null): string[] {
  if (!events) {
    events = { [AudioType.AT_Music]: [], [AudioType.AT_Streaming]: [], [AudioType.AT_SoundEffect]: [] }
    for (const [name, info] of G.TheAudio!.getAllAudioEvents()) events[info!.m_soundType].push(name)
  }
  const { AudioAffect_All, AudioAffect_Music, AudioAffect_Sound, AudioAffect_Sound3D, AudioAffect_Speech, AudioAffect_SystemSetting } = AudioAffect
  const all = [AudioAffect_Music, AudioAffect_Sound, AudioAffect_Sound3D, AudioAffect_Speech, AudioAffect_All]
  const [music, speech, effect] = [pick(events[AudioType.AT_Music]), pick(events[AudioType.AT_Streaming]), pick(events[AudioType.AT_SoundEffect])]
  const x = Math.round((place?.x ?? 500) + random(400) - 200)
  const y = Math.round((place?.y ?? 500) + random(400) - 200)
  switch (random(24)) {
    case 0: return [`play ${music}`]
    case 1: return [`music ${pick([AudioHandleSpecialValues.AHSV_StopTheMusic, AudioHandleSpecialValues.AHSV_StopTheMusicFade])}`, `play ${music}`]
    case 2: return [pick(['next', 'previous'])]
    case 3: return [`insist ${speech}`]
    case 4: return [`force ${pick([speech, effect])}`]
    case 5: return [`remove ${random(6)}`]
    case 6: return [`kill ${random(6)}`]
    case 7: return [`play ${effect}`, `drop ${effect}`]
    case 8: return [`override ${effect} ${random(5)}`, `at ${effect} ${x} ${y}`]
    case 9: return [`at ${effect} ${x} ${y}`, `override ${effect} ${pick([-4, 0, 2])}`, 'muted']
    case 10: return [`volume ${pick(all) | pick([0, AudioAffect_SystemSetting])} ${1 + random(4)}`]
    case 11: return [`pause ${pick(all)}`]
    case 12: return [`resume ${pick(all)}`]
    case 13: return [`resume ${AudioAffect_All}`]
    case 14: return random(4) === 0 ? [`stop ${pick(all)}`] : [`ask ${pick([speech, effect])}`]
    case 15: return random(10) === 0 ? ['reset'] : [`ask ${speech}`]
    case 16: case 17: return [`play ${speech}`]
    case 18: case 19: return [`at ${effect} ${x} ${y}`]
    default: return [`play ${effect}`]
  }
}

function look(frame: number): void {
  if (!known) {
    const place = frame % 150 === 0 || values.orders ? fight() : null
    if (place && frame % 150 === 0) made.push(`${frame} ${Math.round(place.x)} ${Math.round(place.y)}`)
    if (values.orders && frame > 0 && random(8) === 0) made.push(...invent(place).map(order => `${frame} ${order}`))
  }
  const lines = known ?? made.slice(next).map(line => line.split(' '))
  let i = known ? next : 0
  for (; i < lines.length && Number(lines[i]![0]) <= frame; i++, next++) {
    const [, x, y] = lines[i]!
    if (Number.isNaN(Number(x))) {
      obey(lines[i]!.slice(1))
      continue
    }
    G.TheTacticalView!.setPosition(new Coord3D(Number(x), Number(y), 0))
    camera.set_Real_Real_Real(Number(x), Number(y) - 200, 300)
  }
}

const dump = values.dump ? new XferJudge(textFile(values.dump), undefined) : null
const last = Number(values.last ?? Infinity)
const playing = (): boolean => G.TheRecorder!.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder!.m_nextFrame !== 0xffffffff
let frames = 0
while (playing() && G.TheGameLogic!.getFrame() <= last) {
  look(G.TheGameLogic!.getFrame())
  time = (++frames * 1000) / 30
  miles.serve(0)
  G.TheAudio!.UPDATE()
  G.TheGameClient!.updateHeadless()
  G.TheGameLogic!.UPDATE()
  dump?.frame()
}
if (!known) writeFileSync(cameraFile, `${made.join('\n')}\n`)
await dump?.finish()
await new Promise(done => out.end(done))
console.log(`${frames} frames, the logic stands at frame ${G.TheGameLogic!.getFrame()}`)
