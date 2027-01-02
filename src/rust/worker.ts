// What a Helper of the page runs (helper.ts): one thread after the other of the engine in Rust.

import { filesFolder } from '../browser/disk.ts'
import { collectNow } from '../browser/garbage.ts'
import type { GameFile } from '../browser/page/folders.ts'
import { pageFunctions } from './functions.ts'
import type { ToHelper } from './program.ts'
import { serveThreads } from './thread.ts'

/** What each thread gets to make its functions: the player's folders. */
export type Share = GameFile[][]

const serve = serveThreads(message => self.postMessage(message), (share: Share, memory, say) => {
  const { page, ...rest } = pageFunctions(share.map(files => filesFolder(files)), memory, say), { expect } = page!
  return {
    ...rest,
    page: {
      ...page,
      // Nothing more is expected: the rules are read for this game. What a request has brought stays in Chromium until somebody looks for garbage (waits.ts), and a thread of Rust makes none, so nobody ever would.
      expect(folder, pieces, size) {
        expect!(folder!, pieces!, size!)
        if (size === 0 && folder === share.length - 1) collectNow()
      },
    },
  }
})
self.addEventListener('message', ({ data }: MessageEvent<ToHelper>) => serve(data))
