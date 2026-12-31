// What whoever hosts sees: the link for the others, who is there, and a key for each thing that can be done.

import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import type { RoomNow } from '../../src/net/room.ts'
import { copyText, openPage, ownAddresses } from './machine.ts'
import type { FromServer, ToServer } from './server.ts'

/** Of the program, as tools/host.ts knows it. */
declare const COMMIT: string

const clock = (seconds: number): string => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`

export async function showWindow(program: URL): Promise<void> {
  const { values: { port: wanted, 'no-page': isQuiet } } = parseArgs({ options: { port: { type: 'string', default: '8080' }, 'no-page': { type: 'boolean', default: false } } })
  const house = await ownAddresses()
  const server = new Worker(program, { workerData: Number(wanted) })
  const tell = (message: ToServer): void => server.postMessage(message)

  let port = 0
  let code = ''
  let rooms: RoomNow[] = []
  let isVisited = false
  let word = ''
  let shown = ''

  const linkAt = (address: string): string => `${address}/${code}`
  const inHouse = (): string[] => (house.length > 0 ? house : [{ address: 'localhost' }]).map(({ address }) => `http://${address}:${port}`)
  /** The one that is good for most. */
  const best = (): string => inHouse()[0]!
  const here = (code: string): string => `http://localhost:${port}/${code}`

  function lines(): string[] {
    const [, ...others] = inHouse()
    const isAsked = process.platform === 'win32' && !isVisited
    return [
      `Generals / Zero Hour   ${COMMIT.slice(0, 8)}`, '',
      'Send this link:', '', `  ${linkAt(best())}`, '',
      ...others.map((address, i) => `  or ${linkAt(address)}  (${house[i + 1]!.name})`), ...(others.length > 0 ? [''] : []),
      ...(isAsked ? ['When Windows asks about Node.js: allow.', ''] : []),
      ...rooms.slice(0, 9).map(({ phase, seconds, players, watchers }, i) => `[${i + 1}] ${phase === 'room' ? 'waiting' : clock(seconds)}  ${players.join(', ')}${watchers.length > 0 ? `  watching: ${watchers.join(', ')}` : ''}`),
      ...(rooms.length > 0 ? [''] : []),
      '[C] copy link   [P] play here   [Q] end',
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

  let isAsked = false
  async function end(code = 0): Promise<void> {
    process.exit(code)
  }
  async function press(key: string): Promise<void> {
    const wasAsked = isAsked
    isAsked = false
    say('')
    if (key === 'c') say(await copyText(linkAt(best())) ? 'Copied.' : 'Mark it with the mouse.')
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
