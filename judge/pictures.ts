// Holds our pictures against the reference's.
//
//   node judge/pictures.ts REFERENCE OUT --game FOLDER [--draw new] [--draws] [--browser chromium] [--settings JSON] [--generals]   takes from our page what the reference was asked for, and compares
//   node judge/pictures.ts REFERENCE OUT                                               only compares the pictures that lie in both folders
//
// REFERENCE is a folder with what the reference drew (tools/original/pictures.patch): orders.txt, a recording if it played one, pictures.txt, and NAME.png for each picture. OUT gets the same from our page, and
// sheet-1.png and so on: a row for each picture, on the left ours, then the reference's, then the difference, four times as strong. Pictures of the game stay out of the repository: below build/.
//
// For each picture and for each of its twelve parts (A to D from left to right, 1 to 3 from above) it writes the mean difference of a colour, 0 to 255. "far" is the share of points in which a colour differs by more
// than 32. The line below, if there is one, says what the engines themselves have otherwise: the frame, the clocks, the number of random numbers that the picture took, the camera.
// --draw new: the pictures are those of the worker that draws (docs/two-threads.md). REFERENCE can be the OUT of a run without it, with its orders.txt.
// --settings are those of src/browser/page/settings.ts; without them all is as in the original. --draws writes client-draws.txt as the reference does: who asked for random numbers of the client between two pictures.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { openGame, type GameOptions } from '../tools/play.ts'
import type { IDirect3DDevice8, IDirect3DSurface8 } from '../src/engine/d3d8.ts'
import { type EffectOrders, prepareEffectOrders } from './pictures-effects.ts'
import { type ObjectOrders, prepareObjectOrders } from './pictures-objects.ts'
import { compareLists, prepareWindowOrders, type WindowOrders } from './pictures-windows.ts'
import { type Picture, readPng, writePng } from './png.ts'

declare const Engine: typeof import('../src/engine/all.ts')

// ----------------------------------------------------------- what runs in the worker

interface Order { moment: string, when: number, what: string, rest: string }
/** Without `bgra` the worker that draws has the picture: that of the newest tape, which shows this frame. */
interface Shot { name: string, line: string, frame: number, crop: number[], drawers: [string, number][], width: number, height: number, bgra: string }
interface Player { settings: string, step(milliseconds: number): { shots: Shot[], lists: ReturnType<WindowOrders['take']>, effects: string, where: string, isDone: boolean } }
declare let picturePlayer: Player
/** Of judge/pictures-effects.ts */
declare const effectOrders: EffectOrders
/** Of judge/pictures-objects.ts */
declare const objectOrders: ObjectOrders
/** Of judge/pictures-windows.ts */
declare const windowOrders: WindowOrders

