// What a Helper of a page runs (helper.ts): one thread after the other of a program in Rust.

import type { ToHelper } from './program.ts'
import { serveThreads } from './thread.ts'

const serve = serveThreads(message => self.postMessage(message))
self.addEventListener('message', ({ data }: MessageEvent<ToHelper>) => void serve(data))
