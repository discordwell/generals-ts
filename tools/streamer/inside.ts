// What tools/streamer.ts asks the workers of a page. Each of these runs there, so none needs anything of this file.

declare const Engine: typeof import('../../src/engine/all.ts')
declare const guest: import('../../src/guest/match.ts').GuestMatch | null | undefined
declare const card: import('../idlecard.ts').IdleCard

/** What has been seen since somebody asked last. Times are milliseconds of the machine's clock. */
export interface Seen {
  /** Ten times a second: how many frames have been shown, and how many the newest letter has */
  frames: [at: number, shown: number, newest: number][]
  /** When a picture was made in which the chosen unit had moved for the first time after a click */
  moved: number[]
}
declare const seen: Seen
/** The unit whose first movement is waited for, and where it stood. */
declare let chosen: { id: number; from: readonly [x: number, y: number, angle: number] | null } | null

/** In the worker with the engine. */
export function watchEngine(): void {
  const { G } = Engine, pacer = G.TheFramePacer!, moveOut = pacer.moveOut.bind(pacer), now = (): number => performance.timeOrigin + performance.now(), display = G.TheDisplay!, draw = display.DRAW.bind(display), between = display.drawBetween.bind(display)
  Object.assign(self, { seen: { frames: [], moved: [] } satisfies Seen, chosen: null })
  setInterval(() => {
    const letters = guest?.letters, shown = letters ? letters.before + letters.ran : G.TheGameLogic!.getFrame()
    seen.frames.push([now(), shown, letters?.guest?.frame ?? shown])
  }, 100)
  let has = false
  /** Where the model of the unit stands and looks: before it goes it turns. */
  pacer.moveOut = () => {
    moveOut()
    const matrix = chosen && G.TheGameLogic!.findObjectByID(chosen.id)?.getDrawable()?.getDrawModules().find(module => module instanceof Engine.W3DModelDraw)?.getRenderObject()?.Get_Transform() as { Row: ArrayLike<number> } | undefined
    if (!matrix) return void (has = false)
    const at = [matrix.Row[3]!, matrix.Row[7]!, Math.atan2(matrix.Row[4]!, matrix.Row[0]!)] as const, from = chosen!.from ??= at
    has = Math.hypot(at[0] - from[0], at[1] - from[1], 10 * Math.sin(at[2] - from[2])) > 0.05
  }
  const look = (): void => {
    if (!has || !chosen) return
    seen.moved.push(now())
    chosen = null
    has = false
  }
  display.DRAW = () => (draw(), look())
  display.drawBetween = () => (between(), look())
}
/** In the page, whose canvas and mouse go by the size of a picture: each is as large as the screen, whatever watchPainter() hands over. */
export function takeBars([width, height]: [width: number, height: number]): void {
  Object.defineProperties(ImageBitmap.prototype, { width: { get: () => width }, height: { get: () => height } })
}
/** In the worker that draws: when each picture was made. In its place the page gets its number, as bars over the whole width, by the way of any picture. */
export function watchPainter(bars: number): void {
  const WIDE = 20, TALL = WIDE * bars * 9 / 16, pictures: number[] = [], paper = new OffscreenCanvas(bars * WIDE, TALL), pen = paper.getContext('2d')!, present = card.present.bind(card)
  Object.assign(self, { madeAt: pictures })
  let number = 0
  card.present = () => {
    present()
    card.pictures.length = 0
    pictures.push(performance.timeOrigin + performance.now())
    number = (number + 1) % 4096
    const bits = Array.from({ length: 12 }, (_, i) => number >> i & 1)
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, bars * WIDE, TALL)
    pen.fillStyle = '#fff'
    for (const [i, is] of [1, ...bits, bits.reduce((sum, bit) => sum ^ bit, 0), 0, 1].entries()) if (is) pen.fillRect(i * WIDE, 0, WIDE, TALL)
    const picture = paper.transferToImageBitmap()
    ;(self as unknown as Worker).postMessage(['picture', picture], [picture])
  }
}

/** Chooses one of his units that has stood for a while, and looks at it. False when there is none. */
export function chooseIdle(): boolean {
  const { G, GameMessage_Type, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, view = G.TheTacticalView!, here = new Engine.Coord3D()
  const stood = ((self as unknown as { stood?: Map<number, [number, number, number]> }).stood ??= new Map()), now = performance.now()
  view.getPosition(here)
  let best: import('../../src/engine/all.ts').Object | null = null, near = Infinity
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    if (object.getControllingPlayer() !== me || object.isKindOf(KindOfType.KINDOF_STRUCTURE) || object.isKindOf(KindOfType.KINDOF_AIRCRAFT) || !(object.isKindOf(KindOfType.KINDOF_INFANTRY) || object.isKindOf(KindOfType.KINDOF_VEHICLE)) || object.getContainedBy() || object.isEffectivelyDead()) continue
    const { x, y } = object.getPosition()!, id = object.getID(), before = stood.get(id)
    if (!before || Math.hypot(before[0] - x, before[1] - y) > 0.5) {
      stood.set(id, [x, y, now])
      continue
    }
    const far = Math.hypot(here.x - x, here.y - y)
    if (now - before[2] > 2000 && far < near) [best, near] = [object, far]
  }
  if (!best) return false
  stood.delete(best.getID())
  G.TheInGameUI!.deselectAllDrawables()
  const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
  message.appendBooleanArgument(true)
  message.appendObjectIDArgument(best.getID())
  G.TheInGameUI!.selectDrawable(best.getDrawable()!)
  view.lookAt(best.getPosition()!)
  chosen = { id: best.getID(), from: null }
  return true
}
/** Where a click gives an order and chooses nothing: a place of the picture, near its middle, with nothing on it. In parts of its width and height. */
export function freeGround(turn: number): [number, number] {
  const { G, ICoord2D } = Engine, view = G.TheTacticalView!, width = view.getWidth(), height = view.getHeight()
  for (let i = 0; i < 40; i++) {
    const angle = 2.4 * (turn + i), x = 0.5 + 0.13 * Math.cos(angle), y = 0.42 + 0.14 * Math.sin(angle)
    if (!view.pickDrawable(new ICoord2D(Math.round(x * width), Math.round(y * height)), false, 0xffffffff as never)) return [x, y * height / G.TheDisplay!.getHeight()]
  }
  return [0.5, 0.25]
}
