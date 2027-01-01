// A Helper in Node for the program that plays matches (node-host.ts): what it says goes to the thread that leads its lines.

import { parentPort } from 'node:worker_threads'
import { pageFunctions } from '../../src/rust/functions.ts'
import { serveThreads } from '../../src/rust/thread.ts'
import { type Shared, sharedFolders, tell } from './node-host.ts'

parentPort?.on('message', serveThreads(message => {
  if (message.kind === 'print') tell(message.line, message.isError)
  else parentPort!.postMessage(message)
}, (share: Shared, memory, say) => pageFunctions(sharedFolders(share), memory, say)))
