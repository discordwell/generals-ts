// Our side of an evening for many (docs/evening.md): what whoever sits beside the host reads, what is mended, and that nobody is thrown out by it. Everything breaks here without a machine.

import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import type { RoomSeen } from '../src/net/room.ts'
import { isInUse, lacking, play, read, wipeEach } from '../tools/evening-side.ts'
import { leadTo } from '../tools/machine.ts'
import { type Beat, partOf } from '../tools/side/eye.ts'
import { isNewEnough, prepare } from '../tools/side/needs.ts'
import { answer } from '../tools/side/page.ts'
import { type Deed, FOUR, Watch, type Who } from '../tools/side/watch.ts'

const SECOND = 1000

/** Four machines that are not there, and a room in which a match runs. */
class Trial {
  now = 1_000_000_000
  readonly log: string[] = []
  readonly deeds: Deed[] = []
  readonly watch: Watch
  /** What is the matter with each. `dead`: no program, `loop`: what starts it again lives, `hung`: runs and says nothing, `cut`: no line. */
  readonly is: { [who in Who]: 'well' | 'dead' | 'loop' | 'hung' | 'cut' } = { relay1: 'well', relay2: 'well', machine1: 'well', machine2: 'well' }
  free = 50_000
  /** The relay that has the room, and the machine that leads. */
  roomAt: Who = 'relay1'
  leads: Who | null = 'machine1'
  people = 64
  gone = new Set<number>()
  phase: RoomSeen['phase'] = 'playing'
  clock = 100
  speed = 1
  isOver = false
  /** Our knocks from before have not come back yet. */
  isLate = false
  /** The name of the evening leads to the second relay. */
  isLed = false
  /** The machines that play have no address, and call the relays. */
  isCalling = false
  /** So many play beside the large match. */
  beside = 0

  private readonly absent: readonly Who[]

  constructor(canLead = false, absent: readonly Who[] = []) {
    this.absent = absent
    this.watch = new Watch({ urls: { relay1: 'https://a', relay2: 'https://b' }, absent, until: null, canLead, log: line => void this.log.push(line) }, this.now)
  }
  private beat(who: Who): Beat {
    const is = this.is[who], isWell = is === 'well', isRelay = who.startsWith('relay'), isWatched = (which: Who): boolean => this.is[which] === 'well'
    const states = (['machine1', 'machine2'] as const).map(which => isWatched(which) ? { match: this.leads === which && this.phase === 'playing' ? 'x-1' : '', seconds: Math.floor(this.clock), here: this.people - this.gone.size, isOver: this.isOver } : null)
    const room: RoomSeen = {
      code: 'gocode', phase: this.phase, game: 1, seconds: Math.floor(this.clock), isPlayed: true, isBeside: false, places: 64, isLocked: false, held: null,
      people: Array.from({ length: this.people }, (_, place) => ({ place, name: `P${place}`, isHost: place === 0, isHere: !this.gone.has(place), away: 0, isReady: true, loaded: 100, isOut: false, delay: 50 })),
    }
    return {
      at: this.now, answers: isWell ? 3 : null, silent: 0, log: [], disk: { free: this.free, all: 100_000 }, memory: { free: 9000, all: 16_000 }, waits: 1,
      programs: is === 'dead' ? [] : [{ pid: 1, part: 'keeper', age: 999 }, ...(is === 'loop' ? [] : [{ pid: 2, part: 'program' as const, age: 999 }])],
      ...(isWell && isRelay && { relay: { commit: 'c', missing: 0, processes: [{ sign: 'go', commit: 'c', seen: { rooms: this.roomAt === who ? [...this.beside > 0 ? [{ ...room, code: 'goside', isBeside: true, people: Array.from({ length: this.beside }, () => room.people[0]!) }] : [], room] : [], machines: states, hasSecond: isWatched(who === 'relay1' ? 'relay2' : 'relay1') } }] } }),
      ...(isWell && !isRelay && { machine: { leads: this.leads === who, hasOther: true, wrote: 1 } }),
    }
  }
  /** Gives what the page shows at the end. */
  run(seconds: number, each = (_: number): void => {}): ReturnType<Watch['look']> {
    let said: ReturnType<Watch['look']> | null = null
    for (let i = 0; i < seconds; ++i) {
      each(i)
      this.now += SECOND
      if (this.leads) this.clock += this.speed
      for (const who of FOUR) {
        if (this.absent.includes(who)) continue
        if (this.is[who] !== 'cut') this.watch.hear(who, this.beat(who), this.now)
        if (!this.isCalling || who.startsWith('relay')) this.watch.door(who, !this.isLate && (this.is[who] === 'well' || (who === 'relay1' && this.isLed)), this.now)
      }
      said = this.watch.look(this.now)
      const deed = this.watch.next(this.now)
      if (deed) this.deeds.push(deed)
    }
    return said!
  }
}

