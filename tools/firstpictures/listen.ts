// The clocks of tools/firstpictures.ts. The functions listenTo... run in the page, in the engine's worker and in the one that draws: they are put there as text, so they use nothing of this file. All times are milliseconds since 1970, since each of the three has a clock of its own.

type EngineType = typeof import('../../src/engine/all.ts')
declare const Engine: EngineType

/** What the engine's worker did: what, from when on, how long, and the frame of the logic or the step of the loading. */
export type Deed = [what: string, from: number, took: number, number: number]
export interface EngineTold {
  clickedAt: number
  deeds: Deed[]
  /** When the order was given, and when the unit had begun to move. 0: not yet. */
  orderedAt: number
  obeyedAt: number
}
export interface Heard {
  clicked(): void
  /** Until so many seconds have passed since the first picture of the game was drawn. */
  seen(seconds: number): Promise<void>
  told(): EngineTold
}
/** A picture of the worker that draws. */
export interface Drawn {
  from: number
  /** When it went to the page, and when the card had drawn it. */
  at: number
  done: number
  isLoading: boolean
  frame: number
  /** Milliseconds since the picture before it in which tapes were taken in */
  takes: number
  /** Programs that were begun since then, by the lengths of their two sources, and milliseconds in which one was waited for */
  programs: string[]
  waits: number
  /** Milliseconds in which pictures went to the card, and how many */
  sends: number
  textures: number
}

/** A bit of the picture that nobody sees: when it was begun, how long this worker and then the card had to do with it, and how much was done behind it. The first is what was done for all of them, and its programs were built by `from` of the second. */
export type Rehearsed = [from: number, took: number, card: number, done: number, programs: number]

export function listenToEngine(): Heard {
  const { G, GameMessage_Type, KindOfType } = Engine, logic = G.TheGameLogic!, display = G.TheDisplay!, engine = G.TheGameEngine!, now = (): number => performance.timeOrigin + performance.now()
  let deeds: Deed[] = [], clickedAt = 0, hasLoaded = false, seenAt = 0, orderedAt = 0, obeyedAt = 0
  const time = <K extends string>(object: object, name: K, what: string, number: () => number): void => {
    const all = object as Record<K, (...words: unknown[]) => unknown>, own = all[name]
    all[name] = function (this: unknown, ...words: unknown[]) {
      const from = now()
      try {
        return own.apply(this, words)
      } finally {
        deeds.push([what, from, now() - from, number()])
      }
    }
  }
  const frame = (): number => logic.getFrame()
  /** The builder who was sent away, and how he stood then */
  let unit = 0, stood: number[] = []
  const standsNow = (): number[] => [...logic.findObjectByID(unit)?.getTransformMatrix().Row ?? stood]
  const elsewhere = engine.m_logicElsewhere as { UPDATE(...words: unknown[]): void; prepare?(): void } | null, runs = (elsewhere ?? logic) as { UPDATE(...words: unknown[]): void }, update = runs.UPDATE
  runs.UPDATE = function (...words: unknown[]) {
    const from = now()
    update.apply(this, words)
    deeds.push(['logic', from, now() - from, frame()])
  }
  if (elsewhere?.prepare) time(elsewhere, 'prepare', 'Rust begins', frame)
  time(engine, 'update', 'round', () => {
    if (orderedAt > 0 && obeyedAt === 0 && standsNow().some((it, i) => it !== stood[i])) obeyedAt = now()
    return frame()
  })
  time(display, 'draw', 'picture', () => (logic.isLoadingMap() ? -1 : frame()))
  time(G.TheAudio!, 'UPDATE', 'sound', frame)
  const { updateLoadProgress } = logic
  logic.updateLoadProgress = function (progress) {
    deeds.push(['step', now(), 0, progress])
    hasLoaded = true
    updateLoadProgress.call(this, progress)
  }
  new BroadcastChannel('first picture').onmessage = () => {
    if (seenAt > 0 || clickedAt === 0 || !hasLoaded || logic.isLoadingMap() || logic.getFrame() === 0) return // The battle behind the menu has pictures too.
    seenAt = now()
    const player = G.ThePlayerList!.getLocalPlayer()!
    let who = logic.getFirstObject()
    while (who && !(who.getControllingPlayer() === player && who.isKindOf(KindOfType.KINDOF_DOZER))) who = who.getNextObject()
    if (!who) return
    const at = who.getPosition()!.clone()
    at.x += 60
    const choose = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)!
    choose.appendBooleanArgument(true)
    choose.appendObjectIDArgument(who.getID())
    G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO)!.appendLocationArgument(at)
    unit = who.getID()
    stood = standsNow()
    orderedAt = now()
  }
  return {
    clicked() {
      deeds = []
      seenAt = orderedAt = obeyedAt = 0
      hasLoaded = false
      clickedAt = now()
    },
    async seen(seconds) { while (seenAt === 0 || now() < seenAt + 1000 * seconds) await new Promise(done => setTimeout(done, 100)) },
    told: () => ({ clickedAt, deeds, orderedAt, obeyedAt }),
  }
}

