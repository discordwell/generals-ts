/**
 * The whole engine in Rust against the one in TypeScript, in the original's order: where do they part first, in which field of whom, and whose turn wrote it?
 *
 *   node judge/rustjudge.ts <folder of Zero Hour, with Generals in ZH_Generals> <what>... [--span 60] [--jobs 3] [--kinds 15] [--keep DIR] [--json OUT] [--cuts DIR]
 *        [--turns ..] [--parts ..] [--holes ..]   leave the same parts of both engines out: judge/holes.ts
 *        [--look 146@402,146@403]   also says all that happens to the thing 146 in the frames that end as 402 and 403, in both
 *        [--far 9000]   plays each to this frame, by the sums of each 30th frame and the random numbers of each, and looks closely only where the two part: how far does it go?
 *        [--trust]      with --far: what the engine in TypeScript has come to once holds also when its sources have changed since
 *
 * `game:FOLDER@FRAME` is a game from its beginning, near one of its frames: FOLDER has `history`, what the Rust engine has kept of it (RustLogic.history, in a page or in Node), and `game.json`, how the other engine plays the same one:
 * {"start": "mission usa mission01 1", "orders": "FILE"}. Of a mission it has the camera too.
 *
 * `replay:FILE.rep` is a recording, played by both from its beginning with the orders of its people: with --far up to a frame, and with `@FRAME` looked at from there on. judge/orders.ts invents such people.
 *
 * <what> is a saved game, or a game that is cut at some frames: `recording`, `battle:12`, a number of judge/battles.ts, `skirmish:SETTINGS` or `mission:CAMPAIGN MISSION LEVEL` as judge/start.ts has them, each with its frames
 * if not the usual ones are wanted: `battle:12@300,3000,9000`. The engine in TypeScript makes the cuts once and keeps them in ~/.cache/judge-cuts.
 *
 * From each cut both engines go on for --span frames. The Rust engine begins each frame with the other one's random numbers, so that one fault does not hide all that come after it. Then everybody who stands differently is looked at
 * once more in the frame in which he does so first, turn by turn. At the end faults of the same kind are counted over all cuts, those that come soonest first: a fault behind another one may be its child.
 */
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'

const run = promisify(execFile)
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  span: { type: 'string', default: '60' }, jobs: { type: 'string', default: '3' }, kinds: { type: 'string', default: '15' }, cuts: { type: 'string', default: join(homedir(), '.cache/judge-cuts') }, keep: { type: 'string' }, json: { type: 'string' },
  turns: { type: 'string', default: 'all' }, parts: { type: 'string', default: 'all' }, holes: { type: 'string', default: '' }, look: { type: 'string', default: '' }, far: { type: 'string' }, trust: { type: 'boolean' },
} })
const [game, ...whats] = positionals
if (!game || !whats.length) throw new Error('usage: node judge/rustjudge.ts <folder of Zero Hour> <file.sav | recording | battle:12@300,3000>...')
const root = resolve(import.meta.dirname, '..'), span = Number(values.span)
const isWhole = values.turns === 'all' && values.parts === 'all' && !values.holes
const env = { ...process.env, ZEROHOUR: resolve(game), GENERALS: existsSync(resolve(game, 'ZH_Generals')) ? resolve(game, 'ZH_Generals') : '' }

// ---- the cuts

