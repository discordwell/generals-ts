/**
 * Holds the port's mouse and keyboard against Electronic Arts' own: the same events of Windows and DirectInput, and then the same messages in TheMessageStream, the same pointers and the same tooltips.
 *
 *   node judge/input.ts <GeneralsMD/Code of the original> [frames] [seed]
 *
 * Keyboard.cpp gets the two repairs of the port (see src/engine/keyboard.ts) before it is compiled.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import {
  Clock, DIERR_OTHERAPPHASPRIO, DInput, DI_OK, DirectInputKeyboard, G, GameMessage_Type, GameWindowMessage, GetMessage, type HCURSOR, ICoord2D, KeyDefType, LanguageFile, LanguageID, Mouse_MouseCursor,
  PostMessage, RGBAColorInt, RGBColor, S_FALSE, WM_ACTIVATE, WM_ACTIVATEAPP, WM_KILLFOCUS, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MBUTTONDBLCLK, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEMOVE, WM_MOUSEWHEEL,
  WM_RBUTTONDBLCLK, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_SETFOCUS, Win32Mouse, WinMainFile, WinUser, WndProc,
} from '../src/engine/all.ts'
import * as enums from '../src/engine/enums.ts'

const [folder, frames = '200000', seed = '1'] = process.argv.slice(2)
if (!folder) throw new Error('usage: node judge/input.ts <GeneralsMD/Code of the original> [frames] [seed]')

// The original ---------------------------------------------------------------------------------------------------------------------------------------------------

const build = 'build/input'
mkdirSync(build, { recursive: true })
const read = (file: string): string => readFileSync(join(folder, file), 'latin1').replaceAll('\r', '')
const write = (name: string, text: string): void => writeFileSync(join(build, name), text, 'latin1')
function replace(text: string, from: string | RegExp, to: string): string {
  if (typeof from === 'string' ? !text.includes(from) : !from.test(text)) throw new Error(`the original has no ${from}`)
  return text.replace(from, () => to)
}

for (const file of ['GameEngine/Include/GameClient/Mouse.h', 'GameEngine/Source/GameClient/Input/Mouse.cpp', 'GameEngineDevice/Include/Win32Device/GameClient/Win32Mouse.h',
  'GameEngineDevice/Source/Win32Device/GameClient/Win32Mouse.cpp', 'GameEngineDevice/Include/Win32Device/GameClient/Win32DIKeyboard.h',
  'GameEngineDevice/Source/Win32Device/GameClient/Win32DIKeyboard.cpp', 'GameEngine/Include/GameClient/Keyboard.h', 'GameEngine/Source/GameClient/Input/Keyboard.cpp']) {
  let text = read(file).replace(/^[ \t]*#[ \t]*include.*$/gm, '').replaceAll("L''", "L'\\0'").replaceAll("L'\x80'", '0x20AC')
  if (file.endsWith('Win32DIKeyboard.cpp')) text = text.replace(/static ErrorLookup errorLookup[^;]*;/, 'static ErrorLookup errorLookup[] = { { 0, NULL } };')
  if (file.endsWith('/Keyboard.cpp')) {
    text = replace(text, /if\( m_modifiers \)\s*\{\s*index = 0;/, 'if( 0 ) { index = 0;')
    text = replace(text, /(\/\/ end else if\s*)index\+\+;/, '\nBitSet( m_keys[ index ].state, m_modifiers ); index++;')
    text = replace(text, 'KEY_STATE_DOWN | KEY_STATE_AUTOREPEAT;', 'KEY_STATE_DOWN | KEY_STATE_AUTOREPEAT | m_modifiers;')
    text = replace(text, /void Keyboard::resetKeys\( void \)\s*\{/, `void Keyboard::resetKeys( void ) {
      for (int key : { KEY_LCTRL, KEY_RCTRL, KEY_LSHIFT, KEY_RSHIFT, KEY_LALT, KEY_RALT, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT }) if (m_keyStatus[key].state & KEY_STATE_DOWN) {
        GameMessage *msg = TheMessageStream->appendMessage(GameMessage::MSG_RAW_KEY_UP); msg->appendIntegerArgument(key); msg->appendIntegerArgument(KEY_STATE_UP);
      }`)
  }
  write(basename(file), text)
}
const winMain = read('Main/WinMain.cpp')
const wndProc = winMain.slice(winMain.indexOf('LRESULT CALLBACK WndProc('), winMain.indexOf('}  // end WndProc') + 1)
write('WndProc.cpp', replace(wndProc, /case WM_PAINT:[^]*?case WM_ERASEBKGND:/, 'case WM_ERASEBKGND:'))

const enumOf = (name: string, values: Record<string, number>): string => `enum ${name} { ${Object.entries(values).map(([key, value]) => `${key} = ${value}`).join(', ')} };\n`
write('messages.h', enumOf('Type', GameMessage_Type))
write('enums.h', enumOf('KeyDefType', KeyDefType) + enumOf('GameWindowMessage', GameWindowMessage) + enumOf('LanguageID', LanguageID) + 'LanguageID OurLanguage = LANGUAGE_ID_US;\n' +
  enumOf('KeyState', Object.fromEntries(Object.entries(enums).filter(([key]) => key.startsWith('KEY_STATE_'))) as Record<string, number>))
execFileSync('clang++', ['-std=c++20', '-O1', '-fsanitize=address', '-fno-sanitize-recover', '-ffp-contract=off', '-w', `-I${build}`, 'tools/original/input.cpp', '-o', `${build}/input`], { stdio: 'inherit' })

// The events -----------------------------------------------------------------------------------------------------------------------------------------------------

let chance = Number(seed)
function next(below: number): number {
  chance ^= chance << 13
  chance ^= chance >>> 17
  chance ^= chance << 5
  return (chance >>> 0) % below
}
const oneOf = <T>(list: readonly T[]): T => list[next(list.length)]!

type Command = [what: number, ...values: number[]]
const commands: Command[] = []
let time = 5000
let isInFront = false
const size = { x: 800, y: 600 }
/** The last message that no frame has fetched yet. */
let last: Command | null = null
/** Windows keeps only the last of several moves, and so does PostMessage of the port. */
function post(message: number, wParam: number, lParam: number): void {
  if (message === WM_MOUSEMOVE && last?.[1] === WM_MOUSEMOVE) last.splice(2, 3, wParam, lParam, time)
  else commands.push((last = [2, message, wParam, lParam, time]))
}
const focus = (is: boolean): void => {
  isInFront = is
  post(WM_ACTIVATEAPP, Number(is), 0)
  post(WM_ACTIVATE, Number(is), 0)
  post(is ? WM_SETFOCUS : WM_KILLFOCUS, 0, 0)
}
const Modifiers = [KeyDefType.KEY_LCTRL, KeyDefType.KEY_RCTRL, KeyDefType.KEY_LSHIFT, KeyDefType.KEY_RSHIFT, KeyDefType.KEY_LALT, KeyDefType.KEY_RALT, KeyDefType.KEY_CAPS, KeyDefType.KEY_TAB]
const Keys = Object.values(KeyDefType).filter(key => key !== KeyDefType.KEY_NONE && key !== KeyDefType.KEY_LOST)
const Clicks = [WM_LBUTTONDOWN, WM_LBUTTONUP, WM_LBUTTONDBLCLK, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_RBUTTONDBLCLK, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MBUTTONDBLCLK]
/** Mostly inside, sometimes at the edge or beyond it, and there also left of it and above. */
const place = (): number => {
  const [x, y] = next(8) ? [next(size.x), next(size.y)] : [oneOf([0, size.x - 1, size.x, size.x + 1, -3]), oneOf([0, size.y - 1, size.y, size.y + 1, -3])]
  return ((x & 0xffff) | (y << 16)) >>> 0
}

