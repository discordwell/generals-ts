/**
 * Plays a recording in the port with the sound manager, but without a loudspeaker, and writes down each call to the Miles Sound System, one in a line behind the frame of the
 * logic. The reference writes the same with tools/original/sound.patch, and compare-sound.ts holds the two against each other. The clock of the sounds goes on by a 30th of a
 * second with each frame.
 *
 *   node judge/sound.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> <camera file> <output> [--last 100] [--dump file]
 *
 * With --dump it also writes the state of the logic, as judge/port.ts does. The camera file has lines of three numbers, frame, x and y: from this frame on the camera looks at this place. When the file is not there it is made: the places of the fights.
 */
import { createWriteStream, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Miles } from '../src/browser/miles.ts'
import { type AudioEventRTS, AudioFileCache, type AudioManager, Coord3D, G, HeadlessGameEngine, MilesAudioManager, RecorderModeType, mountFolder, setStringInRegistry } from '../src/engine/all.ts'
import { MSS32, type MilesSoundSystem } from '../src/engine/mss.ts'
import { nodeFolder } from './disk.ts'
import { XferJudge } from './dump.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { last: { type: 'string' }, dump: { type: 'string' } } })
const [game, recording, cameraFile, output] = positionals
if (!game || !recording || !cameraFile || !output) throw new Error('usage: node judge/sound.ts <folder of Zero Hour> <recording.rep> <camera file> <output> [--last 100]')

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

const known = existsSync(cameraFile) ? readFileSync(cameraFile, 'utf8').trim().split('\n').map(line => line.split(' ').map(Number)) : null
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

function look(frame: number): void {
  let place: { x: number; y: number } | null = null
  if (known) {
    while (next < known.length && known[next]![0]! <= frame) {
      const [, x, y] = known[next++]!
      place = { x: x!, y: y! }
    }
  } else if (frame % 150 === 0) {
    place = fight()
    if (place) {
      place = { x: Math.round(place.x), y: Math.round(place.y) }
      made.push(`${frame} ${place.x} ${place.y}`)
    }
  }
  if (!place) return
  const at = new Coord3D(place.x, place.y, 0)
  G.TheTacticalView!.setPosition(at)
  camera.set_Real_Real_Real(place.x, place.y - 200, 300)
}

const dump = values.dump ? new XferJudge(values.dump, undefined) : null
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