interface Cut { name: string; file: string; frame: number; game?: { start: string; orders?: string; isReplay?: boolean } }
const USUAL: Record<string, string> = { recording: '1,100,200,300,400,500,600,700', battle: '2,600,1800,3600,5400,7200,9000', skirmish: '2,600,1800,3600,5400,7200,9000', mission: '2,300,1200,3000' }
async function cutsOf(what: string): Promise<Cut[]> {
  const own = /^game:(.*)@(\d+)$/.exec(what)
  if (own) return [{ name: what, file: resolve(own[1]!, 'history'), frame: Number(own[2]), game: JSON.parse(readFileSync(resolve(own[1]!, 'game.json'), 'utf8')) as { start: string; orders?: string } }]
  const replay = /^replay:(.*?)(?:@(\d+))?$/.exec(what)
  if (replay) return [{ name: what, file: resolve(replay[1]!), frame: Number(replay[2] ?? 1), game: { start: `replay ${resolve(replay[1]!)}`, isReplay: true } }]
  const at = /^(recording|battle|skirmish|mission)(?::([^@]*))?(?:@([\d,]+))?$/.exec(what)
  if (!at) return [{ name: what, file: resolve(what), frame: NaN }]
  const [, kind, which = ''] = at as unknown as [string, string, string | undefined], frames = (at[3] ?? USUAL[kind]!).split(',').map(Number)
  const name = which ? `${kind} ${which}` : kind, plain = name.replace(/[^\w]+/g, '-')
  // With a set in its settings a skirmish has a long name.
  const folder = resolve(values.cuts, plain.length < 200 ? plain : `${plain.slice(0, 120)}-${createHash('sha256').update(name).digest('hex').slice(0, 16)}`)
  const missing = frames.filter(frame => !existsSync(join(folder, `${frame}.sav`)))
  if (missing.length) {
    mkdirSync(folder, { recursive: true })
    const fresh = mkdtempSync(join(folder, 'new-'))
    let start = kind === 'recording' ? `replay ${join(homedir(), 'original/replays/recording.rep')}` : `${kind} ${which}`
    if (kind === 'battle') {
      await run(process.execPath, [join(root, 'judge/battles.ts'), fresh, '--game', resolve(game!), '--program', import.meta.filename, '--libraries', root, '--battles', `${which}-${which}`, '--recordings', fresh])
      start = `replay ${join(fresh, `${which}.rep`)}`
    }
    await run(process.execPath, [join(root, 'judge/rustturns.ts'), resolve(game!), '--start', start, '--save', missing.join(','), '--to', fresh], { maxBuffer: 1 << 28 })
    for (const frame of missing) for (const end of ['beside', 'sav']) if (existsSync(join(fresh, `${frame}.${end}`))) renameSync(join(fresh, `${frame}.${end}`), join(folder, `${frame}.${end}`))
    rmSync(fresh, { recursive: true })
  }
  // A battle may be over before its last cut.
  return frames.map(frame => ({ name: `${name}@${frame}`, file: join(folder, `${frame}.sav`), frame })).filter(cut => existsSync(cut.file))
}

// ---- what the two have written

interface Thing { template: string; sum: string }
interface Frame { number: number; events: string[]; draws: string; things: Map<string, Thing>; blocks: Map<string, string>; changes: string[]; fields: Map<string, string[]>; heap: string[]; teams: Map<string, string> }
function read(path: string): Map<number, Frame> {
  const frames = new Map<number, Frame>()
  let frame: Frame = { number: 0, events: [], draws: '', things: new Map(), blocks: new Map(), changes: [], fields: new Map(), heap: [], teams: new Map() }
  const fresh = frame
  for (const line of readFileSync(path, 'latin1').split('\n')) {
    const words = line.split(' ')
    switch (words[0]) {
      case 'frame': frame = { ...fresh, number: Number(words[1]), events: [], things: new Map(), blocks: new Map(), changes: [], fields: new Map(), teams: new Map() }; break
      case 't': case 'd': case 'c': case 'p': if (words[1] !== 'orders') frame.events.push(line); break
      case 'w': frame.changes.push(line.slice(2)); break
      case 'end': frames.set(frame.number = Number(words[1]), frame); frame.draws = words.slice(3).join(' '); break
      case 'o': frame.things.set(words[1]!, { template: words[2]!, sum: words[3]! }); break
      case 'h': frame.heap.push(line.slice(2)); break
      case 'm': frame.teams.set(words[1]!, words.slice(2).join(' ')); break
      case 'b': frame.blocks.set(words[1]!, words[2]!); break
      case 'f': frame.fields.set(words[1]!, line.slice(words[1]!.length + 3).split('|')); break
    }
  }
  return frames
}

/** A piece of an object: who wrote it, its bytes as hexadecimal digits, and where they begin. */
interface Piece { name: string; bytes: string; at: number }
function pieces(all: string[] | undefined): Piece[] {
  const list: Piece[] = []
  let at = 0
  for (let i = 0; all && i < all.length; i += 2) {
    list.push({ name: all[i]!, bytes: all[i + 1] ?? '', at })
    at += list.at(-1)!.bytes.length
  }
  return list
}
/** The first byte that differs, and the pieces in which it lies. The two hand the same bytes over in pieces of other sizes. */
function firstOf(one: Piece[], two: Piece[]): [Piece | undefined, Piece | undefined] | null {
  const a = one.map(piece => piece.bytes).join(''), b = two.map(piece => piece.bytes).join('')
  if (a === b) return null
  let at = 0
  while (a[at] === b[at]) at++
  return [one.findLast(piece => piece.at <= at), two.findLast(piece => piece.at <= at)]
}

