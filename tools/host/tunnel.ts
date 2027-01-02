// A way in by way of Cloudflare: its program cloudflared makes a connection outwards, and Cloudflare gives it an https address for as long as it runs. No account, and no router or firewall is in the way.

import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { Resolver, resolve4, resolveNs } from 'node:dns/promises'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { find } from './machine.ts'

/** The first word behind the program's name when it is to guard a tunnel. */
export const GUARD = 'guard'

export interface Tunnel {
  address: string
  close(): void
}

/** Cloudflare's own releases. The sums are those that GitHub says of these files. */
const VERSION = '2026.12.2'
const FILES: { readonly [system: string]: { name: string; size: number; sum: string } } = {
  'win32 x64': { name: 'windows-amd64.exe', size: 56, sum: '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264' },
  'darwin x64': { name: 'darwin-amd64.tgz', size: 22, sum: 'f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97' },
  'darwin arm64': { name: 'darwin-arm64.tgz', size: 20, sum: '9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3' },
  'linux x64': { name: 'linux-amd64', size: 41, sum: '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2' },
  'linux arm64': { name: 'linux-arm64', size: 38, sum: '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947' },
}
/** Windows on ARM runs programs for x64. */
const file = FILES[`${process.platform} ${process.platform === 'win32' ? 'x64' : process.arch}`]
/** Milliseconds until there is an address. */
const PATIENCE = 40_000
/** And from then until the world knows its name. */
const UNKNOWN = 20_000

