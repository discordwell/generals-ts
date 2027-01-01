/**
 * Invents a recording: people who give orders, whose choices follow from a seed. The port plays the game, and each order is written down in the frame in which it is given, as
 * Recorder.cpp does it. What can be ordered is read from the CommandSets of the game at run time.
 *
 *   node judge/orders.ts <folder of Zero Hour, with Generals in ZH_Generals> <out.rep> <map> [--seed 1] [--last 9000] [--slots H,1,2:CM,-1,3] [--money 1000000] [--pace 0.5] [--wild 0.1] [--rank 0]
 *   node judge/orders.ts <folder> <out.rep> 3 --slots H:H:H:H         the third of the game's maps for so many players
 *   node judge/orders.ts --generals <folder of Generals> ...   the first game, in which everybody has the money of its rules
 *   node judge/orders.ts <folder> <out> "<campaign> <mission> <level>" --mission   ("map <level> <path>" without a campaign) the player of a mission. The file has his orders only, for judge/port.ts --orders and GENERALS_JUDGE_ORDERS
 *
 * Slots, with : between them: H for a person (H0.1 for one with a pace of his own), CE, CM or CH for a computer player, then template (-1 any), start position (-1 any) and team (-1 none).
 * judge/world.ts makes a hurried world for <folder>, in which there is more to order than in the game.
 * --large plays by the rules for large battles, --pro NAME,NAME2 with rules of src/engine/prorules.ts.
 * --rank gives each person so many points of experience at the start, as a mission does, for the powers of a general.
 * --each lets everybody press each button of each command set that he comes by at least once, and says at the end which ones nobody has pressed.
 * --pace is how many orders a person gives in a frame, --wild the part of them that makes no sense, --leave 1 lets everybody give up shortly before the end.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  Coord3D, G, GAME_SINGLE_PLAYER, GAME_SKIRMISH, GameMessageArgumentDataType, GameMessage_Type, HeadlessGameEngine, NAMEKEY, type Player, RecorderModeType, mountFolder, playGenerals, setStringInRegistry, Version,
} from '../src/engine/all.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { type Argument, mapFor, messageOf, Person, worldNow } from './people.ts'
import { start as begin } from './start.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    generals: { type: 'boolean', default: false }, large: { type: 'boolean', default: false }, pro: { type: 'string', default: '' },
    seed: { type: 'string', default: '1' }, last: { type: 'string', default: '9000' }, slots: { type: 'string', default: 'H:H' }, money: { type: 'string', default: '1000000' },
    pace: { type: 'string', default: '0.5' }, wild: { type: 'string', default: '0.1' }, leave: { type: 'string', default: '0' }, rank: { type: 'string', default: '0' }, each: { type: 'boolean', default: false }, mission: { type: 'boolean', default: false },
  },
})
const [game, out, map] = positionals
if (!game || !out || !map) throw new Error('usage: node judge/orders.ts <folder of Zero Hour> <out.rep> <map> [--seed 1] [--last 9000] [--slots H,1,2:CM,-1,3] [--money 1000000] [--pace 0.5] [--wild 0.1] [--leave 0] [--rank 0]')
const seed = Number(values.seed), last = Number(values.last), pace = Number(values.pace), wild = Number(values.wild)
const slots = values.slots.split(':').map(s => s.split(','))

const T = GameMessage_Type
const A = GameMessageArgumentDataType

class Bytes {
  private parts: Buffer[] = []
  byte(...n: number[]): this { this.parts.push(Buffer.from(n)); return this }
  int(n: number): this { const b = Buffer.alloc(4); b.writeInt32LE(n | 0); this.parts.push(b); return this }
  real(x: number): this { const b = Buffer.alloc(4); b.writeFloatLE(x); this.parts.push(b); return this }
  short(n: number): this { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); this.parts.push(b); return this }
  ascii(s: string): this { this.parts.push(Buffer.from(s + '\0', 'latin1')); return this }
  wide(s: string): this { this.parts.push(Buffer.from(s + '\0', 'utf16le')); return this }
  order(frame: number, type: GameMessage_Type, player: number, args: Argument[]): this {
    this.int(frame).int(type).int(player)
    const runs: [number, number][] = []
    for (const [kind] of args) {
      const run = runs.at(-1)
      if (run && run[0] === kind) run[1]++
      else runs.push([kind, 1])
    }
    this.byte(runs.length)
    for (const run of runs) this.byte(...run)
    for (const [kind, value] of args) {
      if (value instanceof Coord3D) this.real(value.x).real(value.y).real(value.z)
      else if (kind === A.ARGUMENTDATATYPE_REAL) this.real(value as number)
      else if (kind === A.ARGUMENTDATATYPE_BOOLEAN) this.byte(value ? 1 : 0)
      else if (kind === A.ARGUMENTDATATYPE_WIDECHAR) this.short(value as number)
      else this.int(value as number)
    }
    return this
  }
  all(): Buffer { return Buffer.concat(this.parts) }
}

/** The start of the file, up to the first order. */
function head(options: string): Buffer {
  const b = new Bytes().byte(...Buffer.from('GENREP')).int(0).int(0).int(0).byte(0, 0).byte(...new Array<number>(8).fill(0)).wide('orders')
  for (let i = 0; i < 8; i++) b.short(0) // the date
  b.wide('').wide('').int(0).int(0).int(0).ascii(options).ascii('0')
  // Difficulty, the kind of game, points of experience, pictures in a second. Only a game for one player gives the points, and the kind changes little else in a recording.
  const rank = Number(values.rank)
  return b.int(1).int(rank ? GAME_SINGLE_PLAYER : GAME_SKIRMISH).int(rank).int(30).all()
}

