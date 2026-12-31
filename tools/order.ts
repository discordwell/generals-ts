/**
 * Lists every place of the C++ that leaves an order or a value open and that the simulation reaches: walks over hash maps and over containers sorted by
 * address, sorts, comparisons of addresses, memory that is saved with addresses or gaps in it, operands that act on each other and whose order is open, and values that nobody has set.
 * tools/original/order.cpp reads the C++ with clang; this puts the facts of all files together and follows the calls.
 *
 *   ORDER_TOOL=<order.cpp, built> node tools/order.ts read <reference> <folder for the facts>
 *   node tools/order.ts list <folder of the facts> [kind]
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Runs clang over every file of Zero Hour's game: 3 at a time, or ORDER_JOBS. */
async function read(reference: string, output: string): Promise<void> {
  mkdirSync(output, { recursive: true })
  const folder = realpathSync(output)
  const root = realpathSync(reference)
  const build = ['build/judge', 'build/linux64-deploy'].map(b => join(root, b)).find(b => existsSync(join(b, 'compile_commands.json')))
  if (!build) throw new Error(`${root} is not built`)
  // The build runs in a container, where the reference lies in /work.
  const here = (s: string): string => s.replaceAll('/work/', root + '/')
  const headers = new Map<string, string>()
  const commands = (JSON.parse(readFileSync(join(build, 'compile_commands.json'), 'utf8')) as { command: string; file: string }[])
    .filter(c => /\/(z_\w+|core_\w+|CompatLib)\.dir\//.test(c.command) && !/worldbuilder|w3dview|guiedit|imagepacker|wdump|mapcachebuilder|particleeditor|debugwindow|SagePatch/i.test(c.command))
    .filter(c => /\.(cpp|cc)$/i.test(c.file))
    .map(c => {
      let command = here(c.command).replace(/ -(flto=auto|fno-fat-lto-objects|Winvalid-pch|fno-lifetime-dse|O3|g)(?= )/g, '').replace(/^\S+/, 'clang++').replace(/ -o \S+/, '')
      // The precompiled header has to come first, so what the command includes before it goes into it.
      command = command.replace(/((?:-include \S+ )*)-include (\S+cmake_pch\.hxx) /, (_, before: string, header: string) => {
        const name = join(folder, header.slice(build.length + 1).replaceAll('/', '_'))
        if (!headers.has(name)) {
          writeFileSync(name + '.h', here(readFileSync(header, 'utf8')))
          writeFileSync(name, [...before.matchAll(/-include (\S+)/g)].map(m => `#include "${m[1]}"\n`).join('') + `#include "${name}.h"\n`)
          headers.set(name, '')
        }
        return `-include ${name} `
      })
      return { directory: build, command, file: here(c.file) }
    })
  for (const name of headers.keys()) {
    const args = commands.find(c => c.command.includes(name))!.command.replace(`-include ${name} `, '').replace(/ -c \S+$/, '').replaceAll('\\"', '"').split(' ').slice(1)
    execFileSync('clang++', [...args, '-w', '-x', 'c++-header', name, '-o', name + '.pch'], { cwd: build })
  }
  writeFileSync(join(folder, 'compile_commands.json'), JSON.stringify(commands))
  const files = [...new Set(commands.map(c => c.file))].filter(f => !existsSync(join(folder, factsOf(root, f)))).reverse()
  const one = async (): Promise<void> => {
    for (let file = files.pop(); file; file = files.pop()) {
      const name = join(folder, factsOf(root, file))
      const child = spawn(process.env.ORDER_TOOL ?? 'order', ['--source=' + root, '-p', folder, file], { stdio: ['ignore', openSync(name + '.new', 'w'), 'ignore'] })
      const code = await new Promise(done => child.on('close', done))
      renameSync(name + '.new', name)
      if (code !== 0) console.error(`${file}: clang found errors`)
    }
  }
  await Promise.all(Array.from({ length: Number(process.env.ORDER_JOBS ?? 3) }, one))
}

const factsOf = (root: string, file: string): string => file.slice(root.length + 1).replaceAll('/', '_') + '.facts'

/** Memory, strings, locks, logs and clocks are not followed: what they change there, no operand beside them can tell. */
const CLOSED = /@S@(AsciiString|UnicodeString|StringClass|WideStringClass|MemoryPool\w*|DynamicMemoryAllocator|\w*CriticalSection\w*|FastCriticalSectionClass|Perf\w+|Debug\w*|Profile\w*)@F@|@F@operator (new|delete)|@F@(Debug|Release)\w*#/
const QUIET = /^\*(void|class (AsciiString|UnicodeString|CriticalSection))$/

function list(folder: string, only?: string): void {
  const ids = new Map<string, number>()
  const names: string[] = []
  const number = (s: string): number => {
    let n = ids.get(s)
    if (n === undefined) { n = names.length; ids.set(s, n); names.push(s) }
    return n
  }
  const facts = new Map<number, string[]>() // of each function: a letter of tools/original/order.cpp and the number of what it goes to
  const add = (n: number, kind: string, to: number): void => { const s = facts.get(n); if (s) s.push(kind + to); else facts.set(n, [kind + to]) }
  const label = new Map<number, string>()
  const unset = new Map<string, string>()
  const sites = new Set<string>()
  const operands = new Map<string, Map<string, [string, number][]>>()
  const objects = new Set<string>()
  for (const f of readdirSync(folder).filter(f => f.endsWith('.facts'))) {
    for (const l of readFileSync(join(folder, f), 'utf8').split('\n')) {
      const p = l.split('\t')
      const kind = p[0]!
      if (kind === 'F') label.set(number(p[1]!), `${p[2]}\t${p[3]}`)
      else if (kind === 'O') add(number(p[2]!), 'e', number(p[1]!))
      else if (kind === 'N') unset.set(p[1]!, p[2]!)
      else if (kind === 'S') sites.add(l)
      else if (kind === 'U') objects.add(l)
      else if (kind === 'P') {
        const site = operands.get(p[1]!) ?? new Map<string, [string, number][]>()
        operands.set(p[1]!, site)
        const operand = site.get(p[2]!) ?? []
        site.set(p[2]!, operand)
        if (!QUIET.test(p[4]!)) operand.push([p[3]!, number(p[4]!)])
      } else if (/^[EelnRrWw]$/.test(kind) && !QUIET.test(p[2]!)) add(number(p[1]!), kind, number(p[2]!))
    }
  }
  const graph = names.map((n, i) => (CLOSED.test(n) ? [] : [...new Set(facts.get(i) ?? [])].map(f => [f[0]!, Number(f.slice(1))] as const)))
  const words = (names.length >> 5) + 1
  type Effects = { read: Uint32Array; write: Uint32Array }
  const set = (a: Uint32Array, n: number): void => { a[n >> 5]! |= 1 << (n & 31) }

  /** What functions read and write with all that they call. A state is a function on an object that others know (even) or that only the caller knows (odd). */
  const stamp = new Int32Array(names.length * 2)
  let run = 0
  const follow = (start: number[], effects?: Effects, stop = /^$/, named = true): number[] => {
    run++
    for (const s of start) stamp[s] = run
    const seen = [...start]
    for (let i = 0; i < seen.length; i++) {
      const own = seen[i]! & 1
      for (const [kind, to] of graph[seen[i]! >> 1]!) {
        if (kind === 'R' || (kind === 'r' && !own)) effects && set(effects.read, to)
        else if (kind === 'W' || (kind === 'w' && !own)) effects && set(effects.write, to)
        else if (kind !== 'r' && kind !== 'w' && (kind !== 'n' || named)) {
          const next = to * 2 + (kind === 'l' ? 1 : kind === 'e' ? own : 0)
          if (stamp[next] !== run && !stop.test(names[to]!)) { stamp[next] = run; seen.push(next) }
        }
      }
    }
    return seen
  }
  const memo = new Map<number, Effects>()
  const none = (): Effects => ({ read: new Uint32Array(words), write: new Uint32Array(words) })
  const effectsOf = (list: [string, number][], named = true): Effects => {
    const all = none()
    for (const [kind, to] of list) {
      if (kind === 'R' || kind === 'r') set(all.read, to)
      else if (kind === 'W' || kind === 'w') set(all.write, to)
      else {
        const state = to * 2 + (kind === 'l' ? 1 : 0)
        let e = named ? memo.get(state) : undefined
        if (!e) { e = none(); follow([state], e, undefined, named); if (named) memo.set(state, e) }
        for (let i = 0; i < words; i++) { all.read[i]! |= e.read[i]!; all.write[i]! |= e.write[i]! }
      }
    }
    return all
  }

  // Every part of the game has the same update(), so the parts that the logic updates are named here (GameLogic::update calls them).
  const parts = /^c:@S@SubsystemInterface@F@(update|init|reset|postProcessLoad)#/
  const roots = (pattern: RegExp): Set<number> => new Set(follow([...label].filter(([, l]) => pattern.test(l.split('\t')[0]!)).map(([n]) => n * 2), undefined, parts).map(s => s >> 1))
  const logic = roots(/^(GameLogic|ScriptEngine|W3DTerrainLogic|PartitionManager|AI|PlayerList|BuildAssistant|WeaponStore|LocomotorStore|VictoryConditions|TeamFactory|W3DGhostObjectManager)::update$/)
  const start = roots(/^(GameLogic::(startNewGame|prepareNewGame|logicMessageDispatcher)|GameEngine::init|GameState::(loadGame|saveGame|xferSaveData))$|^(?!.*(UI|Client|Window|Shell|Display|Audio|Radar|Mouse|Lexicon))\w+::(init|reset)$/)
  const where = (n: number): string => (logic.has(n) ? 'logic' : start.has(n) ? 'start' : '-')
  const title = (n: number): string => label.get(n)?.split('\t')[0] ?? names[n]!

  const out = new Set<string>()
  // The order in which files make their variables before main() is open: does one use or change what another one uses or changes?
  const started = new Map([...sites].map(s => s.split('\t')).filter(s => s[1] === 'static').map(s => [number(s[2]!), effectsOf([['E', number(s[2]!)]], false)]))
  for (const site of sites) {
    const [, kind, fn, at, what, more] = site.split('\t') as [string, string, string, string, string, string]
    if (only && only !== kind) continue
    let result = [what, more].filter(Boolean).join('\t')
    const parts = operands.get(`${fn}@${what}@${kind}`)
    if (/^(call|object|binary|compound|assign|shift)$/.test(kind)) {
      const all = [...(parts?.values() ?? [])].map(f => effectsOf(f))
      const clash: string[] = []
      const anything = number('*anything')
      const has = (a: Uint32Array, n: number): boolean => ((a[n >> 5]! >>> (n & 31)) & 1) === 1
      if (all.some((a, i) => has(a.write, anything) && all.some((b, j) => i !== j && [...b.write, ...b.read].some(w => w !== 0)))) clash.push('*anything')
      for (let w = 0; w < words; w++) {
        let bits = 0
        for (const a of all) for (const b of all) if (a !== b) bits |= a.write[w]! & (b.read[w]! | b.write[w]!)
        for (let i = 0; bits; i++, bits >>>= 1) if (bits & 1) clash.push(names[w * 32 + i]!)
      }
      if (!clash.length) continue
      clash.sort((a, b) => Number(/Seed/.test(b)) - Number(/Seed/.test(a)))
      result = `${more}\t${clash.length} ${clash.slice(0, 5).join(' ')}`
    }
    if (kind === 'static') {
      const own = number(fn)
      const e = started.get(own)!
      const others = [...started].filter(([n, o]) => n !== own && (((e.read[n >> 5]! | e.write[n >> 5]!) >>> (n & 31)) & 1 || o.write.some((w, i) => w & (e.read[i]! | e.write[i]!)) || e.write.some((w, i) => w & o.read[i]!)))
      if (!others.length) continue
      result += `\t${others.length} ${others.map(([n]) => title(n)).slice(0, 4).join(' ')}`
    }
    out.add([kind, where(number(fn)), at, title(number(fn)), result].join('\t'))
  }
  // Thousands, and nearly all get their value in the next lines: only when asked for.
  if (only === 'unset') for (const object of objects) {
    const [, fn, at, type, ctor] = object.split('\t') as [string, string, string, string, string]
    const open = (c: string, depth = 0): string => {
      const f = unset.get(c)
      if (!f || depth > 6) return ''
      return f.split(' ').map(x => { const k = x.indexOf('='); if (k < 0) return x; const inner = open(x.slice(k + 1), depth + 1); return inner && `${x.slice(0, k)}{${inner}}` }).filter(Boolean).join(' ')
    }
    const fields = ctor === 'scalar' || ctor === 'none' ? ctor : open(ctor)
    if (fields) out.add(['unset', where(number(fn)), at, title(number(fn)), type, fields].join('\t'))
  }
  console.log([...out].sort().join('\n'))
  console.error(`${label.size} functions and variables, ${logic.size} reached from GameLogic::update, ${start.size} from starting, loading and saving`)
}

const [mode, from, to] = process.argv.slice(2)

if (mode === 'read') await read(from!, to!)
else if (mode === 'list') list(from!, to)
else throw new Error('usage: node tools/order.ts read|list ...')
