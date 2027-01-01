// What a guest of an evening sees and how his game goes (tools/evening.ts). watchEngine() runs in the worker where the engine is, and watchPage() in the page: both are put there as text, so they use nothing of this file.

type EngineType = typeof import('../../src/engine/all.ts')
type Window = import('../../src/engine/all.ts').GameWindow
type States = import('../../src/net/line.ts').States
declare const Engine: EngineType

/** So long no frame of the game ran. `why`: what the room and the line said meanwhile, with # before the number of a place. */
export interface Stand { game: number; from: number; ms: number; frame: number; why: string[] }
/** A text that came up, and where: the file and the name of a window, or a place in the page. */
export interface Text { at: number; where: string; text: string }
export interface News {
  /** Milliseconds since 1970 */
  at: number
  /** What is in front: 'start', 'menu', 'room', 'loading', 'match', 'score', or a window that waits for an answer. */
  place: string
  /** Of the room, or ''. */
  code: string
  game: number
  frame: number
  /** What the relay has closed of this game. */
  closed: number
  /** Who has the frames of this match: not what was asked for, but what the game says of itself. */
  engine: Engines
  isHost: boolean
  /** The number of his place. From SLOTS on he watches. Less than 0: in no room. */
  me: number
  isReady: boolean
  /** Of the players with a place: how many are there and how many are ready, with the host. */
  there: number
  ready: number
  hasMap: boolean
  /** Of the players with a place: how many have the host's map, as they say themselves. */
  withMap: number
  end: '' | 'won' | 'lost'
  pictures: number
  stands: Stand[]
  /** Behind a frame the sum of the state: the one that the engine tells the relay, what it has said there once more of a frame that had run already, or ours, which also has each player's money. */
  sums: [game: number, frame: number, sum: number, of: 'engine' | 'again' | 'eyes'][]
  /** What the frames say of a player: he has left or lost, a computer leads his army, he has it back (CHANGES in src/net/line.ts). */
  changes: Change[]
  texts: Text[]
}
/** `server`: a machine plays for all, with the one in Rust. */
export type Engines = 'rust' | 'ts' | 'server'
export type Change = [game: number, frame: number, place: number, change: string]

/** Frames that come later than this stand still for the eye. */
export const NOTICED = 250