test('when all is well one sentence says so, with how many are here', () => {
  const trial = new Trial()
  assert.deepEqual(trial.run(60), { colour: 'well', text: 'All is well. 64 of 64 are here.' })
  trial.gone = new Set([3, 9])
  assert.deepEqual(trial.run(30), { colour: 'well', text: 'All is well. 62 of 64 are here.' })
  assert.deepEqual(trial.deeds, [])
})

test('before a match the page says how long people have waited', () => {
  const trial = new Trial()
  Object.assign(trial, { phase: 'room', people: 12, leads: null })
  assert.equal(trial.run(60).text, 'All is well. 12 of 64 are here.')
  assert.equal(trial.run(900).text, 'All is well. 12 of 64 are here. The first one has waited for 16 minutes.')
  Object.assign(trial, { phase: 'playing', leads: 'machine1' })
  assert.equal(trial.run(30).text, 'All is well. 12 of 12 are here.')
})

test('a relay that is back after some seconds: the page says it once, the log has one line, and nothing was done', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.relay1 = 'loop'
  assert.equal(trial.run(4).colour, 'wait')
  trial.is.relay1 = 'well'
  assert.equal(trial.run(2).text, 'The first relay was gone for 5 seconds and is back. 64 of 64 are here.')
  assert.equal(trial.run(60).text, 'All is well. 64 of 64 are here.')
  assert.deepEqual(trial.deeds, [])
  assert.deepEqual(trial.log.filter(line => line.includes('relay')), ['The first relay was gone for 5 seconds and is back.'])
})

test('where nothing starts a program again this does, one after the other and less often when it does not help', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.relay2 = trial.is.machine2 = 'dead'
  trial.run(4)
  assert.deepEqual(trial.deeds.map(({ kind, who }) => `${kind} ${who}`), ['start relay2', 'start machine2'])
  trial.run(300)
  assert.ok(trial.deeds.length > 8 && trial.deeds.length < 24, `${trial.deeds.length}`)
  assert.ok(trial.deeds.every(({ kind }) => kind === 'start'))
})

test('the first relay is gone for good: the page has the new link as a button', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.relay1 = 'cut'
  trial.run(4, () => void (trial.roomAt = 'relay2'))
  const { colour, text, button } = trial.run(20)
  assert.equal(colour, 'wait')
  assert.match(text, /64 of 64 are here/)
  assert.deepEqual(button, { kind: 'copy', text: 'Copy the new link', link: 'https://b/gocode' })
  assert.ok(trial.log.some(line => line.startsWith('The room has gone over to the second relay')))
  assert.deepEqual(trial.deeds, [], 'what cannot be reached cannot be mended')
})

test('when somebody has said how, the address of the evening is led to the second relay, once', () => {
  const trial = new Trial(true)
  trial.run(10)
  trial.is.relay1 = 'cut'
  trial.roomAt = 'relay2'
  trial.run(50)
  assert.deepEqual(trial.deeds, [])
  trial.run(60)
  assert.deepEqual(trial.deeds, [{ kind: 'lead', who: 'relay2' }])
  // Now it answers there, and the old links are good again.
  trial.isLed = true
  assert.deepEqual(trial.run(90), { colour: 'well', text: 'All is well. 64 of 64 are here.' })
})

test('the address is led to the second relay too when only what stands before the first one is dead, but not when its people get there', () => {
  const shut = (trial: Trial): void => {
    const door = trial.watch.door.bind(trial.watch)
    trial.watch.door = (who, isOpen, now) => door(who, isOpen && who !== 'relay1', now)
  }
  const trial = new Trial(true)
  trial.run(10)
  shut(trial)
  trial.roomAt = 'relay2'
  trial.run(50)
  assert.deepEqual(trial.deeds, [])
  trial.run(60)
  assert.deepEqual(trial.deeds, [{ kind: 'lead', who: 'relay2' }])

  const other = new Trial(true)
  other.run(10)
  shut(other)
  other.run(200)
  assert.deepEqual(other.deeds, [], 'only our own way there is broken')
})

