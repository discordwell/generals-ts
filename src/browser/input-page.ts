// The page's side of mouse and keyboard: what the browser tells becomes what Windows would tell, and goes to the worker. The pointer comes back from there. src/browser/input.ts is the other side.

import { KeyDefType } from '../engine/enums.ts'
import type { Cursor, CursorImage } from '../formats/ani.ts'
import { pointerScale } from './pointerscale.ts'
import type { Link } from './link.ts'

/**
 * `time` is in milliseconds since 1970, for the clocks of the page and of the worker began at different times. `x` and `y` are parts of the picture's width and height, for the page may not have
 * the picture of another size yet.
 */
export type InputMessage =
  /** `letter`: what stands on the key, if it is one from a to z. */
  | { kind: 'key'; key: number; isDown: boolean; letter?: string | undefined }
  /** The window has lost the keys. */
  | { kind: 'leave' }
  | { kind: 'text'; text: string; time: number }
  | { kind: 'composition'; text: string }
  | { kind: 'move'; x: number; y: number; time: number }
  | { kind: 'button'; button: Button; action: 'down' | 'up' | 'double'; x: number; y: number; time: number }
  | { kind: 'wheel'; notches: number; x: number; y: number; time: number }
  | { kind: 'caps'; isOn: boolean }
  | { kind: 'layout'; language: number }

export type PointerMessage =
  /** null is the pointer of the system. */
  | { kind: 'load'; id: number; cursor: Cursor | null }
  /** null hides it. */
  | { kind: 'show'; id: number | null }
  | { kind: 'typing'; isTyping: boolean }

const Button = { LEFT: 0, MIDDLE: 1, RIGHT: 2 } as const
export type Button = (typeof Button)[keyof typeof Button]

const K = KeyDefType
const isMac = /Mac/.test(navigator.platform)

/** KeyboardEvent.code, the place of a key, to its scan code. */
const Keys: Readonly<Record<string, number>> = {
  ...Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => [`Key${letter}`, K[`KEY_${letter}` as 'KEY_A']])),
  ...Object.fromEntries([...'0123456789'].flatMap(digit => [[`Digit${digit}`, K[`KEY_${digit}` as 'KEY_0']], [`Numpad${digit}`, K[`KEY_KP${digit}` as 'KEY_KP0']]])),
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, K[`KEY_F${i + 1}` as 'KEY_F1']])),
  Escape: K.KEY_ESC, Backspace: K.KEY_BACKSPACE, Enter: K.KEY_ENTER, Space: K.KEY_SPACE, Tab: K.KEY_TAB, Minus: K.KEY_MINUS, Equal: K.KEY_EQUAL, BracketLeft: K.KEY_LBRACKET,
  BracketRight: K.KEY_RBRACKET, Semicolon: K.KEY_SEMICOLON, Quote: K.KEY_APOSTROPHE, Backquote: K.KEY_TICK, Backslash: K.KEY_BACKSLASH, Comma: K.KEY_COMMA, Period: K.KEY_PERIOD, Slash: K.KEY_SLASH,
  IntlBackslash: K.KEY_102, PrintScreen: K.KEY_SYSREQ, CapsLock: K.KEY_CAPS, NumLock: K.KEY_NUM, ScrollLock: K.KEY_SCROLL, ControlLeft: K.KEY_LCTRL, ControlRight: K.KEY_RCTRL,
  AltLeft: K.KEY_LALT, AltRight: K.KEY_RALT, ShiftLeft: K.KEY_LSHIFT, ShiftRight: K.KEY_RSHIFT, ArrowUp: K.KEY_UP, ArrowDown: K.KEY_DOWN, ArrowLeft: K.KEY_LEFT, ArrowRight: K.KEY_RIGHT,
  Home: K.KEY_HOME, End: K.KEY_END, PageUp: K.KEY_PGUP, PageDown: K.KEY_PGDN, Insert: K.KEY_INS, Delete: K.KEY_DEL, NumpadMultiply: K.KEY_KPSTAR, NumpadSubtract: K.KEY_KPMINUS,
  NumpadAdd: K.KEY_KPPLUS, NumpadDivide: K.KEY_KPSLASH, NumpadDecimal: K.KEY_KPDEL, NumpadEnter: K.KEY_KPENTER,
  // On a Mac Control and a click are the right button, so Command does what Control does elsewhere.
  ...(isMac ? { MetaLeft: K.KEY_LCTRL, MetaRight: K.KEY_RCTRL } : {}),
}

