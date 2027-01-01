/**
 * Proves the relay and the clients (src/net) without the game: robots play hours of games over invented lines in invented time, and everybody has to have the same frames.
 *
 *   node judge/net.ts [--minutes 30] [--only TEXT] [--seed 1]     a table: from an order to its frame, how often and how long a game stood still, bytes. With --write the rows of the usual line go into docs/multiplayer.md
 *   node judge/net.ts --random 1000 [--seed 1]                    so many short games in which anything happens at any time: afterwards all have the same frames, and nobody stands still
 *                                                                 With --crashes the relay's program ends at any time and starts again, and everybody goes on in the same game
 *   node judge/net.ts --parts 1000 [--seed 1]                     so many games of engines that can give their state: again and again a bit of one of them is another one, and it has to get the state of the others
 *   node judge/net.ts --disasters 200 [--seed 1]                  so many games in which the relay, the host's page and others end again and again, one by one and at once, and the host goes back: at the end everybody is in the same game
 *   node judge/net.ts --crowd 16/10/60/3/120 [--seed 1]           an hour with 16 players whose lines break off 3 times each, for 1 to 120 seconds, who wait 10 seconds each time and 60 in the whole game: how long they stand still, and how often a
 *                                                                 computer has somebody's army, also for less than 5 seconds
 *   node judge/net.ts --attack 200 [--seed 1]                     so many attackers send the relay nonsense while two others play
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { fromBytes, toBytes, withLength } from '../src/net/bytes.ts'
import { Client } from '../src/net/client.ts'
import { isOfPlayer } from '../src/net/line.ts'
import { downPacket, FRAMES_PER_SECOND, MOST, PLACES, PROTOCOL, SLOTS, THEN, type UpLetter, upLetter, upPacket, USUAL_SLOTS, usualWaiting, type Waiting } from '../src/net/protocol.ts'
import { Company } from './company.ts'
import { dice, line, type LineKind, type Machine, Narrow, Robot, Service, World } from './lines.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND

interface Player {
  line: LineKind
  machine?: Partial<Machine>
  isWatching?: boolean
  /** His engine can give its state, which has so many bytes. */
  stateSize?: number
  /** When he opens the link. */
  comes?: number
  /** The page is loaded again at this time. */
  reloads?: number
}
interface Scene {
  name: string
  players: Player[]
  /** Seconds that those who watch are behind. */
  watch?: number
  /** What the host has said about waiting. */
  wait?: Waiting
  /** The relay's program ends at a time and starts again at another. So many of the last bytes of each file are lost, as when the power fails. */
  crashes?: [end: number, start: number, lost: number][]
  /** Something that happens during the game. */
  events?: [number, (scenery: Scenery) => void][]
}
interface Scenery {
  robots: Robot[]
  world: World
  service: Service
  traffic: { up: number; down: number }[]
}

/** The room and its players. The first one makes it. All sit down, and the game begins as soon as everybody is ready. */
function play(scene: Scene, time: number, seed: number): Scenery {
  const world = new World(seed)
  const service = new Service(world)
  for (const [end, start, lost] of scene.crashes ?? []) {
    world.at(end, () => service.end(lost))
    world.at(start, () => service.start())
  }
  const traffic = scene.players.map(() => ({ up: 0, down: 0 }))
  const robots: Robot[] = []
  const scenery: Scenery = { robots, world, service, traffic }
  const come = (index: number, code: string): void => {
    const player = scene.players[index]!
    const token = world.bytes(16)
    const page = (): Client => new Client({ connect: line(world, service, { ...player.line, traffic: traffic[index]! }, `${index >> 3}`), code, token, name: `${index}`, now: () => world.now, life: Math.floor(world.random() * 0xFFFFFFFF), hasStates: player.stateSize !== undefined })
    const robot = new Robot(world, page(), player.machine)
    robot.stateSize = player.stateSize ?? 0
    robots[index] = robot
    const { reloads } = player
    if (reloads !== undefined) world.at(reloads, () => {
      robot.client['line']?.close()
      robot.reload(new Client({ connect: () => ({ most: 0, repeats: 0, send() {}, close() {} }), code, token, name: '', now: () => world.now, life: 0 }))
      world.at(world.now + 5 * SECOND, () => robot.reload(page()))
    })
  }
  come(0, '')
  world.runTo(3 * SECOND)
  const host = robots[0]!.client
  const { code } = host.room!
  if (scene.watch) host.tell({ kind: 'watch', seconds: scene.watch })
  if (scene.wait) host.tell({ kind: 'wait', wait: scene.wait })
  if (scene.players.length > USUAL_SLOTS) host.tell({ kind: 'slots', count: scene.players.length })
  for (const [index, { comes = 3 * SECOND }] of scene.players.entries()) if (index > 0) world.at(comes, () => come(index, code))
  world.runTo(8 * SECOND)
  for (const [index, { isWatching, comes = 0 }] of scene.players.entries()) {
    if (index === 0 || comes > world.now) continue
    const { client } = robots[index]!
    if (isWatching) client.tell({ kind: 'move', from: client.room!.me, to: SLOTS + index })
  }
  world.runTo(12 * SECOND)
  for (const { client } of robots.slice(1)) client.ready()
  world.runTo(16 * SECOND)
  host.tell({ kind: 'start', isWithout: false })
  for (const [at, happens] of scene.events ?? []) world.at(at, () => happens(scenery))
  world.runTo(time)
  // The rest comes in.
  for (const robot of robots) robot.ordersInMinute = 0
  world.runTo(time + 5 * SECOND)
  return scenery
}