test('people who come by a name need no other link when it leads to the second relay', () => {
  const trial = new Trial(true)
  trial.watch.name(true, trial.now)
  trial.run(10)
  trial.is.relay1 = 'cut'
  trial.roomAt = 'relay2'
  trial.watch.name(false, trial.now)
  assert.equal(trial.run(30).button?.link, 'https://b/gocode')
  trial.watch.name(true, trial.now)
  const { colour, text, button } = trial.run(5)
  assert.deepEqual([colour, text, button], ['wait', 'The first relay cannot be reached. The room is at the other one.', undefined])
})

test('where there is no second relay nobody is told that it takes over', () => {
  const trial = new Trial(false, ['relay2'])
  trial.run(10)
  trial.is.relay1 = 'loop'
  assert.deepEqual(trial.run(20), { colour: 'wait', text: 'Nobody can play at the moment. We are at it, and the match goes on by itself. Nobody should close the page.' })
  trial.is.relay1 = 'well'
  assert.equal(trial.run(2).text, 'The first relay was gone for 21 seconds and is back. 64 of 64 are here.')
})

test('when the name of the evening leads elsewhere those who play go on, and the page has a link without it', () => {
  const trial = new Trial()
  trial.watch.name(false, trial.now)
  assert.equal(trial.run(20).colour, 'well', 'it has not been led here yet')
  trial.watch.name(true, trial.now)
  trial.run(10)
  trial.watch.name(false, trial.now)
  const { colour, button } = trial.run(20)
  assert.deepEqual([colour, button?.link], ['wait', 'https://a/gocode'])
  trial.watch.name(true, trial.now)
  assert.equal(trial.run(3).colour, 'well')
})

test('the machine that leads dies: the other one takes over, and the log says it', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.machine1 = 'dead'
  trial.leads = 'machine2'
  const { colour, text } = trial.run(5)
  assert.deepEqual([colour, text], ['wait', 'The first machine is gone. The match goes on with the other one. We are starting it again.'])
  trial.is.machine1 = 'well'
  trial.run(3)
  assert.equal(trial.log.at(-1), 'The first machine was gone for 6 seconds and is back. Nothing ran there any more, and it was started from here.')
  assert.ok(trial.log.includes('The second machine has taken over the match.'))
})

test('a machine whose trouble changes is one thing for the log, as the worst that it was', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.relay2 = 'cut'
  trial.run(20)
  trial.is.relay2 = 'loop'
  trial.run(10)
  trial.is.relay2 = 'well'
  trial.run(5)
  assert.deepEqual(trial.log.slice(1), ['The second relay was gone for 30 seconds and is back.'])
})

test('when our own computer has no line it says so, and not that all four are gone', () => {
  const trial = new Trial()
  trial.run(10)
  for (const who of FOUR) trial.is[who] = 'cut'
  assert.deepEqual(trial.run(40), { colour: 'wait', text: 'Our own computer has no line, and sees nothing. The match does not need it.' })
  for (const who of FOUR) trial.is[who] = 'well'
  trial.isLate = true
  trial.run(7)
  trial.isLate = false
  trial.run(3)
  assert.deepEqual(trial.log.slice(1).map(line => line.slice(0, 32)), ['Our own computer has no line, an', 'Our own computer had no line for'])
  assert.deepEqual(trial.deeds, [])
})

test('a program that hangs is ended only when nobody can lose anything by it', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.machine1 = 'hung'
  trial.leads = 'machine2'
  trial.run(60)
  assert.deepEqual(trial.deeds[0], { kind: 'restart', who: 'machine1' })

  // It does not answer on its own machine, but the relays still hear that it leads.
  const other = new Trial()
  other.run(10)
  const hear = other.watch.hear.bind(other.watch)
  other.watch.hear = (who, beat, now) => hear(who, who === 'machine1' ? { ...beat, answers: null } : beat, now)
  other.run(120)
  assert.deepEqual(other.deeds, [])
})

