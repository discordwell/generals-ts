// A Helper in Node. It prints by itself: the thread that began the program hears nothing until its main has ended.

import { writeSync } from 'node:fs'
import { parentPort } from 'node:worker_threads'
import { nodeFolder } from '../../judge/disk.ts'
import { type Letter, pageFunctions } from '../../src/rust/functions.ts'
import { serveThreads } from '../../src/rust/thread.ts'

/** Rules that go by themselves say with it that there is news, and whoever has begun them fetches it (src/rust/logic.ts, `hears`). */
const TOLD = 'told'
/** As the program says it natively. */
export const sayInNode = ([kind, data]: Letter): void => void writeSync(1, `${kind}: ${new TextDecoder().decode(data)}\n`)

parentPort?.on('message', serveThreads(message => {
  if (message.kind === 'print') writeSync(message.isError ? 2 : 1, `${message.line}\n`)
  else parentPort!.postMessage(message)
}, (folders: string[], memory, say) => pageFunctions(folders.map(nodeFolder), memory, letter => (letter[0] === TOLD ? say(letter) : sayInNode(letter)))))