const part = (values: number[], of: number): number => values.toSorted((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * of))] ?? 0

/** The first frame after which two of them differ, or null. */
function difference(robots: Robot[]): number | null {
  const [first, ...others] = robots.toSorted((a, b) => b.states.length - a.states.length)
  for (const { states } of others) {
    const frame = states.findIndex((state, frame) => state !== undefined && first!.states[frame] !== undefined && state !== first!.states[frame])
    if (frame >= 0) return frame
  }
  return null
}

const lineOf = (sockets: number) => (roundTrip: number, loss = 0, more: Partial<LineKind> = {}): LineKind => ({ roundTrip, loss, jitter: 10, sockets, ...more })
const usual = lineOf(3)
/** The first is the usual one. */
const WAYS: [string, ReturnType<typeof lineOf>][] = [['', usual], [', one WebSocket', lineOf(1)], [', packets that get lost', lineOf(0)]]
const scenes: Scene[] = [
  ...WAYS.flatMap(([way, kind]) => [50, 150, 300].flatMap(roundTrip => [0, 0.01, 0.05, 0.2].map((loss): Scene => ({
    name: `2 players, ${roundTrip} ms, ${loss * 100} % lost${way}`, players: [{ line: kind(roundTrip, loss) }, { line: kind(roundTrip, loss) }],
  })))),
  { name: '2 players, 50 ms, very uneven (100 ms)', players: [{ line: usual(50, 0.01, { jitter: 100 }) }, { line: usual(50, 0.01, { jitter: 100 }) }] },
  { name: '8 players from 30 to 300 ms, 2 watch, 1 % lost', players: [30, 50, 80, 100, 120, 150, 200, 300, 50, 150].map((roundTrip, index) => ({ line: usual(roundTrip, 0.01), isWatching: index > 7 })) },
  { name: '3 players, the line of one breaks off for 20 s', players: [{ line: usual(50) }, { line: usual(50) }, { line: usual(50, 0, { breaks: [[2 * MINUTE, 2 * MINUTE + 20 * SECOND]] }) }] },
  {
    name: '3 players, the line of one breaks off for 20 s, the others go on without him',
    players: [{ line: usual(50) }, { line: usual(50) }, { line: usual(50, 0, { breaks: [[2 * MINUTE, 2 * MINUTE + 20 * SECOND]] }) }],
    events: [[2 * MINUTE + 8 * SECOND, ({ robots }) => robots.slice(0, 2).forEach(({ client }) => client.tell({ kind: 'without', slot: robots[2]!.client.slot, is: true }))]],
  },
  { name: '2 players, one loads his page again after 3 minutes', players: [{ line: usual(50) }, { line: usual(50), reloads: 3 * MINUTE }] },
  {
    name: '3 players, engines that give their state (2 MB), lines of 5 Mbit, one loads his page again after 50 minutes',
    players: [0, 1, 2].map(index => ({ line: usual(50, 0, { up: new Narrow(5), down: new Narrow(50) }), stateSize: 2 << 20, ...(index === 2 && { reloads: 50 * MINUTE }) })),
  },
  { name: '3 players, one machine at half speed', players: [{ line: usual(50) }, { line: usual(50) }, { line: usual(50), machine: { frame: 66 } }] },
  ...[2, 8].map((count): Scene => ({
    // As an old laptop was seen in a room of eight (docs/old-laptop.md).
    name: `${count} players, one machine does 12 frames a second for 5 seconds of each 90, and 8 for the first 20`,
    players: Array.from({ length: count }, (_, i) => ({ line: usual(50), ...(i === count - 1 && { machine: { frame: 14, spells: { every: 90_000, lasts: 5000, frame: 83 }, begins: { lasts: 20_000, frame: 125 } } }) })),
  })),
  { name: '3 players, one machine at nine tenths', players: [{ line: usual(50) }, { line: usual(50) }, { line: usual(50), machine: { frame: 37 } }] },
  { name: '2 players, one watches a minute behind and comes after 2 minutes', players: [{ line: usual(50) }, { line: usual(50) }, { line: usual(50), comes: 2 * MINUTE }], watch: 60 },
]

