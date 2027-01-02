// A whole evening, as strangers have it: somebody starts the download and sends a link, others open it within some minutes, each in a browser of his own over a line of his own, good or bad. They choose armies and play a match to its end, see
// the score, and play another one in the same room without loading anew. Meanwhile one is gone, one loads the page again, one closes his computer, one lets it sleep: tools/evening/plan.ts. Everything that they saw is compared and judged
// (tools/evening/judge.ts), and all texts that came up are kept with a picture.
//
//   node tools/evening.ts FOLDER [--size 8] [--minutes 6,3] [--arrive 60] [--draw 1] [--way tunnel] [--plant bit] [--name try]
//
// FOLDER holds Zero Hour and Generals. Linux alone, with sudo (tools/netns.ts): every guest has a network of his own, out of which no way leads but to the rooms here, so nothing is asked of anybody else's machine.
//   --size N          so many players, with the host
//   --minutes LIST    of each match. Then one after the other gives up, and the host is left
//   --arrive SECONDS  until all have opened the link, but for who comes late
//   --draw N          so many guests draw, with the processor, and the host: two pages where it is not said, for drawing takes most of a machine. The others count only what they would draw. --draw none: the host neither, for whoever asks who is late and who falls out.
//   --trouble N       the first guest has the trouble number N of the plan, from 0 on, and the next one the next: for evenings with few
//   --calm SECONDS    until the troubles of the guests begin in the first match, beside what the plan says: so they come when many fight
//   --browsers LIST   the guests have these, one after the other: chromium, firefox, webkit. The host has Chromium
//   --uneven 20       each packet of a guest comes up to so many milliseconds sooner or later
//   --slower N        the guest with the slow computer is so many times as slow, in place of twice
//   --map NAME        the host's map, one of ours or of the game. He gives it a name of his own, so it goes from him to all others. Else one for eight, as a larger one makes the room larger, and Meridian for more
//   --way tunnel      guests come by https and the link has a name, as with a tunnel. router: by http and an address
//   --hosted          the host of the download chooses Anti-maphack: his program plays the match for all
//   --rooms server    the rooms are on a machine of their own, the host comes over a line like the others, and a program there plays the match for all (docs/hosted.md, Anti-maphack). The map is one of ours or of the game
//   --rooms page      the same without that program: the page of a player works the match out for all, and another one goes on when he is gone.
//   --rooms relay     the rooms are on a machine of their own, by tools/relay.ts as whoever runs one starts it, and the referee plays along there. The host makes the room himself, on a map of ours or of the game, and each page works the match out
//   --crowd N         so many more come who have neither a page nor the game's files (tools/crowd.ts), within the same time: with --rooms server
//   --gone N          so many of them lose their lines in the first match, for 5 to 40 seconds. Else one in twelve
//   --orders 4        each of them sends some of his units somewhere, about so often. For a war of many the machines need LASTING=yes (rust/host): then a computer leads the army of each beside him, and it ends by 'End match'
//   --rooms https://A,https://B   the evening stands already, with two relays and two machines (tools/evening-side.ts): page, rooms and match are theirs, and the guests' lines lead there as they are. --reach ADDRESS:PORT,ADDRESS:PORT
//                     where the two are, when their names lead nowhere here, --pass WORD what its host's link has behind #pass=, and --key HASH that of a certificate of one's own, as openssl gives it (certificate() below)
//   --original        by the original's rules
//   --engine NAME     rust or ts stands in the link (docs/two-engines.md), with --threads N behind it. Else the usual one plays
//   --fall SECOND     at this second of the first match all goes down at once: the host's program, his page and those of every other guest. He starts the program again, and all open the link again
//   --plant KIND      a fault that the judge has to find: thrown (a guest is thrown out), stop (the program of the host stands still for three seconds), bit (one guest's game is another one by one bit), over (the same twice, and then one machine has to have the match for all: with ONE_RUNS=1 in the environment, --engine rust, and the machine or the pages of --rooms server or page, which the host does not choose)
//   --tab 60          so many seconds after the start of the first match the host closes his tab, and comes back by the address alone
//   --press 'End match@60'   so many seconds after it he presses this button of the Escape menu, twice. Or 'Back to@90', or 'Players>Player 3>Remove@70' in the list of players, with the names as they stand there. More than once for several
//   --moves 'name@90' so many seconds after it the first guest's computer is gone, and he comes from another one: with his name, which the host has to confirm, or with his 'own link'
//   --leave 90        so many seconds after it he goes for good, and somebody else is the host
//   --often 10        whoever comes late into the match opens the link so many times more, each time when he has seen it for a while, and a dead picture is a fault. With --rooms server or page
//   --late 60         those who watch, and whoever has lost where a machine plays, see the match so many seconds later
//   --wait 5/30/lost  the host sets what becomes of who is gone: seconds each time, seconds in the whole match, and computer, lost, allies or stands. What the guests read then is in texts.md, and whoever loses his army so is no fault of the evening
//   --name NAME       of the folder in build/evening: table.md, texts.md, sayings, pictures
//   --judge           only judges what lies in that folder
// Of several machines each has a part of the guests, and part 0 has the host:
//   --part 1/3        needs --socket, a file that leads to the --socket of part 0, by ssh for example

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, chmodSync, closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { readBigEntries } from '../src/formats/big.ts'
import { writeZip } from '../src/formats/zip.ts'
import { type DoorOptions, lead, TOLD } from './evening/door.ts'
import type { GuestOptions, Saying } from './evening/guest.ts'
import { type Came, enginesOf, type Evening, fallOf, faultsOf, HEAD, loadOf, OVERFULL, partings, PLANTS, rowOf, speedOf, TAKEN, takenFrom, takeOvers, textsOf } from './evening/judge.ts'
import type { Measured } from './evening/measure.ts'
import { type Deed, type Guest, guestsOf } from './evening/plan.ts'
import { type Line, Network } from './netns.ts'
import { withOurMaps } from '../judge/ourmaps.ts'

