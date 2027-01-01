/**
 * The page of a guest without a page: src/guest over a real host (rust/host) in Node, over a line as bad as one likes. Somebody who watches reads the same match beside him, and what the guest's twins are is held against what he is told.
 *
 *   node judge/guest.ts <folder of Zero Hour, with Generals in ZH_Generals> [--computers 3] [--map "Tournament Continent"] [--level M] [--seconds 120] [--line 150/2] [--program FILE] [--seed 3]
 *
 * --line 150/2   milliseconds there and back, and of 100 packets so many lost: what comes behind a lost one on the same of the three lines waits for it, as with TCP
 * --many         for a match of more than eight: room for 64
 * --tell 60      every so many seconds what a frame takes and what memory there is, for a long match
 * --lose 60      after so many seconds he gives up, and from then on he watches the others with the whole map open
 * The guest gives orders too: his units go about the map, so that he sees others. Of these none may be here that nobody of his can see, and nothing that has no picture, by the rules of this page and not by what the host says: it is the proof on what really comes over the line.
 */
import './formany.ts'
import { spawn, spawnSync } from 'node:child_process'
import { connect, createServer, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Clock, Coord3D, G, GameMessage_Type, GlobalDataFile, HeadlessGameEngine, KindOfType, mountFolder, type Object as Thing, setStringInRegistry, Version } from '../src/engine/all.ts'
import { WATCHER } from '../src/guest/letters.ts'
import { GuestMatch } from '../src/guest/match.ts'
import { abreast } from '../src/net/abreast.ts'
import { HostedLine } from '../src/net/hosted.ts'
import { Guest, type Shown } from '../src/seen/guest.ts'
import { ahead, F, PLACE } from '../src/seen/row.ts'
import { M } from '../src/seen/world.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  computers: { type: 'string', default: '3' }, map: { type: 'string', default: 'Tournament Continent' }, level: { type: 'string', default: 'M' }, seconds: { type: 'string', default: '120' }, line: { type: 'string', default: '0/0' }, program: { type: 'string' }, seed: { type: 'string', default: '3' }, lose: { type: 'string', default: '0' }, tell: { type: 'string', default: '0' }, threads: { type: 'string', default: '2' }, many: { type: 'boolean', default: false },
} })
if (!given) throw new Error('usage: node judge/guest.ts <folder of Zero Hour> [--computers 3] [--line 150/2], see the head of this file')
const root = resolve(import.meta.dirname, '..'), game = resolve(given), folder = withOurMaps(given), env = { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals'), FAST: '1', THREADS: values.threads }
const [delay, loss] = values.line.split('/').map(Number) as [number, number], dice = new Dice(Number(values.seed)), LATE = 200

const program = values.program ? resolve(values.program) : spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).stdout.trim().split('\n').at(-1)!
const port = 8200 + Math.floor(Math.random() * 700), tickets = new Map<string, string>()
const host = spawn(program, ['play', `port=${port}`, 'people=1', 'watchers=1', `computers=${values.computers}`, `level=${values.level}`, `map=${values.map}`, `seed=${values.seed}`, 'save=build/host-guest'], { env, cwd: root, stdio: ['ignore', 'pipe', 'inherit'] })
process.on('exit', () => host.kill())
createInterface(host.stdout).on('line', line => {
  const [, slot, ticket] = /^ticket (\d+) ([0-9a-f]{32})/.exec(line) ?? []
  if (ticket) tickets.set(slot!, ticket)
  else console.log(`[host] ${line}`)
})
while (tickets.size < 2) await new Promise(done => setTimeout(done, 100))

/** A bad line to the host, for the guest alone. */
const proxy = createServer(from => {
  const to = connect(port, '127.0.0.1')
  const lead = (from: Socket, to: Socket): void => {
    let free = 0
    from.on('data', bytes => {
      const now = performance.now()
      free = Math.max(free, now + delay / 2 + (dice.chance(loss / 100) ? delay + LATE : 0))
      setTimeout(() => to.destroyed || to.write(bytes), free - now)
    })
    from.on('close', () => to.destroy())
    from.on('error', () => to.destroy())
  }
  from.setNoDelay(true)
  to.setNoDelay(true)
  lead(from, to)
  lead(to, from)
})
const bad = await new Promise<number>(done => proxy.listen(0, '127.0.0.1', () => done((proxy.address() as { port: number }).port)))