/** A game in which lines break off, pages are loaded again, players pause, leave and are left behind. The last minute is quiet. */
function anything(seed: number, hasCrashes: boolean): { scene: Scene; time: number; gone: Set<number> } {
  const random = dice(seed)
  const from = (least: number, most: number): number => least + random() * (most - least)
  const is = (chance: number): boolean => random() < chance
  const time = from(2, 4) * MINUTE
  const quiet = time - MINUTE
  const gone = new Set<number>()
  const count = Math.floor(is(0.05) ? from(9, 41) : from(2, 9))
  const players = Array.from({ length: count }, (_, index): Player => {
    const breaks = Array.from({ length: is(0.3) ? 2 : 0 }, (): [number, number] => {
      const at = from(20 * SECOND, quiet)
      return [at, Math.min(quiet, at + from(0.2, is(0.3) ? 60 : 8) * SECOND)]
    })
    const player: Player = { line: { roundTrip: from(5, 400), loss: [0, 0, 0.01, 0.05][Math.floor(from(0, 4))]!, jitter: from(0, 60), sockets: [0, 1, 3][Math.floor(from(0, 3))]!, breaks }, machine: { frame: from(1, is(0.1) ? 80 : 25), load: from(500, 6000) } }
    if (index > 0 && is(0.15)) player.reloads = from(20 * SECOND, quiet - 10 * SECOND)
    if (index > 1 && index < 8 && is(0.2)) player.isWatching = true
    return player
  })
  const events: NonNullable<Scene['events']> = []
  const all = ({ robots }: Scenery, tell: UpLetter): void => robots.forEach(({ client }, index) => gone.has(index) || client.tell(tell))
  if (is(0.3)) {
    const at = from(20 * SECOND, quiet - 20 * SECOND)
    events.push([at, scenery => all(scenery, { kind: 'pause', is: true })])
    for (let end = at + from(1, 40) * SECOND; end < time - 20 * SECOND; end += 10 * SECOND) events.push([end, scenery => all(scenery, { kind: 'pause', is: false })])
  }
  const leaving = [...players.keys()].filter(() => is(0.1))
  for (const index of leaving) events.push([from(20 * SECOND, quiet), ({ robots }) => {
    if (players[index]!.reloads) return
    gone.add(index)
    if (is(0.5)) robots[index]!.client.leave()
    else robots[index]!.client.quit()
  }])
  // The machine of somebody is too slow for 60 steps a second, and then it is not.
  for (const index of [...players.keys()].filter(() => is(0.3))) {
    let bears = true
    for (let at = from(17 * SECOND, quiet); at < quiet; at += from(1, 60) * SECOND) events.push([at, ({ robots }) => gone.has(index) || robots[index]!.client.bears(bears = !bears)])
  }
  // Whoever closes his page while his line is broken is only gone for the relay.
  if (leaving.length > 0 || is(0.5)) for (let at = 25 * SECOND; at < time - 20 * SECOND; at += 5 * SECOND) events.push([at, scenery => {
    const held = scenery.robots.find((_, index) => !gone.has(index))?.client.room?.held
    if (held && held.reason !== 'pause') for (const slot of held.slots) all(scenery, { kind: 'without', slot, is: true })
  }])
  const wait = is(0.3) ? {} : { wait: { each: Math.floor(from(0, 40)), inAll: Math.floor(from(0, 90)), then: THEN[Math.floor(from(0, THEN.length))]! } }
  const crashes: NonNullable<Scene['crashes']> = []
  if (hasCrashes) for (let at = from(17 * SECOND, 60 * SECOND); at < quiet - 30 * SECOND; at += from(5, 90) * SECOND) {
    const start = at + from(0.05, is(0.2) ? 30 : 4) * SECOND
    crashes.push([at, start, is(0.3) ? Math.floor(from(0, 3000)) : 0])
    at = start
  }
  return { scene: { name: `${seed}`, players, events, crashes, watch: is(0.3) ? 10 : 0, ...wait }, time, gone }
}
/** What the relay has written into the frames makes no sense, or the others have waited for longer than the room allows. */
function wrongWaits(robots: Robot[], gone: Set<number>, { players, crashes = [], wait = usualWaiting(players.filter(({ isWatching }) => !isWatching).length) }: Scene): string {
  for (const robot of robots) {
    const changes = robot.changes.filter(isOfPlayer), steps = robot.changes.filter(change => !isOfPlayer(change)).map(({ change }) => change)
    // A relay that has started again may have forgotten its last word.
    if (crashes.length === 0 && steps.some((change, at) => change !== (at % 2 === 0 ? 'steps30' : 'steps60'))) return steps.join(' ')
    for (let slot = 0; slot < SLOTS; ++slot) {
      const row = changes.filter(change => change.slot === slot).map(({ change }) => change).join(' ')
      if (!/^((computer|stands) back ?)*((computer|stands)|((stands )?(left|lost|allies))|computer left)?$/.test(row)) return `${slot}: ${row}`
    }
  }
  const lastOf = (index: number): string => robots[index]!.changes.filter(isOfPlayer).findLast(({ slot }) => slot === robots[index]!.client.slot)?.change ?? ''
  const isOut = (index: number): boolean => /left|lost|allies/.test(lastOf(index))
  // The last minute is quiet, so whoever has a quick machine is back.
  const missing = players.findIndex(({ machine, isWatching }, index) => !isWatching && !gone.has(index) && machine!.frame! < 12 && /computer|stands/.test(lastOf(index)))
  if (missing >= 0 && robots[missing]!.client.room!.phase === 'playing') return `${missing} is not back`
  const index = players.findIndex(({ line, reloads, isWatching }, index) => !line.breaks?.length && !reloads && !isWatching && !gone.has(index) && !isOut(index))
  let since = Infinity, longest = 0, all = 0
  for (const event of robots[index]?.events ?? []) {
    const [at, { kind, reason }] = [Number.parseInt(event), JSON.parse(event.slice(event.indexOf('{')))]
    if (kind !== 'held' && kind !== 'goes on') continue
    const isWaiting = kind === 'held' && reason !== 'pause'
    if (isWaiting && since < at) continue
    if (since < at) {
      longest = Math.max(longest, at - since)
      all += at - since
    }
    since = isWaiting ? at : Infinity
  }
  const others = players.filter(({ isWatching }) => !isWatching).length - 1
  // Nobody's time runs while there is no relay, and when it is there again each has the whole time for once.
  const more = crashes.reduce((sum, [end, start]) => sum + start - end + 5 * SECOND, 0)
  const returns = crashes.length * Math.max(wait.each, 60) // RETURNS in src/net/game.ts
  return longest > others * (wait.each + returns) * SECOND + 2 * SECOND + more || all > others * (wait.inAll + 4 + returns) * SECOND + more ? `waited ${longest} at once, ${all} in all, ${JSON.stringify(wait)}` : ''
}
function many(count: number, first: number, hasCrashes: boolean): void {
  let faults = 0, frames = 0, crashes = 0, rooms = 0
  const seen = new Map<string, number>()
  for (let seed = first; seed < first + count; ++seed) {
    const { scene, time, gone } = anything(seed, hasCrashes)
    /** Frames that each had run ten seconds before the end. */
    const before: number[] = []
    scene.events!.push([time - 5 * SECOND, ({ robots }) => before.push(...robots.map(robot => robot.client.progress.ran))])
    const { robots, service } = play(scene, time, seed)
    crashes += scene.crashes!.length
    rooms += service.stood.length
    const frame = difference(robots)
    const standing = robots.filter(({ client }, index) => !gone.has(index) && client.room?.phase !== 'room' && client.progress.ran < before[index]! + 30)
    // They may be waiting for somebody who is on his way.
    const stuck = standing.filter(({ client }) => client.closed || !client.room?.held || standing.length === robots.length - gone.size)
    frames += Math.max(...robots.map(robot => robot.states.length))
    for (const { change } of robots.toSorted((a, b) => b.states.length - a.states.length)[0]!.changes) seen.set(change, (seen.get(change) ?? 0) + 1)
    const wrong = wrongWaits(robots, gone, scene)
    if (frame === null && stuck.length === 0 && !wrong) continue
    // The power has failed before anything was written.
    if (frame === null && service.stood.includes(0) && stuck.every(({ client }) => client.closed === 'no room')) continue
    ++faults
    console.log(`seed ${seed}: ${wrong} ${frame === null ? '' : `DIFFERENT in frame ${frame} `}${stuck.map(({ client }) => `${client.room?.me} stands: ${JSON.stringify([client.closed, client.room?.phase, client.room?.held, client.progress])}`).join(' ')}`)
  }
  console.log(`${count} games, ${frames} frames, ${faults} with faults${hasCrashes ? `, the relay has ended ${crashes} times and ${rooms} rooms stood again` : ''}`, Object.fromEntries(seen))
  if (faults > 0) process.exitCode = 1
}