const { values, positionals: [given = ''] } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '8' }, minutes: { type: 'string', default: '6,3' }, arrive: { type: 'string', default: '60' }, draw: { type: 'string', default: '1' }, map: { type: 'string', default: '' }, way: { type: 'string', default: 'tunnel' },
    hosted: { type: 'boolean', default: false }, trouble: { type: 'string', default: '0' }, browsers: { type: 'string', default: 'chromium' }, uneven: { type: 'string', default: '0' }, fall: { type: 'string' }, slower: { type: 'string', default: '2' }, orders: { type: 'string', default: '0' }, calm: { type: 'string', default: '0' }, tab: { type: 'string', default: '' }, press: { type: 'string', multiple: true, default: [] }, leave: { type: 'string', default: '' }, moves: { type: 'string', default: '' }, late: { type: 'string', default: '0' }, wait: { type: 'string', default: '' }, often: { type: 'string', default: '0' }, rooms: { type: 'string', default: 'download' }, reach: { type: 'string', default: '' }, key: { type: 'string', default: '' }, pass: { type: 'string', default: '' }, crowd: { type: 'string', default: '0' }, gone: { type: 'string', default: '' }, original: { type: 'boolean', default: false }, engine: { type: 'string', default: '' }, threads: { type: 'string', default: '' }, plant: { type: 'string' }, name: { type: 'string', default: 'evening' }, judge: { type: 'boolean', default: false }, part: { type: 'string', default: '0/1' }, socket: { type: 'string' },
  },
})
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'build/evening', values.name)
const { plant } = values
if (plant && !Object.hasOwn(PLANTS, plant)) throw new Error(`--plant knows ${Object.keys(PLANTS).join(', ')}`)
const [part, parts] = values.part.split('/').map(Number) as [number, number]
const matches = values.minutes.split(',').map(Number)
/** Seconds that the host waits for those who were to come. */
const PATIENCE = 300
/** Milliseconds that one machine waits for the others. */
const GATHER = 30 * 60_000
/** And seconds of a match beyond its time, until it is clear that it does not end. */
const BEYOND = 240
const GUESTS_PORT = 8000, ROOMS_PORT = 8300
const NAME = 'play.evening.test'
/** The host's own map has a name that no other one has. */
const MAP = 'Rehearsal'

const begun = Date.now()
const say = (text: string): void => console.log(`${((Date.now() - begun) / 1000).toFixed(0).padStart(4)}  ${text}`)
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
/** The relays of an evening that stands, and where they are. */
const standing = values.rooms.startsWith('https://') ? values.rooms.split(',').map((text, i) => {
  const { origin, hostname, port } = new URL(text), [at = hostname, there = port || '443'] = values.reach.split(',')[i]?.split(':').filter(Boolean) ?? []
  return { origin, hostname, at, port: Number(there), file: '' }
}) : []
if (standing.length > 0 && values.browsers !== 'chromium') throw new Error('At an evening that stands the lines go on as they are, and only Chromium finds its way through them: --browsers chromium')
const doPagesPlay = values.rooms === 'page', isServer = values.rooms === 'server' || doPagesPlay || standing.length > 0, crowd = Number(values.crowd)
const isRelay = values.rooms === 'relay', isMadeByHost = isRelay || standing.length > 0
/** The line of all who have no page, one for each of their connections as good as this. */
const OF_THE_OTHERS: Line = { delay: 60, loss: 1 }
const map = values.map || (Number(values.size) + crowd > 8 ? 'Meridian' : 'Twilight Flame')
/** When all goes down: the host's page and every other guest's. */
const falls: Deed[] = values.fall === undefined ? [] : [{ kind: 'close', at: Number(values.fall), seconds: 8 }]
const HOSTS_DEEDS: Deed[] = [...falls, ...(values.tab === '' ? [] : [{ kind: 'tab', at: Number(values.tab), seconds: 5 } as const]), ...values.press.map((pressed): Deed => {
  const [words = '', at = '60'] = pressed.split('@')
  return { kind: 'press', words, at: Number(at) }
}), ...(values.leave === '' ? [] : [{ kind: 'leave', at: Number(values.leave) } as const])]
const [movesWith = '', movesAt = '90'] = values.moves.split('@')
if (movesWith !== '' && movesWith !== 'name' && movesWith !== 'own link') throw new Error("--moves 'name@90' or --moves 'own link@90'")
const HOST: Guest = { name: 'Host', about: isServer || isRelay ? 'has made the room' : 'has the rooms on his computer', line: { delay: isServer || isRelay ? 20 : 0, loss: 0 }, comes: 0, slower: 1, hasOldMap: false, browser: 'chromium', draws: values.draw !== 'none', deeds: HOSTS_DEEDS }
const guests = [HOST, ...guestsOf(Number(values.size), { arrive: Number(values.arrive), draw: Number(values.draw) || 0, first: Number(values.trouble), browsers: values.browsers.split(',') as Guest['browser'][] }).map(guest => ({ ...guest, deeds: guest.deeds.map(deed => ({ ...deed, at: deed.at + Number(values.calm) })) })).map(guest => guest.slower > 1 ? { ...guest, slower: Number(values.slower), about: `computer ${values.slower} times as slow` } : guest).map(guest => Number(values.uneven) > 0 ? { ...guest, line: { ...guest.line, uneven: Number(values.uneven) } } : guest).map((guest, i) => i % 2 === 0 ? { ...guest, deeds: [...falls, ...guest.deeds] } : guest).map((guest, i): Guest => i === 0 && (movesWith === 'name' || movesWith === 'own link') ? { ...guest, about: `comes from another computer with his ${movesWith}`, deeds: [{ kind: 'moves', at: Number(movesAt), seconds: 10, with: movesWith }] } : guest)]

