// A way in by way of Cloudflare: its program cloudflared makes a connection outwards, and Cloudflare gives it an https address for as long as it runs. No account, and no router or firewall is in the way.

import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { find } from './machine.ts'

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

const placeIn = (folder: string): string => join(folder, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')
/** Megabytes that have to be fetched first. Null: there is no such program for this machine. */
export const missing = (folder: string): number | null => (existsSync(placeIn(folder)) || find('cloudflared') ? 0 : file?.size ?? null)

/** `say` hears the part that is there. */
async function fetchProgram(folder: string, say: (part: number) => void): Promise<string> {
  const { name, sum } = file!
  const answer = await fetch(`https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/cloudflared-${name}`)
  if (!answer.ok) throw new Error(`github.com: ${answer.status}`)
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

/** `ended`: the tunnel has gone by itself, and its address with it. */
export async function openTunnel(port: number, folder: string, say: (part: number) => void, ended: () => void): Promise<Tunnel> {
  const program = existsSync(placeIn(folder)) ? placeIn(folder) : find('cloudflared') ?? await fetchProgram(folder, say)
  // The settings of somebody who has a tunnel of his own are not for this one.
  const settings = join(folder, 'cloudflared.yml')
  writeFileSync(settings, '')
  const child: ChildProcess = spawn(program, ['tunnel', '--no-autoupdate', '--config', settings, '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
  process.on('exit', () => child.kill())
  return new Promise((resolve, reject) => {
    let said = ''
    let address = ''
    let isClosed = false
    const timer = setTimeout(() => child.kill(), PATIENCE)
    child.once('error', reject)
    child.once('exit', () => {
      clearTimeout(timer)
      if (isClosed) return
      if (address) ended()
      else reject(new Error(/^.*\bERR\b (.*)$/m.exec(said)?.[1] ?? 'cloudflared gives no address.'))
    })
    child.stderr!.setEncoding('utf8').on('data', (piece: string) => {
      if (address) return
      said += piece
      const [found] = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(said) ?? []
      // The name leads nowhere before the connection stands, and whoever asks too early is told so for minutes.
      if (!found || !said.includes('Registered tunnel connection')) return
      clearTimeout(timer)
      address = found
      resolve({
        address,
        close() {
          isClosed = true
          child.kill()
        },
      })
    })
  })
}
