/**
 * Lists every file of a game folder with size and SHA-256, also those inside `.big` archives, one line each, sorted by path.
 *
 *   node tools/data.ts <folder> [--threads 4] > list.txt
 *
 * The list goes outside the repository. A file inside an archive is written as `archive.big:name`.
 */
import { createHash } from 'node:crypto'
import { readSync } from 'node:fs'
import { open, readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { readBigEntries } from '../src/formats/big.ts'

const CHUNK = 1 << 22

async function list(root: string, path: string): Promise<string[]> {
  const file = await open(path)
  try {
    const name = relative(root, path)
    const size = (await file.stat()).size
    const read = async (offset: number, length: number): Promise<Uint8Array> => {
      const bytes = new Uint8Array(length)
      const { bytesRead } = await file.read(bytes, 0, length, offset)
      if (bytesRead !== length) throw new Error(`${name}: ${length} bytes at ${offset} are not there`)
      return bytes
    }
    const sum = async (offset: number, length: number): Promise<string> => {
      const hash = createHash('sha256')
      for (let done = 0; done < length; done += CHUNK) hash.update(await read(offset + done, Math.min(CHUNK, length - done)))
      return hash.digest('hex')
    }
    const lines = [`${name}\t${size}\t${await sum(0, size)}`]
    if (/\.big$/i.test(name)) {
      const entries = readBigEntries((offset, length) => {
        const bytes = new Uint8Array(length)
        return bytes.subarray(0, readSync(file.fd, bytes, 0, length, offset))
      })
      if (!entries) throw new Error(`${name} is not a whole BIG archive`)
      for (const e of entries) lines.push(`${name}:${e.name}\t${e.size}\t${await sum(e.offset, e.size)}`)
    }
    return lines
  } finally {
    await file.close()
  }
}

if (isMainThread) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { threads: { type: 'string', default: '4' } } })
  const root = positionals[0]
  if (!root) throw new Error('usage: node tools/data.ts <folder> [--threads 4]')
  const paths = (await readdir(root, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => join(e.parentPath, e.name))
  const lines: string[] = []
  const failed: string[] = []
  await Promise.all(Array.from({ length: Number(values.threads) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { root } })
    const give = (): void => {
      const path = paths.pop()
      if (path) worker.postMessage(path)
      else void worker.terminate().then(() => done())
    }
    worker.on('error', fail)
    worker.on('message', (answer: { lines?: string[]; error?: string }) => {
      if (answer.error) failed.push(answer.error)
      else lines.push(...answer.lines!)
      give()
    })
    give()
  })))
  process.stdout.write(`${lines.sort().join('\n')}\n`)
  for (const f of failed) console.error(`FAILED ${f}`)
  console.error(`${lines.length} files listed, ${failed.length} failed`)
  process.exitCode = failed.length ? 1 : 0
} else {
  const { root } = workerData as { root: string }
  parentPort!.on('message', (path: string) => {
    list(root, path).then(lines => parentPort!.postMessage({ lines }), (e: Error) => parentPort!.postMessage({ error: `${relative(root, path)}: ${e.message}` }))
  })
}