// What came of it

interface Kept { matches: number; plan: Guest[]; commit: string; plant: string | null; engine: string; late?: number }
/** What one has said, a line each. */
const fileOf = (number: number): string => join(out, `guest-${String(number).padStart(2, '0')}.jsonl`)
const readLines = <T>(file: string): T[] => existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line) as T) : []
function judge(): boolean {
  const { matches, plan, commit, plant, engine, late } = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as Kept
  const measured = new Map(readdirSync(out).filter(name => /^lines-\d+\.json$/.test(name)).flatMap(name => JSON.parse(readFileSync(join(out, name), 'utf8')) as [number, Measured][]))
  const all = plan.map((guest, number): Came => ({ number, guest, measured: measured.get(number) ?? null, sayings: readLines<Saying>(fileOf(number)) }))
  const evening: Evening = { matches, engine: engine as Evening['engine'] & string, late: late ?? 0, all, crowd: existsSync(join(out, 'crowd.json')) ? JSON.parse(readFileSync(join(out, 'crowd.json'), 'utf8')) as Evening['crowd'] & object : [], machines: readdirSync(out).filter(name => /^machine-\d+\.json$/.test(name)).map(name => JSON.parse(readFileSync(join(out, name), 'utf8')) as Evening['machines'][number]) }
  const faults = faultsOf(evening), texts = textsOf(evening), isFound = plant ? PLANTS[plant as keyof typeof PLANTS](evening) : null, fall = fallOf(evening)
  const lines = [
    `${plan.length} players, ${commit}, ${enginesOf(evening).map(({ match, engine }) => `match ${match} played by ${engine}`).join(', ') || 'no match'}${plant ? `, planted: ${plant}` : ''}`, '', ...HEAD, ...all.map(rowOf), '',
    ...speedOf(evening).map(({ match, middle, most }) => `Match ${match} went at ${middle} % of full speed in the middle, and at ${most} % or more for nine tenths of the time`),
    ...evening.machines.map(machine => {
      const { middle, worst } = loadOf(evening, machine), taken = takenFrom(evening, machine)
      return `${machine.name}, ${machine.guests.length} players: while they played work waited for a processor ${middle} % of the time in the middle, ${worst} % at the worst${middle > OVERFULL ? '. TOO FULL: this evening says nothing of speed and standstills' : ''}${taken === null ? '' : `. ${taken.toFixed(1)} % of its time was given to others by the computer below it${taken > TAKEN ? ': NO FIGURE OF TIME HOLDS HERE' : ''}`}`
    }), '',
    ...(fall ? [`All went down at once. Until they played again it took ${fall.back.map(({ who, seconds }) => `${who} ${seconds.toFixed(0)} s`).join(', ')}`] : []),
    ...takeOvers(evening).map(({ who, game, from, until }) => `A computer led the army of ${who} in match ${game} from frame ${from} ${until === null ? 'to the end' : `for ${((until - from) / 30).toFixed(1)} s`}`),
    ...partings(evening).filter(({ isHealed }) => isHealed).map(({ who, game, from, until }) => `${who} was out of step in match ${game} from frame ${from} to ${until}, and was healed`),
    ...(faults.length === 0 ? ['PASSED'] : [`NOT PASSED: ${faults.length} faults`, ...faults.map(({ kind, who, what }) => `- ${kind}: ${who} ${what}`)]),
    ...(plant ? ['', isFound ? `The fault that was planted was found: ${plant}` : `THE FAULT THAT WAS PLANTED WAS NOT FOUND: ${plant}`] : []),
  ]
  writeFileSync(join(out, 'table.md'), `${lines.join('\n')}\n`)
  writeFileSync(join(out, 'texts.md'), `${['| Where | Text | Who | Picture |', '|---|---|---|---|', ...texts.map(({ where, text, who, picture }) => `| ${where} | ${text.replaceAll('|', '/')} | ${who.join(', ')} | ${picture} |`)].join('\n')}\n`)
  console.log(`\n${lines.join('\n')}`)
  return isFound ?? faults.length === 0
}

