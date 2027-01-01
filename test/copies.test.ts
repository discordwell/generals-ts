import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, truncateSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { MARK } from '../tools/side/copy.ts'
import { Copy, gather, isBehind, Pieces, youngestRooms } from '../tools/side/copies.ts'

const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const filesIn = (folder: string): { [name: string]: string } =>
  existsSync(folder) ? Object.fromEntries(readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => statSync(join(folder, name)).isFile()).sort().map(name => [name, readFileSync(join(folder, name), 'utf8')])) : {}

/** A machine that writes things down, and the copy at home. */
class Trial {
  readonly root: string
  readonly there: string
  readonly home: string
  copy: Copy
  /** What has come, in words. */
  readonly came: string[] = []
  private child: ReturnType<typeof spawn> | null = null

  constructor(t: TestContext) {
    this.root = mkdtempSync(join(tmpdir(), 'copies-'))
    this.there = join(this.root, 'there/place/save')
    this.home = join(this.root, 'home')
    mkdirSync(this.there, { recursive: true })
    this.copy = new Copy(join(this.home, 'm1'))
    t.after(() => {
      this.cut()
      rmSync(this.root, { recursive: true })
    })
  }
  /** As tools/side/copies.ts does it by ssh. */
  join(): void {
    const child = this.child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', new URL('../tools/side/copy.ts', import.meta.url).pathname, MARK, JSON.stringify({ place: 'place/save', each: 20 })], { env: { ...process.env, HOME: join(this.root, 'there') }, stdio: ['pipe', 'pipe', 'inherit'] })
    const pieces = new Pieces((piece, packed) => {
      if (piece.kind === 'part') this.came.push(`${piece.name} from ${piece.at}`)
      this.copy.take(piece, packed)
    })
    child.stdin!.write(`${JSON.stringify(this.copy.has)}\n`)
    child.stdout!.on('data', (bytes: Buffer) => pieces.add(bytes))
  }
  /** What was on its way is lost with the line. */
  cut(): void {
    this.child?.stdout!.removeAllListeners('data')
    this.child?.stdin!.on('error', () => {})
    this.child?.kill('SIGKILL')
  }
  write(name: string, text: string): void { writeFileSync(join(this.there, name), text) }
  add(text: string): void { appendFileSync(join(this.there, 'match'), text) }
  get here(): { [name: string]: string } { return filesIn(join(this.home, 'm1')) }
  async same(): Promise<void> {
    for (let tries = 0; ; ++tries) {
      const [here, there] = [this.here, filesIn(this.there)]
      if (JSON.stringify(here) === JSON.stringify(there)) return
      if (tries > 200) assert.deepEqual(here, there)
      await sleep(20)
    }
  }
}

test('what a machine writes down of the match is here some moments later, and only what is new comes over the line', async t => {
  const trial = new Trial(t)
  trial.join()
  trial.write('match', 'begin one ')
  await trial.same()
  trial.write('state-3600', 'a minute')
  trial.add('orders '.repeat(50_000))
  await trial.same()
  trial.write('state-7200', 'two minutes')
  rmSync(join(trial.there, 'state-3600'))
  trial.add('and more ')
  await trial.same()
  assert.deepEqual(trial.came.filter(what => what.endsWith('from 0')).sort(), ['match from 0', 'state-3600 from 0', 'state-7200 from 0'])

  // The line breaks. What is here counts, also for the next time.
  trial.cut()
  trial.came.splice(0)
  trial.copy = new Copy(join(trial.home, 'm1'))
  trial.add('while nobody looked ')
  trial.join()
  await trial.same()
  assert.deepEqual(trial.came, [`match from ${10 + 350_000 + 9}`])
})

test('a program that starts again and cuts off half a word, and the next match, leave nothing behind that is not true', async t => {
  const trial = new Trial(t)
  trial.join()
  trial.write('match', 'begin one, orders, half a wo')
  trial.write('state-3600', 'of the first match')
  await trial.same()
  // What it had written by half goes, and as much as that and more comes before anybody looks.
  trial.cut()
  truncateSync(join(trial.there, 'match'), 20)
  trial.add('other orders, as long as those that were there before')
  trial.join()
  await trial.same()
  for (const what of ['short', 'other orders that are longer than what was there']) {
    truncateSync(join(trial.there, 'match'), 20)
    trial.add(what)
    await trial.same()
  }
  // Of a match that is over nothing stays.
  rmSync(trial.there, { recursive: true })
  for (let tries = 0; tries < 100 && Object.keys(trial.here).length > 0; ++tries) await sleep(20)
  assert.deepEqual(trial.here, {})
  mkdirSync(trial.there)
  trial.write('match', 'begin two')
  await trial.same()
  // But of a machine that is another one now, or that nobody reaches, it does.
  renameSync(join(trial.root, 'there/place'), join(trial.root, 'gone')) // At once: of a folder that is emptied file by file nobody knows that it goes.
  await sleep(200)
  trial.cut()
  trial.join()
  await sleep(300)
  assert.deepEqual(trial.here, { match: 'begin two' })
})

