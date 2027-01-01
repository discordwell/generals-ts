/**
 * Holds being inside of something in the Rust engine (rust/contain) against this one. This engine begins a skirmish, puts one thing of each kind that holds others beside the next, with people in it and an enemy before it, and saves the game.
 * Then judge/rustframes.ts lets both engines go on from there and says which object parts from its twin, in which field.
 *
 *   node judge/rustinside.ts <folder of Zero Hour, with Generals in ZH_Generals> [--frames 60] [--each 2] [--before 30] [--only TunnelContain,GarrisonContain] [--keep FILE.sav] [--guard] [-- WORDS FOR rustframes]
 *
 * --guard: three soldiers more beside each tunnel, who are told to guard the tunnels, and how they stand at the end. --each: so many things of each class. --before: so many frames pass before the game is saved. Behind `--` stands what rustframes takes, such as --turns GarrisonContain --parts "".
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  CommandSourceType, Coord3D, G, GlobalDataFile, GuardMode, HeadlessGameEngine, KindOfType, mountFolder, type Object as Thing, OpenContainModuleData, ParachuteContainModuleData, type Player, SaveCode, SaveFileType, setStringInRegistry, type ThingTemplate, Version, XferDisk,
} from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const split = process.argv.indexOf('--'), words = process.argv.slice(2, split < 0 ? undefined : split), rest = split < 0 ? [] : process.argv.slice(split + 1)
const { values, positionals: [game] } = parseArgs({ args: words, allowPositionals: true, options: {
  frames: { type: 'string', default: '60' }, each: { type: 'string', default: '2' }, before: { type: 'string', default: '30' }, only: { type: 'string', default: '' }, keep: { type: 'string' }, guard: { type: 'boolean' },
} })
if (!game) throw new Error('usage: node judge/rustinside.ts <folder of Zero Hour>')
const root = resolve(import.meta.dirname, '..')

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
mountMaps(join(root, 'maps'))
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
start('skirmish US=1;M=07maps/meridian;MC=0;MS=0;SD=7;C=100;SR=0;SC=10000;O=N;S=HPlayer,0,0,TT,-1,2,0,-1,1:HOther,0,0,TT,-1,3,1,-1,1:X:X:X:X:X:X:;')
G.TheMessageStream!.propagateMessages()
const logic = G.TheGameLogic!
const pass = (frames: number): void => {
  for (let left = frames; left > 0; left--) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
  }
}
while (!logic.isInGame() || logic.getFrame() < 5) pass(1)

const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!).filter(player => player.isPlayableSide())
const [mine, other] = players as [Player, Player]
const all: ThingTemplate[] = []
for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) all.push(it.getFinalOverride())
const isKind = (it: ThingTemplate, kind: KindOfType): boolean => it.isKindOf(kind)
const soldiers = all.filter(it => isKind(it, KindOfType.KINDOF_INFANTRY) && isKind(it, KindOfType.KINDOF_CAN_ATTACK) && it.getRawTransportSlotCount() === 1 && it.isBuildableItem())
const backs = all.filter(it => isKind(it, KindOfType.KINDOF_PORTABLE_STRUCTURE))
const tank = all.find(it => isKind(it, KindOfType.KINDOF_VEHICLE) && isKind(it, KindOfType.KINDOF_CAN_ATTACK) && it.isBuildableItem() && !isKind(it, KindOfType.KINDOF_AIRCRAFT) && it.calcCostToBuild(mine) > 600)!
const put = (it: ThingTemplate, player: Player, x: number, y: number, high = 0): Thing => {
  const thing = G.TheThingFactory!.newObject(it, player.getDefaultTeam())!
  thing.setPosition(new Coord3D(x, y, Math.fround(G.TheTerrainLogic!.getGroundHeight(x, y) + high)))
  if (thing.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(thing)
  for (const module of thing.getBehaviorModules()) module.getCreate()?.onBuildComplete()
  return thing
}

// Of each class of containers the first few things of each size, in rows over the middle of the map.
const only = values.only === '' ? null : new Set(values.only.split(','))
const taken = new Map<string, number>()
let [x, y, widest] = [600, 600, 0]
const names = new Map<number, string>(), guards: Thing[] = []
for (const template of all) {
  const data = template.getBehaviorModuleInfo().m_info.map(({ second }) => second).find(data => data instanceof OpenContainModuleData)
  if (!data) continue
  const name = data.constructor.name.replace(/ModuleData$/, ''), count = taken.get(name) ?? 0
  if ((only && !only.has(name)) || count >= Number(values.each)) continue
  const radius = template.getTemplateGeometryInfo().getBoundingCircleRadius()
  if (radius > 120) continue
  const space = radius + 130
  if (x + 2 * space > 3000) [x, y, widest] = [600, y + widest, 0]
  const at = [x + space, y + space] as const
  const holder = put(template, mine, ...at, data instanceof ParachuteContainModuleData ? 260 : 0), contain = holder.getContain()
  if (!contain) continue
  for (const kinds of [backs, soldiers]) {
    for (let guest = 0; guest < 3; guest++) {
      const rider = put(kinds[(guest + count) % kinds.length]!, mine, at[0] + 20 * guest, at[1] + radius + 20)
      if (contain.isValidContainerFor(rider, true)) contain.addToContain(rider)
      else logic.destroyObject(rider)
    }
  }
  if (values.guard && name === 'TunnelContain') for (let guard = 0; guard < 3; guard++) guards.push(put(soldiers[guard % soldiers.length]!, mine, at[0] + 20 * guard, at[1] - radius - 30))
  const enemy = put(tank, other, at[0] + radius + 90, at[1])
  enemy.getBodyModule()!.setMaxHealth(100000)
  enemy.setOrientation(Math.PI)
  names.set(holder.getID(), name)
  taken.set(name, count + 1)
  x += 2 * space
  widest = Math.max(widest, 2 * space)
}
for (const it of guards) it.getAI()!.aiGuardTunnelNetwork(GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
pass(Number(values.before))
console.log([...taken].map(([name, count]) => `${count} ${name}`).join(', '))
console.log([...names].map(([id, name]) => `${id} ${name}: ${logic.findObjectByID(id)?.getContain()?.getContainCount() ?? 'gone'}`).join(', '))

const folder = mkdtempSync(join(tmpdir(), 'rustinside-')), file = values.keep ?? join(folder, 'inside.sav')
if (G.TheGameState!.saveGame('inside.sav', 'inside', SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error('it cannot be saved')
writeFileSync(file, XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory('inside.sav'))!)
try {
  execFileSync(process.execPath, [join(root, 'judge/rustframes.ts'), game, file, '--last', `${logic.getFrame() + Number(values.frames)}`, ...guards.length > 0 ? ['--show', guards.map(it => it.getID()).join()] : [], ...rest], { stdio: 'inherit' })
} finally {
  rmSync(folder, { recursive: true })
}
process.exit(0)