const sources = new Map<string, string[]>()
/** What stands in the line of the TypeScript engine that has handed a piece over: it names the field. */
function fieldOf(place: string): string {
  const [, who, file, line] = /^(.*)@(.*):(\d+)$/.exec(place) ?? []
  if (!file) return place
  const path = join(root, 'src/engine', file)
  if (!sources.has(file)) sources.set(file, existsSync(path) ? readFileSync(path, 'utf8').split('\n') : [])
  const text = sources.get(file)![Number(line) - 1]?.trim() ?? ''
  return `${who} ${/'(m_\w+|\w+)'/.exec(text)?.[1] ?? /\.(m_\w+)/.exec(text)?.[1] ?? text.slice(0, 60)} (${file}:${line})`
}
function valueOf(piece: Piece | undefined): string {
  if (!piece) return 'nothing'
  const bytes = Buffer.from(piece.bytes, 'hex')
  if (bytes.length === 1) return String(bytes[0])
  if (bytes.length % 4 || bytes.length > 48 || !bytes.length) return piece.bytes.slice(0, 60)
  return Array.from({ length: bytes.length / 4 }, (_, i) => {
    const int = bytes.readInt32LE(i * 4), real = bytes.readFloatLE(i * 4)
    return Math.abs(int) < 1 << 22 ? int : Math.abs(real) > 1e-6 && Math.abs(real) < 1e7 ? real : `0x${(int >>> 0).toString(16)}`
  }).join(' ')
}

// ---- what is wrong

const looks = values.look.split(',').filter(Boolean).map(text => text.split('@')).map(([id, frame]) => [id!, Number(frame)] as const)
const told: string[] = []
/** The fields of a line `w`, each with what it was and what it is */
function* changedIn(rest: string[]): Generator<[string, string | null, string | null]> {
  const pairs = (from: string[], size: number): string[][] => Array.from({ length: from.length / size }, (_, i) => from.slice(i * size, i * size + size))
  if (!rest[0]!.startsWith(':')) return yield* pairs(rest, 3) as [string, string, string][]
  // Somewhere in between some have come or gone: the longest row of names that both have.
  const count = Number(rest[0]!.slice(1)), all = pairs(rest.slice(1), 2) as [string, string][], a = all.slice(0, count), b = all.slice(count)
  const long = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) long[i]![j] = a[i]![0] === b[j]![0] ? long[i + 1]![j + 1]! + 1 : Math.max(long[i + 1]![j]!, long[i]![j + 1]!)
  let i = 0, j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i]![0] === b[j]![0]) {
      if (a[i]![1] !== b[j]![1]) yield [a[i]![0], a[i]![1], b[j]![1]]
      i++
      j++
    } else if (j >= b.length || i < a.length && long[i + 1]![j]! >= long[i]![j + 1]!) yield [a[i]![0], a[i++]![1], null]
    else yield [b[j]![0], null, b[j++]![1]]
  }
}
/** All that happened to an object in a frame, a line for each turn in which something did */
function changesOf(frame: Frame | undefined, id: string): string {
  const lines = (frame?.changes ?? []).filter(line => line.startsWith(`${id} `)).map(line => {
    const [author, ...rest] = line.slice(id.length + 1).split('|')
    const text = (bytes: string): string => valueOf({ name: '', bytes, at: 0 })
    const fields = [...changedIn(rest)].map(([name, before, now]) => `${fieldOf(name).replace(/ \(.*/, '')} ${before === null ? 'comes' : text(before)} -> ${now === null ? 'goes' : text(now)}`)
    return `    ${author}: ${fields.join('; ')}`
  })
  return lines.join('\n') || '    nothing'
}