test('a disk that fills is cleared, and not each second', () => {
  const trial = new Trial()
  trial.free = 300
  const { colour } = trial.run(60)
  assert.equal(colour, 'well')
  assert.deepEqual(trial.deeds, FOUR.map(who => ({ kind: 'clean', who })))
})

test('when nobody can play the page says what to do, and behind a while it has a button', () => {
  const trial = new Trial()
  trial.run(10)
  trial.is.relay1 = trial.is.relay2 = 'cut'
  assert.equal(trial.run(30).colour, 'wait')
  const { colour, button } = trial.run(90)
  assert.deepEqual([colour, button?.kind], ['act', 'again'])

  const machines = new Trial()
  machines.run(10)
  machines.is.machine1 = machines.is.machine2 = 'cut'
  machines.leads = null
  assert.match(machines.run(90).text, /takes the tick from Anti-maphack/)
})

test('both machines that play are gone for good, and have no address at which somebody could knock: the page says what to do, and that the match is kept', () => {
  const trial = new Trial()
  trial.isCalling = true
  trial.run(5)
  Object.assign(trial.is, { machine1: 'cut', machine2: 'cut' })
  trial.leads = null
  trial.run(30)
  const { colour, text } = trial.run(60)
  assert.equal(colour, 'act')
  assert.match(text, /^No machine plays the match any more\. It is kept here/)
  assert.ok(!trial.log.some(line => /but it answer/.test(line)), trial.log.join('\n'))
})

test('the room that is watched is that of the large match, however many play beside it', () => {
  const trial = new Trial()
  trial.run(40)
  for (let place = 20; place < 64; ++place) trial.gone.add(place)
  trial.beside = 40
  assert.match(trial.run(30).text, /^44 have lost their connection/)
})

test('a match whose clock stands, or goes too slowly, is seen', () => {
  const trial = new Trial()
  trial.run(40)
  trial.speed = 0
  assert.match(trial.run(14).text, /clock of the match stands still/)
  trial.speed = 1
  trial.run(40)
  assert.ok(trial.log.some(line => /^The clock of the match stood still for 1\d seconds\.$/.test(line)), trial.log.join('\n'))
  assert.ok(!trial.log.some(line => /too slow/.test(line)), 'a match that has stood still is not slow')
  trial.speed = 0.5
  assert.match(trial.run(60).text, /at 5\d % of its speed/)
})

test('many who are gone at once are no accident of each, and the line at the end counts them', () => {
  const trial = new Trial()
  trial.run(40)
  trial.gone = new Set(Array.from({ length: 30 }, (_, i) => i))
  assert.match(trial.run(4).text, /^30 have lost their connection at the same time/)
  assert.match(trial.run(40).text, /^30 of 30 who lost their connection at the same time are not back yet/)
  trial.gone = new Set([1, 2])
  assert.equal(trial.run(3).colour, 'well')
  trial.gone.clear()
  trial.run(30)
  assert.deepEqual(trial.log.filter(line => /gone|back/.test(line)).slice(1), ['30 had lost their connection at the same time, and it took 44 seconds until most were back.', '30 people were gone for up to 47 seconds and are back.'])
  trial.isOver = true
  trial.run(3)
  assert.match(trial.log.at(-1)!, /^Match 1 is over after \d+ (seconds|minutes)\. 64 people were in it, 30 times somebody lost his connection, and the clock never stood still\.$/)
})

test('before the evening everything that is missing is a sentence', () => {
  const beat: Beat = { at: 0, programs: [], answers: 1, silent: 0, log: [], disk: { free: 90_000, all: 100_000 }, memory: { free: 9000, all: 16_000 }, waits: 0 }
  const seen = { rooms: [], machines: [{ match: '', seconds: 0, here: 0, isOver: false }, { match: '', seconds: 0, here: 0, isOver: false }], hasSecond: true }
  const relay: Beat = { ...beat, relay: { commit: 'c', missing: 0, processes: [{ sign: 'go', commit: 'c', seen }] } }, machine: Beat = { ...beat, machine: { leads: false, hasOther: true, wrote: null } }
  const beats = new Map<Who, Beat>([['relay1', relay], ['relay2', relay], ['machine1', machine], ['machine2', machine]]), isOpen = new Map<Who, boolean>(FOUR.map(who => [who, true])), until = 24 * 3600 * SECOND
  assert.deepEqual(lacking({ beats, isOpen, until, now: 0 }), [])
  assert.deepEqual(lacking({ beats, isOpen, until: null, now: 0 }), [])
  assert.deepEqual(lacking({ beats, isOpen, until, now: 0, absent: ['relay2'] }), ['There is no second relay: when the first one dies the evening is over.'])
  beats.set('relay1', { ...relay, disk: { free: 900, all: 100_000 }, relay: { ...relay.relay!, warning: 'Everybody comes from one address.', processes: [{ sign: 'go', commit: 'c', seen: { ...seen, machines: [seen.machines[0]!, null], hasSecond: false } }] } })
  beats.delete('machine2')
  isOpen.set('relay2', false)
  assert.deepEqual(lacking({ beats, isOpen, until, now: 0 }), [
    'The first relay has only 0.9 GB free on its disk. 5 are needed.', 'The first relay: Everybody comes from one address.', 'The first relay does not reach the second machine.', 'The first relay does not reach the other one.',
    'The second relay does not answer at its address: what stands before it does not lead there.', 'The second machine cannot be reached by ssh, or has no Node 24.',
  ])
})

