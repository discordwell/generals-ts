// Runs in the browser of each player beside the page, where that can be had from more than one address, and only there: a second relay stands by (twin.ts), or the page has come by a name that leads to the relay (--own in tools/relay.ts).
// When the address of the page is dead it can still be loaded anew there, with all that the browser keeps for that address: the folder of the game, the seat in the room, the settings. The start page comes out of what was kept, and files
// that the browser has not got yet come from the others, which have the same ones.
//
// It asks the page's own address before it takes anything of that, so nobody gets an older page as long as that one lives.

const OTHERS = '%OTHERS%'.split(' ').filter(address => address !== self.location.origin), KEPT = 'start page'
/** Milliseconds. A file may take its time, but something of it has to come. */
const PATIENCE = 5000

/** What has begun to come in time, or null. */
async function inTime(address, options) {
  const over = new AbortController(), timer = setTimeout(() => over.abort(), PATIENCE)
  try {
    const answer = await fetch(address, { ...options, signal: over.signal })
    // A proxy that lives may say that what is behind it is dead.
    return answer.status >= 500 ? null : answer
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
const kept = async () => (await caches.open(KEPT)).match('/')
async function keep(answer) {
  if (answer?.ok) await (await caches.open(KEPT)).put('/', answer)
}

async function start(request) {
  const answer = await inTime(request)
  if (!answer) return (await kept()) ?? Response.error()
  // There are no others any more: this has done its work.
  if (answer.ok && !OTHERS.every(address => answer.headers.get('content-security-policy')?.includes(address))) await Promise.all([caches.delete(KEPT), self.registration.unregister()])
  else await keep(answer.clone())
  return answer
}
async function file(request, { pathname, search }) {
  const answer = await inTime(request)
  if (answer) return answer
  let other = null
  for (const address of OTHERS) other ??= await inTime(`${address}${pathname}${search}`, { credentials: 'omit' })
  if (!other) return fetch(request) // All are slow, or this machine has lost its line: as without this.
  const headers = new Headers(other.headers), policy = (await kept())?.headers.get('content-security-policy')
  // It has been unpacked already. And what a worker may ask is what this page may ask.
  for (const name of ['content-encoding', 'content-length']) headers.delete(name)
  if (policy) headers.set('content-security-policy', policy)
  return new Response(other.body, { status: other.status, headers })
}

self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(inTime('/', { cache: 'no-store' }).then(keep))
})
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const { request } = event, address = new URL(request.url)
  // What lies at /side/ is another program's (tools/evening-side.ts), and by /room/there a page asks whether this very relay lives (src/net/reach.ts).
  if (request.method !== 'GET' || address.origin !== self.location.origin || /^\/side\/|\/room\/there$/.test(address.pathname)) return
  event.respondWith(request.mode === 'navigate' ? start(request) : file(request, address))
})