/** Each line breaks off three times an hour, for 1 to 120 seconds. */
function crowd(players: number, wait: Waiting, times: number, longest: number, seed: number): void {
  const world = new World(seed), random = dice(seed + 7), service = new Service(world)
  const minutes = 60, end = minutes * MINUTE, robots: Robot[] = []
  const pause = (): number => -Math.log(1 - random()) * (60 / times) * MINUTE
  for (let index = 0, code = ''; index < players; ++index) {
    const breaks: [number, number][] = []
    for (let at = MINUTE + pause(); at < end - MINUTE; at += pause()) breaks.push([at, at += SECOND * longest ** random()])
    const kind = { roundTrip: 30 + random() * 150, loss: 0.005, jitter: 10, sockets: 3, breaks }
    const client = new Client({ connect: line(world, service, kind, `${index >> 3}`), code, token: world.bytes(16), name: `${index}`, now: () => world.now, life: index })
    robots.push(new Robot(world, client, { picture: 33, frame: 6 }, 60))
    world.runTo(world.now + SECOND)
    if (index > 0) continue
    code = client.room!.code
    client.tell({ kind: 'slots', count: players })
    client.tell({ kind: 'wait', wait })
    world.runTo(world.now + SECOND)
  }
  world.runTo(world.now + 3 * SECOND)
  for (const { client } of robots.slice(1)) client.ready()
  world.runTo(world.now + 2 * SECOND)
  robots[0]!.client.tell({ kind: 'start', isWithout: false })
  world.runTo(end)
  const taken = Math.max(...robots.map(({ changes }) => changes.filter(({ change }) => change === 'computer').length))
  const frame = difference(robots)
  // Whoever has all frames has seen all that happened to everybody.
  const seen = robots.reduce((one, other) => (other.changes.length > one.changes.length ? other : one)).changes
  const brief = robots.map((_, slot) => seen.filter(change => change.slot === slot).flatMap(({ frame, change }, i, own) => {
    const end = own[i + 1]?.frame ?? Infinity
    return change === 'computer' && end - frame < 5 * FRAMES_PER_SECOND ? [frame] : []
  }))
  const most = Math.max(...brief.flatMap(frames => frames.map(from => frames.filter(frame => frame >= from && frame < from + 600 * FRAMES_PER_SECOND).length)), 0)
  console.log(`| ${players} | ${wait.each}, ${wait.inAll} | ${times}, 1 to ${longest} | ${Math.round(part(robots.map(({ held }) => held), 0.5) / SECOND)} | ${(taken / players).toFixed(1)} | ${(brief.flat().length / players).toFixed(1)}, ${most} |${frame === null ? '' : ` DIFFERENT in frame ${frame}`}`)
  if (frame !== null) process.exitCode = 1
}

