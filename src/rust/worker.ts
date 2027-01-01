// What a Helper of the page runs (helper.ts): one thread after the other of the engine in Rust.

import { filesFolder } from '../browser/disk.ts'
import type { GameFile } from '../browser/page/folders.ts'
import { pageFunctions } from './functions.ts'
import type { ToHelper } from './program.ts'
import { serveThreads } from './thread.ts'

/** What each thread gets to make its functions: the player's folders. */
export type Share = GameFile[][]

const serve = serveThreads(message => self.postMessage(message), (share: Share, memory, say) => pageFunctions(share.map(files => filesFolder(files)), memory, say))
self.addEventListener('message', ({ data }: MessageEvent<ToHelper>) => serve(data))