/** What these keys write in France and Belgium. Those who speak French in Quebec and Switzerland have other keyboards, and only Chromium says which one it is. */
const AZERTY: Readonly<Record<string, string>> = { KeyQ: 'a', KeyW: 'z', KeyA: 'q' }

const Signs: Readonly<Record<string, string>> = { '+': 'Equal', '-': 'Minus' }

/** The browser's own: full screen, and the tools of who works on this page. */
const isBrowsers = ({ code }: KeyboardEvent): boolean => code === 'F11' || code === 'F12'

/** In full screen the browser hands over also the keys with which it would close the window. Without these alt and tab still lead to another one. */
const lockable = Object.keys(Keys).filter(code => code !== 'Tab' && !code.startsWith('Alt') && !code.startsWith('Meta'))

/** So far inside the picture LookAtXlat does not scroll: more than three pixels of 600, and there are no smaller pictures. */
const RIM = 0.006

/** Where the mouse was last seen, also before the game began. It scrolls the view when it is at the edge, so a guess would not do. */
let seen: { clientX: number; clientY: number } | null = null
for (const type of ['mousemove', 'mousedown'] as const) addEventListener(type, event => void (seen = event), { capture: true })

/** What WheelEvent.wheelDelta and WM_MOUSEWHEEL call one notch. */
const NOTCH = 120
/** On a Mac, after so many milliseconds without one, a wheel event stands by itself: a hand turns a wheel click by click, and a trackpad sends one for each picture. Elsewhere a click is always a whole notch, and a trackpad on a slow computer is as far apart as this. */
const ALONE = 40
/** After so many the fingers have left the trackpad. */
const LIFTED = 250
/** On a Mac a slow click of a wheel tells no more pixels than this, and a trackpad begins with less. */
const CLICK = 4

/** Two fingers that are so much farther apart have turned it by one notch: so the ground grows about as fast as they part. */
const FIFTH = 1.2

/** Makes notches of what a wheel or two fingers on a trackpad tell: with 40 pixels the fingers have gone one notch. */
class Wheel {
  private last = -Infinity
  private rest = 0

  /** Above 0 is away from the player. */
  turn(event: WheelEvent): number {
    const passed = event.timeStamp - this.last
    this.last = event.timeStamp
    const isInPixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
    // With shift held many browsers turn a wheel into a sideways one.
    const isTurned = event.shiftKey && event.deltaY === 0
    const { wheelDeltaX, wheelDeltaY } = event as { wheelDeltaX?: number; wheelDeltaY?: number }
    const way = isTurned ? event.deltaX : event.deltaY
    const delta = (isTurned ? wheelDeltaX : wheelDeltaY) ?? way * (isInPixels ? -3 : -40)
    if (delta === 0) return 0
    if (passed >= LIFTED || Math.sign(delta) !== Math.sign(this.rest)) this.rest = 0
    if (isMac && passed >= ALONE && Math.abs(delta) < NOTCH && Math.abs(way) >= CLICK) {
      this.rest = 0
      return Math.sign(delta)
    }
    this.rest += delta
    const notches = Math.trunc(this.rest / NOTCH)
    this.rest -= notches * NOTCH
    return notches
  }
}

/** One picture of a pointer. */
interface Look {
  /** The game's own. Null for the pointer of the system. */
  image: ImageData | null
  /** The same with more points, when it is there. */
  larger: ImageData | null
  hotSpotX: number
  hotSpotY: number
  /** As it is shown now. Empty until somebody asks. */
  url: string
}

/** A browser shows the system's pointer in place of a larger one that reaches beyond the page. */
const ALWAYS_SHOWN = 32

/** Shows the pointers of the game as those of the page. */
class Pointer {
  private readonly loaded = new Map<number, { look: Look; milliseconds: number }[]>()
  private declare timer: number | undefined
  private declare readonly element: HTMLElement
  /** While the browser holds the mouse it shows no pointer, and this picture lies in its place. */
  private readonly drawn = new Image()
  private look: Look | null = null
  private at: { x: number; y: number } | null = null
  private isHeld = false
  private scale = 1
  private ratio = devicePixelRatio

