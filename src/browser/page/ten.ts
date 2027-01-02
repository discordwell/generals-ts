// /?ten: short games that begin by themselves, one after the other, each on the page loaded anew, and in large letters, and in the title, how often the browser has ended the page in the middle of one. It is for a browser that no tool can drive, the real
// Safari above all: somebody opens it once and comes back after ten minutes. Only the page that tools/page.ts serves has it, and `node tools/macround.ts FOLDER --safari` hands it out.
//
//   /?ten=10&engine=rust&threads=8             ten games alone against computers
//   /?ten=50&as=host&engine=rust&threads=8     fifty matches of two in rooms: this page makes them,
//   /?ten=50&as=guest&engine=rust&threads=8    and this one, in another tab, window or browser, comes into each. They find each other over the server (ten-room in tools/page.ts)
//   &frames=900                                so long is each: half a minute of the game. &run=2: counts from the beginning, also where the same address has been opened before
//
// The first time each address needs the word behind its # by which it gets the files.

import type { Skirmish } from './skirmish.ts'
import { RULES_LARGE_BATTLES } from '../../engine/large.ts'
import { isBlind } from './engine.ts'
import { forgetRead, KEPT } from './hosted.ts'
import { ofBrowser, ofTab } from './kept.ts'
import { BEST } from './settings.ts'
import { arrive, fresh, isOver, type Ten, titleOf, wordsOf } from './tencount.ts'
import type { Start } from './worker.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** In the engine's worker */
declare const Engine: typeof import('../../engine/all.ts')

/** Seconds after which a game that is not through counts as one that stood still. Whoever comes into a room waits until the other one has gone on. */
const PATIENCE = 180, LONGER = 300
/** Safari loads a page that it has ended once by itself, and another time within half a minute it only says that there was a problem. */
const REST = 40
const MAPS = [['Tournament Desert', 1], ['Twilight Flame', 3], ['Twilight Flame', 7]] as const

const words = new URLSearchParams(location.search), as = words.get('as') ?? ''
export const isTen = words.has('ten')
/** With the engine in Rust WebKit on Linux ended itself 14 to 17 seconds after the start. */
const FRAMES = Number(words.get('frames')) || 900
const COUNTS = 'generals-ts ten ', KEY = `${COUNTS}${as} ${words.get('run') ?? ''}`, FILES = 'generals-ts files of ten'
/** The server says so when all matches are through. */
const OVER = 'over'
// The page that came into a room has its code in the address, and would go back there when it is loaded anew.
const putLinkAway = (): void => history.replaceState(history.state, '', `/${location.search}${location.hash}`)
if (DEVELOPMENT && isTen) putLinkAway()
/** A tab whose page was ended may have forgotten by which word it gets the files. Before the page asks for them. */
export function carryFiles(): void {
  if (ofTab.get(KEPT) === null) ofTab.set(KEPT, ofBrowser.get(FILES))
}

const sleep = (seconds: number): Promise<void> => new Promise(done => setTimeout(done, 1000 * seconds))
/** In the engine's worker. Null when it does not answer in time, or not yet. */
const ask = <T, A>(question: (argument: A) => T, argument?: A): Promise<T | null> =>
  Promise.race([(window as unknown as { ask?(code: string): Promise<T> }).ask?.(`(${question})(${JSON.stringify(argument) ?? ''})`).catch(() => null) ?? null, sleep(5).then(() => null)])
async function until(what: string, is: () => boolean, patience = 90): Promise<void> {
  for (const end = performance.now() + 1000 * patience; !(await ask(is)); await sleep(0.5)) if (performance.now() > end) throw new Error(`no ${what} after ${patience} s`)
}
const frameNow = (): number => (typeof Engine === 'undefined' ? -1 : Engine.G.TheGameLogic?.isInGame() && !Engine.G.TheGameLogic.isInShellGame() ? Engine.G.TheGameLogic.getFrame() : -1)
const nameOfBrowser = (agent = navigator.userAgent): string => /Chrom(e|ium)\/(\d+)/.exec(agent)?.[0] ?? (/Version\/([\d.]+).*Safari/.test(agent) ? `Safari ${/Version\/([\d.]+)/.exec(agent)![1]}` : agent)
/** The code of the room that the other page has made last */
const roomNow = (): Promise<string> => fetch('/ten-room').then(answer => answer.text(), () => '')