const orders = new Bytes()
let counted = 0
const kinds = new Map<string, number>()
const nameOf = new Map(Object.entries(T).map(([name, n]) => [n as number, name]))

/** Gives an order in this frame and writes it down. */
function order(player: Player, type: GameMessage_Type, args: Argument[]): void {
  G.TheCommandList!.appendMessage(messageOf(player, type, args))
  orders.order(G.TheGameLogic!.getFrame(), type, player.getPlayerIndex(), args)
  counted++
  const name = nameOf.get(type)!
  kinds.set(name, (kinds.get(name) ?? 0) + 1)
}

const list = slots.map(([kind = 'H', template = '-1', start = '-1', team = '-1'], i) =>
  kind.startsWith('H') ? `H${'ABCDEFGH'[i]},0,0,TT,${i},${template},${start},${team},1` : `${kind},${i},${template},${start},${team}`)
while (list.length < 8) list.push('X')
mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
// Generals records its missions too, and the recording says which version it is of.
if (values.generals) {
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 8, 0, 0, '', '', '', '')
}
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
const start = head(`${values.generals ? '' : 'US=0;'}M=07maps/${mapFor(map, slots.length)};MC=0;MS=0;SD=${seed};C=100;${values.generals ? '' : `SR=0;SC=${values.money};O=N;`}S=${list.join(':')}:${values.large ? 'R1:' : ''}${values.pro ? `P${values.pro}:` : ''};`)
const folder = mkdtempSync(join(tmpdir(), 'orders-'))
const END = (frame: number): Buffer => new Bytes().order(frame, T.MSG_CLEAR_GAME_DATA, 2, []).all()
writeFileSync(join(folder, 'orders.rep'), Buffer.concat([start, END(last + 1)]))
const recorder = G.TheRecorder!
if (values.mission) begin(map.startsWith('map ') ? map : `mission ${map}`)
else {
  mountFolder(recorder.getReplayDir(), nodeFolder(folder))
  if (!recorder.playbackFile('orders.rep')) throw new Error('the recording cannot be opened')
}
rmSync(folder, { recursive: true })
G.TheMessageStream!.propagateMessages()

// The people speak where the recorder hands over the orders of a frame.
let people: Person[] | null = null
const hand = values.mission ? 'updateRecord' : 'updatePlayback'
const update = recorder[hand]
recorder[hand] = function () {
  update.call(this)
  if (G.TheGameLogic!.getFrame() < 2) return
  const somebody = (player: Player, dice: Dice, own: number): Person =>
    new Person(player, dice, { pace: own || pace, wild, leaves: Number(values.leave) ? Math.floor(last * dice.between(0.7, 1)) : Infinity, ...values.each ? { triesAllUntil: last * 0.7 } : {} }, order)
  people ??= values.mission ? [somebody(G.ThePlayerList!.getLocalPlayer()!, new Dice(seed * 1000), pace)]
    : slots.flatMap(([kind], i) => kind!.startsWith('H') ? [somebody(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!, new Dice(seed * 1000 + i), Number(kind!.slice(1)))] : [])
  const world = worldNow()
  for (const person of people) person.frame(world)
}
try {
  let updates = 0
  while ((values.mission ? updates++ === 0 || G.TheGameLogic!.isInGame() : recorder.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK) && G.TheGameLogic!.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    if (values.mission) G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
} finally {
  writeFileSync(out, values.mission ? orders.all() : Buffer.concat([start, orders.all(), END(last + 50)]))
  console.log(`${counted} orders until frame ${G.TheGameLogic?.getFrame()}: ${[...kinds].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name.slice(4)} ${n}`).join(', ')}`)
  for (const person of (people as Person[] | null) ?? []) {
    console.log(String(person))
    if (values.each) console.log(`${person.pressed.size} buttons pressed, never ${[...person.seen].filter(button => !person.pressed.has(button)).join(', ')}`)
  }
}