/** Engines that can give their state: again and again something goes wrong in one of them, pages are loaded anew, lines are bad and narrow. At the end all have the same. */
function parts(count: number, first: number): void {
  let faults = 0, wrong = 0, reloads = 0, took = 0
  const waited: number[] = []
  for (let seed = first; seed < first + count; ++seed) {
    const random = dice(seed), from = (least: number, most: number): number => least + random() * (most - least)
    const size = random() < 0.03 ? 64 : Math.floor(from(2, 9)), minutes = size > 9 ? 2 : 3
    const home = new Narrow(from(Math.max(3, size / 3), 50))
    const players = Array.from({ length: size }, (_, index): Player => ({
      line: { roundTrip: from(5, 250), loss: [0, 0, 0, 0.01][Math.floor(from(0, 4))]!, jitter: from(0, 30), sockets: 3, up: new Narrow(from(1, 20)), down: home }, machine: { frame: from(1, 6), load: from(500, 6000) }, stateSize: Math.floor(from(2e4, 3e5)),
      ...(index > 0 && random() < 1 / size && { reloads: from(90, 100) * SECOND }),
    }))
    const comeLater = players.filter(({ reloads }) => reloads).length
    const events: NonNullable<Scene['events']> = []
    for (let at = 20 * SECOND; at < (minutes - 1) * MINUTE; at += from(0.1, 30) * SECOND) events.push([at, ({ robots }) => {
      // When half of them are wrong or begin anew nobody could say who is right.
      if ((1 + comeLater) * 2 >= size) return
      const robot = robots[Math.floor(random() * size)]!
      if (robots.some(({ partsAt, client }) => partsAt < Infinity || client['differsAt'] < Infinity) || timeOf(robots) - lastAt < 12 * SECOND) return
      lastAt = timeOf(robots)
      robot.partsAt = robot.states.length + Math.floor(from(1, 100))
      ++wrong
    }])
    let lastAt = -Infinity
    const { robots } = play({ name: '', players, events }, minutes * MINUTE, seed)
    const frame = Math.min(...robots.map(({ client }) => client.progress.ran))
    const same = new Set(robots.map(({ states }) => states[frame])).size === 1
    reloads += players.filter(({ reloads }) => reloads).length
    took += robots.reduce((sum, robot) => sum + robot.took.length, 0)
    waited.push(Math.min(...robots.map(({ held }) => held)))
    if (same && frame > (minutes * 60 - 50) * 30) continue
    ++faults
    console.log(`seed ${seed}: ${size} players, ${same ? 'not all have come so far' : 'NOT THE SAME'} in frame ${frame}: ${JSON.stringify(robots.map(({ client, states, took }) => [client.progress.ran, states[frame], took.length]))}`)
  }
  console.log(`${count} games: something went wrong in a machine ${wrong} times, ${reloads} pages were loaded again, ${took} times somebody went on from the state of another one. ${faults} with faults`)
  if (faults > 0) process.exitCode = 1
}
/** What can go wrong in an evening, in a room whose engines can give their state or not. */
function disasters(count: number, first: number): void {
  let faults = 0
  const seen = { relay: 0, pages: 0, back: 0 }
  for (let seed = first; seed < first + count; ++seed) {
    const random = dice(seed), from = (least: number, most: number): number => least + random() * (most - least), is = (chance: number): boolean => random() < chance
    const players = Math.floor(is(0.05) ? from(9, 25) : from(2, 9))
    const company = new Company(players, {
      size: is(0.75) ? Math.floor(from(2e4, 3e5)) : 0, wait: { each: 30, inAll: 1800, then: 'computer' }, kind: { roundTrip: from(5, 250), loss: [0, 0, 0.01, 0.03][Math.floor(from(0, 4))]!, jitter: from(0, 40), down: new Narrow(from(players, 100)) }, machine: { frame: from(0.5, 3), load: from(500, 6000) },
    }, seed)
    company.begin(from(10, 130))
    const { service } = company, { code } = company.room, log: string[] = []
    try {
      for (let times = Math.floor(from(1, 6)); times > 0; --times) {
        const isRelay = is(0.5), dead = isRelay && is(0.3) ? [...company.robots.keys()] : [...company.robots.keys()].filter(() => is(0.4))
        if (isRelay) {
          ++seen.relay
          service.end(is(0.2) ? Math.floor(from(0, 3000)) : 0)
        }
        for (const who of dead) company.kill(who)
        seen.pages += dead.length
        log.push(`${Math.round(company.world.now / SECOND)}: ${isRelay ? 'relay ' : ''}${dead}`)
        company.wait(from(0.1, 15))
        if (isRelay) service.start()
        for (const who of dead) {
          company.wait(from(0, 20 / players))
          company.reload(who, { code })
        }
        company.wait(from(0, 15))
        const { room } = company.host
        if (is(0.5) && room?.back != null) {
          ++seen.back
          log.push(`${Math.round(company.world.now / SECOND)}: back to ${room.back}`)
          company.tell({ kind: 'back', game: room.game, frame: room.back })
        }
        company.wait(from(0, 60))
      }
      company.wait(100)
    } catch (error) {
      ++faults
      console.log(`seed ${seed}: ${players} players, at ${Math.round(company.world.now / SECOND)} s ${String(error)}: ${log.join('; ')}`)
      continue
    }
    const frames = company.frames(), { room } = company.host
    const isWell = room?.phase === 'playing' && Math.max(...frames) - Math.min(...frames) < 60 && company.robots.every(({ client }) => client.closed === null) && room.seats.every(({ isOut, isLetGo }) => !isOut && !isLetGo)
    if (company.isSame() && isWell) continue
    ++faults
    console.log(`seed ${seed}: ${players} players, ${company.isSame() ? '' : 'NOT THE SAME '}${JSON.stringify([room?.phase, room?.held, frames, company.robots.map(({ client }) => client.closed)])} ${log.join('; ')}`)
  }
  console.log(`${count} games: the relay has ended ${seen.relay} times, ${seen.pages} pages too, and the host went back ${seen.back} times. ${faults} with faults`)
  if (faults > 0) process.exitCode = 1
}

