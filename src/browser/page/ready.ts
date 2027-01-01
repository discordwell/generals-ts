// "Are you ready?": a page that somebody opens some days before an evening with others, by the link of the room with #ready behind it. In a minute it says whether his game, his computer and his line are good enough, and if
// not what he can do. It tries them as they will be used: the battle is the game itself with the player's own files (trial.ts). Nothing of what it finds goes anywhere.

import { lackingForRust } from './which.ts'
import type { Games } from './folders.ts'
import { copyText, linkForOthers } from './room.ts'
import type { Trial } from './trial.ts'
import { aboutBattle, aboutBrowser, aboutGraphics, aboutLine, aboutRules, type Battle, isWeak, type Verdict } from './verdicts.ts'
import { damageLine } from './whole.ts'

/** Behind the word the checksums of the host's rules, when he has checked his own computer first. */
const asked = /^#ready(?:-([\d-]+))?/.exec(location.hash)
/** Whether this page is there to check, and not to play. */
export let isCheck = asked !== null

/** Vehicles and men for each of the two sides. */
const TRIAL: Trial = { units: 250, seconds: 15 }
const QUESTIONS = 20

const isNew = (): boolean => lackingForRust() === '' && 'OffscreenCanvas' in window && Array.prototype.toSorted !== undefined

/** Null: there is no WebGL 2. */
function cardName(): string | null {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return null
  const name = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

const isOwn = ({ name }: PerformanceEntry): boolean => name.startsWith(document.baseURI) && /\.(js|wasm)$/.test(name)
/** Small files one after the other, and a large one. The browser says itself when the question went out and when the first byte of the answer came. */
async function askHost(): Promise<Parameters<typeof aboutLine>[0]> {
  const [large] = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(isOwn).sort((a, b) => b.encodedBodySize - a.encodedBodySize)
  const ask = async (address: string, method: string): Promise<PerformanceResourceTiming | undefined> => {
    performance.clearResourceTimings()
    await (await fetch(address, { method, cache: 'no-store' })).arrayBuffer()
    await new Promise(resolve => setTimeout(resolve, 50)) // The browser writes it down a little later.
    return (performance.getEntriesByName(address) as PerformanceResourceTiming[]).at(-1)
  }
  try {
    const trips: number[] = []
    for (let i = 0; i < QUESTIONS; i++) {
      const entry = await ask(new URL('LICENSE.md', document.baseURI).href, 'HEAD')
      if (entry) trips.push(entry.responseStart - entry.requestStart)
    }
    const entry = large && await ask(large.name, 'GET')
    return { trips, speed: entry ? entry.encodedBodySize * 8 / Math.max(1, entry.responseEnd - entry.responseStart) : Infinity }
  } catch {
    return null
  }
}

const element = (tag: string, text = '', className = ''): HTMLElement => Object.assign(document.createElement(tag), { textContent: text, className })

const button = (text: string, act: () => void): HTMLElement => Object.assign(element('button', text), { onclick: act })

export interface Page {
  games: Games
  /** Plays the trial, and gives null when the game has ended by itself. */
  battle(trial: Trial): Promise<Battle | null>
  /** Whether the player has chosen better graphics than the original's, and the way back from there. */
  isUpscaled(): boolean
  useOriginal(): void
  /** Those with other rules that the player has chosen to use, and the way back from there. */
  modsInUse(): Promise<string[]>
  leaveModsOut(): void
  /** Makes the page the usual one again. */
  leave(): void
}
export function bindCheck(after: HTMLElement, { games, battle, isUpscaled, useOriginal, modsInUse, leaveModsOut, leave }: Page): { start(): Promise<void> } {
  const box = element('section', '', 'check')
  const title = element('h2', 'Are you ready?'), list = element('ul'), end = element('p', 'The check takes a minute, and a battle runs in it. Nothing is sent to anybody.')
  box.append(title, list, end)
  after.after(box)
  const rows = new Map<string, { verdict: Verdict | null; row: HTMLElement }>()
  /** `help` is a button that puts it right with one click. */
  const show = (name: string, verdict: Verdict | null, help?: HTMLElement): void => {
    const row = element('li', '', verdict === null ? '' : verdict[0] ? 'good' : 'bad')
    row.append(element('b', name), element('span', verdict?.[1] ?? '...'), ...(help ? [help] : []))
    rows.set(name, { verdict, row })
    list.replaceChildren(...[...rows.values()].map(({ row }) => row))
  }
  const check = {
    async start() {
      title.textContent = 'Are you ready?'
      box.classList.remove('done')
      rows.clear()
      end.replaceChildren()
      const damage = await damageLine(games), card = cardName()
      show('Your game', damage ? [false, damage] : [true, 'Complete.'])
      show('Your browser', aboutBrowser(isNew()))
      // Only Chrome and Edge say it, in gigabytes. A game takes about 2 with its browser.
      const { deviceMemory: memory } = navigator as { deviceMemory?: number }
      if (memory !== undefined && memory <= 4) show('Your memory', [true, `${memory} GB. Close other programs before the evening.`])
      show('Your graphics', null)
      show('A large battle', null)
      // Whoever hosts has no way to himself.
      if (location.hostname !== 'localhost') {
        show('Your line', null)
        show('Your line', aboutLine(await askHost()))
      }
      const address = location.href
      const fought = isNew() && card !== null ? await battle(TRIAL) : null, own = fought?.files.replaceAll(' ', '-') ?? ''
      history.replaceState(history.state, '', address) // A game that is in no room takes the room out of it.
      // What one click can do comes first, and the check says at once whether it was enough.
      const again = (text: string, change: () => void): HTMLElement => button(text, () => {
        change()
        void check.start()
      })
      if (isWeak(card, fought) && isUpscaled()) show('Your graphics', [false, `Weak: ${Math.round(fought.pictures)} pictures a second.`], again('Use Original', useOriginal))
      else show('Your graphics', aboutGraphics(card, fought))
      show('A large battle', aboutBattle(fought))
      if (fought && asked?.[1]) {
        const mods = await modsInUse(), verdict = aboutRules(asked[1], own, mods)
        show('Same as the host', verdict, !verdict[0] && mods.length > 0 ? again('Leave it out', leaveModsOut) : undefined)
      }
      console.info('trial', JSON.stringify({ ...fought, card })) // For whoever asks what "too slow" was.

      const isReady = [...rows.values()].every(({ verdict }) => verdict?.[0])
      title.textContent = isReady ? 'You are ready.' : 'Not yet.'
      box.classList.toggle('done', isReady)
      if (!isReady) return
      const join = button('Join', () => {
        isCheck = false
        history.replaceState(history.state, '', location.pathname + location.search)
        box.remove()
        leave()
      })
      const copy = button('Copy link for your guests', () => void copyText(linkForOthers().then(link => `${link.replace(/[?#].*/, '')}${location.search}#ready-${own}`)).then(() => (copy.textContent = 'Copied')))
      end.replaceChildren(...(location.pathname.length > 1 ? [join] : []), ...(asked?.[1] ? [] : [copy]))
    },
  }
  return check
}