// The one who watches: he reads, and has no engine.
const bytesOf = (ticket: string): Uint8Array => Uint8Array.from({ length: 16 }, (_, i) => parseInt(ticket.slice(2 * i, 2 * i + 2), 16))
const watches = new HostedLine([abreast(`ws://127.0.0.1:${port}/play`)], bytesOf([...tickets].find(([slot]) => slot !== '0')![1]))
let truth: Guest | null = null
const countOfTruth = (): number => truth?.shown.size ?? 0
const countFrames = (): number => truth?.frame ?? 0
function watch(now: number): void {
  watches.step(now)
  const { setup } = watches
  // All of the map is in front of him, so places come as exactly as they are ever told.
  if (setup) watches.look({ x: setup.across / 2, y: setup.across / 2, across: setup.across, up: setup.across })
  watches.takeNews()
  for (const letter of watches.letters()) {
    if (!setup) continue
    if (letter.isFirst) truth = new Guest(setup.across, setup.wide * setup.high, WATCHER)
    truth?.read(letter.bytes)
    watches.confirm(...truth!.confirmation())
  }
}

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
Clock.QueryPerformanceCounter = () => performance.now()
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(root, 'maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['guest', '-headless'])
Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false })
const guest = GuestMatch.at([`ws://127.0.0.1:${bad}/play`], tickets.get('0')!, () => {}), logic = G.TheGameLogic!
guest.twins.allAwake = true

/** What he looks at comes first in the letters, and has to be right however much is told of the rest. */
const VIEW = 500
interface Counts { near: number; nearLost: number; ages: number[];  frames: number; twins: number; lost: number; health: number; missing: number; own: number; far: number[]; others: number; hidden: number; lit: number; unseen: number; drawless: number; leaked: number; old: number[]; byRule: number; unjudged: number; nearUnjudged: number; nearAges: number[] }
const counts: Counts = { near: 0, nearLost: 0, ages: [], frames: 0, twins: 0, lost: 0, health: 0, missing: 0, own: 0, far: [], others: 0, hidden: 0, lit: 0, unseen: 0, drawless: 0, leaked: 0, old: [], byRule: 0, unjudged: 0, nearUnjudged: 0, nearAges: [] }, times: number[] = []
/** So many distances are enough to say how far off they are, and a long match is looked at for what the page keeps. */
const MOST_KEPT = 200_000
/** Cells of the fog by which a side sees, and how far somebody goes while letters are on their way, in units of the map */
const CELLS = 60, UNDERWAY = 60
/** Frames: what was told since then is news. And so much later it is decided who could not be seen. */
const FRESH = 90, LATER = 150
/** What was wrong with whom, by the names of their kinds. */
const whom = new Map<string, number>()
const wrong = (what: string, { row }: Shown, x: number, y: number): void => {
  const name = `${what}: ${guest.twins.lists?.things.get(row[F.LOOK]!)?.getName()} of ${row[F.OWNER]} with the marks ${row[F.MARKS]}`, count = whom.get(name) ?? 0
  whom.set(name, count + 1)
  if (count === 0) whom.set(`${name} (first at ${x.toFixed(0)}, ${y.toFixed(0)} in frame ${guest.letters!.ran})`, 1)
}
/**
 * What came over the line against who can look there at all, which the page's own rules say and no letter: of the others nobody may be here who is farther from everybody on his side than that one sees. And the other way round nobody may be missing whom the one who watches is told of where this
 * player looks.
 */
