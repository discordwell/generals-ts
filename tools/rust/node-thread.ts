import { parentPort } from 'node:worker_threads'
import { serveThreads } from '../../src/rust/thread.ts'

parentPort!.on('message', serveThreads(message => parentPort!.postMessage(message)))