const timeOf = (robots: Robot[]): number => robots[0]!['world'].now

/** Letters that are well formed and make no sense. */
function nonsense(world: World, game: number): UpLetter {
  const number = (most: number): number => Math.floor(world.random() * (most + 1))
  const name = ['map', 'color', '', 'x'.repeat(number(60))][number(3)]!
  const is = world.random() < 0.5
  const all: UpLetter[] = [
    { kind: 'order', bytes: world.bytes(number(200)) }, { kind: 'loaded', game: game + number(1), percent: number(100) }, { kind: 'sum', game, frame: number(20_000), sum: number(0xFFFFFFFF) }, { kind: 'chat', to: is ? null : [number(SLOTS), number(SLOTS)], text: 'x'.repeat(number(1000)) },
    { kind: 'rename', name }, { kind: 'set', place: number(PLACES), name, value: 'y'.repeat(number(500)) }, { kind: 'watch', seconds: number(3600) },
    { kind: 'wait', wait: { each: number(3600), inAll: number(3600), then: THEN[number(3)]! } },
    { kind: 'move', from: number(PLACES - 1), to: number(PLACES - 1) }, { kind: 'slots', count: number(12) }, { kind: 'slot', slot: number(8), becomes: (['open', 'closed', 'computer'] as const)[number(2)]! }, { kind: 'remove', id: number(5), isForGood: is }, { kind: 'mute', id: number(5), is }, { kind: 'hide', id: number(5) }, { kind: 'late', game, seconds: number(200) }, { kind: 'lock', is }, { kind: 'renew' }, { kind: 'back', game, frame: number(3) * 1800 }, { kind: 'ready', is, changes: number(5) }, { kind: 'start', isWithout: false }, { kind: 'leave', game },
    { kind: 'pause', is }, { kind: 'without', slot: number(8), is }, { kind: 'want', name }, { kind: 'file', name, size: number(MOST.file) }, { kind: 'piece', bytes: world.bytes(number(2000)) }, { kind: 'bye' },
    { kind: 'rest', game, at: number(50_000), bytes: world.bytes(number(2000)) },
  ]
  return all[number(all.length - 1)]!
}

