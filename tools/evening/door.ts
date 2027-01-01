// A door for the guests of an evening (tools/evening.ts): it leads each connection on to the program that holds the rooms, as a tunnel or a router does. A program of its own, in the network of this machine's guests.
// Where the rooms are on another machine both doors are files, and ssh leads from one to the other.

import { createSocket } from 'node:dgram'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Socket } from 'node:net'
import { createServer as createSafe } from 'node:tls'
import { fileURLToPath } from 'node:url'

export interface DoorOptions {
  /** Port or file at which the rooms are. */
  to: number | string
  /** The port for guests, who come by https when there is a certificate. Each has the third number of his address. */
  guests: number
  certificate?: { key: string; cert: string }
  /** Of this machine: two guests on two machines are no neighbours. */
  part: number
  /** The file for doors of other machines, and the one with what is told to whoever asks for TOLD/PART. Beside it a file says of each part that it has asked. */
  file?: string
  told?: string
}
export const TOLD = '/evening'

/** `change` gets what comes first, which has the first line of the request, and gives what goes on. Null: it has answered itself. */
function lead(from: Socket, to: DoorOptions['to'], change: (first: Buffer) => Buffer | null = first => first): void {
  from.on('error', () => from.destroy())
  from.once('data', came => {
    const first = change(came)
    if (!first) return
    from.pause()
    const on = typeof to === 'number' ? connect(to, '127.0.0.1') : connect(to)
    on.setNoDelay(true)
    on.on('error', () => from.destroy())
    on.write(first)
    from.pipe(on).pipe(from)
    from.on('close', () => on.destroy())
    on.on('close', () => from.end()) // What is still on its way over a slow line has to arrive.
  })
}
/** Who comes is said as a tunnel says it. */
function withVisitor(first: Buffer, address: string): Buffer {
  const end = first.indexOf('\r\n')
  return end < 0 ? first : Buffer.concat([first.subarray(0, end), Buffer.from(`\r\nx-forwarded-for: ${address}`), first.subarray(end)])
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { to, guests, certificate, part, file, told } = JSON.parse(process.argv[2]!) as DoorOptions
  const comes = (from: Socket): void => {
    from.setNoDelay(true)
    const [, , line = '0'] = (from.remoteAddress ?? '').replace('::ffff:', '').split('.')
    lead(from, to, certificate ? first => withVisitor(first, `100.64.${part}.${line}`) : undefined)
  }
  const safe = certificate && { key: readFileSync(certificate.key), cert: readFileSync(certificate.cert) }
  const server = safe ? createSafe({ ...safe, ALPNProtocols: ['http/1.1'] }, comes) : createServer(comes)
  server.on('error', console.error)
  if (file) {
    rmSync(file, { force: true })
    createServer(from => lead(from, to, first => {
      const [, asks] = new RegExp(`^GET ${TOLD}/(\\d+) `).exec(String(first)) ?? []
      if (!told || asks === undefined) return first
      writeFileSync(`${told}.${asks}`, '') // That part is there.
      const text = existsSync(told) ? readFileSync(told, 'utf8') : '{}'
      from.end(`HTTP/1.1 200 OK\r\ncontent-length: ${Buffer.byteLength(text)}\r\nconnection: close\r\n\r\n${text}`)
      return null
    })).listen(file)
  }
  // Whoever measures a line gets each packet back.
  const echo = createSocket('udp4', (bytes, { address, port }) => echo.send(bytes, port, address))
  echo.bind(guests)
  server.listen(guests, '0.0.0.0', () => console.log('open'))
}