test('the rooms of a relay lie in a folder for each of its processes, and those that it keeps for another one are not its own', async t => {
  const trial = new Trial(t)
  for (const folder of ['ab/first', 'cd']) mkdirSync(join(trial.there, folder), { recursive: true })
  trial.join()
  trial.write('ab/abcode.room', 'a room')
  trial.write('ab/first/abother.room', 'of the first one')
  trial.write('cd/cdcode.room.new', 'not done yet')
  for (let tries = 0; tries < 100 && Object.keys(trial.here).length < 1; ++tries) await sleep(20)
  await sleep(100)
  assert.deepEqual(trial.here, { 'ab/abcode.room': 'a room' })
  const { folder } = youngestRooms([join(trial.home, 'nobody'), join(trial.home, 'm1')])!
  assert.equal(folder, join(trial.home, 'm1'))
  assert.deepEqual(Object.keys(trial.here), ['ab/abcode.room', 'ab/copied'])
})

/** An entry as rust/host/src/log.rs writes it. */
function entry(kind: number, ...rest: (number | string)[]): Buffer {
  const number = (value: number): number[] => value < 128 ? [value] : [value % 128 + 128, ...number(Math.floor(value / 128))]
  const content = Buffer.concat([Buffer.of(kind), ...rest.map(it => typeof it === 'string' ? Buffer.from([it.length, ...Buffer.from(it)]) : Buffer.from(number(it)))]), head = Buffer.alloc(8)
  head.writeUInt32LE(content.length)
  return Buffer.concat([head, content])
}
const begin = (name: string): Buffer => entry(0, name, 7), ran = (step: number): Buffer => entry(2, step), back = (step: number): Buffer => entry(9, step)

test('a match goes on with the orders of whoever has the most of them and the newest states that anybody has', t => {
  const { home } = new Trial(t), put = (name: string, age: number, match: Buffer[], ...states: number[]): string => {
    const folder = join(home, name)
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, 'match'), Buffer.concat(match))
    for (const step of states) writeFileSync(join(folder, `state-${step}`), `${name} ${step}`)
    const at = Date.now() / 1000 - age
    utimesSync(join(folder, 'match'), at, at)
    return folder
  }
  const to = join(home, 'going'), gathered = (...folders: string[]): [number, ...string[]] | null => {
    const found = gather(folders, to)
    return found && [found.step, ...Object.values(filesIn(to)).slice(1)]
  }
  assert.equal(gathered(join(home, 'nowhere')), null)
  // The one that leads has the last orders, and the one that follows the states.
  const old = put('m0', 9000, [begin('room-1'), ran(900_000)], 896_400), leads = put('m1', 5, [begin('room-2'), ran(3600), ran(300_000)], 3600), follows = put('m2', 12, [begin('room-2'), ran(299_500), entry(2, 299_900).subarray(0, 9)], 295_200, 298_800)
  assert.deepEqual(gathered(old, leads, follows), [300_000, 'm2 295200', 'm2 298800'])
  assert.deepEqual(readFileSync(join(to, 'match')), readFileSync(join(leads, 'match')))
  // One state is of a minute that has not been: the match has gone back behind it, which the other one has not heard any more.
  const again = put('m1', 5, [begin('room-2'), ran(300_000), back(291_600), ran(300_100)], 291_600)
  assert.deepEqual(gathered(again, follows), [300_100, 'm1 291600'])
  assert.equal(gathered(put('m1', 5, [begin('room-2'), ran(300_000), entry(5)])), null, 'it is over')
})

test('a machine that comes back goes on with its own disk unless somebody knows more of the match', t => {
  const { home } = new Trial(t), put = (name: string, age: number, ...match: Buffer[]): string => {
    const folder = join(home, name)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, 'match'), Buffer.concat(match))
    const at = Date.now() / 1000 - age
    utimesSync(join(folder, 'match'), at, at)
    return folder
  }
  const own = put('m1', 90, begin('room-2'), ran(10_000))
  assert.equal(isBehind(own, [own, put('m2', 5, begin('room-2'), ran(10_500))]), false, 'both have ended together')
  assert.equal(isBehind(own, [own, put('m2', 5, begin('room-2'), ran(15_100))]), true)
  assert.equal(isBehind(own, [own, put('m2', 5, begin('room-3'), ran(60))]), true, 'another match has begun meanwhile')
  assert.equal(isBehind(own, [own, put('m2', 500, begin('room-1'), ran(99_999))]), false)
})