/** Carries the orders out in the worker of a page that is held. The same as Pictures.inl of the reference, order for order. */
function preparePlayer({ orders, recording, named, settings }: { orders: Order[], recording: string | null, named: boolean, settings: string[] }): void {
  const { G, Clock, WinMainFile, W3DView, Vector3, DX8Wrapper, WW3D } = Engine
  const shots: Shot[] = []
  let next = 0
  let frame = 0
  let draws = 0
  let loadDraws = 0
  let camera: number[] | null = null
  let mouse: [number, number] = [0, 0]
  let buttons = 0

  let isCounting = false
  /** How many random numbers the client has taken since the game began: from the state that its seed gives, on to the state of now. -1 behind an order "seed", when that leads nowhere. */
  let isCountable = true
  const countClientDraws = (): number => {
    if (!isCountable) return -1
    const { RandomValue } = Engine
    const seeds = ['theGameClientSeed', 'theGameAudioSeed', 'theGameLogicSeed'] as const
    const kept = seeds.map(name => RandomValue[name].slice())
    isCounting = true
    Engine.InitRandom(RandomValue.theGameLogicBaseSeed)
    const now = kept[0]!
    let count = 0
    while (count < 5e6 && !now.every((word, at) => word === RandomValue.theGameClientSeed[at])) {
      Engine.GetGameClientRandomValue(0, 1)
      count++
    }
    isCounting = false
    seeds.forEach((name, at) => RandomValue[name].set(kept[at]!))
    isCountable = count < 5e6
    return isCountable ? count : -1
  }
  const isLoading = (): boolean => G.TheWritableGlobalData!.m_loadScreenRender === true
  const isDue = ({ moment, when }: Order): boolean => {
    if (moment === 'draw') return draws >= when
    if (moment === 'load') return isLoading() && loadDraws >= when
    if (isLoading() || !G.TheGameLogic!.isInGame()) return false
    if (hasBegun) return false
    return G.TheGameLogic!.isInShellGame() === (moment === 'shell') && G.TheGameLogic!.getFrame() >= when
  }

  const setCamera = (on: number[] | null): void => {
    camera = on
    const view = G.TheTacticalView as InstanceType<typeof W3DView>
    view.m_isCameraSlaved = on !== null // so that the camera is set anew with each frame
    if (on === null) view.forceRedraw()
    ;(G.TheRadar as InstanceType<typeof Engine.W3DRadar>).m_reconstructViewBox = true // It looks at zoom and angle, which stay.
  }
  const build = W3DView.prototype.buildCameraTransform
  W3DView.prototype.buildCameraTransform = function (transform) {
    if (camera === null) return build.call(this, transform)
    const degree = Math.PI / 180
    const [x, y, angle, pitch, distance] = [Math.fround(camera[0]!), Math.fround(camera[1]!), camera[2]! * degree, camera[3]! * degree, camera[4]!]
    const target = new Vector3(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
    const source = new Vector3(Math.fround(target.X + distance * Math.cos(pitch) * Math.sin(angle)), Math.fround(target.Y - distance * Math.cos(pitch) * Math.cos(angle)), Math.fround(target.Z + distance * Math.sin(pitch)))
    transform.Make_Identity()
    transform.Look_At(source, target, 0)
    this.m_3DCamera!.Set_Clip_Planes(Engine.MAP_XY_FACTOR, distance > 535 ? 12000 : 1200)
  }

  /** Another worker draws: --draw new */
  const isElsewhere = 'recorder' in globalThis
  /** The picture that has just been drawn, or the part of it that somebody wants. */
  const read = (): Pick<Shot, 'width' | 'height' | 'bgra'> => {
    const device = DX8Wrapper._Get_D3D_Device8()!
    const target = Engine.ref<IDirect3DSurface8 | null>(null)
    const copy = Engine.ref<IDirect3DSurface8 | null>(null)
    device.GetRenderTarget(target)
    const desc = new Engine.D3DSURFACE_DESC()
    target.value!.GetDesc(desc)
    device.CreateImageSurface(desc.Width, desc.Height, desc.Format, copy)
    device.CopyRects(target.value!, null, 0, copy.value!, null)
    const rect = new Engine.D3DLOCKED_RECT()
    copy.value!.LockRect(rect, null, Engine.D3DLOCK_READONLY)
    const [left, top] = effectOrders.crop as [number, number]
    const [width, height] = [effectOrders.crop[2] || desc.Width, effectOrders.crop[3] || desc.Height]
    const from = rect.offset + top * rect.Pitch + left * 4
    const bytes = new Uint8Array(width * height * 4)
    for (let y = 0; y < height; y++) bytes.set(rect.u8.subarray(from + y * rect.Pitch, from + y * rect.Pitch + width * 4), y * width * 4)
    copy.value!.UnlockRect()
    copy.value!.Release()
    target.value!.Release()
    let text = ''
    for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
    return { width, height, bgra: btoa(text) }
  }
  const takePicture = (name: string): void => {
    const { width, height, bgra } = isElsewhere ? { width: 0, height: 0, bgra: '' } : read()
    const particles = G.TheParticleSystemManager!
    const place = [...(G.TheTacticalView as InstanceType<typeof W3DView>).m_3DCamera!.Get_Transform().Row]
    shots.push({
      name, drawers: [...drawers], width, height, bgra, crop: effectOrders.crop, frame: G.TheFramePacer!.m_ran,
      line: `${name} draw ${draws} frame ${G.TheGameLogic!.getFrame()} clock ${Clock.timeGetTime()} sync ${WW3D.Get_Sync_Time()} client-draws ${countClientDraws()} systems ${particles.getParticleSystemCount()} particles ${particles.getParticleCount()} on-screen ${particles.getOnScreenParticleCount()} camera ${place.map(value => Number(value.toPrecision(9))).join(' ')}`,
    })
    drawers.clear()
  }

  const post = (message: number, wParam: number, [x, y]: [number, number]): void => Engine.PostMessage(message, wParam, ((y & 0xffff) << 16) | (x & 0xffff), Clock.timeGetTime())
  // The page has one keyboard, whoever asks for it.
  const keyboard = Engine.DInput.DirectInput8Create!()!.CreateDevice() as unknown as { add(key: number, isDown: boolean): void }
  /** A key by SDL's name, as the reference takes it: A, 5, F9, Escape, Left Ctrl, Keypad 5. */
  const keyOf = (name: string): number => {
    const short: Record<string, string> = { ESCAPE: 'ESC', RETURN: 'ENTER', DELETE: 'DEL', INSERT: 'INS', PAGEUP: 'PGUP', PAGEDOWN: 'PGDN' }
    const upper = name.toUpperCase().replace(/^(L|R)(?:EFT|IGHT) (?=.)/, '$1').replace(/^KEYPAD /, 'KP')
    const key = (Engine.KeyDefType as Record<string, number>)[`KEY_${short[upper] ?? upper}`]
    if (key === undefined) throw new Error(`no such key here: ${name}`)
    return key
  }
  const BUTTONS: Record<number, [number, number, number]> = { 1: [Engine.WM_LBUTTONDOWN, Engine.WM_LBUTTONUP, 1], 2: [Engine.WM_MBUTTONDOWN, Engine.WM_MBUTTONUP, 16], 3: [Engine.WM_RBUTTONDOWN, Engine.WM_RBUTTONUP, 2] }

  /** An order has begun a game, and until its first loading screen the frame is that of the game before. */
  let hasBegun = false
  const startSkirmish = (rest: string): void => {
    hasBegun = true
    const [, seed, options] = /^(\d+)\s+(.*)$/.exec(rest)!
    const game = (G.TheSkirmishGameInfo ??= new Engine.SkirmishGameInfo())
    game.init()
    game.clearSlotList()
    game.reset()
    game.enterGame()
    if (!Engine.ParseAsciiStringToGameInfo(game, options!)) throw new Error('the options of the skirmish were not understood')
    game.setSeed(Number(seed))
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    G.TheWritableGlobalData!.m_mapName = game.getMap()
    game.startGame(0)
    Engine.InitRandom(game.getSeed())
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_NEW_GAME)
    message.appendIntegerArgument(Engine.GAME_SKIRMISH)
    message.appendIntegerArgument(Engine.GameDifficulty.DIFFICULTY_NORMAL)
    message.appendIntegerArgument(0)
    message.appendIntegerArgument(30)
  }

  const startMission = (rest: string): void => {
    hasBegun = true
    const [, seed, map] = /^(\d+)\s+(.*)$/.exec(rest)!
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    G.TheWritableGlobalData!.m_pendingFile = `Maps\\${map}\\${map}.map`
    Engine.InitRandom(Number(seed))
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_NEW_GAME)
    message.appendIntegerArgument(Engine.GAME_SINGLE_PLAYER)
    message.appendIntegerArgument(Engine.GameDifficulty.DIFFICULTY_NORMAL)
    message.appendIntegerArgument(0)
  }

  const startReplay = (file: string): void => {
    hasBegun = true
    if (!G.TheRecorder!.playbackFile(file)) throw new Error('the recording cannot be opened')
    Engine.InitRandom(Engine.GetGameLogicRandomSeed())
  }

  const carryOut = ({ what, rest }: Order): void => {
    const numbers = rest.split(/\s+/).map(Number)
    if (what === 'picture') takePicture(rest)
    else if (what === 'camera') setCamera(rest === 'off' ? null : numbers)
    else if (what === 'move') post(Engine.WM_MOUSEMOVE, buttons, (mouse = [numbers[0]!, numbers[1]!]))
    else if (what === 'over') post(Engine.WM_MOUSEMOVE, buttons, (mouse = windowOrders.middleOf(rest) ?? mouse))
    else if (what === 'down' || what === 'up') {
      const [down, up, bit] = BUTTONS[numbers[0]!]!
      buttons = what === 'down' ? buttons | bit : buttons & ~bit
      post(what === 'down' ? down : up, buttons, mouse)
    } else if (what === 'key' || what === 'release') keyboard.add(keyOf(rest), what === 'key')
    else if (what === 'wheel') post(Engine.WM_MOUSEWHEEL, (numbers[0]! * 120) << 16, mouse)
    else if (what === 'replay') startReplay(rest)
    else if (what === 'skirmish') startSkirmish(rest)
    else if (what === 'mission') startMission(rest)
    else if (what === 'reveal') G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    else if (what === 'objects') return // The reference writes a list of them, for whoever looks for a place.
    else if (!objectOrders.carryOut(what, rest) && !windowOrders.carryOut(what, rest) && !effectOrders.carryOut(what, rest)) throw new Error(`no such order here: ${what}`)
  }

  // Who asks for the client's random numbers: each request reads this field once.
  const drawers = new Map<string, number>()
  const seed = Engine.RandomValue.theGameClientSeed
  if (named) {
    Object.defineProperty(Engine.RandomValue, 'theGameClientSeed', {
      get() {
        if (isCounting) return seed
        const callers = new Error().stack!.split('\n').slice(2, 5).map(line => /at (?:new )?(\S+)/.exec(line)?.[1] ?? '')
        const caller = callers.filter(name => !/Random/.test(name)).slice(0, 2).join(' < ')
        if (caller) drawers.set(caller, (drawers.get(caller) ?? 0) + 1)
        return seed
      },
    })
  }

  // The crate shows an animation between two frames of its file as well. The engine does not, and it is held against that.
  const writer = (Engine.Crate.rows as unknown as { writer: { add(thing: { Compute_Current_Frame?(): number }, ...more: unknown[]): void } } | null)?.writer
  if (writer) {
    const { add } = writer
    writer.add = function (thing, ...more) {
      const own = thing.Compute_Current_Frame
      if (own) thing.Compute_Current_Frame = () => Engine.WWMath.Float_To_Long(own.call(thing))
      add.call(this, thing, ...more)
      if (own) Reflect.deleteProperty(thing, 'Compute_Current_Frame')
    }
  }

  let isDrawing = true
  let drawnAt = 0
  const drawn = (): void => {
    draws++
    drawnAt = frame
    windowOrders.drawn()
    if (isLoading()) {
      loadDraws++
      hasBegun = false
    }
    while (next < orders.length && isDue(orders[next]!)) carryOut(orders[next++]!)
  }

  // No films before the menu, as with the reference's -nologo.
  const data = G.TheWritableGlobalData!
  Engine.OptionsMenuFile.windowSize = null // The reference has no window whose size a picture could follow.
  data.m_playIntro = data.m_playSizzle = false
  data.m_afterIntro = true
  post(Engine.WM_MOUSEMOVE, 0, (mouse = [400, 10])) // Out of the way, and not at an edge, where the view would move.
  // Whoever waits for the clock long enough gets it to move all the same.
  let time = 100000
  let asked = 0
  Clock.timeGetTime = () => (++asked % 100000 === 0 ? ++time : time)
  if (recording !== null) {
    const bytes = Uint8Array.from(atob(recording), letter => letter.charCodeAt(0))
    Engine.mountFolder(G.TheRecorder!.getReplayDir(), {
      list: () => [{ name: 'game.rep', isDirectory: false, size: bytes.length, time: 0 }],
      read(_path, offset, buffer) {
        const part = bytes.subarray(offset, offset + buffer.length)
        buffer.set(part)
        return part.length
      },
    })
  }

  // What moves in draw() goes on also when nothing is drawn: the clock of the animations, the camera, the particles.
  G.TheFramePacer!.m_between = false
  const display = G.TheDisplay as unknown as { renderFrame(now: number): void }
  const renderFrame = display.renderFrame
  display.renderFrame = function (now) {
    if (isDrawing) renderFrame.call(this, now)
  }

  let hooked: IDirect3DDevice8 | null = null
  picturePlayer = {
    get settings() {
      const data = G.TheWritableGlobalData as unknown as Record<string, unknown>
      return settings.map(name => `${name} ${Number(Number(data[name]).toPrecision(6))}\n`).join('')
    },
    step(milliseconds) {
      const end = performance.now() + milliseconds
      while (next < orders.length && performance.now() < end) {
        const device = DX8Wrapper._Get_D3D_Device8()
        if (device && device !== hooked) {
          hooked = device
          const present = device.Present
          device.Present = function (...more) {
            drawn()
            return present.apply(this, more)
          }
        }
        objectOrders.beginFrame()
        effectOrders.beginFrame()
        frame++
        time = 100000 + Math.floor((frame * 1000) / 30)
        data.m_enableDynamicLOD = false // It goes by the time that a picture takes, and leaves particles out.
        asked = 0
        const { moment, when } = orders[next]!
        if (!isDrawing) drawnAt = frame
        const logic = G.TheGameLogic!
        isDrawing = hasBegun || moment === 'draw' || moment === 'load' || !logic.isInGame() || logic.isInShellGame() !== (moment === 'shell') || logic.getFrame() + objectOrders.ahead >= when
        WinMainFile.IsIconic = false
        G.TheGameEngine!.update()
        WinMainFile.IsIconic = true
        if (isElsewhere && shots.length > 0) break // before the next tape comes
        if (G.TheGameEngine!.isWaiting() && drawnAt !== frame) {
          drawnAt = frame
          break // The next picture of a film comes from the page, between two steps.
        }
        if (frame - drawnAt > 3000) throw new Error(`no picture for 3000 frames: ${DX8Wrapper._Get_D3D_Device8() ? 'the order is never due' : 'there is no Direct3D'}: ${JSON.stringify(orders[next])}`)
      }
      const order = orders[next]
      return { shots: shots.splice(0), lists: windowOrders.take(), effects: effectOrders.take(), where: `round ${frame}, picture ${draws}, frame ${G.TheGameLogic!.getFrame()} of the logic, next: ${order ? `${order.moment} ${order.when} ${order.what} ${order.rest}` : 'nothing'}`, isDone: !order }
    },
  }
}