export function watchEngine({ slower, noticed }: { slower: number; noticed: number }): { news(): News } {
  const { G } = Engine
  const time = (): number => performance.timeOrigin + performance.now()
  const file = (window: Window): string => window.winGetInstanceData()?.m_decoratedNameString ?? ''
  const stands: Stand[] = [], texts: Text[] = []
  const changes: Change[] = []
  let sums: News['sums'] = [], pictures = 0, ranAt = 0, game = 0, frame = 0, why = new Set<string>()
  const known = new Set<string>()
  const say = (where: string, text: string): void => {
    const plain = text.replace(/\s+/g, ' ').trim()
    const key = `${where} ${plain.replace(/\d+/g, '0')}`
    if (plain === '' || known.has(key)) return
    known.add(key)
    texts.push({ at: time(), where, text: plain })
  }

  const room = () => G.TheLAN?.m_lobby.room ?? null
  /** One that a machine plays for all (docs/hosted.md) has no frames at the relay, and nothing of them stands in the lobby. One that has gone over to a machine while it ran has begun as any other, and both have its number: the page works it out until the first letters are here. */
  const isServed = (): boolean => {
    const played = G.TheLAN?.m_lobby.played?.game
    return played !== undefined && played >= (G.TheLAN?.m_lobby.setup?.game ?? 0) && G.TheLAN!['m_setup']?.game !== played
  }
  /** The number of the match in this room. */
  const matchNow = (): number => Math.max(G.TheLAN?.m_lobby.played?.game ?? 0, G.TheLAN?.m_lobby.setup?.game ?? 0)
  const listen = (): void => {
    const now = room(), lobby = G.TheLAN?.m_lobby
    if (!now || !lobby) return
    if (now.held) why.add(`${now.held.reason}${now.held.slots.map(slot => ` #${slot}`).join('')}`)
    if (lobby.isLost) why.add('own line')
    if (now.slow.length > 0) why.add(`slow${now.slow.map(slot => ` #${slot}`).join('')}`)
    if (now.phase === 'loading') why.add('loading')
  }

  /** The engine's own sum is the original's, and that leaves out the players' money. The logic in Rust has a sum of its whole state. */
  const elsewhere = G.TheGameEngine!.m_logicElsewhere
  const numbers = new Float64Array(1), halves = new Uint32Array(numbers.buffer)
  const sumOfAll = (): number => {
    let sum = 0
    const add = (number: number): void => {
      numbers[0] = number
      for (const half of halves) sum = Math.imul(sum ^ half, 0x9e3779b1) ^ (sum >>> 15)
    }
    for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) add(G.ThePlayerList!.getNthPlayer(i)!.getMoney().countMoney())
    for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
      const { x, y, z } = object.getPosition()!
      for (const number of [object.getID(), x, y, z, object.getOrientation(), object.getBodyModule()?.getHealth() ?? 0]) add(number)
    }
    return sum >>> 0
  }

  const lines = new WeakSet<object>()
  const { prototype } = Engine.Network, done = prototype.frameDone
  prototype.frameDone = function () {
    done.call(this)
    const line = this.m_line
    if (!lines.has(line)) {
      lines.add(line)
      const ran = line.ran.bind(line)
      line.ran = (frame, sum) => {
        if (sum !== null && !isServed()) sums.push([matchNow(), frame, sum >>> 0, 'engine']) // Where a machine plays for all each page knows only what its player may see.
        ran(frame, sum)
      }
      const states = line as Partial<States>, again = states.again?.bind(line)
      if (again) states.again = older => {
        if (!isServed()) for (const { frame, sum } of older) sums.push([matchNow(), frame, sum >>> 0, 'again'])
        again(older)
      }
      const take = line.take.bind(line)
      line.take = frame => {
        const entries = take(frame)
        for (const entry of entries ?? []) if ('change' in entry) changes.push([matchNow(), frame, entry.slot, entry.change])
        return entries
      }
    }
    if (!this.isInGame()) return
    const now = time(), number = matchNow()
    if (number === game && now - ranAt > noticed) {
      listen()
      stands.push({ game, from: ranAt, ms: Math.round(now - ranAt), frame, why: [...why] })
    }
    game = number
    frame = this.getLastFrame()
    ranAt = now
    if (frame % 150 === 0 && !elsewhere && !isServed()) sums.push([game, frame, sumOfAll(), 'eyes'])
    if (why.size > 0) why = new Set()
  }

  const logic = elsewhere ?? G.TheGameLogic!, update = logic.UPDATE.bind(logic)
  if (slower > 1) {
    Object.assign(logic, { isCalled: true }) // It is slower in each call.
    logic.UPDATE = () => {
      const begun = performance.now()
      update()
      for (const until = begun + (performance.now() - begun) * slower; performance.now() < until;);
    }
  }
  const display = G.TheDisplay!, draw = display.DRAW.bind(display)
  display.DRAW = () => {
    draw()
    pictures++
  }

  // What lists show is in no window.
  const ui = Engine.InGameUI.prototype, addMessage = ui.addMessageText
  ui.addMessageText = function (text, ...more) {
    say('message of the game', text)
    return addMessage.call(this, text, ...more)
  }
  const lan = Engine.LANRoom.prototype as unknown as { add(text: string, color: number): void }, add = lan.add
  lan.add = function (text, color) {
    say('line of the room', text)
    add.call(this, text, color)
  }

  // Whoever clicks into a fight hits what springs up in front of it. If that is a button which leaves without a question it is written down, and he stays: else the evening would end there.
  const { DisconnectMenu: menu } = Engine as unknown as { DisconnectMenu?: { prototype: { quitGame(): void } } }
  if (menu) menu.prototype.quitGame = () => void texts.push({ at: time(), where: 'one click', text: 'QUIT GAME, in the window for who is gone, leaves the match without a question' })

  const textOf = (window: Window): string => ((window.winGetStyle() & Engine.GWS_STATIC_TEXT) !== 0 ? Engine.GadgetStaticTextGetText(window) : window.winGetText())
  const look = (): void => {
    const walk = (first: Window | null): void => {
      for (let window = first; window; window = window.winGetNext()) {
        if (window.winIsHidden()) continue
        say(file(window), textOf(window))
        walk(window.winGetChild())
      }
    }
    walk(G.TheWindowManager?.winGetWindowList() ?? null)
  }
  const layouts = (): string[] => {
    const names: string[] = []
    for (let window = G.TheWindowManager?.winGetWindowList() ?? null; window; window = window.winGetNext()) if (!window.winIsHidden()) names.push(file(window).split(':')[0]!.replace('.wnd', ''))
    return names
  }
  // An error here would end the game.
  setInterval(() => {
    try {
      listen()
    } catch (error) {
      say('tool', String(error))
    }
  }, 50)

  return {
    news(): News {
      look()
      const now = room(), logic = G.TheGameLogic!, shown = layouts(), isPlaying = G.TheNetwork?.isInGame() ?? false, mine = now?.seats.find(({ place }) => place === now.me)
      const players = now?.seats.filter(({ kind, place, isHere }) => kind === 'player' && place < Engine.MAX_SLOTS && isHere) ?? []
      const inFront = ['MessageBox', 'QuitMessageBox', 'DisconnectScreen', 'ScoreScreen', 'LanGameOptionsMenu', 'MainMenu'].find(name => shown.includes(name)) ?? shown[0] ?? 'nothing'
      const news: News = {
        at: time(), place: /Box$|Disconnect/.test(inFront) ? inFront : logic.isLoadingMap() ? 'loading' : isPlaying && logic.isInGame() ? 'match' : { ScoreScreen: 'score', LanGameOptionsMenu: 'room', MainMenu: 'menu' }[inFront] ?? inFront,
        code: now?.code ?? '', game: matchNow(), frame: G.TheNetwork?.getLastFrame() ?? 0, closed: (isServed() ? G.TheNetwork?.getLastFrame() : G.TheLAN?.m_lobby.progress.closed) ?? 0, isHost: now !== null && now.me === now.host, engine: isServed() ? 'server' : elsewhere && G.TheLAN?.GetMyGame().getEngine() ? 'rust' : 'ts', me: now?.me ?? -1,
        isReady: mine?.isReady ?? false, there: players.length, ready: players.filter(({ isReady, place }) => isReady || place === now!.host).length, hasMap: now !== null && G.TheLAN!.hasSettings(),
        withMap: players.filter(({ place }) => G.TheLAN!.GetMyGame().getSlot(place)?.hasMap() ?? false).length,
        end: !isPlaying || !logic.isInGame() ? '' : G.TheVictoryConditions?.isLocalAlliedVictory() ? 'won' : G.TheVictoryConditions?.isLocalDefeat() ? 'lost' : '',
        pictures, stands: stands.splice(0), sums, changes: changes.splice(0), texts: texts.splice(0),
      }
      // One that is not over yet.
      if (isPlaying && ranAt > 0 && news.game === game && news.at - ranAt > noticed) news.stands.push({ game, from: ranAt, ms: Math.round(news.at - ranAt), frame, why: [...why] })
      sums = []
      pictures = 0
      return news
    },
  }
}