/** Two play. Two more play with them and ask for anything at any time, and others come to the room and send what is broken, cut off or makes no sense. */
function attack(count: number, seed: number): void {
  const time = 5 * MINUTE
  const reasons = new Map<string, number>()
  const begin = 20 * SECOND
  const start: [number, (scene: Scenery) => void] = [begin, ({ robots, world, service }) => {
    const { code } = robots[0]!.client.room!
    for (const robot of robots.slice(2)) {
      robot.ordersInMinute = 0
      const talk = (): void => {
        robot.client.tell(nonsense(world, 1))
        world.at(world.now + world.random() * 100, talk)
      }
      talk()
    }
    for (let index = 0; index < count; ++index) {
      const way = index % 4
      const come = (): void => {
        let packets = 0, at = 0
        const token = world.bytes(16)
        const connection = line(world, service, { roundTrip: 20, loss: 0, sockets: 1 }, `attacker ${index}`)({
          opened: () => say(),
          packet(bytes) {
            const { closed } = fromBytes(downPacket, bytes)
            if (closed) reasons.set(`${NONSENSE[way]}: ${closed}`, (reasons.get(`${NONSENSE[way]}: ${closed}`) ?? 0) + 1)
          },
          closed() {},
        })
        const say = (): void => {
          if (++packets > 300) return
          const letters = Buffer.concat(Array.from({ length: 5 }, () => withLength(toBytes(upLetter, nonsense(world, 1)))))
          let packet = toBytes(upPacket, {
            hello: { protocol: PROTOCOL, code: index % 8 > 3 ? '' : code, token, life: index, name: 'z', loads: 0, isBack: world.random() < 0.1, has: world.random() < 0.3 ? { game: 1, bytes: Math.floor(world.random() * 50_000), sum: 5 } : null, hasStates: false, fell: null }, ping: { id: packets, delay: Math.floor(world.random() * 0xFFFFFFFF) }, confirmed: 0,
            frames: { game: 1, took: 0, confirmed: 0, ran: Math.floor(world.random() * 20_000), behind: Math.floor(world.random() * 10_000) }, letters: { at, bytes: letters },
          })
          at += letters.length
          if (way === 0) packet = world.bytes(Math.floor(world.random() * 300))
          if (way === 1) for (let i = 0; i < 3; ++i) packet[Math.floor(world.random() * packet.length)] = Math.floor(world.random() * 256)
          if (way === 2) packet = packet.subarray(0, Math.floor(world.random() * packet.length))
          connection.send(packet)
          world.at(world.now + 30, say)
        }
      }
      world.at(begin + world.random() * (time - begin - 20 * SECOND), come)
    }
  }]
  const { robots, service } = play({ name: 'attack', players: Array.from({ length: 4 }, () => ({ line: usual(50) })), events: [start] }, time, seed)
  const honest = robots.slice(0, 2)
  const frame = difference(honest)
  const frames = honest.map(robot => robot.states.length - 1)
  console.log(`${count} attackers: ${frames.join(' and ')} frames, ${frame === null ? 'the same' : `DIFFERENT in frame ${frame}`}, stood still ${honest.flatMap(robot => robot.stalls).length} times, waited ${Math.round(honest[0]!.held / 1000)} s`, service.relay!.counts, Object.fromEntries([...reasons].sort()))
  if (frame !== null || frames.some(count => count < (time - begin) * 0.029)) process.exitCode = 1
}
const NONSENSE = ['noise', 'spoilt', 'cut off', 'nonsense']

