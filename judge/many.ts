/**
 * Many units in the port, without a screen: how many go, wait, are forgotten and arrive, and what the logic takes for it.
 *
 *   node judge/many.ts <folder of Zero Hour, with Generals in ZH_Generals> --scene block --count 2000 --large
 *
 * --scene places   each to a place of its own, by an order of its own
 *         block    all stand together and get one order
 *         armies   two blocks attack each other
 *         gap      a block of a tank, a lighter vehicle and a soldier in turns, through the narrowest place of the map; bridge: over a bridge; water: by the longest way round
 * --large          by the rules for large battles, else by the original's
 * --pro A,B2       with rules of src/engine/prorules.ts
 * --count 1000     in `armies` of each side. Several with commas are played one after the other, each in a process of its own
 * --kind 3,17      numbers of the list that --kinds prints, which has all that walks or drives and can be built, from the player's files
 * --map NAME       the folder of a map. Without it the largest that is played against others; --maps prints them with their size
 * --last 900       so many frames from the order on, or until all have arrived
 * --generals       the first game: <folder> is that of Generals
 * --json           one line for each game, for tables
 * --speed 100 --profile 60-200:out.cpuprofile --slow 16    as in judge/port.ts; frames count from the start of the game, the units stand from 30 on and get their order at 60
 */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import * as Engine from '../src/engine/all.ts'
import { kindsOf, lookAtMany, type Many, orderMany, placeMany, SCENES, type Standing } from '../tools/many.ts'
import { nodeFolder } from './disk.ts'
import { Speed } from './speed.ts'
import { start } from './start.ts'

const { G, HeadlessGameEngine, KindOfType, mountFolder, playGenerals, setStringInRegistry, Version } = Engine
const { values, positionals } = parseArgs({ allowPositionals: true, options: { scene: { type: 'string', default: 'block' }, large: { type: 'boolean', default: false }, pro: { type: 'string', default: '' }, count: { type: 'string', default: '1000' }, kind: { type: 'string', default: '' },
  generals: { type: 'boolean', default: false }, kinds: { type: 'boolean' }, map: { type: 'string' }, maps: { type: 'boolean' }, last: { type: 'string', default: '900' }, json: { type: 'boolean', default: false }, speed: { type: 'string' }, profile: { type: 'string' }, slow: { type: 'string' } } })
const [game] = positionals
const scene = SCENES.find(name => name === values.scene)
if (!game || !scene) throw new Error('usage: node judge/many.ts <folder of Zero Hour> --scene places|block|armies|gap|bridge|water --count 1000 [--large], see the head of this file')
const counts = values.count.split(',').map(Number)
if (counts.length > 1) {
  for (const count of counts) spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1), '--count', String(count)], { stdio: 'inherit' })
  process.exit()
}
const many: Many = { scene, count: counts[0]!, kinds: values.kind.split(',').filter(Boolean).map(Number) }

mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
G.TheVersion = new Version()
G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['many', '-headless'])

const all = kindsOf(Engine)
const maps = [...G.TheMapCache!].filter(([, map]) => map.m_isMultiplayer && map.m_isOfficial).map(([path, map]) => ({
  name: path.split(/[\\/]/).at(-2)!, across: Math.round(map.m_extent.hi.x - map.m_extent.lo.x), up: Math.round(map.m_extent.hi.y - map.m_extent.lo.y), players: map.m_numPlayers,
})).sort((a, b) => b.across * b.up - a.across * a.up || (a.name < b.name ? -1 : 1))
if (values.maps) for (const { name, across, up, players } of maps) console.log(`${name}: ${across} x ${up}, ${players} players`)
if (values.kinds) {
  all.forEach((kind, i) => {
    const is = Object.entries(KindOfType).filter(([name, bit]) => name.startsWith('KINDOF_') && bit >= 0 && bit < KindOfType.KINDOF_COUNT && kind.isKindOf(bit)).map(([name]) => name.replace('KINDOF_', '').toLowerCase())
    console.log(`${i} ${kind.getName()}: costs ${kind.friend_getBuildCost()}, takes ${Math.round(2 * kind.getTemplateGeometryInfo().getBoundingCircleRadius())}, crushes ${kind.getCrusherLevel()}, ${is.join(' ')}`)
  })
}
if (values.maps || values.kinds) process.exit()