/** Before any script of the page: the texts that can be seen in it, and the pictures of the game. */
export function watchPage(): void {
  const texts: Text[] = [], known = new Set<string>()
  const seen = { texts, pictures: 0 }
  Object.assign(window, { seen })
  const show = ImageBitmapRenderingContext.prototype.transferFromImageBitmap
  ImageBitmapRenderingContext.prototype.transferFromImageBitmap = function (picture) {
    seen.pictures++
    show.call(this, picture)
  }
  // What went wrong in a worker the page does not say in full.
  const Own = Worker
  Object.assign(window, { Worker: class extends Own {
    constructor(address: string | URL, options?: WorkerOptions) {
      super(address, options)
      this.addEventListener('error', ({ message, filename, lineno, colno }) => void texts.push({ at: Date.now(), where: 'error of a worker', text: message ? `${message}, ${filename.split('/').at(-1)} ${lineno}:${colno}` : `${String(address).split('/').at(-1)} did not load` }))
    }
  } })
  const look = (): void => {
    for (const element of document.body?.querySelectorAll<HTMLElement>('*') ?? []) {
      if (['SCRIPT', 'STYLE', 'OPTION', 'TEMPLATE'].includes(element.tagName) || !element.checkVisibility({ visibilityProperty: true })) continue
      const text = [...element.childNodes].filter(({ nodeType }) => nodeType === Node.TEXT_NODE).map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim()
      const where = element.closest('[id]')?.id || element.closest('[class]')?.className || element.tagName.toLowerCase(), key = `${where} ${text.replace(/\d+/g, '0')}`
      if (text === '' || known.has(key)) continue
      known.add(key)
      texts.push({ at: Date.now(), where: `page, ${where}`, text })
    }
  }
  setInterval(look, 300)
}
