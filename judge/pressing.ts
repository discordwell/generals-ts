// An evening in a room in which people press whatever there is to press, in any order, in invented time: settings, start and end, back to an earlier moment, saved battles, a machine that plays for all, rooms beside this one, pages that load again, lines and relays that
// break. The true relay and clients; what they play is a sum of all orders (lines.ts). Nothing that has a button may end the room, throw somebody out or stop the clock, and behind it all everybody sits down and plays once more.
//
//   node judge/pressing.ts [--seed 1] [--seeds 100] [--rounds 60]

import { parseArgs } from 'node:util'
import { BATTLE, fileOfBattle, fromFile, wordOf as wordOfBattle } from '../src/net/battle.ts'
import { CHANGES, type FrameEntry } from '../src/net/line.ts'
import type { Machines, Match } from '../src/net/machines.ts'
import { ANTI_MAPHACK, GAME, LATECOMERS, type Seat, SLOTS, type UpLetter } from '../src/net/protocol.ts'
import type { RelayRoom } from '../src/net/room.ts'
import { Company } from './company.ts'
import { mixed, numberIn, type Robot, wordOf } from './lines.ts'

interface Played { at: number; isOver: boolean; isRefused: boolean; isSaved: boolean }
/** Plays as many matches as it is given, and one along with the pages of its room. */
class PressedMachine implements Machines {
  readonly areThere = true
  readonly canPlayBeside = false
  isFree = true
  /** Else it says of each match that it cannot play it. */
  isGood = true
  private readonly now: () => number
  /** Behind which frame the state is that it was given last: the true one reads that in it. */
  private readonly keptAt: () => number
  private readonly all = new Map<string, Played>()
  private along_: { match: string; since: number; frame: number; state: number; words: { frame: number; sum: number }[] } | null = null
  constructor(now: () => number, keptAt: () => number) {
    this.now = now
    this.keptAt = keptAt
  }
  freeFor(): 'server' | null { return this.isFree ? 'server' : null }
  begin({ name }: Match): boolean {
    if (this.isFree) this.all.set(name, { at: this.now(), isOver: false, isRefused: !this.isGood, isSaved: false })
    return this.isFree
  }
  along(match: string, _purpose: unknown, _settings: string, _map: Uint8Array, state: Uint8Array | null): boolean {
    this.along_ = { match, since: state ? this.keptAt() : 0, frame: 0, state: state ? numberIn(state) : 0, words: [] }
    return true
  }
  frames(match: string, bytes: Uint8Array): void {
    const it = this.along_, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    if (it?.match !== match) return
    for (let at = 0; at < bytes.length;) {
      const end = at + 4 + view.getUint32(at, true)
      for (at += 4; at < end;) {
        const slot = bytes[at]!, what = bytes[at + 1]!, size = what === 0 ? view.getUint32(at + 2, true) : 0, entry: FrameEntry = what === 0 ? { slot, bytes: bytes.subarray(at + 6, at + 6 + size) } : { slot, change: CHANGES[what - 1]! }
        it.state = mixed(it.state, entry)
        at += what === 0 ? 6 + size : 2
      }
      it.state >>>= 0
      it.words.push({ frame: it.since + ++it.frame, sum: wordOf(it.state) })
    }
  }
  cameOf(match: string): { frame: number; words: { frame: number; sum: number }[] } | null {
    return this.along_?.match === match ? { frame: this.comeTo(match), words: this.along_.words.splice(0).filter(({ frame }) => frame % 100 === 0) } : null
  }
  comeTo(match: string): number { return this.along_?.match === match ? this.along_.since + this.along_.frame : 0 }
  leads({ name }: Match): void {
    this.along_ = null
    this.all.set(name, { at: this.now(), isOver: false, isRefused: false, isSaved: false })
  }
  end(match: string): void {
    this.all.delete(match)
    if (this.along_?.match === match) this.along_ = null
  }
  over(match: string): void { Object.assign(this.all.get(match) ?? {}, { isOver: true }) }
  save(match: string): void { Object.assign(this.all.get(match) ?? {}, { isSaved: true }) }
  savedOf(match: string): { seconds: number; bytes: Uint8Array } | null {
    const it = this.all.get(match)
    if (!it?.isSaved) return null
    it.isSaved = false
    return { seconds: 5, bytes: new Uint8Array(1000) }
  }
  /** It says the first word of a match after some hundred milliseconds. */
  stateOf(match: string): ReturnType<Machines['stateOf']> {
    const it = this.all.get(match), seconds = it ? (this.now() - it.at) / 1000 : 0
    return it && seconds > 0.7 ? { seconds: Math.floor(seconds), isOver: it.isOver || seconds > 400, back: seconds > 120 ? Math.floor(seconds / 60 - 1) * 60 : 0, isRefused: it.isRefused } : null
  }
  armiesOf(): [] { return [] }
  recordOf(): null { return null }
  runsOn(): 'server' { return 'server' }
  sizeOf(): number { return 0 }
  order(): void {}
  seat(): void {}
  unseat(): void {}
  back(): void {}
  host(): void {}
  name(): void {}
  again(): void {}
}

