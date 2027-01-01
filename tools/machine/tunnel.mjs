// A port of this machine that leads to another one behind an address with TLS: node tunnel.mjs PORT https://ADDRESS. The program that plays matches (rust/host) speaks plain HTTP, and only knows addresses on this machine.

import { createServer } from 'node:net'
import { connect } from 'node:tls'

const [port, address] = process.argv.slice(2)
const { hostname, port: far } = new URL(address)

createServer(near => {
  const line = connect({ host: hostname, port: Number(far) || 443, servername: hostname, timeout: 2000 })
  const end = () => {
    line.destroy()
    near.destroy()
  }
  for (const side of [line, near]) side.on('error', end).on('close', end)
  line.once('timeout', end)
  line.once('secureConnect', () => {
    line.setTimeout(0)
    line.setNoDelay(true)
    near.setNoDelay(true)
    // The request names the address that was asked for, and there it is another one.
    near.once('data', head => {
      const text = head.toString('latin1').replace(/^host:.*$/im, `Host: ${hostname}`)
      line.write(Buffer.from(text, 'latin1'))
      near.pipe(line)
    })
    line.pipe(near)
  })
}).listen(Number(port), '127.0.0.1')