const values: Parameters<typeof read>[1] = { pages: '', until: '', anew: false, port: '8080', 'machine-port': '8100', 'side-port': '47090', lead: '', ssh: '', name: '', https: false, certificates: '', environment: [], browser: '' }
test('an evening may have no second relay and no second machine, but none of the four twice', () => {
  const { relays, machines } = read(['r1=https://a', '-', 'm1', '-'], values)
  assert.deepEqual([relays, machines], [[{ name: 'r1', url: 'https://a' }, null], [{ name: 'm1' }, null]])
  assert.throws(() => read(['r1=https://a', 'r2=https://b', 'm1', 'm1'], values), /same machine/)
})

test('a machine that is no longer one of the four is wiped with them, and the next evening has other secrets', () => {
  const first = read(['r1=https://a', 'r2=https://b', 'm1', 'm2'], values), next = read(['r1=https://a', 'r2=https://b', 'm3', 'm2'], values, first)
  assert.deepEqual([first.former, next.former, next.pass, next.relayKey], [undefined, ['m1'], first.pass, first.relayKey])
  const after = read(['r1=https://a', 'r2=https://b', 'm1', 'm2'], values, { ...next, isOver: true })
  assert.deepEqual(after.former, ['m3'])
  for (const secret of ['key', 'relayKey', 'secret', 'pass'] as const) assert.notEqual(after[secret], first[secret], secret)
})

test('one machine that is dead keeps the others from nothing when all is wiped', async () => {
  const left = await wipeEach([['r1', async () => '', ', and the key is gone'], ['m1', async () => { throw new Error('m1: cannot be reached by ssh') }], ['m2', async () => 'the folder']])
  assert.deepEqual(left.map(({ isClean }) => isClean), [true, false, false])
  assert.deepEqual([left[0]!.text, left[2]!.text], ['r1: nothing is left, and the key is gone', 'm2: STILL THERE: the folder'])
  assert.match(left[1]!.text, /^m1: NOT WIPED.*cannot be reached/)
})

test('when the machine with the two pages cannot be reached that is a sentence, and our side goes on', async () => {
  const evening = read(['r1=https://a', 'r2=https://b', 'm1', 'm2'], { ...values, pages: 'nobody.invalid:/game' })
  const [wrong, ...more] = await play(evening, { beats: new Map(), cannot: '' })
  assert.match(wrong!, /^The two pages that try the evening could not begin: nobody\.invalid/)
  assert.deepEqual(more, [])
})

test('what is put there anew throws nobody out', () => {
  assert.deepEqual(['leads', 'waits', '', '{"rooms":1,"players":2,"watchers":0}', '{"rooms":0,"players":0}'].map(isInUse), [true, false, false, true, false])
})

