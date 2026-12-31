// Asks the router of the house to let others in: by UPnP (Internet Gateway Device), which most have, and else by NAT-PMP (RFC 6886). Both know the address from outside too.

import { execFile } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { BlockList, isIPv4 } from 'node:net'
import { text } from 'node:stream/consumers'
import { promisify } from 'node:util'

/** An open port. */
export interface Door {
  address: string
  port: number
  close(): Promise<void>
}
/** `none`: no router answers. `refused`: it does not do that for programs. `shared`: the router itself has no address of its own from outside, so nobody finds it. */
export type NoDoor = 'none' | 'refused' | 'shared'

/** Seconds until the port closes by itself, when this program has ended without a word. It is asked for again in time. */
const LEASE = 3600
/** Milliseconds. */
const ANSWER = 3000
/** Ports that are tried, when another machine has the first one. */
const PORTS = 10

const inner = new BlockList()
for (const range of ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16', '127.0.0.0/8']) {
  const [address, bits] = range.split('/') as [string, string]
  inner.addSubnet(address, Number(bits))
}
/** Those that a provider gives to many customers at once (RFC 6598, 7335), and none at all. */
const shared = new BlockList()
shared.addSubnet([100, 64, 0, 0].join('.'), 10)
shared.addSubnet([192, 0, 0, 0].join('.'), 24)
shared.addSubnet('0.0.0.0', 8)
export const isOutside = (address: string): boolean => isIPv4(address) && !inner.check(address) && !shared.check(address)

/** How to ask for one port, whichever way. */
interface Router {
  outside(): Promise<string>
  /** Says which port it is, or null when another machine has it. */
  open(outer: number, port: number): Promise<number | null>
  close(outer: number, port: number): Promise<void>
}

export async function openDoor(port: number, places: readonly string[]): Promise<Door | NoDoor> {
  let why: NoDoor = 'none'
  for (const find of [findIGD, findPMP]) {
    const router = await find(places).catch(() => null)
    if (!router) continue
    try {
      const address = await router.outside()
      if (!isOutside(address)) {
        why = 'shared'
        continue
      }
      for (let outer = port; outer < port + PORTS; ++outer) {
        const open = await router.open(outer, port)
        if (open === null) continue
        const again = setInterval(() => void router.open(open, port).catch(() => {}), LEASE / 2 * 1000)
        return {
          address, port: open,
          async close() {
            clearInterval(again)
            await router.close(open, port).catch(() => {})
          },
        }
      }
    } catch {
      if (why === 'none') why = 'refused'
    }
  }
  return why
}

// UPnP

/** All that speak UPnP hear what is sent to it. */
const GROUP = [239, 255, 255, 250].join('.')
const SERVICE = /WAN(IP|PPP)Connection:\d/
/** The errors of the router that mean something here. */
const TAKEN = [718, 729]
const ONLY_FOR_EVER = 725

class Refusal extends Error {
  readonly code: number
  constructor(code: number) {
    super(`The router says ${code}.`)
    this.code = code
  }
}

interface Answer { status: number; body: string; from: string }
/** By node:http, since some routers want the names of the heads as they were always written. */
const ask = (address: string, soap?: { action: string; body: string }): Promise<Answer> => new Promise((resolve, reject) => {
  const headers = soap && { 'Content-Type': 'text/xml; charset="utf-8"', 'Content-Length': Buffer.byteLength(soap.body), SOAPAction: soap.action }
  const asked = request(address, { method: soap ? 'POST' : 'GET', headers, agent: false, signal: AbortSignal.timeout(ANSWER * 2) }, response => {
    const from = response.socket.localAddress!.replace(/^::ffff:/, '')
    text(response).then(body => resolve({ status: response.statusCode!, body, from }), reject)
  })
  asked.once('error', reject).end(soap?.body)
})

/** Calls into all networks of this machine for a router, and gives the addresses of their descriptions. */
async function search(places: readonly string[]): Promise<Set<string>> {
  const found = new Set<string>()
  const sockets = places.map(place => {
    const socket = createSocket('udp4').on('error', () => {})
    socket.on('message', (message, { address }) => {
      const [, location] = /^location:\s*(http:\S+)/im.exec(message.toString()) ?? []
      // A description that lies elsewhere is not the router's.
      if (location && URL.canParse(location) && new URL(location).hostname === address) found.add(location)
    })
    socket.bind(0, place, () => {
      for (const kind of ['device:InternetGatewayDevice:1', 'device:InternetGatewayDevice:2', 'service:WANIPConnection:1', 'service:WANPPPConnection:1']) {
        socket.send(`M-SEARCH * HTTP/1.1\r\nHOST: ${GROUP}:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: urn:schemas-upnp-org:${kind}\r\n\r\n`, 1900, GROUP, () => {})
      }
    })
    return socket
  })
  for (let waited = 0; waited < ANSWER && (found.size === 0 || waited < ANSWER / 2); waited += 100) await new Promise(resolve => setTimeout(resolve, 100))
  for (const socket of sockets) socket.close()
  return found
}

