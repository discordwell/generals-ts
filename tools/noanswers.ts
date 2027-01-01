// Playwright's debugger has Chromium keep a copy of each answer that a page or a worker gets from the net, in the process of the page. The games' files come that way in our tools: after a map they were 270 MB, which no player has.

import type { Page } from 'playwright'

type Send = (method: string, params?: object) => Promise<unknown>
/** Where Playwright 1.66 has it. Its own functions have no way to say so. */
interface Inside { _connection: { toImpl(page: Page): { delegate?: { _mainFrameSession?: { _client?: { send: Send } } } } } }

const seen = new WeakSet<object>()

/** Before the page gets anything. Then nobody can read the body of an answer, and none of our tools does. */
export async function keepNoAnswers(page: Page): Promise<void> {
  const session = (page as unknown as Inside)._connection.toImpl(page).delegate?._mainFrameSession?._client
  if (typeof session?.send !== 'function') throw new Error('Playwright is another one than tools/noanswers.ts knows: look where its session with Chromium is now.')
  const all = Object.getPrototypeOf(session) as { send: Send }, { send } = all
  if (!seen.has(all)) {
    seen.add(all)
    // Each worker gets a session of its own later.
    all.send = function (method, params) { return send.call(this, method, method === 'Network.enable' ? { ...params, maxTotalBufferSize: 0, maxResourceBufferSize: 0 } : params) }
  }
  await session.send('Network.enable')
}
