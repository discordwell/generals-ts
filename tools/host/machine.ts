// What the program asks of the machine on which it runs.

import { spawn } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { existsSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { delimiter, join } from 'node:path'

/** Networks between this machine and machines that it only plays. */
const INNER = /^(docker|br-|veth|virbr|vmnet|vEthernet|VirtualBox|VMware)/i

/** The address with which it goes out. Nothing is sent. */
const outgoing = (): Promise<string> => new Promise(resolve => {
  const socket = createSocket('udp4')
  const end = (): void => {
    let address = ''
    try {
      ;({ address } = socket.address())
    } catch {} // Without a network.
    socket.close()
    resolve(address)
  }
  socket.once('error', end)
  // An address that is kept for examples.
  socket.connect(9, [192, 0, 2, 1].join('.'), end)
})

/** Where others in the same network find it, the likeliest first. Players who share a network of their own, such as a VPN, find it by that one. */
export async function ownAddresses(): Promise<{ address: string; name: string }[]> {
  const best = await outgoing()
  const all = Object.entries(networkInterfaces()).flatMap(([name, places = []]) => places.flatMap(({ address, family, internal }) => family === 'IPv4' && !internal ? [{ address, name }] : []))
  return all.filter(({ address, name }) => address === best || !(INNER.test(name) || address.startsWith('169.254.'))).sort((a, b) => Number(b.address === best) - Number(a.address === best))
}

/** The whole path of a program that is there, or null. */
export function find(program: string): string | null {
  const file = process.platform === 'win32' ? `${program}.exe` : program
  return (process.env.PATH ?? '').split(delimiter).map(folder => join(folder, file)).find(path => existsSync(path)) ?? null
}

/** So many milliseconds after its start a program that still runs has done what it was to do: xdg-open may stay for as long as the browser. */
const STAYS = 5000
/** Whether it ran. */
const run = (program: string, words: string[], input = ''): Promise<boolean> => new Promise(resolve => {
  const child = spawn(program, words, { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true })
  child.once('error', () => resolve(false)).once('exit', code => resolve(code === 0))
  child.stdin.on('error', () => {}).end(input)
})

/** In the browser of whoever sits here. False: there is none, or no program that knows it. */
export function openPage(address: string): Promise<boolean> {
  const opens = process.platform === 'win32' ? run('rundll32', ['url.dll,FileProtocolHandler', address]) : run(process.platform === 'darwin' ? 'open' : 'xdg-open', [address])
  return Promise.race([opens, new Promise<true>(resolve => setTimeout(resolve, STAYS, true).unref())])
}

export async function copyText(text: string): Promise<boolean> {
  if (process.platform === 'win32') return run('clip', [], text)
  if (process.platform === 'darwin') return run('pbcopy', [], text)
  return await run('wl-copy', [], text) || await run('xclip', ['-selection', 'clipboard'], text) || run('xsel', ['-ib'], text)
}