for (const language of Object.values(LanguageID)) for (const layout of [0x0409, 0x040c, 0x080c, 0x0407]) commands.push([15, language, layout])
commands.push([15, LanguageID.LANGUAGE_ID_US, 0x0409], [10, 800, 600])
focus(true)
for (let frame = 0; frame < Number(frames); frame++) {
  // Whoever plays does nothing for a while, and sometimes a great deal at once.
  const count = next(40) === 0 ? next(700) : next(3) === 0 ? next(6) : 0
  for (let i = 0; i < count; i++) {
    time += next(4)
    const kind = next(100)
    if (kind < 30) post(WM_MOUSEMOVE, 0, place())
    else if (kind < 60) post(oneOf(Clicks), 0, place())
    else if (kind < 66) post(WM_MOUSEWHEEL, (oneOf([120, -120, 240, -360, 40, -40]) << 16) >>> 0, place())
    else if (kind < 80) isInFront && commands.push([1, next(3) ? oneOf(Keys) : oneOf(Modifiers), next(2)])
    else if (kind < 83) commands.push([3, next(2)])
    else if (kind < 85) focus(!isInFront)
    else if (kind < 87) commands.push([5, next(2)])
    else if (kind < 91) commands.push([6, next(Mouse_MouseCursor.NUM_MOUSE_CURSORS)])
    else if (kind < 94) commands.push([7, next(30), next(3) * 100, oneOf([-1, 0, 100]), 1 + next(8)])
    else if (kind < 95) commands.push([9, next(size.x), next(size.y)])
    else if (kind < 96) {
      size.x = oneOf([800, 1024, 1920])
      size.y = oneOf([600, 768, 1080])
      commands.push([10, size.x, size.y])
    } else if (kind < 97) commands.push([11, next(60), next(60), next(60), next(60), next(500)])
    else if (kind < 98) commands.push([12])
    else if (kind < 99) commands.push([13, next(16), oneOf([50, 250])])
    else commands.push([14, next(2)])
  }
  time += 33
  commands.push([0, time], [4], [8, next(50) === 0 ? 1 : 0])
  last = null
}

