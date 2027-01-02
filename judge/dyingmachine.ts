/**
 * For how long does somebody stand who is far away, when the machine that plays his match dies? Two of them as in an evening (rust/host and tools/machine/calls.mjs, which call the relay), the relay's own end of them (tools/relay/machines.ts), and
 * guests with the line of a page (src/net/hosted.ts) over a way that takes so long there and back.
 *
 *   node judge/dyingmachine.ts <folder of Zero Hour, with Generals in ZH_Generals> [--away 20,60,150,300] [--kills 4] [--silent] [--computers 8] [--map Meridian]
 *
 * --silent: each time the whole machine is gone without a word, as when it loses its power or its network: nobody says that a line is over
 * --sleeps 1300,1650,1800,4000: it does not die but stands still for so many milliseconds, as when whoever rents it out takes its processors away. Nobody stands much longer than that, or than until the other one has taken over, and two never lead for long.
 *
 * --cut 500,25000: the small program beside the first machine is gone for so long, or its way to the relay: the two machines hear each other, and no guest comes through to the first one. Then the second one goes on after a second.
 *
 * A new line costs him five ways there and back: TCP, TLS, the question whether anybody is there, WebSocket and his first word. So he keeps the one that he has, and one way there and back with half of another one is enough.
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect, createServer as createDoor, type Socket } from 'node:net'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { hostedLine, type HostedLine } from '../src/net/hosted.ts'
import { Guest as Reader } from '../src/seen/guest.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  silent: { type: 'boolean', default: false }, sleeps: { type: 'string', default: '' }, cut: { type: 'string', default: '' }, away: { type: 'string', default: '20,60,150,300' }, kills: { type: 'string', default: '4' }, computers: { type: 'string', default: '8' }, map: { type: 'string', default: 'Meridian' }, port: { type: 'string', default: '8140' },
} })
if (!given) throw new Error('usage: node judge/dyingmachine.ts <folder of Zero Hour> [--away 20,60,150,300] [--kills 4], see the head of this file')
/** Milliseconds beside the way: the other machine has to notice it, to be told by more than half of the guests, and to make the first letters. */
const WORKS = 700, DUMB = 1500, NOTICES = values.silent ? DUMB : 0
/** And for so long both may say that they lead, when the first one wakes: it has to ask the other one, and the relay counts its last word for three and a half seconds. */
const BOTH = 4500
const PORT = Number(values.port), MACHINES = [PORT + 1, PORT + 2], aways = values.away.split(',').map(Number)
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), place = join(root, 'build/dyingmachine')
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds)), children = new Set<ChildProcess>()
process.on('exit', () => {
  for (const child of children) child.kill('SIGKILL')
  rmSync(folder, { recursive: true, force: true })
})
const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (built.status !== 0) throw new Error('rust/host cannot be built')
const program = built.stdout.trim().split('\n').at(-1)!
rmSync(place, { recursive: true, force: true })
mkdirSync(place, { recursive: true })
const key = join(place, 'key'), secrets = ['a', 'b'].map(name => join(place, `secret-${name}`)), own = secrets.map(file => {
  const secret = randomBytes(32).toString('hex')
  writeFileSync(file, secret)
  return secret
})
writeFileSync(key, randomBytes(32).toString('hex'))

// The relay
const machines = new PlayingMachines(own.map(secret => `call:${createHash('sha256').update(secret, 'latin1').digest('hex')}`).join('+'), ''), server = createServer((request, answer) => answer.writeHead(request.url === '/room/there' ? 200 : 404).end())
server.on('upgrade', (request, socket: Socket, head) => {
  const number = /^\/machine(?:\/([0-9a-f]{32}))?$/.exec(request.url ?? '')
  if (number) {
    if (machines.expects(number[1])) machines.comes(number[1], new WebSocketLine(request, socket, head, 1 << 27, performance.now()))
    else socket.destroy()
  } else if (!machines.take(request, socket, head, '127.0.0.1')) socket.destroy()
}).listen(PORT, '127.0.0.1')

/** A way to the relay that takes so many milliseconds there and back, with TCP and TLS before the first byte. */
function door(away: number, port: number): void {
  createDoor(from => {
    const on = connect(PORT, '127.0.0.1'), opens = performance.now() + 2 * away
    for (const [a, b] of [[from, on], [on, from]] as const) {
      const later = (does: () => void): void => void setTimeout(does, Math.max(away / 2, a === from ? opens + away / 2 - performance.now() : 0))
      a.setNoDelay(true)
      a.on('error', () => a.destroy()).on('data', (piece: Buffer) => later(() => b.writable && b.write(piece))).on('close', () => later(() => b.destroy()))
    }
  }).listen(port, '127.0.0.1')
}