const drawn = new Map<number, boolean>()
function drawsNothing(look: number): boolean {
  let is = drawn.get(look)
  if (is === undefined) drawn.set(look, is = guest.twins.lists?.things.get(look)?.m_drawModuleInfo.m_info.every(({ first }) => first === 'W3DDefaultDraw') ?? false)
  return is
}
const light = [0, 0, 0]
/** Of so many it says all that could say why. */
const TOLD = 5
let told = 0
const looked: { frame: number; x: number; y: number; range: number }[] = [], opened: typeof looked = []
/** Whom nobody can see as far as is known, and who was told how: that a superweapon stands may come a moment later than what it shows. */
const suspects: { frame: number; x: number; y: number; judge: (isByRule: boolean) => void }[] = []
function witness(): void {
  const { shown, cells, frame } = guest.letters!.guest!, all = truth!, me = G.ThePlayerList!.getLocalPlayer()!, index = me.getPlayerIndex(), { m_cellSize: size, m_cellCountX: wide } = G.ThePartitionManager!
  // Whoever is beaten sees the whole map from that moment on, before he is told that he watches now.
  if (guest.letters!.player === WATCHER || !me.isPlayerActive() || G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(me)) return void (suspects.length = 0)
  if (Math.abs(all.frame - frame) > 12) return
  // Where somebody has looked stays open for a while after he has gone.
  for (const list of [looked, opened]) while (list.length > 0 && list[0]!.frame < frame - G.TheWritableGlobalData!.m_unlookPersistDuration - 30) list.shift()
  for (let it: Thing | null = logic.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getControllingPlayer() === me) looked.push({ frame, x: it.getPosition()!.x, y: it.getPosition()!.y, range: it.getShroudClearingRange() + it.getGeometryInfo().getBoundingCircleRadius() })
  }
  const at = ({ row, frame: from }: Shown, axis: 0 | 1): number => ahead(row, frame - from, axis) / PLACE, STANDS = M.BUILDING | M.SHOT
  // By the original's rules a finished superweapon shows what stands around it to everybody, unless it hides (Object::look, ShroudRevealToAllRange).
  opened.push(...[...all.shown.values()].flatMap(other => {
    const template = guest.twins.lists?.things.get(other.row[F.LOOK]!), range = template?.getShroudRevealToAllRange() ?? 0
    return range > 0 && other.row[F.BUILT]! > 100 && !(other.row[F.MARKS]! & M.HIDDEN) ? [{ frame, x: at(other, 0), y: at(other, 1), range }] : []
  }))
  for (const { x, y, judge } of suspects.splice(0, suspects.findLastIndex(it => it.frame < frame - LATER) + 1)) judge(opened.some(eye => Math.hypot(eye.x - x, eye.y - y) <= eye.range + CELLS + UNDERWAY))
  const isMoving = ({ row }: Shown): boolean => row[F.OWNER] !== index && !(row[F.MARKS]! & STANDS) && row[F.LOOK]! > 0
  const others = [...shown.values()].filter(isMoving)
  // Where a satellite looks, or a strike will fall, stands a thing that has no picture: its own side alone may know of it, and a letter about it would tell what nobody can see.
  for (const other of shown.values()) {
    if (other.row[F.OWNER] === index || !drawsNothing(other.row[F.LOOK]!)) continue
    counts.drawless++
    wrong('draws nothing', other, at(other, 0), at(other, 1))
  }
  for (const other of others) {
    counts.others++
    const x = at(other, 0), y = at(other, 1)
    const isFar = (eye: { x: number; y: number; range: number }): boolean => Math.hypot(eye.x - x, eye.y - y) > eye.range + CELLS + UNDERWAY
    if (looked.some(eye => !isFar(eye))) continue
    if (opened.some(eye => !isFar(eye))) counts.byRule++
    else {
      // Told a moment ago, and there is such a one in truth: then he is told what he must not know. Else nobody has told him that it is gone, and his picture is old.
      const age = frame - other.frame, isTrue = [...all.shown.values()].some(true_ => true_.row[F.LOOK] === other.row[F.LOOK] && true_.row[F.OWNER] === other.row[F.OWNER] && Math.hypot(at(true_, 0) - x, at(true_, 1) - y) < UNDERWAY)
      const isLeak = age <= FRESH && isTrue, count = (isByRule: boolean): void => {
        if (isByRule) return void counts.byRule++
        counts.hidden++
        light[cell]!++
        if (isLeak) counts.leaked++
        if (isLeak && told < TOLD) console.log(`A LEAK: ${about}`), told++
        if (counts.old.length < MOST_KEPT) counts.old.push(age)
        wrong(isLeak ? 'LEAK, told now and true' : `nobody can see, ${age > FRESH ? 'told long ago' : 'told now'}, ${isTrue ? 'is there' : 'is not there'}`, other, x, y)
      }
      suspects.push({ frame, x, y, judge: count })
      let about = ''
      const cell = cells[Math.floor(y / size) * wide + Math.floor(x / size)]!
      if (isLeak && told < TOLD) {
        // All that could say why: does the host light this place for him, what has he himself, how far is it, and how do the two stand to each other.
        const his = G.ThePlayerList!.getNthPlayer(other.row[F.OWNER]!)!, mine: string[] = []
        for (let it: Thing | null = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me) mine.push(`${it.getTemplate()!.getName()} ${Math.hypot(it.getPosition()!.x - x, it.getPosition()!.y - y).toFixed(0)} away, sees ${it.getShroudClearingRange().toFixed(0)}`)
        const around = [...all.shown.values()].filter(it => Math.hypot(at(it, 0) - x, at(it, 1) - y) < 400 && it.row[F.MARKS]! & M.BUILDING && it.row[F.OWNER] !== 1).map(it => `${guest.twins.lists?.things.get(it.row[F.LOOK]!)?.getName()} of ${it.row[F.OWNER]} built ${it.row[F.BUILT]} marks ${it.row[F.MARKS]} ${Math.hypot(at(it, 0) - x, at(it, 1) - y).toFixed(0)} away`)
        about = `host's frame ${frame}: ${guest.twins.lists?.things.get(other.row[F.LOOK]!)?.getName()} of ${other.row[F.OWNER]} at ${x.toFixed(0)}, ${y.toFixed(0)}; the cell is ${cell} for him (2: he looks there); I am ${index}, ${me.getSide()}, he is ${his.getSide()}, he is to me ${me.getRelationship(his.getDefaultTeam())}, I to him ${his.getRelationship(me.getDefaultTeam())} (0 enemies, 1 neutral, 2 allies)\n  MINE: ${mine.join('; ')}\n  BUILDINGS WITHIN 400: ${around.join('; ')}\n  HE HAS LOOKED NEAR THERE: ${looked.filter(eye => Math.hypot(eye.x - x, eye.y - y) < 1000).slice(-3).map(eye => `in frame ${eye.frame} at ${eye.x.toFixed(0)}, ${eye.y.toFixed(0)} for ${eye.range.toFixed(0)}`).join('; ')}`
      }
    }
  }
  for (const other of all.shown.values()) {
    const x = at(other, 0), y = at(other, 1)
    // Who hides, or sits in something, he is not told of: that is right.
    if (!isMoving(other) || other.row[F.MARKS]! & (M.HIDDEN | M.INSIDE) || cells[Math.floor(y / size) * wide + Math.floor(x / size)] !== 2) continue
    counts.lit++
    if (!others.some(mine => mine.row[F.LOOK] === other.row[F.LOOK] && Math.hypot(at(mine, 0) - x, at(mine, 1) - y) < UNDERWAY)) {
      counts.unseen++
      wrong('is not here', other, x, y)
    }
  }
}
/** What he has against what there is: the same kind of the same player, as near as it can be. Houses in the fog are as he saw them last. */
function compare(): void {
  const frame = guest.letters!.before + guest.letters!.ran, all = truth!, near = new Map<number, Shown[]>()
  if (Math.abs(all.frame - frame) > 12) return
  counts.frames++
  for (const shown of all.shown.values()) {
    const look = shown.row[F.LOOK]!, alike = near.get(look)
    if (alike) alike.push(shown)
    else near.set(look, [shown])
  }
  const at = ({ row, frame: from }: Shown, axis: 0 | 1): number => ahead(row, frame - from, axis) / PLACE
  const me = G.ThePlayerList!.getLocalPlayer()!
  const middle = new Coord3D()
  G.TheTacticalView!.getPosition(middle)
  let own = 0
  for (let it: Thing | null = logic.getFirstObject(); it; it = it.getNextObject()) {
    const name = guest.twins.nameOf(it.getID())
    // Of his own view to the whole map the names are others, and the next frame knows them.
    const mine = name < 0 ? undefined : guest.letters!.guest!.shown.get(name)?.row, pos = it.getPosition()!
    if (!mine) continue
    if (it.getControllingPlayer() === me) own++
    if (mine[F.MARKS]! & (M.BUILDING | M.SHOT)) continue
    counts.twins++
    let best = Infinity, other: Shown | null = null
    for (const shown of near.get(mine[F.LOOK]!) ?? []) {
      const far = Math.hypot(at(shown, 0) - pos.x, at(shown, 1) - pos.y)
      if (far < best && shown.row[F.OWNER] === mine[F.OWNER]) [best, other] = [far, shown]
    }
    const isNear = Math.hypot(pos.x - middle.x, pos.y - middle.y) < VIEW
    const age = frame - guest.letters!.guest!.shown.get(name)!.frame
    if (isNear) counts.near++
    if (isNear && counts.nearAges.length < MOST_KEPT && mine[F.SPEED]! > 0) counts.nearAges.push(age)
    // Whoever watches sixty-four is told of thousands in letters of a kilobyte, and can be behind himself: then nobody here knows who is right.
    if ((!other || best > 40) && (near.get(mine[F.LOOK]!) ?? []).some(({ row, frame: from }) => row[F.OWNER] === mine[F.OWNER] && frame - from > age)) {
      counts.unjudged++
      if (isNear) counts.nearUnjudged++
      continue
    }
    if (isNear && (!other || best > 40)) counts.nearLost++
    if (counts.ages.length < MOST_KEPT && mine[F.SPEED]! > 0) counts.ages.push(frame - guest.letters!.guest!.shown.get(name)!.frame)
    if (!other || best > 40) {
      counts.lost++
      wrong(`nowhere near one of its kind, ${it.getContainedBy() ? 'inside of somebody' : 'outside'}, ${best === Infinity ? 'and there is none' : 'the next one is far'}`, guest.letters!.guest!.shown.get(name)!, pos.x, pos.y)
    }
    else {
      if (counts.far.length < MOST_KEPT) counts.far.push(best)
      const body = it.getBodyModule(), ratio = body && body.getMaxHealth() > 0 ? body.getHealth() / body.getMaxHealth() : 0
      if (best < 2 && Math.abs(ratio - other.row[F.HEALTH]! / 255) > 0.1) counts.health++
    }
  }
  if (guest.letters!.player === WATCHER) return
  const index = me.getPlayerIndex(), there = [...all.shown.values()].filter(({ row }) => row[F.OWNER] === index).length
  counts.own += there
  counts.missing += Math.max(0, there - own)
}
/** All that can walk go somewhere else. */
function send(): void {
  const me = G.ThePlayerList!.getLocalPlayer()!, units: Thing[] = []
  for (let it: Thing | null = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.getAI() && !it.isKindOf(KindOfType.KINDOF_IMMOBILE) && guest.twins.nameOf(it.getID()) >= 0) units.push(it)
  if (units.length === 0) return
  const group = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
  group.appendBooleanArgument(true)
  for (const unit of units) group.appendObjectIDArgument(unit.getID())
  const place = units[0]!.getPosition()!.clone(), { across } = watches.setup!
  place.x = dice.between(0.1, 0.9) * across
  place.y = dice.between(0.1, 0.9) * across
  G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO).appendLocationArgument(place)
}

