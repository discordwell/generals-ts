/**
 * What the two engines give to eye and ear in the same battle: each sound, particle system, mark on the radar, voice of the headquarters, line and decal by its name, and how often. By the rules Original the battle is the same for minutes, so the
 * numbers have to be too: what one engine has and the other has not was forgotten.
 *
 *   FAST=1 rust/x wasm web && node judge/heard.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;M=07maps/...;S=..." [--last 9000] [--all]
 *
 * --all: also what is the same in both.
 * --zoo: with one of everything that can be built for each player and orders for all of them (judge/zoo.ts). The two battles are no longer the same soon, so only what one engine has often and the other never says something.
 */
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Drawable, EvaMessage, G, GlobalDataFile, HeadlessGameEngine, mountFolder, RadarEventType, setStringInRegistry, TerrainDecalType, Version } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'
import { Zoo } from './zoo.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { start: { type: 'string', default: '' }, last: { type: 'string', default: '9000' }, all: { type: 'boolean', default: false }, zoo: { type: 'boolean', default: false }, kinds: { type: 'string' } } })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/heard.ts <folder of Zero Hour> --start "skirmish ..."') })())

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = await rustLogic([game, join(game, 'ZH_Generals')], 1)
engine.init_int_char(2, ['port', '-headless'])

/** By what it is, in both engines */
const counted = new Map<string, [typescript: number, rust: number]>()
let now = 0, isOn = false
const count = (what: string, name: string): void => {
  const key = `${what} ${name}`, numbers = counted.get(key) ?? [0, 0]
  counted.set(key, numbers)
  if (isOn) numbers[now]!++
}
/** Each call of this function says what it is before it is done. */
function watch<K extends string>(of: Record<K, unknown>, name: K, say: (...words: never[]) => void): void {
  const act = of[name] as (...words: never[]) => unknown
  of[name] = function (this: unknown, ...words: never[]) {
    say(...words)
    return act.apply(this, words)
  }
}
// Without loudspeakers it would say of each sound that it goes on, and whoever asks before he begins one would never do so.
G.TheAudio!.isCurrentlyPlaying = () => false
const nameOf = (names: object, number: number): string => Object.entries(names).find(([, value]) => value === number)?.[0] ?? String(number)
watch(G.TheAudio!, 'addAudioEvent', (sound: { getEventName(): string } | null) => sound?.getEventName() && sound.getEventName() !== 'NoSound' && count('sound', sound.getEventName()))
watch(G.TheParticleSystemManager!, 'createParticleSystem', (system: { getName(): string } | null) => system && count('particles', system.getName()))
watch(G.TheEva!, 'setShouldPlay', (message: number) => count('voice', nameOf(EvaMessage, message)))
watch(G.TheRadar!, 'createEvent', (_pos: unknown, event: number) => count('radar', nameOf(RadarEventType, event)))
watch(G.TheInGameUI!, 'message', (line: string) => count('line', line))
watch(G.TheInGameUI!, 'addFloatingText', () => count('floating', 'text'))
watch(G.TheInGameUI!, 'addWorldAnimation', () => count('floating', 'picture'))
watch(G.TheGameClient!, 'addScorch', () => count('ground', 'scorch'))
for (const name of ['setTintStatus', 'flashAsSelected', 'setAnimationLoopDuration', 'setAnimationCompletionTime', 'fadeIn', 'fadeOut', 'updateDrawableSupplyStatus', 'setInstanceScale', 'showSubObject'] as const) {
  watch(Drawable.prototype as unknown as Record<typeof name, unknown>, name, () => count('drawable', name))
}
watch(Drawable.prototype as unknown as Record<'setTerrainDecal', unknown>, 'setTerrainDecal', (type: number) => count('decal', nameOf(TerrainDecalType, type)))

const logic = G.TheGameLogic!
for (now of [0, 1]) {
  engine.m_logicElsewhere = now === 1 ? rust : null
  start(values.start)
  isOn = true
  const zoo = values.zoo ? new Zoo(now === 1 ? rust : null, values.kinds) : null
  do {
    zoo?.visit(logic.getFrame())
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    ;(engine.m_logicElsewhere ?? logic).UPDATE()
  } while (logic.getFrame() < Number(values.last) && logic.isInGame())
  isOn = false
  console.log(`${now === 1 ? 'Rust' : 'TypeScript'}: ${logic.getFrame()} frames`)
  if (logic.isInGame()) logic.clearGameData(false)
}
const rows = [...counted].filter(([, [here, there]]) => values.all ? here + there > 0 : here !== there).sort(([a], [b]) => (a < b ? -1 : 1))
for (const [name, [here, there]] of rows) console.log(`${String(here).padStart(7)} ${String(there).padStart(7)}  ${name}`)
console.log(`${rows.length} of ${counted.size} are not the same. First TypeScript, then Rust`)
process.exit()