const words = new Int32Array(commands.length * 6)
commands.forEach((command, i) => words.set(command.map(value => value | 0), i * 6))
const answer = execFileSync(`${build}/input`, { input: new Uint8Array(words.buffer), maxBuffer: 2 ** 32, stdio: ['pipe', 'pipe', 'inherit'] })
const expected = new Int32Array(new Uint8Array(answer).buffer)

// The port -------------------------------------------------------------------------------------------------------------------------------------------------------

let at = 0
let command = 0
const F32 = new Float32Array(1)
const I32 = new Int32Array(F32.buffer)
/** Three numbers are known best with what stands around them. */
function put(...values: number[]): void {
  for (const value of values) {
    if (expected[at] !== (value | 0)) {
      console.log(`DIFFERS at word ${at}, command ${command} of ${commands.length}, ${JSON.stringify(commands[command])}:`)
      console.log(`  original ${[...expected.subarray(Math.max(0, at - 12), at + 6)].join(' ')}`)
      console.log(`  port     ${[...expected.subarray(Math.max(0, at - 12), at), value | 0].join(' ')} (of ${values.join(' ')})`)
      process.exit(1)
    }
    at++
  }
}

let now = 0
Clock.timeGetTime = () => now
const data: { key: number; isDown: boolean }[] = []
let isAcquired = false
let isCapsOn = false
let layout = 0
let fade = 0
let frame = 0
DInput.DirectInput8Create = () => ({
  CreateDevice: () => ({
    Acquire() {
      if (!WinMainFile.isWinMainActive) return (isAcquired = false), DIERR_OTHERAPPHASPRIO
      return isAcquired ? S_FALSE : ((isAcquired = true), DI_OK)
    },
    Unacquire: () => DI_OK,
    GetDeviceData(to, count) {
      const key = data.shift()
      count.value = key ? 1 : 0
      if (key) Object.assign(to, { dwOfs: key.key, dwData: key.isDown ? 0x80 : 0 })
      return DI_OK
    },
    Release: () => 0,
  }),
  Release: () => 0,
})
WinUser.user32 = {
  SetCursor: cursor => put(10, cursor ? Number(cursor.file) : -1),
  LoadCursorFromFile: (name): HCURSOR => {
    const [, cursor, isDirected, direction] = /^data\\cursors\\c(\d+)(x?)(\d?)\.ANI$/.exec(name)!
    return { file: String(isDirected ? (Number(cursor) * 100 + 1) * 10 + Number(direction) : Number(cursor)) }
  },
  GetKeyState: () => Number(isCapsOn),
  GetKeyboardLayout: () => layout,
  GetCursorPos() {},
  ImmAssociateContext() {},
  ImmGetCompositionString: () => '',
}

class Line {
  text = ''
  setText(text: string): void { this.text = text }
  getText(): string { return this.text }
  getTextLength(): number { return this.text.length }
  reset(): void { this.text = '' }
  setFont(): void {}
  setWordWrap(width: number): void { put(20, width) }
  getSize(width: { value: number }, height: { value: number }): void {
    width.value = 7 * this.text.length
    height.value = 13
  }
  setClipRegion({ lo, hi }: { lo: ICoord2D; hi: ICoord2D }): void { put(21, lo.x, lo.y, hi.x, hi.y) }
  draw(x: number, y: number, color: number, drop: number): void { put(22, this.text.length, x, y, color, drop) }
}
const message = { appendPixelArgument: ({ x, y }: ICoord2D) => put(2, x, y), appendIntegerArgument: (i: number) => put(3, i) }
Object.assign(G, {
  TheDisplayStringManager: { newDisplayString: () => new Line(), freeDisplayString() {} },
  TheFontLibrary: { getFont: () => null },
  TheGlobalLanguageData: { m_tooltipFontName: { name: '', size: 0, bold: false }, adjustFontSize: (n: number) => n },
  TheWritableGlobalData: { m_winCursors: true, m_scriptDebug: false },
  TheGameText: { fetch: (label: string) => label },
  TheScriptEngine: { getFade: () => fade },
  TheGameClient: { getFrame: () => frame },
  TheGameEngine: { getQuitting: () => false },
  TheAudio: { loseFocus() {}, regainFocus() {} },
  TheMessageStream: { appendMessage_GameMessage_Type: (type: number) => (put(1, type), message) },
  TheDisplay: {
    getWidth: () => WinMainFile.clientWidth,
    getHeight: () => WinMainFile.clientHeight,
    getUILayoutWidth: () => WinMainFile.clientWidth,
    drawFillRect: (...values: number[]) => put(23, ...values),
    drawOpenRect(x: number, y: number, width: number, height: number, line: number, color: number) {
      F32[0] = line
      put(24, x, y, width, height, I32[0]!, color)
    },
  },
})