/** One of the two, and the small program beside it */
class Side {
  said = ''
  private child: ChildProcess | null = null
  private calls: ChildProcess
  private readonly i: number
  constructor(i: number) {
    this.i = i
    this.calls = this.call()
  }
  private call(): ChildProcess {
    const calls = spawn(process.execPath, [join(root, 'tools/machine/calls.mjs'), String(MACHINES[this.i]), secrets[this.i]!, key, `http://127.0.0.1:${PORT}`], { stdio: 'inherit' })
    children.add(calls)
    return calls
  }
  start(words: readonly string[]): void {
    const child = this.child = spawn(program, [...words, `port=${MACHINES[this.i]}`, `key=${key}`, `save=${join(place, `save-${this.i}`)}`, `maps=${join(root, 'maps')}`, `other=127.0.0.1:${MACHINES[1 - this.i]}`], { env, stdio: ['ignore', 'pipe', 'inherit'] })
    children.add(child)
    child.stdout.setEncoding('utf8').on('data', (more: string) => { this.said += more })
  }
  async sleeps(milliseconds: number): Promise<void> {
    for (const child of [this.child!, this.calls]) child.kill('SIGSTOP')
    await sleep(milliseconds)
    for (const child of [this.child!, this.calls]) child.kill('SIGCONT')
  }
  /** The small program beside it is gone for so long: the other machine still hears this one, and no guest does. */
  async cut(milliseconds: number): Promise<void> {
    this.calls.kill('SIGKILL')
    await sleep(milliseconds)
    this.calls = this.call()
  }
  async kill(): Promise<void> {
    if (values.silent) {
      for (const child of [this.child!, this.calls]) child.kill('SIGSTOP')
      await sleep(5000)
      this.calls.kill('SIGKILL')
      this.calls = this.call()
    }
    const over = new Promise(done => this.child!.once('exit', done))
    this.child!.kill('SIGKILL')
    await over
  }
}
async function until<T>(what: string, seconds: number, is: () => T | null | undefined | false): Promise<T> {
  for (const end = Date.now() + seconds * 1000; ; await sleep(50)) {
    const found = is()
    if (found) return found
    if (Date.now() > end) throw new Error(`${what} does not come`)
  }
}

class Guest {
  readonly away: number
  readonly line: HostedLine
  /** When the last letter came, and the longest time without one since somebody has asked */
  private at = performance.now()
  longest = 0
  letters = 0
  drops: string[] = []
  since = 0
  private reader: Reader | null = null
  private player = 127
  constructor(away: number, match: string, ticket: string, port: number) {
    this.away = away
    // As with two relays: whoever comes again asks first whether anybody is there.
    const address = `ws://127.0.0.1:${port}/play/${match}`
    this.line = hostedLine([address, address], Buffer.from(ticket, 'hex'))
    this.line.onDrop = why => this.drops.push(`${(performance.now() - this.since).toFixed(0)}: ${why}`)
    setInterval(() => this.step(), 15)
  }
  get stands(): number { return performance.now() - this.at }
  private step(): void {
    const now = performance.now()
    this.line.step(now)
    for (const news of this.line.takeNews()) if (news.kind === 'setup') this.player = news.players.find(({ slot }) => slot === news.me)?.index ?? 127
    const { setup } = this.line, letters = this.line.letters()
    if (!setup || letters.length === 0) return
    this.letters += letters.length
    this.longest = Math.max(this.longest, now - this.at)
    this.at = now
    this.line.look({ x: setup.across / 2, y: setup.across / 2, across: 600, up: 400 })
    for (const letter of letters) {
      if (letter.isFirst || !this.reader) this.reader = new Reader(setup.across, setup.wide * setup.high, this.player)
      this.reader.read(letter.bytes)
      this.line.confirm(...this.reader.confirmation(), letter.cameAt)
    }
  }
}