/** In the worker that draws: this frame, or the part of it that somebody wants. */
async function readElsewhere({ frame, crop: [left, top, wide, high] }: { frame: number, crop: number[] }): Promise<Pick<Shot, 'width' | 'height' | 'bgra'>> {
  const { player } = globalThis as unknown as { player: Player2 }
  while (player.tape?.time?.frame !== frame) await new Promise(done => setTimeout(done, 5))
  const { gl } = player.d3d, canvas = gl.canvas as OffscreenCanvas
  const [width, height] = [wide || canvas.width, high || canvas.height]
  const bytes = new Uint8Array(width * height * 4)
  const hand = canvas.transferToImageBitmap
  canvas.transferToImageBitmap = function () {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    gl.readPixels(left!, canvas.height - top! - height, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    return hand.call(this)
  }
  player.draw(1)
  canvas.transferToImageBitmap = hand
  let text = ''
  for (let y = height - 1; y >= 0; y--) {
    const row = bytes.subarray(y * width * 4, (y + 1) * width * 4)
    for (let i = 0; i < row.length; i += 4) [row[i], row[i + 2]] = [row[i + 2]!, row[i]!]
    text += String.fromCharCode(...row)
  }
  return { width, height, bgra: btoa(text) }
}
interface Player2 { tape: { time: { frame: number } | null } | null, d3d: { gl: WebGL2RenderingContext }, draw(phase: number): void }

// ----------------------------------------------------------- the page

export interface PicturesOptions extends Pick<GameOptions, 'browser' | 'draw' | 'isGenerals' | 'settings' | 'onMessage'> {
  game: string
  /** Whether client-draws.txt says who asks for the client's random numbers, as the reference's does. */
  named?: boolean
}

/** The orders of a folder that tools of the reference have written, carried out in our page. */
async function takePictures(reference: string, out: string, { game: folder, ...options }: PicturesOptions): Promise<void> {
  const text = readFileSync(join(reference, 'orders.txt'), 'utf8')
  const [, width, height, words] = /^# (\d+)x(\d+) ?(.*)$/m.exec(text) ?? [null, '800', '600', '-noshellmap']
  const orders = text.split('\n').flatMap(line => {
    const found = /^\s*(\w+)\s+(\d+)\s+(\w+)\s*(.*?)\s*$/.exec(line)
    return found ? [{ moment: found[1]!, when: Number(found[2]), what: found[3]!, rest: found[4]! }] : []
  })
  const file = join(reference, 'game.rep')
  const recording = existsSync(file) ? readFileSync(file).toString('base64') : null
  const game = await openGame(folder, { ...options, isDrawn: true, rust: '0', draw: options.draw ?? 'old', width: Number(width), height: Number(height), words: words!.split(' ').filter(word => word !== ''), held: true })
  const lines: string[] = []
  let settings = ''
  rmSync(join(out, 'effects.txt'), { force: true })
  const drawers: string[] = []
  try {
    await game.until(0)
    await game.worker.evaluate(prepareObjectOrders)
    await game.worker.evaluate(prepareEffectOrders)
    await game.worker.evaluate(prepareWindowOrders)
    await game.worker.evaluate(preparePlayer, { orders, recording, named: options.named ?? false, settings: [...settingsOf(reference).keys()] })
    let said = Date.now()
    for (;;) {
      const { shots, lists, effects, where, isDone } = await game.ask(() => picturePlayer.step(1000))
      if (effects !== '') appendFileSync(join(out, 'effects.txt'), effects)
      for (const { name, text } of lists) writeFileSync(join(out, `${name}.drawn.txt`), text)
      if (settings === '' && shots.length > 0) settings = await game.ask(() => picturePlayer.settings)
      for (const { name, line, drawers: of, ...shot } of shots) {
        const { width, height, bgra } = shot.bgra ? shot : await game.page.workers().find(worker => worker !== game.worker)!.evaluate(readElsewhere, shot)
        drawers.push(name, ...of.toSorted((a, b) => b[1] - a[1]).map(([who, count]) => `  ${count} ${who}`))
        const bytes = Buffer.from(bgra, 'base64')
        const rgb = new Uint8Array(width * height * 3)
        for (let i = 0, o = 0; o < rgb.length; i += 4, o += 3) {
          rgb[o] = bytes[i + 2]!
          rgb[o + 1] = bytes[i + 1]!
          rgb[o + 2] = bytes[i]!
        }
        writeFileSync(join(out, `${name}.png`), writePng({ width, height, rgb }))
        lines.push(line)
      }
      if (isDone) break
      if (shots.length > 0 || Date.now() - said < 30000) continue
      said = Date.now()
      console.log(where)
    }
    if (options.draw) {
      const unknown = await game.ask(() => Engine.Crate.rows && [...(Engine.Crate.rows as unknown as { models: { unknown: Map<string, number> } }).models.unknown])
      console.log(unknown ? `The crate has drawn. Models that it leaves to the engine: ${unknown.map(([why, count]) => `${count} for ${why}`).join(', ') || 'none'}` : 'The crate was not there: all is drawn from the tape.')
    }
  } finally {
    if (options.named) writeFileSync(join(out, 'client-draws.txt'), drawers.map(line => `${line}\n`).join(''))
    writeFileSync(join(out, 'settings.txt'), settings)
    writeFileSync(join(out, 'pictures.txt'), lines.map(line => `${line}\n`).join(''))
    await game.close()
  }
}

// ----------------------------------------------------------- the comparison

const COLUMNS = 4
const ROWS = 3
const FAR = 32

interface Compared { mean: number, far: number, parts: number[], difference: Picture }

export function compare(ours: Picture, theirs: Picture): Compared {
  const { width, height } = theirs
  if (ours.width !== width || ours.height !== height) throw new Error(`ours is ${ours.width}x${ours.height}, the reference's ${width}x${height}`)
  const sums = new Float64Array(COLUMNS * ROWS)
  const counts = new Uint32Array(COLUMNS * ROWS)
  const rgb = new Uint8Array(width * height * 3)
  let far = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3
      const part = Math.floor((y * ROWS) / height) * COLUMNS + Math.floor((x * COLUMNS) / width)
      let most = 0
      for (let k = at; k < at + 3; k++) {
        const difference = Math.abs(ours.rgb[k]! - theirs.rgb[k]!)
        rgb[k] = Math.min(255, difference * 4)
        sums[part]! += difference
        most = Math.max(most, difference)
      }
      counts[part]!++
      if (most > FAR) far++
    }
  }
  return { mean: sums.reduce((a, b) => a + b) / (width * height * 3), far: far / (width * height), parts: [...sums].map((sum, part) => sum / (counts[part]! * 3)), difference: { width, height, rgb } }
}