type Play = (start: Partial<Start> & { token?: number[] }) => Promise<void>
const START = { words: ['-nologo', '-noshellmap'], settings: BEST, isCardIdle: isBlind }

async function playAlone(play: Play, number: number): Promise<void> {
  const [map, computers] = MAPS[number % MAPS.length]!, skirmish: Skirmish = { map, seed: number, slots: `HPlayer,0,0,TT,-1,-1,-1,-1,1${':CE,-1,-1,-1,-1'.repeat(computers)}`, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES }
  await play({ ...START, skirmish })
}

/** In the original's own window of a room */
const isInRoom = (): boolean => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Boolean(Engine.G.TheLAN?.m_lobby.room) && Engine.G.TheLAN!.hasSettings()
/** The first army that one can play, so that nobody has one that the other's page has still to load. */
function takeArmy(): void {
  const { G } = Engine, store = G.ThePlayerTemplateStore!
  let side = 0
  while (!store.getNthPlayerTemplate(side)!.isPlayableSide()) side++
  G.TheLAN!.RequestChoice(G.TheLAN!.m_lobby.room!.me, 'side', side)
}
/** Each match is among two whom the room has never seen. */
const stranger = (): number[] => [...crypto.getRandomValues(new Uint8Array(16))]

async function host(play: Play): Promise<void> {
  await play({ ...START, token: stranger() })
  await until('menu', () => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false))
  await ask(() => void Engine.enterRoom(''))
  await until('room', isInRoom)
  await ask(({ map, rules }) => {
    const { G } = Engine, lan = G.TheLAN!, path = Engine.toLower(`${G.TheMapCache!.getMapDir()}\\${map}\\${map}.${G.TheMapCache!.getMapExtension()}`)
    lan.RequestGameSetting('mapCRC', Engine.sumOfMap(path))
    lan.RequestGameSetting('mapSize', String(G.TheMapCache!.findMap(path)!.m_filesize))
    lan.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(path))
    lan.RequestGameSetting('rules', String(rules))
  }, { map: MAPS[0][0], rules: RULES_LARGE_BATTLES })
  await ask(takeArmy)
  await sleep(1)
  await fetch(`/ten-room?${await ask(() => Engine.G.TheLAN!.m_lobby.room!.code)}`)
  await until('second player', () => { const lan = Engine.G.TheLAN!, people = lan.m_lobby.room!.seats.filter(({ kind }) => kind === 'player'); return people.length === 2 && people.every(({ place, isReady, isHere }) => place === 0 || (isReady && isHere && lan.GetMyGame().getConstSlot(place)!.isAccepted())) }, PATIENCE - 60)
  await ask(() => void Engine.G.TheLAN!.RequestGameStart())
}

async function join(play: Play, code: string): Promise<void> {
  history.replaceState(history.state, '', `/${code}${location.search}`)
  await play({ ...START, token: stranger() })
  await until('room', isInRoom)
  await ask(takeArmy)
  for (let i = 0; i < 30 && !(await ask(() => { const { room } = Engine.G.TheLAN!.m_lobby; return room!.seats[room!.me]!.isReady })); i++) {
    await sleep(1)
    await ask(() => void Engine.G.TheLAN!.RequestAccept())
  }
}