const sides = [new Side(0), new Side(1)], faults: string[] = []
sides[0]!.start(['play', `map=${values.map}`, `people=${aways.length}`, `computers=${values.computers}`, 'level=M'])
const tickets = await until('the match', 180, () => sides[0]!.said.match(/^ticket .*$/gm)?.length === aways.length && sides[0]!.said.match(/^ticket .*$/gm)) as string[]
sides[1]!.start(['stand'])
const match = await until('its name', 30, () => machines.stands.find(stand => stand?.match)?.match)
const guests = aways.map((away, i) => {
  door(away, PORT + 10 + i)
  return new Guest(away, match, tickets[i]!.split(' ')[2]!, PORT + 10 + i)
})
await until('letters for everybody', 60, () => guests.every(({ letters }) => letters > 30))
await until('the second machine', 60, () => sides[1]!.said.includes('follows match'))
let first = 0
for (const time of values.cut.split(',').filter(Boolean).map(Number)) {
  await sleep(8000 + Math.random() * 3000)
  for (const guest of guests) guest.longest = 0
  const had = sides.map(({ said }) => said.length)
  await sides[first]!.cut(time)
  await sleep(10_000)
  for (const guest of guests) guest.longest = Math.max(guest.longest, guest.stands)
  const stands = machines.stands.map(stand => stand?.match === match), isOther = stands[1 - first] === true
  console.log(`no way to the relay for ${time} ms: ${guests.map(({ away, longest, drops }) => `${away} ms away stood for ${longest.toFixed(0)} ms${drops.length > 0 ? ` (${drops.splice(0).join(', ')})` : ''}`).join('; ')}. ${stands.join()}`)
  sides.forEach(({ said }, i) => console.log(`  ${i}: ${said.slice(had[i]!).split('\n').filter(line => line && !/^ticket|^ *\d+ s: /.test(line)).join(' | ')}`))
  for (const { away, longest } of guests) if (longest > 1000 + 2 * away + WORKS) faults.push(`no way to the relay for ${time} ms: whoever is ${away} ms away stood for ${longest.toFixed(0)} ms, and not for ${1000 + 2 * away + WORKS} at most`)
  if (stands[0] === stands[1]) faults.push(`no way to the relay for ${time} ms: ${stands[0] ? 'both lead' : 'none leads'} ten seconds later`)
  if (isOther) first = 1 - first
}
for (const time of values.sleeps.split(',').filter(Boolean).map(Number)) {
  await sleep(8000 + Math.random() * 3000)
  for (const guest of guests) guest.longest = 0
  let both = 0
  await sides[first]!.sleeps(time)
  const watches = setInterval(() => { if (machines.stands.every(stand => stand?.match === match)) both += 20 }, 20)
  await sleep(10_000)
  clearInterval(watches)
  const stands = machines.stands.map(stand => stand?.match === match), isOther = stands[1 - first] === true
  console.log(`asleep for ${time} ms: ${guests.map(({ away, longest, drops }) => `${away} ms away stood for ${longest.toFixed(0)} ms${drops.length > 0 ? ` (${drops.splice(0).join(', ')})` : ''}`).join('; ')}. ${isOther ? 'The other one leads now' : 'It leads still'}, both did for ${both} ms after that`)
  for (const { away, longest } of guests) {
    const most = Math.max(Math.min(time, DUMB) + 1.5 * away + WORKS, time < DUMB + 500 ? DUMB + 3 * away + WORKS : 0)
    if (longest > most) faults.push(`asleep for ${time} ms: whoever is ${away} ms away stood for ${longest.toFixed(0)} ms, and not for ${most} at most`)
  }
  if (stands[0] === stands[1]) faults.push(`asleep for ${time} ms: ${stands[0] ? 'both lead' : 'none leads'} ten seconds later`)
  if (both > BOTH) faults.push(`asleep for ${time} ms: both led for ${both} ms, and not for ${BOTH} at most`)
  if (isOther) first = 1 - first
}
for (let i = 0; i < (values.sleeps || values.cut ? 0 : Number(values.kills)); ++i) {
  await sleep(8000 + Math.random() * 3000)
  const usual = guests.map(guest => guest.longest)
  for (const guest of guests) {
    guest.longest = 0
    guest.since = performance.now()
  }
  await sides[first]!.kill()
  await sleep(6000)
  console.log(`killed: ${guests.map(({ away, longest, drops }) => `${away} ms away stood for ${longest.toFixed(0)} ms${drops.length > 0 ? ` (${drops.splice(0).join(', ')})` : ''}`).join('; ')}. Before that at most ${Math.max(...usual).toFixed(0)}`)
  for (const { away, longest } of guests) if (longest > 1.5 * away + WORKS + NOTICES) faults.push(`whoever is ${away} ms away stood for ${longest.toFixed(0)} ms, and not for ${1.5 * away + WORKS + NOTICES} at most`)
  for (const guest of guests) guest.longest = 0
  sides[first]!.start(['stand'])
  first = 1 - first
}
console.log(sides.map(({ said }, i) => `-- ${i}\n${said.split('\n').filter(line => !/^ticket|^ *\d+ s: /.test(line)).join('\n')}`).join('\n'))
for (const fault of faults) console.log(fault)
console.log(faults.length === 0 ? 'yes: whoever is far away goes on as soon as the way allows' : 'NO')
process.exit(faults.length === 0 ? 0 : 1)
