// What whoever hosts sees: the link for the others, who is there, and a key for each thing that can be done.

import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import { OURS } from '../../src/name.ts'
import type { RoomNow } from '../../src/net/room.ts'
import { FAULTS, forgetFaults, keepFaults } from './faults.ts'
import type { FromGames, ToGames } from './games.ts'
import { addressHere, SIGN } from './here.ts'
import { copyText, openPage, ownAddresses } from './machine.ts'
import type { Work } from './main.ts'
import { type Door, type NoDoor, openDoor } from './router.ts'
import { mapsIn, programOf, type ToPlays } from './plays.ts'
import { type FromServer, type HostOptions, keptAt, type ToServer } from './server.ts'
import { leaveTunnel, missing, openTunnel, takeTunnel, type Tunnel } from './tunnel.ts'

/** Of the program, as tools/host.ts knows it. */
declare const COMMIT: string

/** Of the bar, in letters. */
const WIDTH = 20

const clock = (seconds: number): string => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`

/** What to say when the router opens nothing. */
const CLOSED: { readonly [K in NoDoor]: string } = {
  none: 'No router answers.',
  refused: 'The router does not allow it.',
  shared: 'Your provider gives your address to others too, so nobody finds you by it.',
}

/** Of a tunnel or a web server that the host has already. */
function addressIn(text: string): string {
  const address = URL.parse(/^https?:\/\//.test(text) ? text : `https://${text}`)
  if (address) return address.origin
  console.log(`${text} is no address.`)
  process.exit(1)
}