/** Goes on where the page before this one has stopped. */
export async function playTen(play: Play): Promise<void> {
  ofBrowser.set(FILES, ofTab.get(KEPT))
  for (const key of ofBrowser.keys()) if (key.startsWith(`${COUNTS}${as} `) && key !== KEY) ofBrowser.set(key, null)
  const plate = document.createElement('div')
  plate.id = 'ten'
  let ten = ofBrowser.read<Ten>(KEY) ?? fresh(Number(words.get('ten')) || 10), now = 'loading'
  const keep = (doing = now): void => {
    now = doing
    ofBrowser.set(KEY, JSON.stringify(ten))
    document.title = titleOf(ten, now)
    const [count, ...below] = wordsOf(ten), large = document.createElement('b')
    large.textContent = count
    plate.style.cssText = `position: fixed; z-index: 99; inset: 0 0 ${isOver(ten) ? '0' : 'auto'}; display: grid; align-content: center; justify-items: center; padding: 1vh; font-size: ${isOver(ten) ? 3 : 2}vh; background: ${isOver(ten) ? '#131310' : '#131310cc'}; color: #ece8dc; pointer-events: none`
    large.style.cssText = `font-size: ${isOver(ten) ? 30 : 9}vh; line-height: 1.1; color: ${ten.fell.length > 0 ? '#ff6b57' : '#e2a63b'}`
    plate.replaceChildren(large, ...below.map(text => Object.assign(document.createElement('span'), { textContent: text })))
    void fetch(`/ten-says?${encodeURIComponent(JSON.stringify({ ...ten, as, now }))}`).catch(() => {}) // For tools/macround.ts
  }
  const falls = ten.fell.length
  ten = arrive(ten)
  document.body.append(plate)
  keep()
  let code = ''
  if (as === 'guest' && !isOver(ten)) {
    keep('waiting')
    while ((code = await roomNow()) === '' || code === ten.room) await sleep(1)
    if (code === OVER) ten = { ...ten, games: ten.begun }
  }
  if (isOver(ten)) {
    keep('over')
    if (as === 'host') await fetch(`/ten-room?${OVER}`)
    return
  }
  if (ten.fell.length > falls && as !== 'guest') {
    keep('waiting')
    await sleep(REST)
  }

  forgetRead() // Each game begins as in a browser that has never been here: there WebKit ended itself 9 times in 135 games, and not once in 60 where the files of the last game came ahead.
  const since = Date.now()
  ten = { ...ten, begun: ten.begun + 1, room: code, running: { since, alive: since } }
  keep('loading')
  // Who loads the page again with his own hand, or closes it, has not been thrown out.
  const left = (): void => {
    ten = { ...ten, begun: ten.begun - 1, running: null }
    keep()
  }
  addEventListener('pagehide', left)
  let why: string | null = null, unseen = 0, frame = -1, isThrough = false, begins = true, hasBegun = false
  // While the engine loads nobody answers for seconds, and the page is alive all the same.
  const beat = setInterval(() => {
    ten = { ...ten, running: { since, alive: Date.now() } }
    keep()
  }, 1000)
  const beginning = (as === 'host' ? host(play) : as === 'guest' ? join(play, code) : playAlone(play, ten.begun)).catch((error: Error) => void (why = error.message)).finally(() => void (begins = false))
  while (!isThrough && why === null) {
    await sleep(1)
    if (document.hidden) unseen++
    frame = await ask(frameNow) ?? frame
    hasBegun ||= frame > 0
    if (hasBegun && ten.engine === '') {
      const engine = await ask(() => { const { rust } = globalThis as { rust?: { threads: number } }; return rust ? `Rust on ${rust.threads} threads` : 'TypeScript' })
      if (engine !== null) ten = { ...ten, engine: `${engine}, ${nameOfBrowser()}` }
    }
    keep(hasBegun ? 'playing' : 'loading')
    isThrough = as === 'guest' ? await roomNow() !== code : frame >= FRAMES
    if (!begins && !document.querySelector<HTMLElement>('#start')!.hidden) why = `it stopped with an error: ${String((window as { failure?: string }).failure).slice(0, 200)}`
    else if (!isThrough && (Date.now() - since) / 1000 - unseen > (as === 'guest' ? LONGER : PATIENCE)) why = `it stood still at frame ${frame}.`
    else if (isThrough && !hasBegun) why = 'the other one has gone on before it began.'
  }
  void beginning
  clearInterval(beat)
  // Or the room stays for two hours, and one house may not have many (LIMITS of src/net/relay.ts).
  if (as !== '') await ask(() => Engine.G.TheLAN?.m_lobby.leave()).then(() => sleep(1))
  ten = { ...ten, running: null, ...(why === null ? { good: ten.good + 1 } : { stopped: [...ten.stopped, { game: ten.begun, why }] }) }
  removeEventListener('pagehide', left)
  keep('loading')
  putLinkAway()
  // The game asks before it lets somebody go.
  addEventListener('beforeunload', event => event.stopImmediatePropagation(), { capture: true })
  location.reload()
}