test('a machine that plays finds its new other one at the new address', { skip: process.platform !== 'linux' }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'evening-side-')), place = join(folder, 'match-machine'), said = join(place, 'said'), { PATH } = process.env
  mkdirSync(place)
  // In the place of ssh: that machine is this folder.
  writeFileSync(join(folder, 'ssh'), `#!/bin/bash\ncd '${folder}'\nHOME=$PWD exec bash -s\n`)
  chmodSync(join(folder, 'ssh'), 0o755)
  writeFileSync(join(place, 'tunnel.mjs'), `import { appendFileSync } from 'node:fs'\nappendFileSync('said', process.pid + ' ' + process.ppid + ' ' + process.argv.slice(2).join(' ') + '\\n')\nsetInterval(() => {}, 1000)\n`)
  const lines = (): string[][] => existsSync(said) ? readFileSync(said, 'utf8').trim().split('\n').map(line => line.split(' ')) : []
  const isAlive = (pid: string): boolean => {
    try {
      return process.kill(Number(pid), 0)
    } catch {
      return false
    }
  }
  const comes = async (count: number): Promise<void> => { for (let i = 0; lines().length < count && i < 100; ++i) await new Promise(done => setTimeout(done, 100)) }
  process.env.PATH = `${folder}:${PATH}`
  try {
    await leadTo('m2', 8100, 'https://old')
    await comes(1)
    await leadTo('m2', 8100, 'https://new')
    await comes(2)
    assert.deepEqual(lines().map(([, , ...words]) => words), [['8101', 'https://old'], ['8101', 'https://new']])
    assert.deepEqual(lines().map(([pid]) => isAlive(pid!)), [false, true])
  } finally {
    process.env.PATH = PATH
    for (const pid of lines().flatMap(([own, loop]) => [loop!, own!])) if (isAlive(pid)) process.kill(Number(pid), 'SIGKILL')
    rmSync(folder, { recursive: true, force: true })
  }
})

test('a machine on which something is missing that nobody may install there is a sentence, and an old Node is not enough', { skip: process.platform !== 'linux' }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'evening-side-')), { PATH } = process.env
  // It has curl and nothing else.
  for (const [name, at] of [['bash', '/bin/bash'], ['curl', '/bin/true']] as const) symlinkSync(at, join(folder, name))
  writeFileSync(join(folder, 'ssh'), `#!/bin/bash\nHOME='${folder}' PATH='${folder}' exec /bin/bash -s\n`)
  chmodSync(join(folder, 'ssh'), 0o755)
  process.env.PATH = `${folder}:${PATH}`
  try {
    await assert.rejects(prepare('m1', folder), ({ message }: Error) => /^m1: .*these are missing, and cannot be installed from here:.* git/.test(message) && !/ curl/.test(message))
  } finally {
    process.env.PATH = PATH
    rmSync(folder, { recursive: true, force: true })
  }
  assert.deepEqual(['v24.1.0', 'v25.0.0', 'v22.9.0', ''].map(isNewEnough), [true, true, false, false])
})

test('the page beside the host is there for whoever has the secret, and for nobody else', () => {
  const pressed: string[] = [], options = { secret: 's'.repeat(32), urls: ['https://a', 'https://b'], say: () => ({ colour: 'well' as const, text: 'All is well.' }), press: (what: string) => void pressed.push(what) }
  const ask = (path: string, method = 'GET', body = ''): ReturnType<typeof answer> => answer({ ask: 1, method, path, body }, 'https://a', options)
  const page = ask(`/side/${options.secret}`)
  assert.equal(page.status, 200)
  assert.match(page.body, /name="other" content="https:\/\/b"/)
  assert.doesNotMatch(page.body, new RegExp(options.secret))
  assert.equal(ask(`/side/${options.secret}/now`).body, '{"colour":"well","text":"All is well."}')
  for (const path of ['/side/', '/side/x', '/side/x/now', `/side/${options.secret}x/now`]) assert.deepEqual([ask(path).status, ask(path).body], [404, ''], path)
  assert.equal(ask('/side/x/press', 'POST', 'again').status, 404)
  assert.deepEqual(pressed, [])
  ask(`/side/${options.secret}/press`, 'POST', 'again')
  assert.deepEqual(pressed, ['again'])
})

test('a program is known by its command', () => {
  assert.deepEqual([
    '/bin/bash ./run.sh', './host keep stand port=8100', '/x/match-machine/host stand port=8100 tries=0', 'node tunnel.mjs 8101 https://b', '/bin/bash ./tunnel.sh', 'node tools/relay.ts 8080 --proxy', '/x/node /y/tools/relay/version.ts serve go /z',
    'node tools/relay/version.ts build', 'node tools/relay.ts look',
  ].map(text => partOf(text.split(' '))), ['keeper', 'keeper', 'program', 'tunnel', 'tunnel', 'program', 'child', 'other', 'other'])
})
