// What a Helper of the page runs (helper.ts): one thread after the other of the engine in Rust.

import { engineFunctions } from './functions.ts'
import type { ToHelper } from './program.ts'
import { serveThreads } from './thread.ts'

const serve = serveThreads(message => self.postMessage(message), engineFunctions)
self.addEventListener('message', ({ data }: MessageEvent<ToHelper>) => void serve(data))
