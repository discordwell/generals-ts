import type { ToHelper } from '../../src/rust/program.ts'
import { serveThreads } from '../../src/rust/thread.ts'

const serve = serveThreads(message => self.postMessage(message))
self.addEventListener('message', ({ data }: MessageEvent<ToHelper>) => void serve(data))