  constructor(element: HTMLElement) {
    this.element = element
    this.drawn.style.cssText = 'position: absolute; left: 0; top: 0; pointer-events: none'
    this.drawn.hidden = true
    element.after(this.drawn)
  }

  /** For screens with small points. */
  enlarge: ((image: CursorImage) => Promise<ImageData | null>) | null = null
  load(id: number, cursor: Cursor | null): void {
    const looks = cursor?.images.map(lookOf) ?? [{ image: null, larger: null, hotSpotX: 0, hotSpotY: 0, url: '' }]
    if (this.enlarge) for (const [i, image] of cursor?.images.entries() ?? []) void this.enlarge(image).then(larger => {
      if (!larger) return
      Object.assign(looks[i]!, { larger, url: '' })
      if (this.look === looks[i]) this.lay(looks[i]!)
    })
    const steps = cursor?.steps ?? [{ image: 0, jiffies: 0 }]
    this.loaded.set(id, steps.map(({ image, jiffies }) => ({ look: looks[image]!, milliseconds: (jiffies * 1000) / 60 })))
  }

  /** The picture of the game is so many pixels of the page high now. */
  fit(height: number): void {
    const scale = pointerScale(height)
    if (scale === this.scale && devicePixelRatio === this.ratio) return
    this.scale = scale
    this.ratio = devicePixelRatio
    for (const steps of this.loaded.values()) for (const { look } of steps) look.url = ''
    if (this.look) this.lay(this.look)
    this.place(this.at, this.isHeld)
  }

  /** Where the mouse is, in pixels of the page. While it is held the page draws its pointer, and where a large one reaches beyond the page too. null: nobody knows. */
  place(at: { x: number; y: number } | null, isHeld: boolean): void {
    this.at = at
    this.isHeld = isHeld
    const { look, scale } = this, isDrawn = at !== null && look !== null && (isHeld || this.isOver(look, at))
    if (this.drawn.hidden === isDrawn) {
      this.drawn.hidden = !isDrawn
      if (look) this.lay(look)
    }
    if (isDrawn) this.drawn.style.transform = `translate(${Math.round(at.x) - Math.round(look.hotSpotX * scale)}px, ${Math.round(at.y) - Math.round(look.hotSpotY * scale)}px)`
  }
  private isOver({ image, hotSpotX, hotSpotY }: Look, { x, y }: { x: number; y: number }): boolean {
    const { scale } = this
    if (!image || Math.max(image.width, image.height) * scale <= ALWAYS_SHOWN) return false
    const left = x - hotSpotX * scale, top = y - hotSpotY * scale
    return left < 0 || top < 0 || left + image.width * scale > innerWidth || top + image.height * scale > innerHeight
  }

  show(id: number | null): void {
    clearTimeout(this.timer)
    const steps = id === null ? undefined : this.loaded.get(id)
    if (!steps) {
      this.look = null
      this.element.style.cursor = id === null ? 'none' : 'default'
      this.place(this.at, this.isHeld)
    } else this.step(steps, 0)
  }

  private step(steps: readonly { look: Look; milliseconds: number }[], i: number): void {
    const { look, milliseconds } = steps[i]!
    this.look = look
    this.lay(look)
    this.place(this.at, this.isHeld)
    if (steps.length > 1) this.timer = window.setTimeout(() => this.step(steps, (i + 1) % steps.length), milliseconds)
  }

  private lay(look: Look): void {
    const { image, hotSpotX, hotSpotY } = look, { scale, ratio } = this
    if (image && look.url === '') look.url = urlOf(image, look.larger, scale * ratio)
    const spot = `${Math.round(hotSpotX * scale)} ${Math.round(hotSpotY * scale)}`
    if (!this.drawn.hidden) this.element.style.cursor = 'none'
    else {
      this.element.style.cursor = image ? `url(${look.url}) ${spot}, default` : 'default'
      // A browser that does not know this keeps the line above.
      if (image && ratio !== 1) this.element.style.cursor = `image-set(url(${look.url}) ${ratio}x) ${spot}, default`
    }
    this.drawn.src = look.url || ARROW
    this.drawn.style.width = `${Math.round((image?.width ?? ARROW_WIDTH) * scale)}px`
  }

