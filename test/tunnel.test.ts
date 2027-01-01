import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { type AddressInfo, connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createServer as createTlsServer } from 'node:tls'
import { fileURLToPath } from 'node:url'

test('a machine finds the other one behind an address with TLS: the request names that address, and everything else goes both ways as it is', { timeout: 20_000 }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tunnel-')), [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' })
  // Behind the address, where the program of the other machine listens
  const far = createTlsServer({ key: readFileSync(key), cert: readFileSync(cert) }, line => {
    let all = Buffer.alloc(0)
    line.on('error', () => {}).on('data', (piece: Buffer) => {
      all = Buffer.concat([all, piece])
      const end = all.indexOf('\r\n\r\n')
      if (end >= 0 && all.length >= end + 4 + 256) line.end(all)
    })
  })
  const free = createServer().listen(0, '127.0.0.1')
  far.listen(0, '127.0.0.1')
  await Promise.all([once(free, 'listening'), once(far, 'listening')])
  const near = (free.address() as AddressInfo).port, { port } = far.address() as AddressInfo
  free.close()
  const tunnel = spawn(process.execPath, [fileURLToPath(new URL('../tools/machine/tunnel.mjs', import.meta.url)), String(near), `https://localhost:${port}`], { env: { ...process.env, NODE_EXTRA_CA_CERTS: cert }, stdio: 'inherit' })
  try {
    const bytes = Buffer.from(Array.from({ length: 256 }, (_, i) => i)), heard: Buffer[] = []
    for (;;) {
      const line = connect(near, '127.0.0.1')
      const isThere = await Promise.race([once(line, 'connect').then(() => true), once(line, 'error').then(() => false)]).catch(() => false)
      if (!isThere) {
        await new Promise(done => setTimeout(done, 50))
        continue
      }
      line.on('data', (piece: Buffer) => heard.push(piece))
      line.write(Buffer.concat([Buffer.from(`GET /spare HTTP/1.1\r\nHost: 127.0.0.1:${near}\r\nUpgrade: websocket\r\n\r\n`), bytes]))
      await once(line, 'close')
      break
    }
    const all = Buffer.concat(heard), end = all.indexOf('\r\n\r\n') + 4
    assert.equal(all.subarray(0, end).toString(), 'GET /spare HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\n\r\n')
    assert.deepEqual(all.subarray(end), bytes)
  } finally {
    tunnel.kill()
    far.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
