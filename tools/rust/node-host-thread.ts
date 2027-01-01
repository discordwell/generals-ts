// A Helper in Node for the program that plays matches (node-host.ts): what it says goes to the thread that leads its lines.

import { writeSync } from 'node:fs'
import { parentPort } from 'node:worker_threads'
import { nodeFolder } from '../../judge/disk.ts'
import { pageFunctions } from '../../src/rust/functions.ts'
import { serveThreads } from '../../src/rust/thread.ts'

parentPort?.on('message', serveThreads(message => {
  if (message.kind === 'print') writeSync(message.isError ? 2 : 1, `${message.line}\n`)
  else parentPort!.postMessage(message)
}, (folders: string[], memory, say) => pageFunctions(folders.map(nodeFolder), memory, say)))