interface Fault { kind: string; cut: string; offset: number; example: string; template: string }
const faults: Fault[] = []
interface Way { cut: string; frames: number; loaded: string; same: number; members?: number; teams?: number; first: string; missing: string[] }
const ways: Way[] = []
const classOf = (author: string | undefined): string => (author ?? 'nobody').replace(/#\d+$/, '')

/** Who has written this piece last, among the changes of an object in this frame */
function authorOf(changes: string[], id: string, name: string): string | undefined {
  return changes.findLast(line => line.startsWith(`${id} `) && [...changedIn(line.split('|').slice(1))].some(([field]) => field === name))?.slice(id.length + 1).split('|', 1)[0]
}
/** Turns and random numbers that only one of the two has had, and those who sleep for another time */
function eventsOf(cut: string, offset: number, one: Frame, two: Frame): void {
  const turns = (frame: Frame): Map<string, string> => new Map(frame.events.filter(line => line.startsWith('t ')).map(line => line.split(' ')).map(([, who, sleep]) => [who!, sleep!]))
  const [a, b] = [turns(one), turns(two)]
  const put = (kind: string, example: string): void => { faults.push({ kind, cut, offset, example, template: '' }) }
  for (const [who, sleep] of a) {
    if (!b.has(who)) put(`TURN only in TypeScript: ${classOf(who)}`, `${who} at ${one.number}`)
    else if (b.get(who) !== sleep) put(`SLEEP of ${classOf(who)}`, `${who} at ${one.number}: ${sleep} | ${b.get(who)}`)
  }
  for (const who of b.keys()) if (!a.has(who)) put(`TURN only in Rust: ${classOf(who)}`, `${who} at ${one.number}`)
  if (a.size === b.size && [...a.keys()].every(who => b.has(who))) {
    const [these, those] = [[...a.keys()], [...b.keys()]], at = these.findIndex((who, i) => who !== those[i])
    if (at >= 0) put('ORDER of turns', `turn ${at + 1} of ${these.length} at ${one.number}: ${these.slice(Math.max(0, at - 1), at + 3).join(', ')} | ${those.slice(Math.max(0, at - 1), at + 3).join(', ')}`)
  }
  const touches = (frame: Frame): Set<string> => new Set(frame.events.filter(line => line.startsWith('c ')).map(line => line.split(' ').slice(1).map(Number).sort((a, b) => a - b).join(' ')))
  const [these, those] = [touches(one), touches(two)], kindOf = (pair: string): string => pair.split(' ').map(id => one.things.get(id)?.template ?? two.things.get(id)?.template ?? 'somebody who has gone').join(' and ')
  for (const pair of these) if (!those.has(pair)) put('CONTACT only in TypeScript', `${pair} at ${one.number}: ${kindOf(pair)}`)
  for (const pair of those) if (!these.has(pair)) put('CONTACT only in Rust', `${pair} at ${one.number}: ${kindOf(pair)}`)
  const inOrder = (frame: Frame): string[] => frame.events.filter(line => line.startsWith('c ')).map(line => line.slice(2))
  const [ones, twos] = [inOrder(one), inOrder(two)]
  if (these.size === those.size && [...these].every(pair => those.has(pair))) {
    const at = ones.findIndex((pair, i) => pair !== twos[i])
    if (at >= 0) put('ORDER of contacts', `contact ${at + 1} of ${ones.length} at ${one.number}: ${ones.slice(Math.max(0, at - 1), at + 3).join(', ')} | ${twos.slice(Math.max(0, at - 1), at + 3).join(', ')}`)
  }
  // In whose turn a number was drawn says the next line that is none.
  const numbers = (frame: Frame): string[] => frame.events.flatMap((line, i) => line.startsWith('d ') ? [`${line} in ${frame.events.slice(i).find(other => !/^[dc] /.test(other))?.split(' ')[1]}`] : [])
  const [x, y] = [numbers(one), numbers(two)]
  const at = Array.from({ length: Math.max(x.length, y.length) }, (_, i) => i).find(i => x[i]?.split(' ', 5).join() !== y[i]?.split(' ', 5).join())
  if (at === undefined) return
  const place = (line: string | undefined): string => line?.split(' ').slice(5).join(' ').replace(/ in .*/, '') ?? 'nobody'
  put(`RANDOM NUMBER ${place(x[at])} | ${place(y[at])}`, `number ${at + 1} of ${x.length} | ${y.length} at ${one.number}: ${x[at]} | ${y[at]}`)
}

/** Somebody can win: not in a mission, where the scripts say so. No saved game says which it is. */
const hasVictory = (cut: Cut): boolean => /^(recording|battle|skirmish)\b/.test(cut.name)
/** `begin`: a later frame of the same game, up to which both play without a word, with the random numbers that it began with. */
async function judge(cut: Cut, program: string, begin?: { from: number; last: number; seed: string }): Promise<void> {
  const { game: own } = cut
  if (own) begin ??= { from: cut.frame, last: cut.frame + span, seed: '' }
  const folder = values.keep ? resolve(values.keep, cut.name.replaceAll('/', '_')) : mkdtempSync(join(tmpdir(), 'rustjudge-'))
  mkdirSync(folder, { recursive: true })
  const path = (name: string): string => join(folder, name)
  const frameAt = begin?.from ?? (Number.isNaN(cut.frame) ? frameOf(readFileSync(cut.file)) : cut.frame)
  const last = begin?.last ?? frameAt + span
  const theirs = (log: string, want: string[]): Promise<unknown> =>
    run(process.execPath, [join(root, 'judge/rustturns.ts'), resolve(game!), '--start', own?.start ?? `load ${cut.file}`, ...own && !own.isReplay ? ['--view'] : [], ...own?.orders ? ['--orders', own.orders] : [], '--last', `${last}`, '--log', path(log), '--beside', path('beside'), ...own?.isReplay ? ['--upgrades', path('upgrades')] : [], ...begin ? ['--from', `${begin.from}`] : [], ...isWhole ? [] : ['--turns', values.turns, '--parts', values.parts, '--holes', values.holes], ...want], { maxBuffer: 1 << 28 })
  const ours = async (log: string, want: string[]): Promise<string> => (await run(program, ['turns', cut.file, ...hasVictory(cut) ? ['victory=yes'] : [], `beside=${path('beside')}`, `like=${path('ts.log')}`, ...own?.isReplay ? [`upgrades=${path('upgrades')}`] : [], `last=${last}`, `log=${path(log)}`, `turns=${values.turns}`, `parts=${values.parts}`, `holes=${values.holes}`, ...begin ? [`from=${begin.from}`] : [], ...begin?.seed ? [`seed=${begin.seed}`] : [], ...want], { env, maxBuffer: 1 << 28 })).stdout
  try {
    await theirs('ts.log', [])
    let missing: string[] = []
    let broken = ''
    try { missing = (await ours('rust.log', [])).split('\n').filter(Boolean) } catch (error) {
      if (!existsSync(path('rust.log'))) throw error
      broken = `RUST STOPS: ${String((error as { stderr?: string }).stderr).split('\n').filter(line => !line.startsWith('note:')).slice(0, 6).join(' ').slice(0, 600)}`
    }
    const a = read(path('ts.log')), b = read(path('rust.log'))
    const wanted = new Map<number, string[]>(), known = new Set<string>()
    let same = 0, members = 0, teams = 0, first = '', loaded = ''
    for (const [number, one] of a) {
      const two = b.get(number)
      if (!two) { first ||= broken; break }
      const offset = number - frameAt
      const parted = [...new Set([...one.teams.keys(), ...two.teams.keys()])].filter(team => one.teams.get(team) !== two.teams.get(team))
      if (offset > 0) members += Number(!parted.length), teams += Number(one.blocks.get('TeamFactory') === two.blocks.get('TeamFactory'))
      const wrong = [...one.things].filter(([id, it]) => two.things.get(id)?.sum !== it.sum).map(([id]) => id)
      const extra = [...two.things.keys()].filter(id => !one.things.has(id))
      const at = one.heap.findIndex((line, i) => line !== two.heap[i])
      if (at >= 0) {
        const here = new Set(one.heap), there = new Set(two.heap), only = [one.heap.filter(line => !there.has(line)), two.heap.filter(line => !here.has(line))]
        faults.push({ kind: 'HEAP another one when loaded', cut: cut.name, offset, template: '', example: `place ${at} of ${one.heap.length} | ${two.heap.length}: ${one.heap[at]} | ${two.heap[at]}. Only in TypeScript: ${only[0]!.slice(0, 12).join(', ')} (${only[0]!.length}). Only in Rust: ${only[1]!.slice(0, 12).join(', ')} (${only[1]!.length})` })
      }
      if (offset === 0) loaded = `${one.things.size - wrong.length} of ${one.things.size}`
      else eventsOf(cut.name, offset, one, two)
      for (const id of extra) if (!known.has(id)) { known.add(id); faults.push({ kind: 'THING only in Rust', cut: cut.name, offset, example: `${id} ${two.things.get(id)!.template} at ${number}`, template: two.things.get(id)!.template }) }
      for (const team of parted) if (!known.has(`team ${team}`)) {
        known.add(`team ${team}`)
        const [x, y] = [one, two].map(it => it.teams.get(team)?.split(' ')) as [string[]?, string[]?], only = (a?: string[], b?: string[]): string => a?.filter(id => !b?.includes(id)).join(' ') || '-'
        faults.push({ kind: 'WHO IS IN A TEAM', cut: cut.name, offset, example: `team ${team} of kind ${(x ?? y)![0]} at ${number}, only in TypeScript ${only(x, y)}, only in Rust ${only(y, x)}`, template: '' })
      }
      const fresh: string[] = []
      for (const id of wrong) {
        if (known.has(id)) continue
        known.add(id)
        if (!two.things.has(id)) faults.push({ kind: 'THING only in TypeScript', cut: cut.name, offset, example: `${id} ${one.things.get(id)!.template} at ${number}`, template: one.things.get(id)!.template })
        else fresh.push(id)
      }
      // One of each kind of things first
      const seen = new Map<string, number>(), rank = new Map(fresh.map(id => { const t = one.things.get(id)!.template; seen.set(t, (seen.get(t) ?? 0) + 1); return [id, seen.get(t)!] }))
      if (fresh.length) wanted.set(number, fresh.sort((x, y) => rank.get(x)! - rank.get(y)!).slice(0, 12))
      const isSame = !wrong.length && !extra.length && one.draws === two.draws
      if (isSame && !first) same = offset
      else if (!isSame && offset > 0) first ||= `${wrong.length + extra.length} things at ${number}`
    }
    for (const [id, frame] of looks) if (a.has(frame)) wanted.set(frame, [...new Set([...wanted.get(frame) ?? [], id])])
    if (!begin || own) ways.push({ cut: cut.name, frames: span, loaded, same, members, teams, first: broken || first, missing })
    if (wanted.size) {
      writeFileSync(path('want'), [...wanted].map(([frame, ids]) => `${frame || frameAt} ${ids.join(' ')}`).join('\n'))
      await Promise.all([theirs('ts-2.log', ['--want', path('want')]), ours('rust-2.log', [`want=${path('want')}`]).catch(() => '')])
      const x = read(path('ts-2.log')), y = read(path('rust-2.log'))
      for (const [id, frame] of looks) if (x.has(frame)) told.push(`\n${cut.name}, ${id} in the frame that ends as ${frame}\n  TypeScript\n${changesOf(x.get(frame), id)}\n  Rust\n${changesOf(y.get(frame), id)}`)
      for (const [number, ids] of wanted) for (const id of ids) {
        const one = x.get(number), two = y.get(number), template = a.get(number)!.things.get(id)!.template, offset = number - frameAt
        const found = one && two && firstOf(pieces(one.fields.get(id)), pieces(two.fields.get(id)))
        if (!found) continue
        const [p, q] = found, [whoA, whoB] = [authorOf(one.changes, id, p?.name ?? ''), authorOf(two.changes, id, q?.name ?? '')]
        faults.push({
          kind: `${fieldOf(p?.name ?? '?')} | ${q?.name ?? '?'}: ${offset ? `written by ${classOf(whoA)} | ${classOf(whoB)}` : 'when loaded'}`, cut: cut.name, offset, template,
          example: `${id} ${template} at ${number}: ${valueOf(p)} (${whoA ?? 'nobody'}) | ${valueOf(q)} (${whoB ?? 'nobody'})`,
        })
      }
    }
  } finally { if (!values.keep) rmSync(folder, { recursive: true, force: true }) }
}
/** The random numbers of each frame, and the sums of some */
interface Brief { frame: number; draws: string; sum?: string }
const briefOf = (path: string): Brief[] => readFileSync(path, 'latin1').split('\n').filter(Boolean).map(line => line.split(' ')).map(words => ({ frame: Number(words[1]), draws: words.slice(2, 9).join(' '), sum: words[9] }))
/** What the engine in TypeScript has come to once it comes to again, as long as nobody changes it. */
const engine = ((): string => {
  const sum = createHash('sha256')
  for (const name of readdirSync(join(root, 'src/engine')).sort()) if (name.endsWith('.ts')) sum.update(readFileSync(join(root, 'src/engine', name)))
  return sum.update(readFileSync(join(root, 'judge/rustturns.ts'))).digest('hex').slice(0, 12)
})()
/** Of all things, and behind a point of the heap. What --trust has found may be from before the heap was counted. */
const isSameSum = (a: string | undefined, b: string | undefined): boolean => a === b || a?.includes('.') !== b?.includes('.') && a?.split('.')[0] === b?.split('.')[0]
async function goFar(cut: Cut, program: string): Promise<void> {
  const isReplay = cut.game?.isReplay === true, folder = resolve(values.cuts, 'replays')
  if (isReplay) mkdirSync(folder, { recursive: true })
  // The same recording in a hurried world is another game.
  const last = Number(values.far), named = isReplay ? join(folder, createHash('sha256').update(readFileSync(cut.file)).update(resolve(game!)).digest('hex').slice(0, 12)) : cut.file
  const known = values.trust ? readdirSync(dirname(named)).find(name => new RegExp(`^${basename(named)}\\.${last}\\.\\w+$`).test(name)) : undefined
  const theirs = known ? join(dirname(named), known) : `${named}.${last}.${engine}`, beside = `${theirs}.beside`, ours = join(mkdtempSync(join(tmpdir(), 'rustfar-')), 'brief')
  if (!existsSync(theirs)) {
    await run(process.execPath, [join(root, 'judge/rustturns.ts'), resolve(game!), '--start', cut.game?.start ?? `load ${cut.file}`, '--last', `${last}`, '--brief', `${theirs}.new`, '--beside', beside, ...isReplay ? ['--upgrades', `${theirs}.upgrades`] : []], { maxBuffer: 1 << 28 })
    renameSync(`${theirs}.new`, theirs)
  }
  // A game from its beginning: how the two begin it is theirs, and the first thing that both say is how all stands behind its first frame.
  const from = isReplay ? 1 : 0, a = briefOf(theirs)
  // Whoever has won goes back to the menu, where the frames begin anew.
  while (a.length > 1 && a.at(-1)!.frame < a.at(-2)!.frame) a.pop()
  while (a.length > 1 && a[0]!.frame < from) a.shift()
  let broken = '', missing: string[] = []
  try { missing = (await run(program, ['turns', cut.file, ...hasVictory(cut) ? ['victory=yes'] : [], `beside=${beside}`, ...isReplay ? [`upgrades=${theirs}.upgrades`] : [`seed=${a[0]!.draws}`], `last=${a.at(-1)!.frame}`, `${isReplay ? 'far' : 'brief'}=${ours}`], { env, maxBuffer: 1 << 28 })).stdout.split('\n').filter(Boolean) } catch (error) {
    broken = `RUST STOPS: ${String((error as { stderr?: string }).stderr).split('\n').filter(line => !line.startsWith('note:')).slice(0, 6).join(' ').slice(0, 600)}`
  }
  if (!existsSync(ours)) throw new Error(broken)
  const b = briefOf(ours).filter(it => it.frame >= from), at = a.findIndex((it, i) => it.draws !== b[i]?.draws || !isSameSum(it.sum, b[i]?.sum)), total = a.at(-1)!.frame
  rmSync(dirname(ours), { recursive: true })
  if (isReplay && at === b.length && !broken) {
    // The recording is over.
    ways.push({ cut: cut.name, frames: b.at(-1)!.frame, loaded: 'all', same: b.at(-1)!.frame, members: 0, teams: 0, first: '', missing })
    return
  }
  const way: Way = { cut: cut.name, frames: total, loaded: at === 0 ? 'not all' : 'all', same: at < 0 ? total : a[Math.max(at - 1, 0)]!.frame, members: 0, teams: 0, first: at < 0 ? '' : broken || `another ${a[at]!.draws !== b[at]?.draws ? 'random number' : a[at]!.sum?.split('.')[0] !== b[at]?.sum?.split('.')[0] ? 'sum' : 'heap'} at ${a[at]!.frame}`, missing }
  ways.push(way)
  if (at < 0 || !b[at]) return
  // The sums are taken in some frames only: it began somewhere behind the last one that was the same.
  await judge(cut, program, { from: a.slice(0, at).findLast(it => it.sum)?.frame ?? a[0]!.frame, last: a[at]!.frame + 1, seed: isReplay ? '' : a[0]!.draws })
}
/** The frame of a saved game: in the block of GameLogic, behind its version. */
function frameOf(bytes: Buffer): number {
  const name = Buffer.from('CHUNK_GameLogic', 'latin1'), at = bytes.indexOf(name)
  return bytes.readUInt32LE(at + name.length + 4 + 1)
}

execFileSync(join(root, 'rust/x'), ['run', 'saves', 'where'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
const program = execFileSync(join(root, 'rust/x'), ['run', 'saves', 'where'], { env, encoding: 'utf8' }).trim()
const lineProgram = whats.some(what => /^(game|replay):/.test(what)) ? execFileSync(join(root, 'rust/x'), ['run', 'line', 'where'], { env, encoding: 'utf8' }).trim() : ''
const waiting = (await Promise.all(whats.map(cutsOf))).flat()
const order = waiting.map(cut => cut.name)
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
  for (let cut = waiting.shift(); cut; cut = waiting.shift()) await (values.far ? goFar(cut, cut.game ? lineProgram : program) : judge(cut, cut.game ? lineProgram : program)).catch((error: { message: string; stderr?: string }) => { ways.push({ cut: cut!.name, frames: span, loaded: '', same: 0, members: 0, teams: 0, first: `FAILED: ${error.message.slice(0, 200)} ${(error.stderr ?? '').slice(-800)}`, missing: [] }) })
}))