  end(): void {
    clearTimeout(this.timer)
    this.element.style.cursor = ''
    this.drawn.remove()
  }
}

/** For a held mouse whose pointer is the system's. */
const ARROW = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="14" height="21"><path d="M1 1v16l4-4 3 7 3-1-3-7h5z" fill="#fff" stroke="#000"/></svg>')}`

const ARROW_WIDTH = 14

const lookOf = ({ width, height, hotSpotX, hotSpotY, rgba }: CursorImage): Look => ({ image: new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), larger: null, hotSpotX, hotSpotY, url: '' })
/** With `points` points of the screen for each of its own, out of the one that has enough of them. */
function urlOf(image: ImageData, larger: ImageData | null, points: number): string {
  const from = larger && points > 1 ? larger : image, canvas = document.createElement('canvas'), paper = canvas.getContext('2d')!
  canvas.width = Math.round(image.width * points)
  canvas.height = Math.round(image.height * points)
  if (canvas.width === from.width) paper.putImageData(from, 0, 0)
  else {
    const own = document.createElement('canvas')
    own.width = from.width
    own.height = from.height
    own.getContext('2d')!.putImageData(from, 0, 0)
    paper.imageSmoothingQuality = 'high'
    paper.drawImage(own, 0, 0, canvas.width, canvas.height)
  }
  return canvas.toDataURL()
}

export interface Input {
  end(): void
  /** Whether the mouse shall stay in the picture, so that it scrolls at the edges when there is a second screen beside this one. */
  holdMouse(isWanted: boolean): void
  /** The picture has got another size, or another place on the page. */
  refit(): void
}

/**
 * Sends mouse and keyboard to the worker until end() is called. `canvas` shows the game's picture with its width and height, whatever size it has on the page,
 * and as object-fit: contain does.
 */