const map = values.map ?? maps[0]!.name
// Two players whom nobody plays, so that nothing else happens.
start(`skirmish ${values.generals ? '' : 'US=1;SR=0;SC=50000;O=N;'}M=07maps/${map};MC=0;MS=0;SD=3;C=100;S=HA,1,0,TT,0,2,-1,-1,1:HB,2,0,TT,1,3,-1,-1,1:X:X:X:X:X:X:${values.large ? 'R1:' : ''}${values.pro ? `P${values.pro}:` : ''};`)
G.TheMessageStream!.propagateMessages()
const speed = values.speed || values.profile || values.slow ? new Speed(Number(values.speed ?? 1e6), values.profile, values.slow) : null
/** Milliseconds of the processor for one frame, without what other programs take. */
async function frame(): Promise<number> {
  speed?.begin()
  const used = process.threadCpuUsage()
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  G.TheGameLogic!.UPDATE()
  const { user, system } = process.threadCpuUsage(used)
  if (speed) await speed.end()
  return (user + system) / 1000
}
while (G.TheGameLogic!.getFrame() < 30) await frame()

const running = placeMany(Engine, many, all)
while (G.TheGameLogic!.getFrame() < 60) await frame()
orderMany(Engine, running)
const times: number[] = []
const share = (list: number[], part: number): number => (list.length === 0 ? NaN : [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))]!)
const rules = values.large ? 'large battles' : 'original'
const { near, distance, way, units } = running
if (!values.json) {
  console.log(`${scene}, ${units.length} units, kinds ${running.kinds.join(', ')}, rules: ${rules}, ${map}${distance ? `, ${Math.round(distance)} to go, ${Math.round(way)} by the way of one, there within ${Math.round(near)}` : ''}`)
  console.log('  frame   alive started waiting    gone arrived gave up |  logic: 50%     95%     99%  longest')
}
const last = Number(values.last), looks = new Map<number, Standing>()
let now = lookAtMany(Engine, running), shown = 0
for (let i = 1; i <= last; i++) {
  times.push(await frame())
  now = lookAtMany(Engine, running)
  looks.set(i, now)
  const isOver = i === last || (scene !== 'armies' && now.arrived === now.alive) || now.alive === 0
  if (!values.json && (isOver || [1, 30, 90].includes(i) || i % 300 === 0)) {
    const part = times.slice(shown)
    shown = i
    console.log([i, now.alive, now.started, now.waiting, now.went, now.arrived, now.gaveUp].map(n => String(n).padStart(8)).join('').slice(1) + ' |' + [0.5, 0.95, 0.99, 1].map(p => share(part, p).toFixed(1).padStart(9)).join(''))
  }
  if (isOver) break
}
await speed?.finish()
const arrivals = units.filter(unit => unit.arrived >= 0).map(unit => unit.arrived)
const result = {
  scene, rules, map, units: units.length, startedInASecond: looks.get(30)?.started ?? now.started, neverWent: units.filter(unit => unit.went < 0 && unit.arrived < 0).length, arrived: now.arrived, gaveUp: now.gaveUp, alive: now.alive, frames: now.frame,
  arrivedHalf: share(arrivals, 0.5), arrived95: share(arrivals, 0.95), logic: [0.5, 0.95, 0.99, 1].map(p => Number(share(times, p).toFixed(1))),
}
if (values.json) console.log(JSON.stringify(result))
else {
  console.log(`${result.startedInASecond} of ${units.length} have a way within a second, ${result.neverWent} never go, ${result.arrived} are there at the end and ${result.gaveUp} stand elsewhere${arrivals.length ? `; half of those that arrive are there after ${result.arrivedHalf} frames, 95 of 100 after ${result.arrived95}` : ''}`)
  console.log(`the logic takes ${result.logic[0]} ms in the middle, ${result.logic[1]} for 95 of 100, ${result.logic[3]} at most`)
}