/** Pictures side by side, half as wide and half as high. */
function sheet(rows: Picture[][]): Picture {
  const GAP = 4
  const [w, h] = [rows[0]![0]!.width >> 1, rows[0]![0]!.height >> 1]
  const width = rows[0]!.length * (w + GAP) - GAP
  const height = rows.length * (h + GAP) - GAP
  const rgb = new Uint8Array(width * height * 3).fill(255)
  rows.forEach((row, down) => row.forEach((picture, right) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const to = ((down * (h + GAP) + y) * width + right * (w + GAP) + x) * 3
        for (let k = 0; k < 3; k++) {
          const from = (2 * y * picture.width + 2 * x) * 3 + k
          rgb[to + k] = (picture.rgb[from]! + picture.rgb[from + 3]! + picture.rgb[from + picture.width * 3]! + picture.rgb[from + picture.width * 3 + 3]! + 2) >> 2
        }
      }
    }
  }))
  return { width, height, rgb }
}

const linesOf = (folder: string): Map<string, string[]> => {
  const file = join(folder, 'pictures.txt')
  return new Map((existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []).filter(line => line !== '').map(line => [line.split(' ')[0]!, line.split(' ').slice(1)]))
}

/** What the options and the files have settled for the drawing: names of GlobalData and their numbers. */
const settingsOf = (folder: string): Map<string, string> => {
  const file = join(folder, 'settings.txt')
  return new Map((existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []).filter(line => line !== '').map(line => line.split(' ') as [string, string]))
}