ways.sort((a, b) => order.indexOf(a.cut) - order.indexOf(b.cut))
for (const way of ways) console.log(`${way.cut}: when loaded ${way.loaded} things the same; then all the same for ${way.same} of ${way.frames} frames${way.members === undefined ? '' : `; the same people in all teams in ${way.members} of them, all of the teams in ${way.teams}`}${way.first ? `; then ${way.first}` : ''}`)
for (const text of told) console.log(text)
const missing = [...new Set(ways.flatMap(way => way.missing))].sort()
if (missing.length) console.log(`\nNot there yet: ${missing.join(', ')}`)
// A module that has no turn yet is known: what its turn would have written need not be told.
const without = missing.flatMap(name => /^(\w+)\.update$/.exec(name)?.[1] ?? [])
const isKnown = (kind: string): boolean => without.some(name => new RegExp(`\\b${name}\\b`).test(kind))
const kinds = new Map<string, Fault[]>()
for (const fault of faults) if (!isKnown(fault.kind)) kinds.set(fault.kind, [...kinds.get(fault.kind) ?? [], fault])
const soonest = (all: Fault[]): number => Math.min(...all.map(fault => fault.offset))
const table = [...kinds].sort(([, a], [, b]) => soonest(a) - soonest(b) || b.length - a.length)
console.log(`\n${kinds.size} kinds of faults, those first that come soonest after a cut (how many, in how many cuts, soonest):`)
for (const [kind, all] of table.slice(0, Number(values.kinds))) {
  const first = all.find(fault => fault.offset === soonest(all))!
  const templates = [...new Set(all.map(fault => fault.template).filter(Boolean))]
  console.log(`- ${kind}\n    ${all.length} in ${new Set(all.map(fault => fault.cut)).size} cuts, +${first.offset}: ${first.cut}: ${first.example}${templates.length > 1 ? `\n    also ${templates.slice(1, 7).join(', ')}` : ''}`)
}
if (values.json) writeFileSync(values.json, JSON.stringify({ ways, kinds: table.map(([kind, all]) => ({ kind, count: all.length, cuts: [...new Set(all.map(fault => fault.cut))], soonest: soonest(all), example: all.find(fault => fault.offset === soonest(all))!.example })) }, null, 1))
