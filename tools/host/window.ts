// What whoever hosts sees: the link for the others, who is there, and a key for each thing that can be done.

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import type { RoomNow } from '../../src/net/room.ts'
import { copyText, openPage, ownAddresses } from './machine.ts'
import { type Door, type NoDoor, openDoor } from './router.ts'
import type { FromServer, ToServer } from './server.ts'
import { missing, openTunnel, type Tunnel } from './tunnel.ts'

/** Of the program, as tools/host.ts knows it. */
declare const COMMIT: string

const clock = (seconds: number): string => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`

/** What to say when the router opens nothing. */
const CLOSED: { readonly [K in NoDoor]: string } = {
  none: 'No router answers.',
  refused: 'The router does not allow it.',
  shared: 'Your provider gives your address to others too, so nobody finds you by it.',
}

export async function showWindow(program: URL): Promise<void> {
  const { values: { port: wanted, 'no-page': isQuiet } } = parseArgs({ options: { port: { type: 'string', default: '8080' }, 'no-page': { type: 'boolean', default: false } } })
  const folder = join(fileURLToPath(program), '..')
  const house = await ownAddresses()
  const server = new Worker(program, { workerData: Number(wanted) })
  const tell = (message: ToServer): void => server.postMessage(message)

  let port = 0
  let code = ''
  let rooms: RoomNow[] = []
  let isVisited = false
  let door: Door | null = null
  let tunnel: Tunnel | null = null
  /** The way that is being opened or closed. */
  let isBusy = false
  let word = ''
  let shown = ''

  const inHouse = (): string[] => (house.length > 0 ? house : [{ address: 'localhost' }]).map(({ address }) => `http://${address}:${port}`)
  const fromAnywhere = (): string | null => tunnel?.address ?? (door && `http://${door.address}:${door.port}`)
  /** The one that is good for most. */
  const best = (): string => fromAnywhere() ?? inHouse()[0]!
  const here = (code: string): string => `http://localhost:${port}/${code}`

  function lines(): string[] {
    const [first, ...others] = inHouse()
    const anywhere = fromAnywhere()
    const size = missing(folder)
    return [
      `Generals / Zero Hour   ${COMMIT.slice(0, 8)}`, '',
      ...(anywhere ? ['Link for everybody:', '', `  ${anywhere}/${code}`, ''] : []),
      'Link in this house:', '', `  ${first}/${code}`, '',
      ...others.flatMap((address, i) => [`Link in ${house[i + 1]!.name}:`, '', `  ${address}/${code}`, '']),
      // The question of Windows comes once, and whoever says no is not asked again.
      ...(process.platform === 'win32' && !isVisited ? ['When Windows asks about Node.js: allow.', ''] : []),
      ...rooms.slice(0, 9).map(({ phase, seconds, players, watchers }, i) => `[${i + 1}] ${phase === 'room' ? 'waiting' : clock(seconds)}  ${players.join(', ')}${watchers.length > 0 ? `  watching: ${watchers.join(', ')}` : ''}`),
      ...(rooms.length > 0 ? [''] : []),
      `[R] ${door ? 'close the port again' : 'link for everybody: open a port in your router'}`,
      ...(size === null ? [] : [`[T] ${tunnel ? 'end the tunnel' : `link for everybody: through Cloudflare${size > 0 ? `, fetches ${size} MB` : ''} (cloudflare.com/website-terms)`}`]),
      '[C] copy link   [P] play   [Q] end',
      ...(word === '' ? [] : ['', word]),
    ]
  }
  function show(): void {
    if (port === 0) return
    const text = lines().map(line => ` ${line}`).join('\n')
    if (text === shown) return
    shown = text
    if (process.stdout.isTTY) console.clear()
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
      return say('')
    }
    say('Asking the router ...')
    const answer = await openDoor(port, house.map(({ address }) => address))
    if (typeof answer === 'string') return say(`${CLOSED[answer]} [T] works without it.`)
    door = answer
    // Many routers let nobody out and in again, so only a yes says something.
    const isOpen = await fetch(`http://${door.address}:${door.port}/`, { signal: AbortSignal.timeout(4000) }).then(({ ok }) => ok, () => false)
    say(`Port ${door.port} is open until you end this.${isOpen ? '' : ' Let somebody try it.'}`)
  }
  async function toggleTunnel(): Promise<void> {
    if (tunnel) {
      tunnel.close()
      tunnel = null
      return say('')
    }
    say('Cloudflare ...')
    try {
      tunnel = await openTunnel(port, folder, part => say(`Fetching cloudflared: ${Math.floor(part * 100)} %`), () => {
        tunnel = null
        tell({ kind: 'link', address: best() })
        say('The tunnel has ended. [T] makes another one, with another link.')
      })
      say('')
    } catch (error) {
      say(error instanceof Error ? error.message : String(error))
    }
  }
  async function change(way: () => Promise<void>): Promise<void> {
    if (isBusy) return
    isBusy = true
    await way()
    isBusy = false
    tell({ kind: 'link', address: best() })
  }

  let isAsked = false
  let isEnding = false
  async function end(code = 0): Promise<void> {
    if (isEnding) return
    isEnding = true
    tunnel?.close()
    await door?.close()
    process.exit(code)
  }
  async function press(key: string): Promise<void> {
    const wasAsked = isAsked
    isAsked = false
    if (key === 'r') await change(toggleDoor)
    else if (key === 't') await change(toggleTunnel)
    else if (key === 'c') say(await copyText(`${best()}/${code}`) ? 'Copied.' : 'Mark it with the mouse.')
    else if (key === 'p') openPage(here(code))
    else if (/[1-9]/.test(key) && rooms[Number(key) - 1]) openPage(here(rooms[Number(key) - 1]!.code))
    else if (key === 'q' || key === '\x03') {
      if (wasAsked || rooms.every(({ phase }) => phase === 'room')) return end()
      isAsked = true
      say('A game is on. [Q] again ends it for all.')
    }
  }

  server.on('message', (message: FromServer) => {
    if (message.kind === 'open') {
      ;({ port, code } = message)
      tell({ kind: 'link', address: best() })
      if (!isQuiet) openPage(here(code))
    } else if (message.kind === 'rooms') rooms = message.rooms
    else if (message.kind === 'visited') isVisited = true
    else {
      console.error(message.why)
      void end(1)
    }
    show()
  })
  server.on('error', error => {
    console.error(error)
    void end(1)
  })
  if (process.stdin.isTTY) process.stdin.setRawMode(true)
  process.stdin.setEncoding('utf8').on('data', (keys: string) => {
    for (const key of keys.toLowerCase()) void press(key)
  })
  // The window is closed.
  for (const signal of ['SIGHUP', 'SIGINT', 'SIGTERM'] as const) process.on(signal, () => void end())
}
