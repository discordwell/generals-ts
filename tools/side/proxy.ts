// What stands for HTTPS before a port of the lab (lab.ts), as somebody else's web server would: it says who comes, and it keeps its connections to the port and asks over them again, whoever asks next.
//
//   node tools/side/proxy.ts PORT KEY CERTIFICATE

import { readFileSync } from 'node:fs'
import { Agent, request } from 'node:http'
import { createServer } from 'node:https'
import { connect } from 'node:net'

const [port, key, certificate] = process.argv.slice(2) as [string, string, string]
const to = { host: '127.0.0.1', port: Number(port) }, agent = new Agent({ keepAlive: true })
/** As it was when he came: a line that is gone has none. */
const addresses = new WeakMap<object, string>(), address = (line: object): string => addresses.get(line) ?? ''

const server = createServer({ key: readFileSync(key), cert: readFileSync(certificate) }, (from, back) => {
  const { connection: _, ...headers } = from.headers
  const asked = request({ ...to, agent, method: from.method, path: from.url, headers: { ...headers, 'x-forwarded-for': address(from.socket) } }, answer => {
    const { connection: _, 'keep-alive': __, ...headers } = answer.headers
    back.writeHead(answer.statusCode ?? 502, headers)
    answer.pipe(back)
  })
  asked.on('error', () => back.headersSent ? back.destroy() : back.writeHead(502).end())
  from.pipe(asked)
})
server.on('secureConnection', line => addresses.set(line, line.remoteAddress!.replace('::ffff:', '')))
server.on('upgrade', (from, guest, first) => {
  const on = connect(to, () => {
    on.setNoDelay(true)
    on.write(`GET ${from.url} HTTP/1.1\r\n${from.rawHeaders.map((text, i) => `${text}${i % 2 === 0 ? ': ' : '\r\n'}`).join('')}x-forwarded-for: ${address(from.socket)}\r\n\r\n`)
    on.write(first)
    guest.pipe(on).pipe(guest)
  })
  for (const [one, other] of [[on, guest], [guest, on]] as const) one.on('error', () => other.destroy()).on('close', () => other.destroy())
})
server.listen(443)