/** What is wrong, with what was pressed before, or null */
export function pressedEvening(seed: number, rounds = 60): string | null {
  const faults: string[] = [], log: string[] = [], hasStates = seed % 7 !== 0, people = seed % 9 === 0 ? 10 : 2 + seed % 5
  const { error, warn } = console
  Object.assign(console, { warn() {}, error: (...all: unknown[]) => void faults.push(all.map(it => it instanceof Error ? it.stack : it).join(' ')) })
  const kind = seed % 8 === 0 ? { roundTrip: 180, loss: 0.02, jitter: 50, sockets: 0 } : seed % 4 === 0 ? { roundTrip: 120, loss: 0.01, jitter: 40, sockets: 3 } : {}
  const company = new Company(people, { size: hasStates ? 1 << 15 : 0, watch: 0, kind }, seed), { world, service, robots } = company, { random } = world
  const any = (most: number): number => Math.floor(random() * most), chance = (is: number): boolean => random() < is, one = <T>(all: readonly T[]): T => all[any(all.length)]!, wait = (seconds: number): void => company.wait(seconds)
  const rooms = (): RelayRoom[] => [...service.relay?.['rooms'].values() ?? []].map(({ room }) => room), main = (): RelayRoom | undefined => rooms().find(({ members, mainCode }) => mainCode === '' && members.length > 0)
  const machine = new PressedMachine(() => world.now, () => main()?.['game']?.saves.states.at(-1)?.frame ?? 0), more = { machines: seed % 3 === 1 ? null : machine, oneRuns: seed % 3 === 0 }
  const equip = (): void => {
    Object.assign(service.relay!, { ...more, wall: () => world.now })
    for (const room of rooms()) Object.assign(room, more)
  }
  equip()
  let battle: { bytes: Uint8Array; seconds: number } | null = null, code = '', partedAt = -Infinity
  /** Whose pages are not open, who plays beside this room, and whom the host sends away now */
  const gone = new Set<number>(), beside = new Set<number>(), sent = new Set<number>(), wasSent = new Set<number>()
  const note = (text: string): void => void log.push(`${(world.now / 1000).toFixed(1)} ${text}`)
  const seatOf = (who: number): Seat | undefined => robots[who]!.client.room?.seats.find(({ place }) => place === robots[who]!.client.room!.me)
  const isHere = (who: number): boolean => !gone.has(who) && !beside.has(who) && !robots[who]!.client.closed && robots[who]!.client.room !== null
  const hostNow = (): number => robots.findIndex(({ client }, who) => isHere(who) && client.room!.host === client.room!.me)
  const say = (who: number, letter: UpLetter): void => {
    if (who < 0) return
    note(`${who} ${JSON.stringify(letter).slice(0, 110)}`)
    robots[who]!.client.tell(letter)
  }
  const set = (who: number, name: string, value: string): void => say(who, { kind: 'set', place: GAME, name, value })
  const open = (who: number, fell?: { game: number; frame: number }): void => {
    gone.delete(who)
    code = main()?.code ?? code
    company.reload(who, { code, ...(fell && { fell }) })
  }
  const comeBack = (who: number): void => {
    note(`${who} comes back from beside`)
    beside.delete(who)
    robots[who]!.client.quit()
    open(who)
  }
  const readies = (is = (): boolean => true): void => {
    note('they are ready')
    for (const { client } of robots) if (client.room && !client.closed && is()) client.ready()
  }
  /** As the page does it, and the robots do not: nothing is given in a match that a machine plays or that is over, and who has seen the end leaves it. */
  const asPage = (robot: Robot): void => {
    const give = robot.give.bind(robot), play = robot['play'].bind(robot), isHis = (): boolean => robot.client.room?.game === robot.game && robot.client.played?.game !== robot.game
    let heard = 0, leavesAt = Infinity
    robot.give = (...orders) => { if (isHis()) give(...orders) }
    robot['play'] = now => {
      if (!isHis()) robot['orders'] = []
      for (; heard < robot.events.length; ++heard) if (robot.events[heard]!.includes('"over"')) leavesAt = now + 3000
      if (now > leavesAt) {
        leavesAt = Infinity
        if (robot.client.setup?.game === robot.game && robot.client.room?.phase === 'room') robot.client.leave()
      }
      return play(now)
    }
  }
  robots.forEach(asPage)

  const how = (who: number): string => {
    const { client, game, took } = robots[who]!, { room, progress, closed, played } = client
    return JSON.stringify({ who, ...progress, game: [room?.game, client['game'], game], played: played?.game, phase: room?.phase, held: room?.held, closed, took: took.length, seat: seatOf(who) })
  }
  const fail = (what: string): string => {
    const room = main(), game = room?.['game']
    const relay = JSON.stringify({ phase: room?.phase, host: room?.['host'], slots: room?.['slots'].map(({ kind }) => kind).join(), members: room?.members.map(({ id, seat }) => [id, seat.place, seat.isReady]), game: game && { number: game.number, phase: game.phase, closed: game.closed, held: game.held } })
    return [`seed ${seed}: ${what}`, ...log.slice(-30), ...faults.slice(0, 2), relay, ...robots.map((_, who) => how(who))].join('\n  ')
  }
  const look = (): string | null => {
    if (faults.length > 0) return 'a fault'
    if (service.relay && rooms().length === 0) return 'the room is gone'
    for (const [who, { client }] of robots.entries()) {
      if (client.closed === 'seated') open(who) // He has the place for which he has asked.
      else if (client.closed && !gone.has(who) && !sent.has(who)) return `${who} was thrown out: ${client.closed}`
    }
    return null
  }
  /** Nobody presses anything for some minutes: then the clock goes, and all who play have the same. */
  const rest = (): string | null => {
    const room = main(), game = room?.['game'], isRunning = (): boolean => main()?.['game'] === game && game?.phase !== 'over' && !game?.isPausedNow && room!.members.some(({ connection }) => connection)
    if (!game || !isRunning()) return look()
    note('--- nobody presses anything')
    for (let times = 0; times < 20 && game.phase === 'loading'; ++times) wait(15)
    const before = game.closed
    wait(200)
    if (!isRunning()) return look()
    // One who is slow plays alone at his own pace, and the clock waits for him.
    if (game.closed - before < 900 && robots.every(({ machine }) => machine.frame < 10)) return game.phase === 'loading' ? 'it loads for ever' : 'the clock stands'
    const playing = robots.filter(({ client }, who) => isHere(who) && client['game'] === game.number && client.room!.me < SLOTS && !seatOf(who)!.isOut), behind = playing.find(({ client, machine }) => machine.frame < 10 && game.closed - client.progress.ran > 300)
    if (behind) return `${robots.indexOf(behind)} does not get on`
    // Of two alone nobody can say who is right, and these here cannot work it out again.
    const at = Math.min(...playing.map(({ states }) => states.length - 1))
    return hasStates && playing.length > 2 && new Set(playing.flatMap(({ states }) => states[at] ?? [])).size > 1 ? `they are not the same at ${at}` : look()
  }

  const inRoom = (host: number, who: number): (() => void)[] => {
    const { room } = robots[host]!.client, start = (isWithout: boolean) => (): void => {
      readies(() => !isWithout || chance(0.7))
      wait(0.3)
      say(host, { kind: 'start', isWithout })
    }
    return [
      start(false), start(false), start(false), start(true), start(true), start(true),
      () => set(host, ANTI_MAPHACK, one(['0', '1'])), () => set(host, ANTI_MAPHACK, one(['0', '1'])), () => set(host, 'rules', one(['0', '1', '1'])), () => set(host, LATECOMERS, one(['0', '1'])),
      () => {
        const map = any(9)
        set(host, 'map', `maps\\${map}\\${map}.map`)
        set(host, 'mapCRC', `${map}`)
      },
      () => say(host, { kind: 'slots', count: 2 + any(10) }), () => say(host, { kind: 'fill', becomes: one(['open', 'closed', 'computer']), level: 'easy' }), () => say(host, { kind: 'slot', slot: any(8), becomes: one(['open', 'closed', 'computer']) }),
      () => say(host, { kind: 'watch', seconds: one([0, 30, 180]) }), () => say(host, { kind: 'wait', wait: chance(0.3) ? null : { each: 5 + any(15), inAll: 60 + any(200), then: one(['computer', 'allies', 'lost']) } }),
      () => {
        if (!battle) return
        const word = wordOfBattle(battle.bytes, battle.seconds)
        robots[host]!.client.offer(fileOfBattle(word), battle.bytes)
        set(host, BATTLE, word)
      },
      () => set(host, BATTLE, ''), () => say(who, { kind: 'move', from: robots[who]!.client.room!.me, to: chance(0.5) ? any(8) : SLOTS + any(8) }), () => { if (room!.back !== null) say(host, { kind: 'back', game: room!.game, frame: room!.back }) },
    ]
  }
  const inMatch = (host: number, who: number): (() => void)[] => {
    const { client } = robots[who]!, { room } = robots[host]!.client, { game, back, seats } = room!
    return [
      () => say(host, { kind: 'end', game }), () => say(host, { kind: 'save', game }), () => say(host, { kind: 'save', game }), () => { if (back !== null) say(host, { kind: 'back', game, frame: back }) }, () => say(who, { kind: 'leave', game }), () => say(who, { kind: 'without', slot: any(6), is: true }),
      () => {
        note(`${who} looks on`)
        client.lookOn(30)
      },
      () => {
        // Of three who are all different nobody is right, and these here cannot work it out again as an engine does (freepages.ts).
        if (world.now - partedAt < 60_000) return
        partedAt = world.now
        note(`${who} parts`)
        robots[who]!.partsAt = robots[who]!.states.length + 20
      },
      () => {
        const is = chance(0.5)
        note(`a pause: ${is}`)
        for (const { client } of robots) if (client.room && !client.closed) client.askPause(is)
      },
      () => {
        note(`their engines end at ${client.progress.ran}`)
        for (const who of robots.keys()) if (isHere(who) && chance(0.7)) open(who, { game, frame: client.progress.ran })
      },
      () => {
        note(`${who} is slow or quick`)
        robots[who]!.machine.frame = one([4, 45])
      },
      () => {
        if (client.room!.me < SLOTS && !seatOf(who)?.isOut) return
        say(who, { kind: 'aside' })
        for (let times = 0; times < 20 && !client.aside; ++times) wait(0.1)
        if (!client.aside?.code) return
        beside.add(who)
        company.reload(who, { code: client.aside.code })
        wait(2)
        const other = robots[who]!.client
        for (const [name, value] of [['map', 'small'], ['mapCRC', '77 0 0'], ['places', '8']] as const) other.tell({ kind: 'set', place: GAME, name, value })
        if (other.room) other.tell({ kind: 'set', place: other.room.me, name: 'has', value: '77 0 0' })
        other.ready()
      },
      () => {
        say(host, { kind: 'counts', game, armies: seats.filter(({ kind, place }) => kind === 'computer' && place < SLOTS).map(({ place }) => ({ slot: place, side: place % 3, units: 9, buildings: 3 })) })
        say(who, { kind: 'armies' })
        wait(0.5)
        if (client.armies?.[0]) {
          note(`${who} takes the army ${client.armies[0].slot}`)
          client.takeArmy(client.armies[0].slot)
        }
      },
    ]
  }
  const always = (host: number, who: number): (() => void)[] => {
    const id = seatOf(who)?.id ?? 0
    return [
      () => {
        note(`${who} loads his page again`)
        open(who)
      },
      () => {
        if (who === host || gone.size > robots.length - 2) return
        note(`${who} is gone`)
        gone.add(who)
        company.kill(who)
      },
      () => { for (const who of gone) open(who) },
      () => { for (const who of beside) comeBack(who) },
      () => { if (who !== host) say(host, { kind: 'host', id }) }, () => say(host, { kind: 'hide', id }), () => {
        if (!robots.every((_, who) => gone.has(who) || isHere(who))) return
        say(host, { kind: 'renew' })
        wait(1)
      },
      () => {
        note('the relay ends')
        service.end()
        wait(random() * 3)
        service.start()
        equip()
      },
      () => { machine.isFree = !machine.isFree }, () => { machine.isGood = !machine.isGood },
      () => {
        if (robots.length > 13) return
        code = main()?.code ?? code
        note('somebody new')
        asPage(company.come({ code, name: `N${robots.length}` }))
      },
      () => {
        if (who === host || wasSent.has(who)) return // The second time he stays away.
        sent.add(who)
        wasSent.add(who)
        say(host, { kind: 'remove', id, isForGood: false })
        for (let times = 0; times < 40 && !robots[who]!.client.closed; ++times) wait(0.5)
        wait(20)
        open(who)
        sent.delete(who)
      },
      () => {
        const [of] = gone, name = of === undefined ? undefined : main()?.members.find(({ token }) => token === Buffer.from(company.tokens[of]!).toString('hex'))?.seat.name
        if (of === undefined || name === undefined) return
        const token = world.bytes(16), ask = (): string | undefined => service.relay?.claim(main()?.code ?? '', Buffer.from(token).toString('hex'), name, 'elsewhere', world.now)
        note(`${of} says elsewhere that he is ${name}: ${ask()}`)
        wait(1)
        const [claim] = robots[host]!.client.claims
        if (claim) say(host, { kind: 'answer', id: claim.id, is: chance(0.8) })
        wait(1)
        if (ask() !== 'yes') return
        company.tokens[of] = token
        open(of)
      },
    ]
  }
  const press = (): string | null => {
    const host = hostNow(), who = any(robots.length)
    if (host < 0 || !isHere(who)) return null
    const { file, room } = robots[host]!.client
    if (file?.name === BATTLE && file.bytes) {
      const it = fromFile(file.bytes)
      if (typeof it === 'string') return `the battle that was saved is '${it}'`
      battle = { bytes: file.bytes, seconds: it.seconds }
    }
    one(chance(0.35) ? always(host, who) : room!.phase === 'room' ? inRoom(host, who) : inMatch(host, who))()
    return null
  }

  /** And then somebody wants to play. */
  const last = (): string | null => {
    note('--- a last match')
    for (const who of beside) comeBack(who)
    for (const who of gone) open(who)
    for (const robot of robots) {
      robot.machine.frame = 4
      robot.partsAt = Infinity
    }
    machine.isFree = machine.isGood = true
    wait(10)
    for (let times = 0; times < 3 && robots[Math.max(0, hostNow())]!.client.room?.phase !== 'room'; ++times) {
      say(hostNow(), { kind: 'end', game: robots[Math.max(0, hostNow())]!.client.room?.game ?? 0 })
      wait(40)
    }
    const wrong = look(), host = hostNow()
    if (wrong || host < 0) return wrong ?? 'nobody is the host'
    const before = robots[host]!.client.room!
    if (before.phase !== 'room') return 'the match cannot be ended'
    for (const [name, value] of [[BATTLE, ''], [ANTI_MAPHACK, '0'], ['map', 'maps\\last\\last.map'], ['mapCRC', 'last']] as const) set(host, name, value)
    say(host, { kind: 'wait', wait: null })
    say(host, { kind: 'slots', count: Math.max(8, robots.length) })
    say(host, { kind: 'fill', becomes: 'open', level: '' })
    wait(70) // For as long those of a battle who have not come have their places.
    for (const who of [...robots.keys(), ...robots.keys()]) {
      const { room } = robots[who]!.client, to = room?.seats.find(({ kind, place }) => kind === 'open' && place < SLOTS)
      if (room && to && room.me >= SLOTS) say(who, { kind: 'move', from: room.me, to: to.place })
      wait(0.7)
    }
    if (robots.some(({ client }) => !client.room || client.room.me >= SLOTS)) return 'somebody cannot sit down'
    readies()
    wait(3)
    const { game } = robots[host]!.client.room!
    say(host, { kind: 'start', isWithout: false })
    wait(25)
    const now = robots[host]!.client.room!, is = look()
    if (is || now.phase !== 'playing' || now.game === game) return is ?? 'no match begins'
    if (main()!['played']) return null
    const slow = robots.findIndex(({ client }) => client.progress.ran < 300)
    return slow >= 0 ? `${slow} does not play` : company.isSame() ? null : 'it is not the same for all'
  }

  try {
    for (let round = 0; round < rounds; ++round) {
      const first = press()
      wait(chance(0.15) ? 20 + random() * 60 : chance(0.3) ? random() * 0.1 : random() * 4)
      const wrong = first ?? look() ?? (round % 12 === 11 ? rest() : null)
      if (wrong) return fail(wrong)
    }
    const wrong = last()
    return wrong && fail(wrong)
  } catch (error) {
    return fail(error instanceof Error ? error.stack! : String(error))
  } finally {
    Object.assign(console, { error, warn })
  }
}

if (process.argv[1] === import.meta.filename) {
  const { values } = parseArgs({ options: { seed: { type: 'string', default: '1' }, seeds: { type: 'string', default: '100' }, rounds: { type: 'string', default: '60' } } }), first = Number(values.seed), count = Number(values.seeds)
  const wrong = Array.from({ length: count }, (_, i) => pressedEvening(first + i, Number(values.rounds))).filter(it => it !== null)
  console.log([...wrong, `${count} evenings, ${wrong.length} went wrong`].join('\n\n'))
  process.exitCode = Number(wrong.length > 0)
}