/** What the engines say of a picture, where it is not the same: "clock 1 for 2". Numbers of the camera count from a thousandth on. */
function describeOther(ours: string[], theirs: string[]): string {
  const read = (words: string[]): Map<string, string> => {
    const camera = words.indexOf('camera')
    const named = new Map<string, string>()
    for (let at = 0; at < camera; at += 2) named.set(words[at]!, words[at + 1]!)
    words.slice(camera + 1).forEach((value, at) => named.set(`camera[${at >> 2}][${at & 3}]`, value))
    return named
  }
  const a = read(ours)
  const other = [...read(theirs)].filter(([name, value]) => name !== 'draw' && a.has(name) && (name.startsWith('camera') ? Math.abs(Number(a.get(name)) - Number(value)) > 0.001 : a.get(name) !== value))
  return other.map(([name, value]) => `${name} ${a.get(name)} for ${value}`).join(', ')
}

function comparePictures(reference: string, out: string): void {
  const [ours, theirs] = [linesOf(out), linesOf(reference)]
  const settings = settingsOf(out)
  const others = [...settingsOf(reference)].filter(([name, value]) => name !== 'm_terrainLOD' && settings.has(name) && settings.get(name) !== value) // GeneralsX counts the kinds of detail otherwise.
  if (others.length > 0) console.log(`settings: ${others.map(([name, value]) => `${name} ${settings.get(name)} for ${value}`).join(', ')}`)
  const names = readdirSync(reference).filter(name => name.endsWith('.png') && existsSync(join(out, name))).map(name => name.slice(0, -4))
  names.sort((a, b) => [...theirs.keys()].indexOf(a) - [...theirs.keys()].indexOf(b))
  const rows: Picture[][] = []
  for (const name of names) {
    const [a, b] = [readPng(readFileSync(join(out, `${name}.png`))), readPng(readFileSync(join(reference, `${name}.png`)))]
    const { mean, far, parts, difference } = compare(a, b)
    const letters = parts.map((value, part) => `${'ABCD'[part % COLUMNS]}${1 + Math.floor(part / COLUMNS)} ${value.toFixed(1)}`)
    console.log(`${name.padEnd(16)} mean ${mean.toFixed(2)}  far ${(100 * far).toFixed(1)} of 100  | ${letters.join('  ')}`)
    const other = describeOther(ours.get(name) ?? [], theirs.get(name) ?? [])
    if (other) console.log(`${' '.repeat(16)} ${other}`)
    rows.push([a, b, difference])
  }
  const PER_SHEET = 4
  for (let at = 0; at < rows.length; at += PER_SHEET) writeFileSync(join(out, `sheet-${at / PER_SHEET + 1}.png`), writePng(sheet(rows.slice(at, at + PER_SHEET))))
  for (const name of readdirSync(reference).filter(name => name.endsWith('.drawn.txt') && existsSync(join(out, name)))) {
    const lines = compareLists(readFileSync(join(out, name), 'utf8'), readFileSync(join(reference, name), 'utf8'))
    if (lines.length === 0) continue
    const MOST = 12
    console.log([`${name}: ${lines.length} lines differ`, ...lines.slice(0, MOST)].join('\n  '))
  }
  const missing = readdirSync(reference).filter(name => name.endsWith('.png') && !existsSync(join(out, name)))
  if (missing.length > 0) console.log(`not taken: ${missing.join(', ')}`)
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { game: { type: 'string' }, draw: { type: 'string' }, draws: { type: 'boolean', default: false }, browser: { type: 'string', default: 'chromium' }, settings: { type: 'string', default: '{}' }, generals: { type: 'boolean', default: false } } })
const [reference, out] = positionals
if (!reference || !out) throw new Error('usage: node judge/pictures.ts REFERENCE OUT [--game FOLDER], see the head of this file')
mkdirSync(out, { recursive: true })
const said = new Set<string>()
try {
  if (values.game) {
    await takePictures(reference, out, {
      game: values.game, draw: values.draw, isGenerals: values.generals, named: values.draws, settings: JSON.parse(values.settings) as NonNullable<GameOptions['settings']>, browser: values.browser as NonNullable<GameOptions['browser']>,
      onMessage(message) {
        if (!said.has(message) && said.size < 40) console.log(`[page] ${message.slice(0, 400)}`)
        said.add(message)
      },
    })
  }
} finally {
  comparePictures(reference, out)
}