export async function showWindow(program: URL): Promise<void> {
  const { positionals: [own], values: { port: wanted, 'no-page': isQuiet, 'no-list': isUnlisted } } = parseArgs({
    allowPositionals: true, options: { port: { type: 'string', default: '8080' }, 'no-page': { type: 'boolean', default: false }, 'no-list': { type: 'boolean', default: false } },
  })
  const given = own === undefined ? null : addressIn(own)
  const folder = join(fileURLToPath(program), '..')
  forgetFaults(folder)
  keepFaults(folder)
  const house = await ownAddresses()
  /** By it the browser of whoever sits here is known: here.ts. */
  const secret = randomBytes(32).toString('hex')
  const begin = (work: Work): Worker => new Worker(program, { workerData: work })
  /** By it the relay knows the player of matches of this very program. */
  const ours = randomBytes(16).toString('hex')
  const server = begin({ kind: 'rooms', port: Number(wanted), hasList: !isUnlisted, word: secret, own: ours })
  const tell = (message: ToServer): void => server.postMessage(message)
  /** Looks for the game's files, and opens the page with them. */
  let games: Worker | null = null
  const tellGames = (message: ToGames): void => games?.postMessage(message)
  /** Which part of the search for the game's files is done, or null when nobody waits for it. */
  let looked: number | null = null
  /** The search itself has come to grief. Then the page asks for the folder. */
  let hasFailed = false

  let port = 0
  /** Plays matches for all on this computer, once the relay wants it and the game's files are known. */
  let plays: Worker | null = null
  let mayPlay = false
  function letPlay(folders: string[]): void {
    const program = programOf(folder)
    if (!mayPlay || plays || folders.length === 0 || program === null) return
    plays = begin({ kind: 'plays', relay: `ws://127.0.0.1:${port}/${SIGN}`, own: ours, share: { folders, maps: mapsIn(folder) }, program })
    // Then the page of somebody in the room can still do it, or each page works the match out for itself.
    plays.on('error', console.error).on('exit', () => (plays = null))
  }
  /** Of the rooms whose links are given away here. The first one is for this evening. */
  const codes: string[] = []
  let rooms: RoomNow[] = []
  let thin: Extract<FromServer, { kind: 'rooms' }>['thin'] = null
  let recordings = 0
  /** Behind each link: '' is Zero Hour. */
  let game: '' | '#generals' = ''
  let isVisited = false
  /** All guests come from one address. */
  let isShared = false
  let door: Door | null = null
  let tunnel: Tunnel | null = null
  /** The way that is being opened or closed. */
  let isBusy = false
  /** What the router is asked for. */
  let asked: Promise<unknown> | null = null
  /** Whoever films his screen shows nobody the way in. */
  let isHidden = false
  let isEnding = false
  let word = ''
  let shown = ''

  /** What the next start has to know when this one does not end by the key Q. */
  const place = (): string => keptAt(folder, port)
  const placeOfFiles = (): string => join(place(), 'files.json')
  const placeOfDoor = (): string => join(place(), 'door')
  const page = (): string => `http://localhost:${port}`
  const tunnelEnded = (): void => {
    tunnel = null
    tell({ kind: 'link', address: best() })
    say('The tunnel has ended. [T] makes another one, with another link.')
  }
  const inHouse = (): string[] => (house.length > 0 ? house : [{ address: 'localhost' }]).map(({ address }) => `http://${address}:${port}`)
  const fromAnywhere = (): string | null => tunnel?.address ?? (door ? `http://${door.address}:${door.port}` : given)
  /** The one that is good for most. */
  const best = (): string => fromAnywhere() ?? inHouse()[0]!
  /** Without a room it is the page with both games. */
  const openHere = (code?: string, mark: string = game): void => {
    const path = code === undefined ? '' : `${code}${mark}`
    if (hasFailed) return void openPage(addressHere(page(), secret, path)).then(isOpen => isOpen || sayUnopened(path))
    games ??= lookForGames()
    tellGames({ kind: 'open', path })
  }
  const sayUnopened = (path: string): void => say(`No browser opens by itself here. Open http://localhost:${port}/${isHidden ? '' : path} in one, and choose the game's folder there.`)
  /** Those, and the ones that players have made for themselves. Nobody has to be there yet. */
  const allRooms = (): { code: string; now: RoomNow | undefined }[] =>
    [...codes, ...rooms.filter(({ isBeside }) => !isBeside).map(({ code }) => code).filter(code => !codes.includes(code))].slice(0, 9).map(code => ({ code, now: rooms.find(room => room.code === code) }))
  const copy = async (code: string): Promise<string> => (await copyText(`${best()}/${code}${game}`) ? 'The link is copied.' : `Nothing here can copy it. ${isHidden ? '[H] shows the link: then mark' : 'Mark'} it with the mouse.`)

  const name = (): string => OURS[game ? 'generals' : 'zeroHour']
  function lines(): string[] {
    const shown = (address: string, code: string): string => isHidden ? '  hidden, [C] copies it' : `  ${address}/${code}${game}`
    const [first, ...others] = inHouse()
    const anywhere = fromAnywhere()
    const size = missing(folder)
    const code = codes[0]!
    const all = allRooms()
    return [
      `${name()}   ${COMMIT.slice(0, 8)}`, '',
      ...(looked === null ? [] : [`Looking for the game  [${'#'.repeat(looked * WIDTH).padEnd(WIDTH, '.')}]  any key ends it`, '']),
      ...(anywhere ? ['Link for everybody:', '', shown(anywhere, code), ''] : []),
      'Link in this house:', '', shown(first!, code), '',
      ...others.flatMap((address, i) => [`Link for those in the network ${house[i + 1]!.name}, as with a VPN:`, '', shown(address, code), '']),
      // The question of Windows comes once, and whoever says no is not asked again.
      ...(process.platform === 'win32' && !isVisited ? ['When Windows asks about Node.js: allow.', ''] : []),
      ...all.flatMap(({ code, now }, i) => [
        `[${i + 1}] join room ${i + 1}: ${!now ? 'empty' : now.phase === 'room' ? 'waiting' : clock(now.seconds)}  ${now?.players.join(', ') ?? ''}${now?.watchers.length ? `  watching: ${now.watchers.join(', ')}` : ''}`,
        ...(i > 0 ? [`  ${shown(best(), code)}`] : []),
      ]), '',
      ...(thin ? [thin.enough > 1 ? `Your line is too thin for ${thin.people} players: ${thin.enough} at most.` : 'Your line is too thin for so many rooms.', ''] : []),
      ...(isShared ? ['Your tunnel does not say who comes, so all guests count as one: some 60 at most.', ''] : []),
      ...(recordings > 0 ? [`Recordings: ${recordings}, in the folder "recordings"`, ''] : []),
      ...(size === null ? [] : [`[T] ${tunnel ? 'end the tunnel' : `link for everybody, through Cloudflare${size > 0 ? `: fetches ${size} MB first` : ''}, and the link does not show your address (terms: cloudflare.com/website-terms)`}`]),
      `[R] ${door ? 'close the port again' : 'link for everybody, through your router: opens a port in it, and the link shows your address'}`,
      '[Y] check this computer, and get a link with which your guests check theirs',
      `[C] copy link   [H] ${isHidden ? 'show' : 'hide'} the links   [P] play alone   [N] new room   [G] ${game ? 'Zero Hour' : 'Generals'}   [Q] end`,
      ...(word === '' ? [] : ['', word]),
    ]
  }
  function show(): void {
    if (port === 0 || isEnding) return
    const text = lines().map(line => ` ${line}`).join('\n')
    if (text === shown) return
    shown = text
    if (process.stdout.isTTY) {
      console.clear()
      process.stdout.write(`\x1b]0;${name()}\x07`) // The title of the window.
    }
    console.log(`\n${text}\n`)
  }
  const say = (text: string): void => {
    word = text
    show()
  }

  async function toggleDoor(): Promise<void> {
    if (door) {
      await door.close()
      door = null
      rmSync(placeOfDoor(), { force: true })
      return say('')
    }
    say('Asking the router ...')
    const answer = await (asked = openDoor(port, house.map(({ address }) => address)))
    if (typeof answer === 'string') return say(`${CLOSED[answer]} [T] works without it.`)
    door = answer
    mkdirSync(place(), { recursive: true })
    writeFileSync(placeOfDoor(), '')
    // Many routers let nobody out and in again, so only a yes says something.
    const isOpen = await fetch(`http://${door.address}:${door.port}/`, { signal: AbortSignal.timeout(4000) }).then(({ ok }) => ok, () => false)
    say(`Port ${door.port} is open until you end this.${isOpen ? '' : ' Let somebody try it.'}`)
  }
  /** This program has ended without a word, as with the machine, and nobody goes on here. The port that was open then shall not stay so. */
  async function closeLeft(): Promise<void> {
    say('Closing the port that was open the last time ...')
    await (asked = openDoor(port, house.map(({ address }) => address)).then(left => typeof left === 'string' ? null : left.close()))
    rmSync(placeOfDoor(), { force: true })
    say('')
  }
  async function toggleTunnel(): Promise<void> {
    if (tunnel) {
      tunnel.close()
      tunnel = null
      return say('')
    }
    say('Cloudflare ...')
    try {
      tunnel = await openTunnel(fileURLToPath(program), port, folder, place(), part => say(`Fetching cloudflared: ${Math.floor(part * 100)} %`), tunnelEnded)
      say('')
    } catch (error) {
      say(`${error instanceof Error ? error.message : String(error)} [T] tries again, [R] asks your router instead.`)
    }
  }
  async function change(way: () => Promise<void>): Promise<void> {
    if (isBusy) return
    isBusy = true
    await way().finally(() => (isBusy = false))
    tell({ kind: 'link', address: best() })
  }

  /** The key that ends something for others, when it was pressed once. */
  let pressed = ''
  /** Whether it may: nobody is there but the host himself, or the key was pressed twice. */
  function isSure(key: string, before: string, words: string): boolean {
    if (before === key || rooms.every(({ phase, players, watchers }) => phase === 'room' && players.length + watchers.length < 2)) return true
    pressed = key
    say(words)
    return false
  }
  let hasForgotten = (): void => {}
  /** `isMeant`: by the key Q. Else the window was closed or the system wants it, and a running game goes on when this program starts again. */
  async function end(code = 0, isMeant = false): Promise<void> {
    if (isEnding) return
    isEnding = true
    /** The others find the way back when this program is there again. */
    const goesOn = !isMeant && rooms.some(({ phase, players, watchers }) => phase !== 'room' || players.length + watchers.length > 1)
    if (isMeant) {
      const isForgotten = new Promise<void>(resolve => void (hasForgotten = resolve))
      tell({ kind: 'forget' })
      await Promise.race([isForgotten, new Promise(resolve => setTimeout(resolve, 1000))])
      rmSync(placeOfFiles(), { force: true })
    }
    if (!goesOn) {
      tunnel?.close()
      rmSync(placeOfDoor(), { force: true })
    }
    // Else the port that it opens now would stay open. The next start asks for it again when the game goes on, and meanwhile it would lead to whatever else listens here.
    await asked
    await door?.close()
    process.exit(code)
  }
  async function press(key: string): Promise<void> {
    const before = pressed
    pressed = ''
    if (looked !== null && key !== 'q' && key !== '\x03') return tellGames({ kind: 'enough' })
    if (key === 'r') {
      if (!door || isSure('r', before, 'Whoever has come by this link is cut off. [R] again closes the port.')) await change(toggleDoor)
    } else if (key === 't') {
      if (!tunnel || isSure('t', before, 'Whoever has come by this link is cut off, and the link is gone for good. [T] again ends the tunnel.')) await change(toggleTunnel)
    }
    else if (key === 'c') say(await copy(codes[0]!))
    else if (key === 'n') tell({ kind: 'stand' })
    else if (key === 'g') {
      game = game ? '' : '#generals'
      say('')
    } else if (key === 'h') {
      isHidden = !isHidden
      say('')
    } else if (key === 'p') openHere()
    else if (key === 'y') openHere(codes[0], '#ready')
    else if (/[1-9]/.test(key)) {
      const room = allRooms()[Number(key) - 1]
      if (room) openHere(room.code)
    } else if (key === 'q' || key === '\x03') {
      if (isSure('q', before, `${rooms.some(({ phase }) => phase !== 'room') ? 'A game is on' : 'People are in the room'}. [Q] again ends it for all.`)) return end(0, true)
    }
  }

  function lookForGames(): Worker {
    const worker = begin({ kind: 'games', page: page(), word: secret, place: placeOfFiles() })
    worker.on('message', (message: FromGames) => {
      if (message.kind === 'unopened') return sayUnopened(message.path)
      looked = message.kind === 'looks' ? message.part : null
      if (message.kind === 'ready') {
        tell({ kind: 'files', address: message.address })
        letPlay(message.folders)
      }
      show()
    })
    worker.on('error', error => {
      looked = null
      hasFailed = true
      openHere()
      console.error(error)
      say('The search for the game has failed. Choose its folder on the page.')
    })
    return worker
  }

  server.on('message', (message: FromServer) => {
    if (message.kind === 'open') {
      port = message.port
      mayPlay = message.mayPlay
      codes.push(...message.codes)
      if (message.isBack) tunnel = takeTunnel(place(), port, tunnelEnded)
      else leaveTunnel(place())
      if (existsSync(placeOfDoor())) void change(message.isBack ? toggleDoor : closeLeft)
      tell({ kind: 'link', address: best() })
      // So it is known from the first moment on whether his tunnel says who comes by it: here.ts.
      if (given) void fetch(given, { signal: AbortSignal.timeout(10_000) }).catch(() => {})
      // The page of whoever plays here is still open, and comes back by itself.
      if (message.isBack) games = lookForGames()
      else if (!isQuiet) openHere()
      else if (mayPlay) games = lookForGames()
    } else if (message.kind === 'alone') {
      if (!isQuiet) openHere(allRooms()[0]!.code)
    } else if (message.kind === 'forgotten') hasForgotten()
    else if (message.kind === 'stands') {
      codes.push(message.code)
      void copy(message.code).then(said => say(`Room ${codes.length}. ${said}`))
    } else if (message.kind === 'renewed') {
      if (codes.includes(message.old)) codes[codes.indexOf(message.old)] = message.code
    } else if (message.kind === 'recordings') recordings = message.count
    else if (message.kind === 'rooms') {
      ;({ rooms, thin } = message)
      plays?.postMessage({ codes: rooms.filter(({ isBeside, people }) => !isBeside && people > 0).map(({ code }) => code) } satisfies ToPlays)
    }
    else if (message.kind === 'visited') isVisited = true
    else if (message.kind === 'shared') isShared = true
    else {
      console.log(message.why)
      void end(1)
    }
    show()
  })
  server.on('error', error => {
    console.error(error)
    console.log(`The rooms have ended with a fault: program/${FAULTS}`)
    void end(1)
  })
  if (process.stdin.isTTY) process.stdin.setRawMode(true)
  process.stdin.setEncoding('utf8').on('data', (keys: string) => {
    // F2 and the arrows come as several letters.
    if (keys.startsWith('\x1b')) return
    for (const key of keys.toLowerCase()) void press(key)
  })
  // Whatever goes wrong here, the games go on.
  process.on('uncaughtException', error => {
    console.error(error)
    say(`A fault, and the games go on: program/${FAULTS}`)
  })
  // The window is closed.
  for (const signal of ['SIGHUP', 'SIGINT', 'SIGTERM'] as const) process.on(signal, () => void end())
}