// One machine

const children: ChildProcess[] = []
let ours: Network | null = null
/** Folders that go at the end. */
const leftovers: string[] = []
/** All programs below one. */
function below(pid: number): number[] {
  const { stdout } = spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' })
  return stdout.split('\n').filter(Boolean).map(Number).flatMap(child => [child, ...below(child)])
}
/** The machine's own state: percent of the time in which some work waited for a processor. */
const waits = (): number => Number(/some avg10=([\d.]+)/.exec(readFileSync('/proc/pressure/cpu', 'utf8'))?.[1] ?? 0)
/** Its clock ticks since it started: those that went to other machines on the same computer, and all. */
function ticks(): [taken: number, all: number] {
  const each = readFileSync('/proc/stat', 'utf8').split('\n', 1)[0]!.trim().split(/\s+/).slice(1, 9).map(Number)
  return [each[7] ?? 0, each.reduce((a, b) => a + b, 0)]
}

async function run(): Promise<void> {
  const folder = resolve(given), work = mkdtempSync(join(tmpdir(), 'evening-'))
  const isHost = part === 0
  /** Of the guests, one after the other to each machine. */
  const mine = guests.map((_, number) => number).filter(number => (number > 0 || isServer || isRelay) && number % parts === part)
  if (isHost) rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'pictures'), { recursive: true })
  // At the beginning, so that an evening that is broken off can be judged as far as it has come.
  if (isHost) writeFileSync(join(out, 'plan.json'), JSON.stringify({ matches: matches.length, plan: guests, commit: spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim(), plant: plant ?? null, engine: (isServer && plant !== 'over') || values.hosted ? 'server' : values.engine, late: isServer ? Number(values.late) : 0 } satisfies Kept))
  const network = ours = new Network(`ev${process.pid % 10000}`, [...mine.map(number => guests[number]!.line), ...(isHost && crowd > 0 ? [OF_THE_OTHERS] : [])])
  for (const [line, number] of mine.entries()) if (guests[number]!.browser !== 'chromium') network.call(line, NAME)
  const enter = (who: number | 'relay', words: string[], env: NodeJS.ProcessEnv = {}): ChildProcess => {
    const [command, ...rest] = [...network.words(who), ...Object.entries(env).map(([name, value]) => `${name}=${value}`), ...words]
    const child = spawn(command!, rest, { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] })
    child.stderr!.on('data', (piece: Buffer) => process.stderr.write(`${who}: ${String(piece).slice(0, 2000)}`))
    children.push(child)
    return child
  }
  /** Over the line of this machine, as it is. */
  const outside = ([command, ...rest]: string[]): ChildProcess => {
    const child = spawn(command!, rest, { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] })
    children.push(child)
    return child
  }
  const script = (name: string): string[] => [process.execPath, join(root, 'tools/evening', name)]
  const socket = values.socket ?? join(work, 'rooms'), told = join(work, 'told.json')
  const full: [at: number, percent: number][] = []
  const taken: [number, number, number][] = []
  const watching = setInterval(() => void (full.push([Date.now(), waits()]), taken.push([Date.now(), ...ticks()])), 5000), lanes: Server[] = []
  try {
    let hostsLink = '', link = '', program: ChildProcess | null = null
    // Out of the network of the guests only a file leads.
    for (const [i, relay] of standing.entries()) {
      relay.file = join(work, `relay-${i}`)
      lanes.push(createServer(from => lead(from, { host: relay.at, port: relay.port })).listen(relay.file))
    }
    if (standing.length > 0) link = `${standing[0]!.origin}/${asked()}`
    else if (isHost) {
      if (!isRelay) say('builds the download')
      const { status } = isRelay ? { status: 0 } : spawnSync(process.execPath, ['tools/host.ts', 'into', join(work, 'download')], { cwd: root, stdio: 'inherit' })
      if (status !== 0) throw new Error('the download cannot be built')
      if (values.engine === 'rust' && !isServer && !isRelay && !readdirSync(join(work, 'download/program/page')).some(name => /^engine-.*\.wasm$/.test(name))) throw new Error('This page has no engine in Rust, since no build fits the source: it would play the one in TypeScript without a word. rust/x wasm web builds it')
      const address = values.way === 'tunnel' ? `https://${NAME}` : ''
      if (isServer) ({ program, link } = await rentedMachine(work, folder, enter, address))
      else if (isRelay) ({ program, link } = await relayAlone(folder, enter, address))
      else ({ program, hostsLink, link } = await host(work, folder, enter, address))
    }
    const key = standing.length > 0 ? values.key : values.way === 'tunnel' ? certificate(work) : '', ports = standing.map((_, i) => GUESTS_PORT + i), others = mine.flatMap((number, line) => (guests[number]!.browser === 'chromium' ? [] : [line]))
    const doors = standing.length > 0 ? standing.map(({ file }, i): ChildProcess => enter('relay', [...script('door.ts'), JSON.stringify({ to: file, guests: ports[i]!, part, ...(i === 0 && isHost && { file: socket, told }) } satisfies DoorOptions)])) : [enter('relay', [...script('door.ts'), JSON.stringify({
      to: isHost ? ROOMS_PORT : socket, guests: GUESTS_PORT, part, asked: others, ...(key && { certificate: { key: join(work, 'key.pem'), cert: join(work, 'cert.pem') } }), ...(isHost && { file: socket, told }),
    } satisfies DoorOptions)])]
    await Promise.all(doors.map(door => new Promise(done => createInterface(door.stdout!).once('line', done))))
    say(`the door is open: ${socket}`)

    // No line is believed before it was measured.
    const measured = await Promise.all(mine.map((number, i) => new Promise<[number, Measured]>((done, failed) => {
      const child = enter(i, [...script('measure.ts'), network.address(i), String(GUESTS_PORT)])
      createInterface(child.stdout!).once('line', line => done([number, JSON.parse(line) as Measured]))
      child.on('exit', code => code && failed(new Error(`the line of ${number} cannot be measured`)))
    })))
    writeFileSync(join(out, `lines-${part}.json`), JSON.stringify(measured))
    for (const [number, { delay, loss, rate }] of measured) say(`${guests[number]!.name}: ${delay} ms, ${loss} % lost there and back, ${rate} kbit/s`)

    /** What all machines are told by the first one. */
    interface Told { link?: string; match?: number; isOver?: boolean }
    const tell = (now: Told): void => {
      writeFileSync(`${told}.new`, JSON.stringify(now))
      renameSync(`${told}.new`, told)
    }
    const hear = (): Promise<Told> => new Promise(done => {
      const asked = request({ socketPath: socket, path: `${TOLD}/${part}`, timeout: 5000 }, answer => {
        let text = ''
        answer.setEncoding('utf8').on('data', piece => (text += piece)).on('end', () => done(JSON.parse(text || '{}') as Told))
      })
      asked.on('error', () => done({})).on('timeout', () => asked.destroy())
      asked.end()
    })

    const maps = isServer || isRelay ? null : await mapsFor(work, folder)
    /** Who comes by the router has another address here for each line, so ROUTER stands in the link. */
    const ownLink = (number: number, link: string): string => link.replace('ROUTER', `${network.address(mine.indexOf(number))}:${GUESTS_PORT}`)
    /** As soon as the host has chosen the map: whoever comes into an empty room would be its host. */
    const comeAll = (link: string): void => {
      const code = new URL(ownLink(0, link)).pathname, address = standing.length > 0 ? standing[0]!.origin : `${key ? 'https' : 'http'}://${network.address(mine.length)}:${GUESTS_PORT}`
      const words = [process.execPath, join(root, 'tools/crowd.ts'), `${address}${code}`, '--people', String(crowd), '--within', values.arrive, '--minutes', values.minutes, '--matches', String(matches.length), '--gone', values.gone || String(Math.ceil(crowd / 12)), '--orders', values.orders], many = standing.length > 0 ? outside(words) : enter(mine.length, words, { NODE_TLS_REJECT_UNAUTHORIZED: '0' })
      createInterface(many.stdout!).on('line', line => {
        const silent = /SILENT (\[.*\])$/.exec(line)?.[1]
        if (silent) writeFileSync(join(out, 'crowd.json'), silent)
        else say(`[the others] ${line}`)
      })
    }
    const isThere = new Set<number>()
    let overAt = Infinity
    // The host is at the score first, and the others see the end so much later.
    const later = isServer ? 1000 * Number(values.late) : 0
    const come = (number: number, address: string): void => {
      isThere.add(number)
      const guest = guests[number]!, line = mine.indexOf(number), early = guests.filter(({ comes }) => comes !== null).length
      const options: GuestOptions = {
        ...guest, number, folder, link: address, profile: join(work, `browser-${number}`), pictures: join(out, 'pictures'), wanted: isServer || isRelay ? map : MAP, isHosted: (isServer && plant !== 'over') || values.hosted, late: Number(values.late), wait: values.wait.split('/').filter(Boolean), often: guest.comes === null ? Number(values.often) : 0, isOptimized: !values.original, matches, people: [early + crowd, guests.length + crowd], patience: PATIENCE,
        door: line < 0 ? null : { names: standing.length > 0 ? standing.map(({ hostname }, i): [string, string] => [hostname, `${network.address(line)}:${ports[i]}`]) : [[NAME, `${network.address(line)}:${GUESTS_PORT}`]], key }, map: number === 0 ? maps?.now ?? null : guest.hasOldMap ? maps?.old ?? null : null,
        flips: number !== 1 ? [] : plant === 'bit' ? [50] : plant === 'over' ? [50, 75] : [], thrown: plant === 'thrown' && number === guests.length - 1 ? 50 : null,
      }
      const child = enter(line < 0 ? 'relay' : line, [...script('guest.ts'), JSON.stringify(options)])
      child.on('exit', code => say(`${guest.name} ends${code ? ` with ${code}` : ''}`))
      createInterface(child.stdout!).on('line', text => {
        appendFileSync(fileOf(number), `${text}\n`)
        const saying = JSON.parse(text) as Saying
        if (saying.kind === 'did' || saying.kind === 'trouble') say(`${guest.name}: ${saying.what}`)
        else if (saying.kind === 'away') say(`${guest.name}: ${saying.why}${saying.seconds === null ? '' : ` for ${saying.seconds} s`}`)
        else if (saying.kind === 'over') say(`${guest.name}: match ${saying.game} is over at frame ${saying.frame}, ${saying.how}`)
        else if (saying.kind === 'line' && line >= 0) network.set(line, saying.is === 'cut' ? { delay: 0, loss: 100 } : guest.line)
        if (number > 0) return
        if (saying.kind === 'room' && isMadeByHost) tell({ link: link = `${standing[0]?.origin ?? new URL(ownLink(0, link)).origin}/${saying.code}${asked()}` })
        if (crowd > 0 && saying.kind === 'did' && saying.what.startsWith('chooses the map')) comeAll(link)
        if (saying.kind === 'match') {
          tell({ link, match: saying.game })
          if (plant === 'stop' && saying.game === 1) setTimeout(() => stop(program!), 50_000)
        } else if (saying.kind === 'away' && saying.why === 'close') {
          say('the host\'s program is killed, and started again after three seconds')
          for (const pid of [...below(program!.pid!).reverse(), program!.pid!]) spawnSync('sudo', ['-n', 'kill', '-KILL', String(pid)])
          setTimeout(() => void (program = startHost(work, enter, values.way === 'tunnel' ? `https://${NAME}` : '', address => child.stdin!.write(`${address}\n`))), 3000)
        } else if (saying.kind === 'over' && saying.game === matches.length) overAt = Date.now() + 30_000 + later
        else if (saying.kind === 'text' && saying.text.where === 'page, note' && /^Damaged|does not start/.test(saying.text.text)) {
          say(`THERE IS NO EVENING WITHOUT A HOST: his page says "${saying.text.text}"`)
          overAt = Date.now() + 5000
        }
      })
    }
    if (isHost) {
      // Machines come free one after the other. Nobody gets the link before all of them are there.
      const others = Array.from({ length: parts - 1 }, (_, i) => i + 1)
      for (const end = Date.now() + GATHER; !others.every(one => existsSync(`${told}.${one}`)); await sleep(1000)) if (Date.now() > end) throw new Error(`only these parts have come: 0, ${others.filter(one => existsSync(`${told}.${one}`)).join(', ')}`)
      if (others.length > 0) say('all machines are there')
      come(0, hostsLink || ownLink(0, link) + (values.pass && `#pass=${values.pass}`))
      tell(isMadeByHost ? {} : { link }) // At a relay that stands by itself the host makes the room, and says its code.
    }
    const length = 1000 * (Number(values.arrive) + 2 * PATIENCE + matches.reduce((sum, minutes) => sum + 60 * minutes + BEYOND, 0)) + matches.length * later
    const came = Date.now()
    for (let sentAt = 0; ; await sleep(1000)) {
      const longest = sentAt === 0 ? came + GATHER : sentAt + length
      const now = isHost ? JSON.parse(readFileSync(told, 'utf8')) as Told : await hear()
      if (now.isOver) break
      if (isHost && (Date.now() > overAt || Date.now() > longest)) {
        if (Date.now() > longest) say('this does not come to an end')
        tell({ ...now, isOver: true })
        continue
      }
      if (!isHost && Date.now() > longest) break
      if (!now.link) continue
      sentAt ||= Date.now()
      for (const number of mine) {
        const { comes } = guests[number]!
        if (isThere.has(number) || (comes === null ? (now.match ?? 0) < 1 : Date.now() < sentAt + comes * 1000)) continue
        if (comes === null) await sleep(60_000)
        come(number, ownLink(number, now.link))
      }
    }
    for (const child of children) child.stdin?.write('over\n')
    await sleep(8000)
    writeFileSync(join(out, `machine-${part}.json`), JSON.stringify({ name: `machine ${part}`, guests: isHost ? [0, ...mine.filter(number => number > 0)] : mine, waits: full, taken } satisfies Evening['machines'][number]))
  } finally {
    for (const lane of lanes) lane.close()
    clearInterval(watching)
    endAll()
    rmSync(work, { recursive: true, force: true })
  }
}

