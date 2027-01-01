/**
 * Lets both engines go on from the same saved game and holds against each other what their scripts say: each script that is asked in a frame, whether its conditions hold, and each action that is done, in this order.
 *
 *   node judge/rustscripts.ts <folder of Zero Hour, with Generals in ZH_Generals> <file.sav> --last 6100 [--turns PhysicsBehavior] [--parts scripts] [--holes damage,make] [--show 20]
 *
 * --turns, --parts and --holes are those of judge/holes.ts: with --parts scripts --turns RadarUpdate nothing moves but the scripts. A saved game comes from judge/port.ts, --save 100 --to <folder>.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { last: { type: 'string' }, turns: { type: 'string', default: 'all' }, parts: { type: 'string', default: 'all' }, holes: { type: 'string', default: '' }, show: { type: 'string', default: '12' } } })
const [game, file] = positionals
if (!game || !file || !values.last) throw new Error('usage: node judge/rustscripts.ts <folder of Zero Hour> <file.sav> --last <frame>')
const out = mkdtempSync(join(tmpdir(), 'rustscripts-')), root = resolve(import.meta.dirname, '..')
let isSame = false
try {
  const [theirs, ours, beside, dump] = ['ts.txt', 'rust.txt', 'beside', 'dump.txt'].map(name => join(out, name)) as [string, string, string, string]
  const parts = { turns: values.turns, parts: values.parts, holes: values.holes }
  execFileSync(process.execPath, [join(root, 'judge/port.ts'), game, '--start', `load ${resolve(file)}`, '--last', String(Number(values.last) - 1), '--trace', theirs, '--beside', beside, '--client-draws', '--dump', dump,
    ...Object.entries(parts).flatMap(([name, what]) => [`--${name}`, what])], { stdio: ['ignore', 'ignore', 'inherit'] })
  // While it loads, this engine draws random numbers: the other one draws as many.
  const draws = readFileSync(dump, 'latin1').split('\n', 1)[0]!.split(' ')[3]
  const generals = resolve(game, 'ZH_Generals')
  const said = execFileSync(join(root, 'rust/x'), ['run', 'saves', 'frames', resolve(file), `beside=${beside}`, `last=${values.last}`, `trace=${ours}`, `draws=${draws}`, ...Object.entries(parts).map(([name, what]) => `${name}=${what}`)],
    { env: { ...process.env, ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  const [a, b] = [theirs, ours].map(path => readFileSync(path, 'latin1').split('\n').filter(Boolean)) as [string[], string[]]
  const frames = (lines: string[]): Map<string, string[]> => {
    const all = new Map<string, string[]>()
    for (const line of lines) {
      const [frame] = line.split(' ', 1) as [string]
      const list = all.get(frame)
      if (list) list.push(line)
      else all.set(frame, [line])
    }
    return all
  }
  const [x, y] = [frames(a), frames(b)]
  const wrong = [...new Set([...x.keys(), ...y.keys()])].sort((p, q) => Number(p) - Number(q)).filter(frame => x.get(frame)?.join('\n') !== y.get(frame)?.join('\n'))
  isSame = wrong.length === 0
  console.log(`${x.size - wrong.length} of ${x.size} frames the same, ${a.length} scripts and actions in TypeScript, ${b.length} in Rust`)
  if (wrong[0]) {
    const [p, q] = [x.get(wrong[0]) ?? [], y.get(wrong[0]) ?? []]
    const at = p.findIndex((line, i) => line !== q[i])
    console.log(`frame ${wrong[0]}, line ${at} of ${p.length}:`)
    for (let i = Math.max(at - 3, 0); i < at + Number(values.show); i++) console.log(`  ${p[i] === q[i] ? ' ' : '#'} ${(p[i] ?? '').padEnd(70)} | ${q[i] ?? ''}`)
  }
  // Which scripts ever said something else, in the frames before the two went apart for good
  const saying = (lines: string[]): Map<string, number> => {
    const all = new Map<string, number>()
    for (const line of lines) { const what = line.slice(line.indexOf(' ') + 1); all.set(what, (all.get(what) ?? 0) + 1) }
    return all
  }
  const [s, t] = [saying(a), saying(b)]
  const other = [...new Set([...s.keys(), ...t.keys()])].map(what => [what, s.get(what) ?? 0, t.get(what) ?? 0] as const).filter(([, p, q]) => p !== q).sort((p, q) => Math.abs(q[1] - q[2]) - Math.abs(p[1] - p[2]))
  for (const [what, p, q] of other.slice(0, Number(values.show))) console.log(`  ${what}: ${p} times in TypeScript, ${q} in Rust`)
  console.log(said.trim())
} finally { rmSync(out, { recursive: true, force: true }) }
process.exitCode = isSame ? 0 : 1
