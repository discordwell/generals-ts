// How a page asks another server for a file without saying who asks: the enlarged pictures (page/art.ts) and packs (page/packs.ts).

import { type Line, LineError } from './artset.ts'

/**
 * It asks from a worker that has no address, so whoever hands the pictures out does not hear from which page they are asked for: that would be the address of a player's friend, in whose house the page comes from. It says no
 * language either, sends no cookie and keeps none.
 */
const hidden = (still: number): string => `const running = new Map()
onmessage = async ({ data: { id, address, priority, cache, most, ends } }) => {
  if (ends) return running.get(id)?.abort()
  const stop = new AbortController()
  running.set(id, stop)
  let timer
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), ${still}) }
  try {
    wait()
    const answer = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'accept-language': '*' }, priority, cache, signal: stop.signal })
    if (!answer.ok) return postMessage({ id, status: answer.status, rest: answer.status === 429 || answer.status === 503 ? Number(answer.headers.get('retry-after')) || 0 : null })
    const parts = []
    let size = 0
    for (const reader = answer.body.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      size += value.length
      if (size > most) throw 0
      if (most < Infinity) postMessage({ id, have: size })
      wait()
    }
    const all = new Uint8Array(size) // Safari reads no Blob without an address.
    for (let i = 0, at = 0; i < parts.length; at += parts[i++].length) all.set(parts[i], at)
    postMessage({ id, bytes: all.buffer }, [all.buffer])
  } catch { stop.abort(); postMessage({ id, status: 0, rest: null }) } finally { clearTimeout(timer); running.delete(id) }
}`

type Answer = { id: number } & ({ bytes: ArrayBuffer; have?: undefined } | { bytes?: undefined; have?: undefined; status: number; rest: number | null })
/** Files at any of these addresses, which are asked one after the other when the one before does not answer. */
export function lineTo({ addresses, still = 15_000 }: { addresses: readonly string[]; still?: number | undefined }): Line {
  const worker = new Worker(`data:text/javascript,${encodeURIComponent(hidden(still))}`)
  const waiting = new Map<number, (answer: Answer) => void>(), watching = new Map<number, (have: number) => void>()
  let last = 0
  worker.addEventListener('message', ({ data }: MessageEvent<Answer | { id: number; have: number }>) => {
    if (data.have !== undefined) return void watching.get(data.id)?.(data.have)
    watching.delete(data.id)
    waiting.get(data.id)?.(data)
    waiting.delete(data.id)
  })
  // No browser that is known, but nobody shall wait for ever.
  worker.addEventListener('error', () => {
    for (const [id, tell] of waiting) tell({ id, status: 0, rest: null })
    waiting.clear()
  })
  /** The address that has answered last. */
  let first = 0
  const ask = (address: string, { isUrgent, isNew, most = Infinity, onBytes, stop }: Parameters<Line>[1]): Promise<Answer> => new Promise(resolve => {
    const id = ++last
    waiting.set(id, resolve)
    stop?.addEventListener('abort', () => worker.postMessage({ id, ends: true }), { once: true })
    if (onBytes) watching.set(last, onBytes)
    worker.postMessage({ id: last, address, priority: isUrgent ? 'auto' : 'low', cache: isNew ? 'reload' : 'default', most })
  })
  return async (path, how) => {
    let answer: Answer | null = null
    for (let i = 0; i < addresses.length; i++) {
      const number = (first + i) % addresses.length
      answer = await ask(addresses[number]! + path, how)
      if (how.stop?.aborted) break
      if (answer.bytes) {
        first = number
        return answer.bytes
      }
    }
    throw answer && !answer.bytes ? new LineError(answer.status, answer.rest) : new LineError(0)
  }
}