/** `reopens`: it has been killed, and is started once more. Then he presses 1 until it has opened the page of the room that was there. */
function startHost(work: string, enter: (who: 'relay', words: string[], env: NodeJS.ProcessEnv) => ChildProcess, address: string, reopens?: (link: string) => void): ChildProcess {
  const program = enter('relay', ['sh', join(work, 'download/host.sh'), ...(address ? [address] : []), '--port', String(ROOMS_PORT)], { PATH: `${join(work, 'bin')}:${process.env.PATH}` }), before = openedBy(work).length
  if (!reopens) return program
  const pressing = setInterval(() => {
    const link = openedBy(work).slice(before).find(link => roomIn(link) !== null)
    if (!link) return void program.stdin!.write('1')
    clearInterval(pressing)
    reopens(link.replace(/(?=[#~]|$)/, asked()))
  }, 1000)
  return program
}
/** What the host's program has opened in his browser. */
const openedBy = (work: string): string[] => existsSync(join(work, 'opened')) ? readFileSync(join(work, 'opened'), 'utf8').trim().split('\n') : []
const roomIn = (link: string): string | null => /\/(\w+)[#~]/.exec(new URL(link).href.replace(/^http:\/\/[^/]+/, ''))?.[1] ?? null
/** Starts the download as a player does and goes into the first room. Gives the address that it opens in his browser for that, and the link for the others. */
async function host(work: string, folder: string, enter: (who: 'relay', words: string[], env: NodeJS.ProcessEnv) => ChildProcess, address: string): Promise<{ program: ChildProcess; hostsLink: string; link: string }> {
  // Where he found the games the last time. A machine on which tests run may have folders with the right names and nothing in them.
  writeFileSync(join(work, 'download/program/games.json'), JSON.stringify([folder, join(folder, 'ZH_Generals')]))
  const bin = join(work, 'bin'), opened = join(work, 'opened')
  mkdirSync(bin)
  writeFileSync(join(bin, 'xdg-open'), `#!/bin/sh\necho "$1" >> ${opened}\n`)
  chmodSync(join(bin, 'xdg-open'), 0o755)
  const program = startHost(work, enter, address)
  let window = ''
  program.stdout!.on('data', (piece: Buffer) => (window = String(piece)))
  const pages = async (count: number): Promise<string> => {
    for (const end = Date.now() + 120_000; ; await sleep(200)) {
      const all = openedBy(work)
      if (all.length >= count) return all.at(-1)!
      if (Date.now() > end) throw new Error(`the host's program does not open the page: ${window}`)
    }
  }
  await pages(1) // Both games, without a room. The key 1 goes into the one that stands there.
  say(`the host's program says:\n${window}`)
  program.stdin!.write('1')
  const hostsLink = await pages(2), code = roomIn(hostsLink)
  if (!code) throw new Error(`no room in ${hostsLink}`)
  return { program, hostsLink: hostsLink.replace(/(?=[#~]|$)/, asked()), link: `${address || 'http://ROUTER'}/${code}${asked()}` }
}
/** What stands behind the code of a room in its link. */
function asked(): string {
  const words = new URLSearchParams({ ...(values.engine && { engine: values.engine }), ...(values.threads && { threads: values.threads }) }).toString()
  return words && `?${words}`
}
/** The relay with the page of the download, and the program that plays. Gives the relay, and the link of a room in which nobody is. */
async function rentedMachine(work: string, folder: string, enter: (who: 'relay', words: string[], env: NodeJS.ProcessEnv) => ChildProcess, address: string): Promise<{ program: ChildProcess; link: string }> {
  if (!doPagesPlay) say('builds the program that plays')
  const games = withOurMaps(folder)
  leftovers.push(games)
  const env = { ZEROHOUR: games, GENERALS: join(games, 'ZH_Generals'), FAST: '1' }, key = join(work, 'machines.key')
  writeFileSync(key, randomBytes(32).toString('hex'), { mode: 0o600 })
  if (!doPagesPlay) {
    const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
    if (built.status !== 0) throw new Error('rust/host cannot be built')
    const plays = enter('relay', [built.stdout.trim().split('\n').at(-1)!, 'stand', `port=${ROOMS_PORT + 100}`, `key=${key}`, `save=${join(work, 'match')}`], env)
    createInterface(plays.stdout!).on('line', line => say(`[plays] ${line}`))
  }
  const program = enter('relay', [process.execPath, join(root, 'tools/evening/rooms.ts'), join(work, 'download/program/page'), String(ROOMS_PORT), join(work, 'rooms-kept'), doPagesPlay ? '' : `ws://127.0.0.1:${ROOMS_PORT + 100}`, key, ...(doPagesPlay ? ['pages=play'] : [])], doPagesPlay ? { ONE_RUNS: '1' } : {})
  const lines = createInterface(program.stdout!), code = await new Promise<string>(done => lines.once('line', done))
  lines.on('line', line => say(`[relay] ${line}`))
  return { program, link: `${address || 'http://ROUTER'}/${code}${asked()}` }
}
/** What whoever runs a relay has, with a proxy before it, and the referee. It builds the page itself. */
async function relayAlone(folder: string, enter: (who: 'relay', words: string[], env: NodeJS.ProcessEnv) => ChildProcess, address: string): Promise<{ program: ChildProcess; link: string }> {
  const env = { ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals'), FAST: '1' }, port = ROOMS_PORT + 200
  const built = spawnSync(join(root, 'rust/x'), ['run', 'line', 'where'], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/line cannot be built')
  const referee = enter('relay', [built.stdout.trim().split('\n').at(-1)!, 'referee', `port=${port}`, `maps=${join(root, 'maps')}`], env)
  const program = enter('relay', [process.execPath, join(root, 'tools/relay.ts'), String(ROOMS_PORT), '--proxy', '--no-list', `--referee=${port}`], {})
  for (const [name, one] of [['referee', referee], ['relay', program]] as const) createInterface(one.stdout!).on('line', line => say(`[${name}] ${line}`))
  for (const end = Date.now() + 15 * 60_000; spawnSync(ours!.words('relay')[0]!, [...ours!.words('relay').slice(1), 'curl', '-sf', '-o', '/dev/null', `http://127.0.0.1:${ROOMS_PORT}/health`]).status !== 0; await sleep(1000)) {
    if (program.exitCode !== null || Date.now() > end) throw new Error('the relay does not stand')
  }
  return { program, link: `${address || 'http://ROUTER'}/${asked()}` }
}
/** The program of the host stands still, as with a line or a machine that hangs. */
async function stop(program: ChildProcess): Promise<void> {
  const pids = below(program.pid!)
  say(`planted: the host's program stands still for three seconds (${pids.length} programs)`)
  for (const pid of pids) spawnSync('sudo', ['-n', 'kill', '-STOP', String(pid)])
  await sleep(3000)
  for (const pid of pids) spawnSync('sudo', ['-n', 'kill', '-CONT', String(pid)])
}
/** A key for the name in the link, and its checksum, by which the guests' browsers take it. */
function certificate(work: string): string {
  const sign = (command: string): string => {
    const { status, stdout, stderr } = spawnSync('sh', ['-c', command], { cwd: work, encoding: 'utf8' })
    if (status !== 0) throw new Error(stderr)
    return stdout.trim()
  }
  sign(`openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 3 -subj /CN=${NAME} -addext subjectAltName=DNS:${NAME}`)
  return sign('openssl x509 -in cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64')
}
/** What lies in the folder of the map: in this repository, or in the player's own archives. Of these it is only here as long as the evening lasts. */
function filesOfMap(folder: string): { name: string; content: Uint8Array<ArrayBuffer> }[] {
  const ours = join(root, 'maps', map)
  if (existsSync(ours)) return readdirSync(ours).map(name => ({ name, content: new Uint8Array(readFileSync(join(ours, name))) }))
  const inMap = `maps\\${map.toLowerCase()}\\`
  return readdirSync(folder).filter(name => /\.big$/i.test(name)).flatMap(archive => {
    const file = openSync(join(folder, archive), 'r')
    const read = (offset: number, length: number): Uint8Array<ArrayBuffer> => {
      const bytes = new Uint8Array(length)
      return bytes.slice(0, readSync(file, bytes, 0, length, offset))
    }
    const found = (readBigEntries(read) ?? []).filter(({ name }) => name.toLowerCase().startsWith(inMap)).map(({ name, offset, size }) => ({ name: name.slice(inMap.length), content: read(offset, size) }))
    closeSync(file)
    return found
  })
}
/** The host's map under a name that no game has, and an older copy of it: whoever has that one has another map. */
async function mapsFor(work: string, folder: string): Promise<{ now: string; old: string }> {
  const time = new Date(), files = filesOfMap(folder).filter(({ name }) => /\.(map|tga|str)$|^(map|solo)\.ini$/i.test(name)).map(({ name, content }) => ({ name: `Maps/${MAP}/${name.toLowerCase().replace(map.toLowerCase(), MAP)}`, content, time }))
  if (files.length === 0) throw new Error(`there is no map ${map}`)
  const write = async (name: string, all: typeof files): Promise<string> => {
    const folder = join(work, name)
    mkdirSync(folder)
    writeFileSync(join(folder, `${MAP}.zip`), new Uint8Array(await (await writeZip(all)).arrayBuffer()))
    return join(folder, `${MAP}.zip`)
  }
  return { now: await write('map', files), old: await write('old', files.map(file => file.name.endsWith('.map') ? { ...file, content: Uint8Array.from([...file.content, 0, 0]) } : file)) }
}

/** Whatever happens, nothing of this stays behind. */
function endAll(): void {
  for (const pid of children.flatMap(({ pid }) => below(pid!)).reverse()) spawnSync('sudo', ['-n', 'kill', '-KILL', String(pid)])
  ours?.close()
  for (const folder of leftovers) rmSync(folder, { recursive: true, force: true })
}
for (const name of ['SIGINT', 'SIGTERM'] as const) process.on(name, () => {
  endAll()
  process.exit(1)
})
if (!values.judge) {
  if (!given) throw new Error('usage: node tools/evening.ts FOLDER [--size 8], see the head of this file')
  await run()
}
if (parts === 1 || values.judge) process.exitCode = judge() ? 0 : 1
process.exit()