const mouse = new Win32Mouse()
G.TheMouse = WinMainFile.TheWin32Mouse = mouse
mouse.m_cursorInfo.forEach((cursor, i) => {
  cursor.textureName = `c${i}${i % 3 === 0 ? 'x' : ''}`
  cursor.numDirections = i % 3 === 0 ? 8 : 1
  if (i % 5 === 0) {
    cursor.cursorText = cursor.textureName
    cursor.cursorTextColor = new RGBAColorInt(i, 2, 3, 4)
    cursor.cursorTextDropColor = new RGBAColorInt(5, 6, i, 8)
  }
})
mouse.m_dragTolerance = 25
mouse.m_dragToleranceMS = 250
mouse.initCursorResources()
mouse.init()
const keyboard = new DirectInputKeyboard()
G.TheKeyboard = keyboard
keyboard.init()

let messages = 0
for (; command < commands.length; command++) {
  const [what, a = 0, b = 0, c = 0, d = 0, e = 0] = commands[command]!
  if (what === 0) now = a
  else if (what === 1) data.push({ key: a, isDown: b !== 0 })
  else if (what === 2) PostMessage(a, b, c, d)
  else if (what === 3) isCapsOn = a !== 0
  else if (what === 4) {
    frame++
    // Each of these rounds counts for the original, whatever its clock says. Here no more than 30 a second do, but for somebody without a clock.
    Clock.timeGetTime = () => 0
    keyboard.update()
    Clock.timeGetTime = () => now
    keyboard.createStreamMessages()
    mouse.update()
    mouse.createStreamMessages()
    for (let msg = GetMessage(); msg; msg = GetMessage()) {
      WinMainFile.TheMessageTime = msg.time
      WndProc(msg.message, msg.wParam, msg.lParam)
      messages++
    }
    WinMainFile.TheMessageTime = 0
    const m = mouse.m_currMouse
    put(30, m.pos.x, m.pos.y, m.time, m.wheelPos, m.deltaPos.x, m.deltaPos.y, m.leftState, m.leftEvent, m.leftFrame, m.rightState, m.rightEvent, m.rightFrame, m.middleState, m.middleEvent, m.middleFrame,
      mouse.m_minX, mouse.m_maxX, mouse.m_minY, mouse.m_maxY, Number(mouse.m_displayTooltip), mouse.m_highlightPos, mouse.m_eventsThisFrame, mouse.m_currentCursor)
    put(31, keyboard.m_modifiers, ...keyboard.m_keyStatus.map(({ state, status }) => state | (status << 16)))
  } else if (what === 5) mouse.setVisibility(a !== 0)
  else if (what === 6) mouse.setCursor(a as Mouse_MouseCursor)
  else if (what === 7) mouse.setCursorTooltip('x'.repeat(a), c, b ? new RGBColor(b / 256, 0.5, 1) : null, d / 4)
  else if (what === 8) {
    fade = a
    mouse.drawTooltip()
    mouse.drawCursorText()
  } else if (what === 9) mouse.setPosition(a, b)
  else if (what === 10) {
    WinMainFile.clientWidth = a
    WinMainFile.clientHeight = b
    mouse.setMouseLimits()
  } else if (what === 11) put(Number(mouse.isClick(new ICoord2D(a, b), new ICoord2D(c, d), 1000, 1000 + e)))
  else if (what === 12) mouse.resetTooltipDelay()
  else if (what === 13) {
    mouse.m_useTooltipAltTextColor = (a & 1) !== 0
    mouse.m_useTooltipAltBackColor = (a & 2) !== 0
    mouse.m_adjustTooltipAltColor = (a & 4) !== 0
    mouse.m_tooltipAnimateBackground = (a & 8) !== 0
    mouse.m_tooltipFillTime = b
  } else if (what === 14) put(mouse.getCursorIndex(a ? 'attackOBJ' : 'Waypoint'))
  else {
    LanguageFile.OurLanguage = a as LanguageID
    layout = b
    keyboard.initKeyNames()
    for (let key = 0; key < 256; key++) put(keyboard.getPrintableKey(key, 0), keyboard.getPrintableKey(key, 1), keyboard.getPrintableKey(key, 2), keyboard.translateKey(key))
  }
}
if (at !== expected.length) throw new Error(`the original gives ${expected.length} words, the port ${at}`)
console.log(`the same: ${frame} frames, ${messages} messages of Windows, ${at} numbers`)