const placeIn = (folder: string): string => join(folder, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')
/** Megabytes that have to be fetched first. Null: there is no such program for this machine. */
export const missing = (folder: string): number | null => (existsSync(placeIn(folder)) || find('cloudflared') ? 0 : file?.size ?? null)

/** `say` hears the part that is there. */
async function fetchProgram(folder: string, say: (part: number) => void): Promise<string> {
  const { name, sum } = file!
  const answer = await fetch(`https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/cloudflared-${name}`).catch(() => null)
  if (!answer?.ok) throw new Error(`cloudflared cannot be fetched from github.com${answer ? ` (${answer.status})` : ''}. Is this computer on the internet?`)
  const pieces: Uint8Array[] = []
  let have = 0
  for await (const piece of answer.body!) {
    pieces.push(piece)
    have += piece.length
    say(have / Number(answer.headers.get('content-length')))
  }
  const bytes = Buffer.concat(pieces)
  if (createHash('sha256').update(bytes).digest('hex') !== sum) throw new Error('cloudflared is not the file that it should be.')
  mkdirSync(folder, { recursive: true })
  const place = placeIn(folder)
  if (name.endsWith('.tgz')) {
    writeFileSync(`${place}.tgz`, bytes)
    const { status } = spawnSync('tar', ['-xzf', `${place}.tgz`, '-C', folder, 'cloudflared'])
    if (status !== 0) throw new Error('cloudflared cannot be unpacked.')
  } else {
    writeFileSync(`${place}.new`, bytes)
    renameSync(`${place}.new`, place)
  }
  chmodSync(place, 0o755)
  return place
}

/** In the folder of the rooms: what the guard says of its tunnel, which it writes again every second, and a file that the host's program touches as long as it runs. Without that one the tunnel ends. */
const SAID = 'tunnel.json'
const HELD = 'held'
interface Said { port: number; address: string; why: string }
const SECOND = 1000
/** So many seconds the tunnel stands without the host's program. When that has broken off in the middle of a game and starts again, the others come back by the same address. */
const ALONE = 600
/** So many seconds after its last word a guard is there no more. */
const SILENT = 10

/** The last thing that went wrong in cloudflared's own words. That its settings are empty, as we leave them, it calls an error at every start. */
export const whyNot = (said: string): string =>
  [...said.matchAll(/(?:\bERR |^(?=failed ))(.*)$/gm)].map(([, text]) => text!).filter(text => !/^Configuration file .* was empty/.test(text)).at(-1) ?? 'Cloudflare gives no connection. Does a firewall stop cloudflared?'

const seconds = (path: string): number => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0
const read = (place: string): Said | null => {
  try {
    return JSON.parse(readFileSync(join(place, SAID), 'utf8')) as Said
  } catch {
    return null // It is not there, or half written.
  }
}

/** Asks those who hold Cloudflare's names, since they remember nothing. Null when they do not answer, as in a network that lets nobody ask them. */
async function isNamed(name: string): Promise<boolean | null> {
  try {
    const holders = new Resolver({ timeout: SECOND, tries: 1 })
    holders.setServers((await Promise.all((await resolveNs(name.replace(/^[^.]+\./, ''))).map(server => resolve4(server)))).flat())
    return await holders.resolve4(name).then(() => true, ({ code }: NodeJS.ErrnoException) => (code === 'ENOTFOUND' || code === 'ENODATA' ? false : null))
  } catch {
    return null
  }
}
/**
 * A new name is known some seconds after the tunnel stands. Whoever asks his own provider for it before that is told for a minute that it is not there, and so is everybody who asks the same one after him.
 * So nobody gets the link before. `ask` says whether it is known, or null when nobody answers.
 */
export async function untilKnown(ask: () => Promise<boolean | null>, patience = UNKNOWN): Promise<void> {
  for (const end = Date.now() + patience; Date.now() < end && !(await ask());) await new Promise(resolve => setTimeout(resolve, patience / 40))
}

/** A process of its own: it makes the tunnel and ends it. No number of a process is written down, which might be another one's by now. */
export function guardTunnel(place: string, program: string, port: number): void {
  // The settings of somebody who has a tunnel of his own are not for this one.
  const settings = join(place, 'cloudflared.yml')
  writeFileSync(settings, '')
  const child = spawn(program, ['tunnel', '--no-autoupdate', '--config', settings, '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
  process.on('exit', () => child.kill())
  const say = (address: string, why: string): void => writeFileSync(join(place, SAID), JSON.stringify({ port, address, why } satisfies Said))
  let said = ''
  let found: string | undefined
  let address = ''
  const end = (): void => {
    rmSync(join(place, SAID), { force: true })
    process.exit()
  }
  const fail = (error?: Error): void => {
    if (address) return end()
    say('', error?.message ?? whyNot(said))
    process.exit()
  }
  child.once('error', fail).once('exit', () => fail())
  setTimeout(() => found || child.kill(), PATIENCE)
  child.stderr!.setEncoding('utf8').on('data', (piece: string) => {
    if (found) return
    said += piece
    const [link] = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(said) ?? []
    // The name leads nowhere before the connection stands.
    if (!link || !said.includes('Registered tunnel connection')) return
    found = link
    void untilKnown(() => isNamed(new URL(link).hostname)).then(() => say(address = link, ''))
  })
  // By its own clock: when the machine has slept the host's program has too.
  let touched = 0, alone = 0
  setInterval(() => {
    const now = seconds(join(place, HELD))
    alone = now === touched ? alone + 1 : 0
    touched = now
    if (now === 0 || alone > ALONE) return end()
    const when = new Date()
    if (address) utimesSync(join(place, SAID), when, when)
  }, SECOND)
}

function hold(place: string, address: string, ended: () => void): Tunnel {
  const held = join(place, HELD)
  // As the guard does it: when the machine has slept both have.
  let heard = 0, silent = 0
  const timer = setInterval(() => {
    const now = seconds(join(place, SAID))
    silent = now === heard ? silent + 1 : 0
    heard = now
    if (now === 0 || silent > SILENT) {
      clearInterval(timer)
      rmSync(held, { force: true }) // It may only have stood still, and nobody asks for it any more.
      return ended()
    }
    writeFileSync(held, '')
  }, SECOND)
  return {
    address,
    close() {
      clearInterval(timer)
      rmSync(held, { force: true })
    },
  }
}
/** The one that has stood since the last time, if there is one. */
export function takeTunnel(place: string, port: number, ended: () => void): Tunnel | null {
  const said = read(place)
  return said?.address && said.port === port && Date.now() - seconds(join(place, SAID)) < SILENT * SECOND ? hold(place, said.address, ended) : null
}
/** What is left of it has to go. */
export const leaveTunnel = (place: string): void => rmSync(join(place, HELD), { force: true })

/** `ended`: the tunnel has gone by itself, and its address with it. `script` is this program. */
export async function openTunnel(script: string, port: number, folder: string, place: string, say: (part: number) => void, ended: () => void): Promise<Tunnel> {
  const program = existsSync(placeIn(folder)) ? placeIn(folder) : find('cloudflared') ?? await fetchProgram(folder, say)
  mkdirSync(place, { recursive: true })
  rmSync(join(place, SAID), { force: true })
  writeFileSync(join(place, HELD), '')
  spawn(process.execPath, [script, GUARD, place, program, String(port)], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
  for (const end = Date.now() + PATIENCE + UNKNOWN + 5 * SECOND; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 200))) {
    const said = read(place)
    if (said?.address) return hold(place, said.address, ended)
    if (said) throw new Error(said.why)
  }
  throw new Error('cloudflared does not start.')
}
