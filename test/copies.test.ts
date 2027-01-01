import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, truncateSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { MARK } from '../tools/side/copy.ts'
import { Copy, Pieces, youngest, youngestRooms } from '../tools/side/copies.ts'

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

test('the copy of the machine that has written states goes before one without, and that of an older match counts for nothing', t => {
  const { home } = new Trial(t), put = (name: string, age: number, ...files: string[]): string => {
    mkdirSync(join(home, name), { recursive: true })
    for (const file of ['match', ...files]) writeFileSync(join(home, name, file), 'x')
    const at = Date.now() / 1000 - age
    utimesSync(join(home, name, 'match'), at, at)
    return join(home, name)
  }
  assert.equal(youngest([join(home, 'nowhere')]), null)
  const best = youngest([put('m1', 5), put('m2', 12, 'state-3600'), put('m0', 900, 'state-99999')])!
  assert.equal(best.folder, join(home, 'm2'))
  assert.ok(best.age > 11_000 && best.age < 20_000)
})