export function listenToScreen(): void {
  const { player } = self as unknown as { player: import('../../src/browser/d3d8play.ts').Player }, { gl } = player.d3d, now = (): number => performance.timeOrigin + performance.now(), tell = new BroadcastChannel('first picture')
  let drawn: Drawn[] = [], takes = 0, programs: string[] = [], waits = 0, sends = 0, textures = 0, hasLoaded = false
  const time = (name: string, add: (ms: number) => void): void => {
    const all = gl as unknown as Record<string, (...words: unknown[]) => unknown>, own = all[name]!
    all[name] = (...words) => {
      const from = performance.now()
      try {
        return own.apply(gl, words)
      } finally {
        add(performance.now() - from)
      }
    }
  }
  time('linkProgram', ms => void (waits += ms))
  const { linkProgram } = gl
  gl.linkProgram = program => {
    programs.push(gl.getAttachedShaders(program)!.map(shader => gl.getShaderSource(shader)?.length ?? 0).join('/'))
    linkProgram(program)
  }
  for (const name of ['getProgramParameter', 'getShaderParameter', 'getUniformLocation', 'getActiveUniform', 'getUniformBlockIndex']) time(name, ms => void (waits += ms))
  for (const name of ['texImage2D', 'texSubImage2D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'texStorage2D', 'texSubImage3D', 'compressedTexSubImage3D', 'generateMipmap']) time(name, ms => void (textures++, sends += ms))
  const { take, draw, rehearse, rehearseOn } = player, rehearsed: Rehearsed[] = []
  player.rehearse = function (...words) {
    const from = now(), before = programs.length
    rehearse.apply(this, words)
    rehearsed.push([from, now() - from, 0, 0, programs.length - before])
  }
  player.rehearseOn = function () {
    const from = now(), before = waits, done = rehearseOn.call(this), at = now(), one: Rehearsed = [from, at - from, 0, done, waits - before], fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    rehearsed.push(one)
    const look = (): void => {
      if (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(look, 1)
      gl.deleteSync(fence)
      one[2] = now() - at
    }
    setTimeout(look, 0)
    return done
  }
  player.take = function (tape) {
    const from = performance.now()
    take.call(this, tape)
    takes += performance.now() - from
  }
  player.draw = function (phase, camera) {
    const from = now()
    draw.call(this, phase, camera)
    const what = this.tape?.time, one: Drawn = { from, at: now(), done: 0, isLoading: what?.isAtOnce ?? true, frame: what?.frame ?? 0, takes, programs, waits, sends, textures }, fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    takes = waits = sends = textures = 0
    programs = []
    drawn.push(one)
    if (one.isLoading) hasLoaded = true
    else if (hasLoaded) tell.postMessage(null)
    const look = (): void => {
      if (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(look, 2)
      gl.deleteSync(fence)
      one.done = now()
    }
    setTimeout(look, 0)
  }
  Object.assign(self, { toldByScreen: () => (hasLoaded = false, { drawn: drawn.splice(0), rehearsed: rehearsed.splice(0) }) })
}

export function listenToPage(): void {
  const now = (): number => performance.timeOrigin + performance.now(), { prototype } = ImageBitmapRenderingContext, { transferFromImageBitmap } = prototype
  let shown: number[] = []
  prototype.transferFromImageBitmap = function (picture: ImageBitmap | null) {
    transferFromImageBitmap.call(this, picture)
    shown.push(now())
  }
  Object.assign(window, { toldByPage: () => shown.splice(0) })
}

const s = (ms: number): string => (ms / 1000).toFixed(2)

/** Milliseconds by what was done between two moments. A round has the logic and the picture in it, and what else it does is its own. */
function doneBetween(deeds: readonly Deed[], from: number, to: number): string {
  const sums = new Map<string, number>()
  const within = ([, begun, took]: Deed): number => Math.max(0, Math.min(to, begun + took) - Math.max(from, begun))
  for (const deed of deeds) if (within(deed) > 0) sums.set(deed[0], (sums.get(deed[0]) ?? 0) + within(deed))
  const round = sums.get('round') ?? 0, inside = (sums.get('logic') ?? 0) + (sums.get('picture') ?? 0) + (sums.get('sound') ?? 0)
  sums.set('round', Math.max(0, round - inside))
  if (sums.has('Rust begins')) sums.set('logic', (sums.get('logic') ?? 0) - sums.get('Rust begins')!)
  sums.set('between rounds', Math.max(0, to - from - Math.max(round, inside)))
  return [...sums].filter(([, ms]) => ms >= 10).sort((a, b) => b[1] - a[1]).map(([what, ms]) => `${what} ${ms.toFixed(0)}`).join(', ')
}

/** What was seen, as text, and the longest gap between two pictures from the last one of the loading screen on. */
export function describe({ engine, drawn, rehearsed, shown }: { engine: EngineTold; drawn: Drawn[]; rehearsed: Rehearsed[]; shown: number[] }, seconds: number, least: number): { text: string; longest: number; numbers: Record<string, number> } {
  const { clickedAt, deeds, orderedAt, obeyedAt } = engine, of = (time: number): number => time - clickedAt
  /** When the page had it, and the card had drawn it. They come in the order in which they were drawn. */
  let last = -1
  const paired = drawn.map(one => {
    const at = shown.findIndex((time, i) => i > last && time >= one.from - 1)
    if (at >= 0) last = at
    return { ...one, had: shown[at] ?? one.at, seen: Math.max(one.done, shown[at] ?? one.at) }
  })
  const since = paired.filter(({ at }) => at >= clickedAt), pictures = since.slice(Math.max(0, since.findIndex(({ isLoading }) => isLoading))), begins = pictures.findIndex(({ isLoading }) => !isLoading), seen = pictures[begins]?.seen ?? NaN
  if (begins < 0) return { text: '  no picture of the game', longest: Infinity, numbers: {} }
  const loaded = deeds.find(([what, , , progress]) => what === 'step' && progress >= 100)?.[1] ?? clickedAt
  const gaps = pictures.slice(1).map((next, i) => ({ before: pictures[i]!, next, ms: next.seen - pictures[i]!.seen, at: i + 1 })).filter(({ next }) => next.seen <= seen + 1000 * seconds)
  const behind = gaps.filter(({ at }) => at > begins), fade = gaps.find(({ at }) => at === begins)?.ms ?? 0, loading = gaps.filter(({ at }) => at < begins)
  const longest = (list: typeof gaps): number => Math.max(0, ...list.map(({ ms }) => ms))
  const numbers = {
    loaded: of(loaded), loading: longest(loading), fade, first: of(seen), tenth: of(pictures[begins + 9]?.seen ?? NaN), longest: longest(behind), ordered: orderedAt ? of(orderedAt) : NaN, obeyed: obeyedAt ? of(obeyedAt) : NaN,
    slow: behind.filter(({ ms }) => ms > 250).length, lost: behind.filter(({ ms }) => ms > 250).reduce((sum, { ms }) => sum + ms, 0),
  }
  const lines = [
    `  map loaded after ${s(numbers.loaded)} s, first picture of the game after ${s(numbers.first)}, the tenth after ${s(numbers.tenth)}; whom one sends away at ${s(numbers.ordered)} moves at ${s(numbers.obeyed)}`,
    `  longest time without a picture: while it loads ${s(numbers.loading)}, from the last one of the loading screen to the first of the game ${s(fade)}, in the ${seconds} s behind that ${s(numbers.longest)} (${numbers.slow} longer than 0.25, ${s(numbers.lost)} s together)`,
  ]
  if (rehearsed.length > 1) {
    const [first, ...bits] = rehearsed as [Rehearsed, ...Rehearsed[]], last = bits.at(-1)!, dear = bits.toSorted((a, b) => b[1] + b[2] - a[1] - a[2]).slice(0, 5)
    lines.push(`  rehearsal from ${s(of(first[0]))} to ${s(of(last[0] + last[1] + last[2]))}: taken in ${first[1].toFixed(0)} ms, ${first[4]} programs built by ${s(of(bits[0]![0]))}, ${bits.length} bits; the dearest: ${dear.map(([, took, card, done, waits]) => `${(took + card).toFixed(0)} (programs ${waits.toFixed(0)}, card ${card.toFixed(0)}, until ${(100 * done).toFixed(0)} %)`).join(', ')}`)
  }
  for (const { before, next, ms, at } of gaps.filter(({ ms, at }) => at === begins || ms > least).slice(0, 12)) {
    lines.push(`  ${s(of(before.seen))} to ${s(of(next.seen))}: ${ms.toFixed(0).padStart(5)} ms, ${next.isLoading ? 'loading' : `${before.isLoading ? 'loading' : `frame ${before.frame}`} > ${next.frame} (picture ${at - begins + 1})`}. Engine: ${doneBetween(deeds, before.at, next.from)}. Drawn in ${(next.at - next.from).toFixed(0)}, card ${(next.done - next.at).toFixed(0)}, page ${(next.had - next.at).toFixed(0)}, tapes ${next.takes.toFixed(0)}; ${next.programs.length} programs (${next.programs.slice(0, 8).join(' ')}) waited ${next.waits.toFixed(0)}, ${next.textures} pictures sent in ${next.sends.toFixed(0)}`)
  }
  return { text: lines.join('\n'), longest: Math.max(longest(behind), fade), numbers }
}