const tag = (xml: string, name: string): string => new RegExp(`<(?:\\w+:)?${name}[^>]*>\\s*([^<]*?)\\s*</`).exec(xml)?.[1] ?? ''

async function findIGD(places: readonly string[]): Promise<Router | null> {
  for (const location of await search(places)) {
    const { body: description } = await ask(location).catch(() => ({ body: '' }))
    for (const [, service] of description.matchAll(/<service>([^]*?)<\/service>/g)) {
      const type = tag(service!, 'serviceType')
      if (!SERVICE.test(type)) continue
      const control = new URL(tag(service!, 'controlURL').replaceAll('&amp;', '&'), tag(description, 'URLBase') || location).href
      const call = async (action: string, values: { [name: string]: string | number } = {}): Promise<Answer> => {
        const inside = Object.entries(values).map(([name, value]) => `<${name}>${value}</${name}>`).join('')
        const body = `<?xml version="1.0"?>\r\n<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${type}">${inside}</u:${action}></s:Body></s:Envelope>\r\n`
        const answer = await ask(control, { action: `"${type}#${action}"`, body })
        if (answer.status !== 200) throw new Refusal(Number(tag(answer.body, 'errorCode')) || answer.status)
        return answer
      }
      // A router has a service for each of its lines, and mostly one of them is at work.
      const first = await call('GetExternalIPAddress').catch(() => null)
      if (!first || !isIPv4(tag(first.body, 'NewExternalIPAddress'))) continue
      const key = (outer: number): { [name: string]: string | number } => ({ NewRemoteHost: '', NewExternalPort: outer, NewProtocol: 'TCP' })
      const add = (outer: number, port: number, lease: number): Promise<Answer> => call('AddPortMapping', {
        ...key(outer), NewInternalPort: port, NewInternalClient: first.from, NewEnabled: 1, NewPortMappingDescription: 'generals-ts', NewLeaseDuration: lease,
      })
      return {
        outside: async () => tag(first.body, 'NewExternalIPAddress'),
        async open(outer, port) {
          try {
            await add(outer, port, LEASE).catch((error: unknown) => {
              if (error instanceof Refusal && error.code === ONLY_FOR_EVER) return add(outer, port, 0)
              throw error
            })
            return outer
          } catch (error) {
            if (error instanceof Refusal && TAKEN.includes(error.code)) return null
            throw error
          }
        },
        close: async outer => void await call('DeletePortMapping', key(outer)),
      }
    }
  }
  return null
}

// NAT-PMP

/** The router of this machine, as the system knows it. */
async function gateway(): Promise<string> {
  if (process.platform === 'linux') {
    const line = readFileSync('/proc/net/route', 'utf8').split('\n').map(line => line.split('\t')).find(([, to, , flags]) => to === '00000000' && Number(`0x${flags}`) & 2)
    return line ? [...Buffer.from(line[2]!, 'hex')].reverse().join('.') : ''
  }
  const [program, ...words] = process.platform === 'win32' ? ['route', 'print', '-4', '0.0.0.0'] : ['route', '-n', 'get', 'default']
  const { stdout } = await promisify(execFile)(program!, words, { windowsHide: true })
  return (/^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+([\d.]+)/m.exec(stdout) ?? /gateway: ([\d.]+)/.exec(stdout))?.[1] ?? ''
}

const PMP = 5351
const TCP = 2

async function findPMP(): Promise<Router | null> {
  const router = await gateway()
  if (!isIPv4(router)) return null
  const call = (question: Buffer): Promise<Buffer> => new Promise((resolve, reject) => {
    const socket = createSocket('udp4')
    const send = (): void => socket.send(question)
    const again = setInterval(send, ANSWER / 4)
    const end = (then: () => void): void => {
      clearInterval(again)
      clearTimeout(timer)
      socket.close()
      then()
    }
    const timer = setTimeout(() => end(() => reject(new Error('no answer'))), ANSWER)
    socket.once('error', error => end(() => reject(error)))
    socket.once('message', answer => end(() => answer.length < 12 || answer.readUInt16BE(2) !== 0 ? reject(new Refusal(answer.length < 4 ? 0 : answer.readUInt16BE(2))) : resolve(answer)))
    socket.connect(PMP, router, send)
  })
  const map = async (outer: number, port: number, lease: number): Promise<number> => {
    const question = Buffer.alloc(12)
    question[1] = TCP
    question.writeUInt16BE(port, 4)
    question.writeUInt16BE(outer, 6)
    question.writeUInt32BE(lease, 8)
    return (await call(question)).readUInt16BE(10)
  }
  const first = await call(Buffer.from([0, 0]))
  return {
    outside: async () => first.subarray(8, 12).join('.'),
    // It gives another port when this one is taken.
    open: (outer, port) => map(outer, port, LEASE),
    close: async (_, port) => void await map(0, port, 0),
  }
}
