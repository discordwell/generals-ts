// The page of whoever sits beside the host: one colour and one sentence, and a button when there is something to do. It lies at /side/SECRET behind the address of the evening, and at the second relay as well.

import { createHash, timingSafeEqual } from 'node:crypto'
import type { Answer, Asked } from './eye.ts'
import type { Saying } from './watch.ts'

const SCRIPT = `
const other = document.querySelector('meta[name=other]').content, colour = document.body, text = document.querySelector('p'), button = document.querySelector('button')
const addresses = [location.origin, other].filter(Boolean), path = location.pathname.replace(/\\/$/, '')
let now = null, heardAt = Date.now(), at = 0, isSure = false, isPressed = false
async function ask(what, options) {
  // The one that has answered last comes first.
  for (let i = 0; i < addresses.length; ++i) {
    const which = (at + i) % addresses.length
    try {
      const answer = await fetch(addresses[which] + path + what, { ...options, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(3000) })
      if (!answer.ok) continue
      at = which
      return await answer.json()
    } catch {}
  }
  return null
}
function show() {
  const silent = Math.round((Date.now() - heardAt) / 1000), isSilent = now === null || silent > 10
  colour.className = isSilent ? 'silent' : now.colour
  text.textContent = isSilent ? (now === null && silent < 5 ? '' : 'Nothing has been heard from our side for ' + silent + ' seconds. The match goes on without it.') : now.text
  // The button below it has to be seen without scrolling.
  text.className = text.textContent.length > 150 ? 'long' : ''
  document.title = { well: 'Well', wait: 'Wait', act: 'DO SOMETHING', silent: '?' }[colour.className]
  const shown = !isSilent && now.button
  button.hidden = !shown
  if (shown && !isPressed) button.textContent = isSure ? 'Sure?' : now.button.text
}
button.onclick = async () => {
  const { kind, link } = now.button
  if (kind === 'copy') {
    await navigator.clipboard.writeText(link).then(() => (button.textContent = 'Copied'), () => prompt('', link))
  } else if (!isSure) {
    isSure = true
    setTimeout(() => (isSure = false), 5000)
    return show()
  } else {
    isSure = false
    button.textContent = (await ask('/press', { method: 'POST', body: kind })) ? 'We are at it' : 'That did not get through'
  }
  isPressed = true
  setTimeout(() => (isPressed = false), 3000)
}
async function look() {
  const said = await ask('/now')
  if (said) [now, heardAt] = [said, Date.now()]
  setTimeout(look, 1500)
}
look()
setInterval(show, 250)
`
const STYLE = `
body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1em; color: #fff; font: 600 clamp(1.5rem, 5vw, 3.5rem)/1.3 system-ui, sans-serif; text-align: center; background: #555; transition: background .3s }
.well { background: #12703a } .wait { background: #9a5b00 } .act { background: #b3201d }
p { margin: 0 1em; max-width: 24em } .long { font-size: clamp(1rem, 3vw, 2.2rem); max-width: 34em } button { font: inherit; font-size: .6em; padding: .5em 1em; border: 0; border-radius: .3em; cursor: pointer } [hidden] { display: none }
`
const hash = (text: string): string => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

export interface PageOptions {
  secret: string
  /** Both relays, as guests find them. */
  urls: readonly string[]
  say: () => Saying
  press: (what: string) => void
}
const plain = { 'content-type': 'text/plain', 'cache-control': 'no-store' }

/** What a browser gets that has asked for something below /side/. `at`: the address of the relay that it came by. */
export function answer({ method, path, body }: Asked, at: string, { secret, urls, say, press }: PageOptions): Omit<Answer, 'answer'> {
  const [, , given = '', what = ''] = path.replace(/\?.*/, '').split('/')
  if (!timingSafeEqual(createHash('sha256').update(given).digest(), createHash('sha256').update(secret).digest())) return { status: 404, headers: plain, body: '' }
  // Each of the two asks the other one when its own relay is dead. Whoever has the secret may ask from anywhere.
  const json = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }
  if (method === 'GET' && what === 'now') return { status: 200, headers: json, body: JSON.stringify(say()) }
  if (method === 'POST' && what === 'press') {
    press(body)
    return { status: 200, headers: json, body: 'true' }
  }
  if (method !== 'GET' || what !== '') return { status: 404, headers: plain, body: '' }
  const others = urls.filter(url => url !== at)
  return {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex',
      'content-security-policy': `default-src 'none'; script-src ${hash(SCRIPT)}; style-src ${hash(STYLE)}; connect-src 'self' ${urls.join(' ')}; frame-ancestors 'none'; base-uri 'none'`,
    },
    body: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="other" content="${others[0] ?? ''}"><title>…</title><style>${STYLE}</style><body><p role="status"></p><button hidden></button><script>${SCRIPT}</script></body></html>`,
  }
}