export function attachInput(link: Link, canvas: HTMLCanvasElement, enlarge: Pointer['enlarge'] = null): Input {
  const ended = new AbortController()
  const { signal } = ended
  const send = (message: InputMessage): void => link.send('input', message)
  const timeOf = (event: Event): number => performance.timeOrigin + event.timeStamp

  /** The keys that are down, by their places. */
  const down = new Set<string>()
  /** The buttons that are down, and what they are for the game. */
  const held = new Map<number, Button>()
  const wheel = new Wheel()
  const pointer = new Pointer(canvas)
  pointer.enlarge = enlarge
  let isCapsOn = false
  /** Where the mouse is, from 0 to 1. */
  let x = 0.5
  let y = 0.5

  // The keys ---------------------------------------------------------------------------------------------------------------------------------------------------

  const press = (code: string, isDown: boolean, letter?: string): void => {
    if (isDown === down.has(code)) return
    if (isDown) down.add(code)
    else down.delete(code)
    send({ kind: 'key', key: Keys[code]!, isDown, letter })
  }
  const letGo = (...codes: string[]): void => codes.forEach(code => press(code, false))

  /** Shift, control and alt can go up where nobody tells: behind the window of another program, or on a Mac under one of its own keys. Each event knows better. */
  const look = (event: KeyboardEvent | MouseEvent): void => {
    if (!event.shiftKey) letGo('ShiftLeft', 'ShiftRight')
    if (!event.ctrlKey) letGo('ControlLeft', 'ControlRight')
    if (!event.metaKey) letGo('MetaLeft', 'MetaRight')
    if (!event.altKey && !event.getModifierState('AltGraph')) letGo('AltLeft', 'AltRight')
    const isOn = event.getModifierState('CapsLock')
    if (isOn !== isCapsOn) send({ kind: 'caps', isOn: (isCapsOn = isOn) })
  }

  const isTyped = (event: KeyboardEvent): boolean => {
    if (event.key.length !== 1 || event.metaKey) return false
    // On Windows the right alt is control and alt, on a Mac either alt writes other signs, and elsewhere alt and a letter are no text.
    return event.ctrlKey ? event.altKey && !isMac : !event.altKey || isMac || event.getModifierState('AltGraph')
  }

  const isFrenchSpoken = navigator.language.startsWith('fr')
  let isFrench: boolean | null = null
  const tellLayout = (is: boolean): void => {
    if (is !== isFrench) send({ kind: 'layout', language: (isFrench = is) ? 0x040c : 0x0409 })
  }

  const keyDown = (event: KeyboardEvent): void => {
    // The browser is putting a sign together, and it comes with the end of the composition.
    if (isTyping && (event.isComposing || event.key === 'Dead' || event.key === 'Process')) return
    const { code } = event
    if (!isBrowsers(event)) event.preventDefault()
    look(event)
    if (isFrenchSpoken && code in AZERTY && /^[a-z]$/i.test(event.key)) tellLayout(event.key.toLowerCase() === AZERTY[code])
    // Before the key, as Windows has it: a game over a network hears each key at once, and the Enter that opens the line for words would be written into it and shut it.
    if (isTyped(event) || event.key === 'Enter') send({ kind: 'text', text: event.key === 'Enter' ? '\r' : event.key, time: timeOf(event) })
    if (code in Keys && !event.repeat) {
      if (code === 'CapsLock' && isMac) {
        // It goes down when it is switched on, and up when it is switched off.
        press(code, true)
        press(code, false)
      } else {
        // A click had taken control away.
        if (event.ctrlKey && isMac && !down.has('ControlLeft') && !down.has('ControlRight') && !code.startsWith('Control')) press('ControlLeft', true)
        // Plus and minus lie elsewhere on many keyboards, and the engine knows the keys by their places. A digit stays one: Ctrl and 1 make a group also where a plus stands on the 1.
        const place = (event.ctrlKey || event.metaKey) && !code.startsWith('Numpad') && (!code.startsWith('Digit') || event.shiftKey) ? Signs[event.key] : undefined
        if (place && place !== code) {
          press(place, true)
          press(place, false)
        } else press(code, true, /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : undefined)
        // A Mac never tells that a key goes up while Command is held, but for keys of this kind.
        if (event.metaKey && !/^(Meta|Control|Shift|Alt)/.test(code)) press(code, false)
      }
    }
  }

  const keyUp = (event: KeyboardEvent): void => {
    if (down.has(event.code) && !isBrowsers(event)) event.preventDefault()
    look(event)
    if (event.code === 'CapsLock' && isMac) {
      press(event.code, true)
      press(event.code, false)
    } else if (event.code in Keys) press(event.code, false)
  }

  // The mouse --------------------------------------------------------------------------------------------------------------------------------------------------

  /**
   * Beside the picture the mouse stays at its edge, as it does at the edge of a screen, and there the view scrolls. But not in a window that has lost the keys: the mouse is on its way to
   * another one, and stays so far inside that LookAtXlat does not scroll.
   */
  const point = ({ clientX, clientY }: { clientX: number; clientY: number }): void => {
    told = { clientX, clientY }
    const { left, top, width, height } = placeOfPicture()
    hold((clientX - left) / width, (clientY - top) / height)
  }
  let told = { clientX: NaN, clientY: NaN }
  const placeOfPicture = (): { left: number; top: number; width: number; height: number } => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    const scale = Math.min(width / canvas.width, height / canvas.height)
    pointer.fit(canvas.height * scale)
    return { left: left + (width - canvas.width * scale) / 2, top: top + (height - canvas.height * scale) / 2, width: canvas.width * scale, height: canvas.height * scale }
  }
  const isHeld = (): boolean => document.pointerLockElement === canvas
  const moveHeld = (movementX: number, movementY: number): void => {
    const { left, top, width, height } = placeOfPicture()
    hold(x + movementX / width, y + movementY / height)
    pointer.place({ x: left + x * width, y: top + y * height }, true)
  }
  const hold = (toX: number, toY: number, rim = document.hasFocus() ? 0 : RIM): void => {
    if (!Number.isFinite(toX + toY)) return // The picture cannot be seen.
    x = Math.max(rim, Math.min(1 - rim, toX))
    y = Math.max(rim, Math.min(1 - rim, toY))
  }

  /** The browser tells nothing of a mouse that rests while the page moves under it, or that pulls at the border of the window. So nothing scrolls until it is heard of again. */
  const refit = (): void => {
    if (seen && !isHeld()) point(seen)
    hold(x, y, RIM)
    if (isHeld()) moveHeld(0, 0)
    send({ kind: 'move', x, y, time: performance.timeOrigin + performance.now() })
  }

  const move = (event: MouseEvent): void => {
    look(event)
    if (isHeld()) moveHeld(event.movementX, event.movementY)
    else if (event.clientX === told.clientX && event.clientY === told.clientY) return // So browsers say that the page has changed under a mouse that rests.
    else {
      point(event)
      pointer.place(event.target === canvas ? { x: event.clientX, y: event.clientY } : null, false)
    }
    send({ kind: 'move', x, y, time: timeOf(event) })
  }

  const buttonDown = (event: MouseEvent): void => {
    event.preventDefault()
    look(event)
    if (!isHeld()) point(event)
    takeHold()
    // Firefox on a Mac calls control and a click the right button. That the left one is down it says all the same.
    const pressed = event.button === 2 && event.buttons === 1 ? 0 : event.button
    let button = [Button.LEFT, Button.MIDDLE, Button.RIGHT][pressed]
    if (button === undefined || held.has(pressed)) return
    if (button === Button.LEFT && isMac && event.ctrlKey) {
      // Control has done its work, and shall not make an attack out of the order.
      button = Button.RIGHT
      letGo('ControlLeft', 'ControlRight')
    }
    held.set(pressed, button)
    // The browser counts the clicks with the times and ways that the player has set in his system. For Windows the third is a first one again.
    send({ kind: 'button', button, action: event.detail > 0 && event.detail % 2 === 0 ? 'double' : 'down', x, y, time: timeOf(event) })
    if (!isTyping) canvas.focus()
  }

  const buttonUp = (event: MouseEvent): void => {
    const released = held.has(event.button) ? event.button : event.button === 2 ? 0 : -1
    const button = held.get(released)
    if (button === undefined) return
    event.preventDefault()
    if (!isHeld()) point(event)
    held.delete(released)
    send({ kind: 'button', button, action: 'up', x, y, time: timeOf(event) })
  }

  const turn = (event: WheelEvent): void => {
    event.preventDefault() // Two fingers on a trackpad would go back to the page before, or zoom this one.
    const notches = wheel.turn(event)
    if (!isHeld()) point(event)
    if (notches !== 0) send({ kind: 'wheel', notches, x, y, time: timeOf(event) })
  }

  /** Of a pinch: so many notches the engine has heard. */
  let pinched = 0
  /** Two fingers that go apart or together are a wheel in other browsers. Safari says it in words of its own, and would enlarge the page. */
  const pinch = (event: Event): void => {
    event.preventDefault()
    const notches = Math.trunc(Math.log((event as Event & { scale: number }).scale) / Math.log(FIFTH)) // It begins with 1.
    if (event.type === 'gesturechange' && notches !== pinched) send({ kind: 'wheel', notches: notches - pinched, x, y, time: timeOf(event) })
    pinched = notches
  }

  /** Who leaves the window lets go of everything, or it would stay down. WndProc forgets the keys that the engine knows of, with WM_KILLFOCUS, and the worker those that it has not fetched yet. */
  const leave = (event: Event): void => {
    down.clear()
    send({ kind: 'leave' })
    hold(x, y)
    for (const button of held.values()) send({ kind: 'button', button, action: 'up', x, y, time: timeOf(event) })
    held.clear()
    send({ kind: 'move', x, y, time: timeOf(event) })
  }

  /** Whether the page wants to hold the mouse. The browser gives it after a click only, and takes it away with Escape. */
  let isHoldWanted = false
  const takeHold = (): void => {
    if (isHoldWanted && !isHeld()) void Promise.resolve(canvas.requestPointerLock()).catch(() => {}) // With the next click then.
  }
  let wasHeld = false
  const holdChanged = (): void => {
    if (isHeld()) moveHeld(0, 0)
    else {
      pointer.place(null, false)
      if (wasHeld && isHoldWanted) escape()
    }
    wasHeld = isHeld()
  }
  /** A browser that cannot hand over Escape has taken it to leave full screen or to let go of the mouse. The game gets it all the same, once, and opens its menu. */
  let escaped = -Infinity
  const escape = (): void => {
    if (isLocked || !document.hasFocus() || performance.now() - escaped < 300) return
    escaped = performance.now()
    press('Escape', true)
    press('Escape', false)
  }

  // Text -------------------------------------------------------------------------------------------------------------------------------------------------------

  /** While a line of text of the game takes the keys, this one has the browser's attention: only then it puts an accent and a letter together, and the signs of Asian scripts. */
  const line = document.createElement('input')
  line.autocomplete = 'off'
  line.tabIndex = -1
  line.setAttribute('aria-label', 'Text')
  line.style.cssText = 'position: absolute; left: 50%; bottom: 0; width: 1px; height: 1px; padding: 0; border: 0; outline: 0; opacity: 0; pointer-events: none'
  canvas.after(line)
  let isTyping = false

  /** What came into the line without a key that keyDown() has sent: out of a composition, or from a menu of accents or little pictures. */
  const take = (event: Event): void => {
    if (line.value !== '') send({ kind: 'text', text: line.value, time: timeOf(event) })
    line.value = ''
  }
  line.addEventListener('compositionupdate', ({ data }) => send({ kind: 'composition', text: data }), { signal })
  line.addEventListener('compositionend', event => {
    send({ kind: 'composition', text: '' })
    take(event)
  }, { signal })
  line.addEventListener('input', event => (event as InputEvent).isComposing || take(event), { signal })

  link.on<PointerMessage>('pointer', message => {
    if (signal.aborted) return
    if (message.kind === 'load') pointer.load(message.id, message.cursor)
    else if (message.kind === 'show') pointer.show(message.id)
    else {
      isTyping = message.isTyping
      ;(isTyping ? line : canvas).focus()
    }
  })

  // ------------------------------------------------------------------------------------------------------------------------------------------------------------

  const { keyboard } = navigator as { keyboard?: { lock?(codes: string[]): Promise<void>; unlock?(): void; getLayoutMap?(): Promise<Map<string, string>> } }
  let wasFull = document.fullscreenElement !== null
  /** Whether the browser hands over Escape. */
  let isLocked = false
  const full = (): void => {
    const isFull = document.fullscreenElement !== null
    if (isFull) keyboard?.lock?.(lockable).then(() => void (isLocked = true), () => {})
    else {
      keyboard?.unlock?.()
      if (wasFull) escape()
    }
    wasFull = isFull
    if (!isFull) isLocked = false
  }
  full()

  // GetKeyboardLayout: the C++ knows the French one, where the letters have other places.
  tellLayout(isFrenchSpoken)
  keyboard?.getLayoutMap?.().then(map => tellLayout(map.get('KeyQ') === AZERTY.KeyQ), () => {})

  if (seen) point(seen)
  send({ kind: 'move', x, y, time: performance.timeOrigin + performance.now() })

  const prevent = (event: Event): void => event.preventDefault()
  addEventListener('keydown', keyDown, { signal })
  // On the window they come also from outside of it as long as a button is held.
  addEventListener('mousemove', move, { signal })
  addEventListener('mousedown', buttonDown, { signal })
  // What went down in the game can go up over the links and dialogs of the page, which keep their events to themselves.
  addEventListener('keyup', keyUp, { signal, capture: true })
  addEventListener('mouseup', buttonUp, { signal, capture: true })
  // It tells where the mouse went, and the last mousemove may have been well inside.
  document.documentElement.addEventListener('mouseleave', move, { signal })
  addEventListener('blur', leave, { signal })
  addEventListener('contextmenu', prevent, { signal })
  addEventListener('auxclick', prevent, { signal })
  addEventListener('wheel', turn, { signal, passive: false })
  for (const kind of ['gesturestart', 'gesturechange'] as const) addEventListener(kind, pinch, { signal, passive: false })
  document.addEventListener('fullscreenchange', full, { signal })
  document.addEventListener('pointerlockchange', holdChanged, { signal })

  const holdMouse = (isWanted: boolean): void => {
    isHoldWanted = isWanted
    if (isWanted) takeHold()
    else if (isHeld()) document.exitPointerLock()
  }
  return {
    end() {
      ended.abort()
      if (isHeld()) document.exitPointerLock()
      pointer.end()
      line.remove()
      keyboard?.unlock?.()
    },
    holdMouse,
    refit,
  }
}
