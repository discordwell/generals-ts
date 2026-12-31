// The program of somebody who hosts games for others: the page, the rooms, and a window that shows the link. tools/host.ts builds it, and start files for each system start it.
//
//   node host.mjs [--port 8080] [--address https://...] [--no-page]
//
// --address: where others find this machine already, by a tunnel or a web server. --no-page: does not open the page in a browser

import { isMainThread, workerData } from 'node:worker_threads'
import { serve } from './server.ts'
import { showWindow } from './window.ts'

if (isMainThread) await showWindow(new URL(import.meta.url))
else serve(import.meta.dirname, workerData as number)