/** What a frame takes, and the longest that nothing ran. */
function tellPace(): void {
  const all = times.splice(0)
  console.log(`${guest.twins.count} things: a frame takes ${part(all, 0.5)} ms, 95 of 100 ${part(all, 0.95)}, ${part(all, 1)} at most; the longest pause between two frames was ${stood.toFixed(0)} ms`)
  stood = 0
}
const part = (list: number[], of: number): string => (list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(of * list.length))] ?? NaN).toFixed(2)

const began = performance.now(), end = began + Number(values.seconds) * 1000
let toldAt = began
let ranAt = 0, stood = 0, sentAt = 0, losesAt = Number(values.lose) > 0 ? began + Number(values.lose) * 1000 : Infinity
while (performance.now() < end) {
  const now = performance.now()
  if (now > losesAt && G.TheNetwork?.isInGame()) {
    losesAt = Infinity
    tellPace()
    G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true)
    console.log('he gives up, and watches from now on')
  }
  watch(now)
  guest.update(now)
  if (Number(values.tell) > 0 && now - toldAt > 1000 * Number(values.tell)) {
    toldAt = now
    const { heapUsed, arrayBuffers } = process.memoryUsage()
    console.log(`second ${((now - began) / 1000).toFixed(0)}: ${(heapUsed / 1e6).toFixed(0)} MB of objects, ${(arrayBuffers / 1e6).toFixed(0)} of buffers, ${logic.m_objVector.length} numbers of things; the letters have told him of ${guest.letters?.guest?.shown.size ?? 0} and the one who watches beside him of ${countOfTruth()}`)
    const { guest: his, player, series } = guest.letters ?? {}
    console.log(`  his newest letter is ${his ? countFrames() - his.frame : NaN} frames behind the one who watches, series ${series}, for ${player}; so far ${counts.hidden} of ${counts.others} where nobody of his sees, ${counts.leaked} of them told just now and true; where he looks ${counts.unseen} of ${counts.lit} missing`)
    tellPace()
  }
  const network = G.TheNetwork
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  if (network?.isInGame()) {
    network.liteupdate()
    for (let due = network.framesDue(); due > 0; due--) {
      network.UPDATE()
      if (!network.isFrameDataReady()) break
      const from = performance.now()
      guest.logic.UPDATE()
      times.push(performance.now() - from)
      if (ranAt > 0) stood = Math.max(stood, from - ranAt)
      ranAt = performance.now()
      G.TheMessageStream!.propagateMessages()
    }
    if (truth && guest.letters!.ran > 30 && guest.letters!.ran % 10 === 0) {
      compare()
      witness()
    }
    if (now - sentAt > 5000 && guest.letters!.ran > 60) {
      sentAt = now
      send()
    }
  } else if (G.TheGameLogic!.isInGame() || G.TheWritableGlobalData!.m_pendingFile) {
    network?.UPDATE()
    guest.logic.UPDATE()
  }
  await new Promise(done => setTimeout(done, 4))
}
for (const { judge } of suspects) judge(false)
console.log(`${guest.letters?.ran ?? 0} frames, compared ${counts.frames} times; ${counts.twins} twins of units: ${counts.lost} are nowhere near one of their kind, beside their place by ${part(counts.far, 0.5)}, 95 of 100 ${part(counts.far, 0.95)}, 99 ${part(counts.far, 0.99)} units; ${counts.health} with another health`)
console.log(`where he looks ${counts.near} units, ${counts.nearLost} of them nowhere near one of their kind; of who moves the letters have said something ${part(counts.ages, 0.5)} frames ago, 95 of 100 ${part(counts.ages, 0.95)}`)
console.log(`not judged, since the one beside him has older news of that kind: ${counts.unjudged} of ${counts.twins}, where he looks ${counts.nearUnjudged} of ${counts.near}; of who moves where he looks he was told ${part(counts.nearAges, 0.5)} frames ago, 95 of 100 ${part(counts.nearAges, 0.95)}`)
console.log(`of his own ${counts.own} things ${counts.missing} are not here`)
console.log(`of ${counts.others} units of others ${counts.hidden} are farther from all of his than these see; of ${counts.lit} where he looks ${counts.unseen} are not here; ${counts.drawless} times there was something that has no picture`)
console.log(`seen by everybody since they stand at a finished superweapon: ${counts.byRule}`)
console.log(`of the ${counts.hidden} the host says that he never saw the place: ${light[0]}, that he knows it: ${light[1]}, that he looks there: ${light[2]}`)
console.log(`of the ${counts.hidden}: ${counts.leaked} were told him a moment ago and are true; the others were told ${part(counts.old, 0.5)} frames before, 5 of 100 less than ${part(counts.old, 0.05)}`)
for (const isWitness of [true, false]) for (const [name, count] of [...whom].filter(([name]) => name.startsWith('nowhere') !== isWitness).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${count} times ${name}`)
tellPace()
const isGood = counts.frames > 50 && counts.twins > 100 && (counts.near > 1000 ? counts.nearLost < 0.02 * counts.near : counts.lost < 0.02 * counts.twins) && counts.health < 0.02 * counts.twins && counts.missing < 0.01 * counts.own && counts.hidden === 0 && counts.drawless === 0 && guest.strangers === 0 && counts.unseen <= 0.05 * counts.lit
console.log(isGood ? 'yes' : 'NO')
process.exit(isGood ? 0 : 1)