const { values } = parseArgs({ options: { minutes: { type: 'string', default: '30' }, only: { type: 'string', default: '' }, seed: { type: 'string', default: '1' }, attack: { type: 'string' }, crowd: { type: 'string' }, random: { type: 'string' }, crashes: { type: 'boolean', default: false }, parts: { type: 'string' }, disasters: { type: 'string' }, write: { type: 'boolean', default: false } } })
if (values.random) many(Number(values.random), Number(values.seed), values.crashes)
else if (values.parts) parts(Number(values.parts), Number(values.seed))
else if (values.disasters) disasters(Number(values.disasters), Number(values.seed))
else if (values.attack) attack(Number(values.attack), Number(values.seed))
else if (values.crowd) {
  const [players = 16, each = 10, inAll = 60, times = 3, longest = 120] = values.crowd.split('/').map(Number)
  crowd(players, { each, inAll, then: 'computer' }, times, longest, Number(values.seed))
}
else {
  const rows = ['| Lines | Order to frame, ms: middle, 95 of 100 | Stood still in an hour: times, longest ms | Waited, s | The game went at, % of full speed | KB a second for a player: up, down | The same |', '|---|---|---|---|---|---|---|']
  console.log(rows.join('\n'))
  for (const scene of scenes) {
    if (!scene.name.includes(values.only) || (values.write && WAYS.slice(1).some(([way]) => scene.name.endsWith(way)))) continue
    const time = Number(values.minutes) * MINUTE
    const { robots, traffic } = play(scene, time, Number(values.seed))
    const frame = difference(robots)
    // But for a machine that can do less than that.
    const isShort = robots.some(({ client: { progress: { ran, closed } } }, index) => closed - ran > 30 && (scene.players[index]!.machine?.frame ?? 0) < 1000 / FRAMES_PER_SECOND)
    if (frame !== null || isShort) process.exitCode = 1
    // From the moment at which the first one has the map until all is over, and with the time that somebody was waited for.
    const speed = Math.round(100 * (robots[0]!.client.progress.closed / FRAMES_PER_SECOND) / ((time + 5 * SECOND - robots[0]!.beganAt) / SECOND))
    const row = (name: string, some: Robot[]): void => {
      const delays = some.flatMap(robot => robot.delays), stalls = some.flatMap(robot => robot.stalls)
      const hours = some.length * time / (60 * MINUTE), seconds = robots.length * time / SECOND
      const kilobytes = (['up', 'down'] as const).map(direction => (traffic.reduce((sum, one) => sum + one[direction], 0) / seconds / 1000).toFixed(1)).join(', ')
      const delay = delays.length > 0 ? `${Math.round(part(delays, 0.5))}, ${Math.round(part(delays, 0.95))}` : ''
      rows.push(`| ${name} | ${delay} | ${Math.round(stalls.length / hours)}, ${Math.round(part(stalls, 1))} | ${(some[0]!.held / 1000).toFixed(1)} | ${speed} | ${kilobytes} | ${frame !== null ? `NO, frame ${frame}` : isShort ? 'NOT ALL' : 'yes'} |`)
      console.log(rows.at(-1))
    }
    const special = robots.filter((_, index) => scene.players[index]!.machine || scene.players[index]!.reloads || scene.players[index]!.line.breaks || scene.players[index]!.comes)
    row(scene.name, robots.filter(robot => !special.includes(robot)))
    if (special.length > 0) row('- this one himself', special)
  }
  if (values.write) {
    const file = fileURLToPath(new URL('../docs/multiplayer.md', import.meta.url))
    writeFileSync(file, readFileSync(file, 'utf8').replace(/(<!-- judge\/net.ts writes from here -->\n)[^]*(\n<!-- judge\/net.ts to here -->)/, (_, begin: string, end: string) => `${begin}\n${rows.join('\n')}\n${end}`))
  }
}
