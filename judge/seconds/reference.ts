/**
 * Is what the engine in TypeScript measures what the original does? A sample of the small games goes through the reference, the original's C++ (docs/compared.md): each scene is played up to the orders and saved, then both load it and go on beside each other, frame by frame, bit for bit.
 *
 *   node judge/seconds/reference.ts <folder of Zero Hour, with Generals in ZH_Generals> --program <the reference's program> --libraries <its build folder> [--only fire,drive] [--every 40] [--first 7] [--seconds 20] [--generals]
 *
 * --every 40 --first 7   the scenes 7, 47, 87 ... of all
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, SaveCode, SaveFileType, XferDisk } from '../../src/engine/all.ts'
import { worldOf } from './cells.ts'
import { experiments } from './experiments.ts'
import { factions, listKinds } from './kinds.ts'
import { pack, WIDTHS } from './pack.ts'
import { openEngine, playInTypeScript } from './typescript.ts'

const { values, positionals: [game] } = parseArgs({
  allowPositionals: true,
  options: { program: { type: 'string' }, libraries: { type: 'string' }, only: { type: 'string', default: '' }, every: { type: 'string', default: '40' }, first: { type: 'string', default: '0' }, seconds: { type: 'string', default: '20' }, generals: { type: 'boolean', default: false } },
})
if (!game || !values.program || !values.libraries) throw new Error('usage: node judge/seconds/reference.ts <folder of Zero Hour> --program P --libraries L, see the head of this file')
if (!readFileSync(values.program).includes('GENERALS_JUDGE_PLAY')) throw new Error('this build of the reference is too old to load a saved game')
openEngine(game, values.generals, WIDTHS)
const world = worldOf(listKinds(), factions()), sides = ['America', 'China'].map(side => world.factions.find(faction => faction.side === side)!.name) as [string, string], root = resolve(import.meta.dirname, '../..')
const scenes = experiments(world.kinds, world, values.only.split(',').filter(Boolean)).flatMap(cells => pack(cells, sides)).filter((_, i) => i % Number(values.every) === Number(values.first))
/** A moment after the orders of second 1 */
const AT = 1.2
/** The random numbers are compared in each frame, everything else in each tenth: to write it takes longer than to play. */
const EVERY = '10'
let same = 0
for (const { scene, cells } of scenes) {
  const folder = mkdtempSync(join(tmpdir(), 'seconds-')), name = 'scene.sav', until = Math.min(scene.end, AT + Number(values.seconds)), what = `${[...new Set(cells.map(({ cell }) => cell.about))].join()}, ${cells.length} small games, first ${cells[0]!.cell.kind.name} ${cells[0]!.cell.how}`
  let frame = 0
  try {
    playInTypeScript({ ...scene, seed: 3, end: AT }, {
      isGenerals: values.generals, after() {
        if (G.TheGameState!.saveGame(name, 'scene', SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error('it cannot be saved')
        writeFileSync(join(folder, name), XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory(name))!)
        frame = G.TheGameLogic!.getFrame()
      },
    })
    const last = String(frame + Math.round((until - AT) * 30)), isGenerals = values.generals ? ['--generals'] : []
    execFileSync(process.execPath, [join(root, 'judge/port.ts'), ...isGenerals, game, '--start', `load ${join(folder, name)}`, '--last', last, '--every', EVERY, '--dump', join(folder, 'port')], { stdio: 'ignore' })
    execFileSync(join(root, 'tools/original/play.sh'), [values.program, values.libraries, game], { env: { ...process.env, LIMIT: '600', GENERALS_JUDGE: join(folder, 'reference'), GENERALS_JUDGE_LAST: last, GENERALS_JUDGE_EVERY: EVERY, GENERALS_JUDGE_PLAY: `load /out/${name}` }, stdio: 'pipe', maxBuffer: 2 ** 28 })
    const says = execFileSync(process.execPath, [join(root, 'judge/compare.ts'), join(folder, 'reference'), join(folder, 'port')], { encoding: 'utf8' }).trim().split('\n')
    const isSame = says.some(line => /same/i.test(line)) && !says.some(line => /differ|FAILED/i.test(line))
    if (isSame) same++
    console.log(`${isSame ? 'the same' : 'DIFFERENT'}: ${what}: ${says.slice(-1)[0]!.slice(0, 300)}`)
  } catch (error) {
    const { stdout, stderr, message, status } = error as Error & { stdout?: Buffer; stderr?: Buffer; status?: number }
    console.log(`FAILED: ${what}: ended with ${status}: ${[message, stdout, stderr].map(text => String(text ?? '').trim().slice(-600)).join(' | ')}`)
  } finally {
    rmSync(folder, { recursive: true })
  }
}
console.log(`${same} of ${scenes.length} scenes go on the same in the original and in the engine in TypeScript`)
process.exit(same === scenes.length ? 0 : 1)
