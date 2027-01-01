// What stands for HTTPS before a port of the lab (lab.ts), as somebody else's web server would: it says who comes, and it keeps its connections to the port and asks over them again, whoever asks next.
//
//   node tools/side/proxy.ts PORT KEY CERTIFICATE
//   node tools/side/proxy.ts https://ADDRESS KEY CERTIFICATE    the server of a name that only leads to another one (docs/relay.md)

import { readFileSync } from 'node:fs'
import { Agent, request } from 'node:http'
import { Agent as SafeAgent, createServer, request as requestSafely } from 'node:https'
import { connect } from 'node:net'
import { connect as connectSafely } from 'node:tls'

const [port, key, certificate] = process.argv.slice(2) as [string, string, string]
/** Another server gets its own name to hear. */
const far = port.startsWith('https://') ? new URL(port).hostname : '', to = far ? { host: far, servername: far, port: 443 } : { host: '127.0.0.1', port: Number(port) }
const agent = far ? new SafeAgent({ keepAlive: true }) : new Agent({ keepAlive: true }), ask = far ? requestSafely : request
/** As it was when he came: a line that is gone has none. */
const addresses = new WeakMap<object, string>(), address = (line: object): string => addresses.get(line) ?? ''
/** Whoever has come before, and who has come here. */
const forwarded = (before: string | string[] | undefined, line: object): string => [before, address(line)].flat().filter(Boolean).join(', ')

const server = createServer({ key: readFileSync(key), cert: readFileSync(certificate) }, (from, back) => {
  const { connection: _, ...headers } = from.headers
  const asked = ask({ ...to, agent, method: from.method, path: from.url, headers: { ...headers, ...(far && { host: far }), 'x-forwarded-for': forwarded(headers['x-forwarded-for'], from.socket) } }, answer => {
    const { connection: _, 'keep-alive': __, ...headers } = answer.headers
    back.writeHead(answer.statusCode ?? 502, headers)
    answer.pipe(back)
  })
  asked.on('error', () => back.headersSent ? back.destroy() : back.writeHead(502).end())
  from.pipe(asked)
})
server.on('secureConnection', line => addresses.set(line, line.remoteAddress!.replace('::ffff:', '')))
server.on('upgrade', (from, guest, first) => {
  const on = far ? connectSafely({ host: far, servername: far, port: 443 }, begin) : connect(Number(port), '127.0.0.1', begin)
  function begin(): void {
    on.setNoDelay(true)
    const kept = from.rawHeaders.flatMap((name, i) => i % 2 === 0 && !/^x-forwarded-for$/i.test(name) ? [`${name}: ${far && /^host$/i.test(name) ? far : from.rawHeaders[i + 1]}\r\n`] : [])
    on.write(`GET ${from.url} HTTP/1.1\r\n${kept.join('')}x-forwarded-for: ${forwarded(from.headers['x-forwarded-for'], from.socket)}\r\n\r\n`)
    on.write(first)
    guest.pipe(on).pipe(guest)
  }
  for (const [one, other] of [[on, guest], [guest, on]] as const) one.on('error', () => other.destroy()).on('close', () => other.destroy())
})
server.listen(443)
