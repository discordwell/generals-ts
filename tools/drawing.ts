// What the drawing costs the program: a battle of computer players with the whole client, Direct3D 8 on WebGL 2 included, but with a graphics card that does nothing. Runs in Node, so a profiler sees all of it.
//
//   node [--cpu-prof] tools/drawing.ts FOLDER --map NAME [--slots LIST] [--seed 1] [--from 3000] [--pictures 300] [--size 1920x1080] [--sums both]
//
// The battle runs without pictures up to the frame of --from, then --pictures frames are drawn and measured. The camera looks at the place where most objects of the players stand, once a second. --slots is as in tools/play.ts.
// --sums both plays the battle twice, drawn from its first frame and not drawn, and says whether the checksum of the logic was the same in each frame. --sums drawn and --sums undrawn write one of the two lists.

import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { startSkirmish } from '../src/browser/page/skirmish.ts'
import { installDirect3D } from '../src/browser/d3d8.ts'
import { Clock, Coord3D, G, type HFONT, type SIZE, type TEXTMETRIC, Version, Win32GameEngine, WinGdi, WinMainFile, mountFolder, setStringInRegistry, type Ref } from '../src/engine/all.ts'
import { nodeFolder } from '../judge/disk.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { map: { type: 'string' }, slots: { type: 'string', default: 'CE,0,2,0,-1:CE,1,3,1,-1' }, seed: { type: 'string', default: '1' },
  from: { type: 'string', default: '3000' }, pictures: { type: 'string', default: '300' }, size: { type: 'string', default: '1920x1080' }, sums: { type: 'string' } } })
const [folder] = positionals
if (!folder || !values.map) throw new Error('usage: node tools/drawing.ts FOLDER --map NAME [--from 3000] [--pictures 300]')
if (values.sums === 'both') {
  const lists = await Promise.all(['drawn', 'undrawn'].map(async which => {
    const { stdout } = await promisify(execFile)(process.execPath, [...process.argv.slice(1), '--sums', which], { maxBuffer: 1e9 })
    return stdout.split('\n')
  }))
  const first = lists[0]!.findIndex((sum, at) => sum !== lists[1]![at])
  console.log(`${lists[0]!.length} and ${lists[1]!.length} frames, ${first < 0 ? 'the same drawn and not drawn' : `drawn otherwise first at ${first}`}`)
  process.exit(first < 0 ? 0 : 1)
}
const [width, height] = values.size.split('x').map(Number) as [number, number]

/** WebGL 2 that takes everything and does nothing. It counts what it is asked for. */
const calls = new Map<string, number>()
function idleCard(): WebGL2RenderingContext {
  const numbers: Record<string, unknown> = { MAX_TEXTURE_SIZE: 8192, ALIASED_POINT_SIZE_RANGE: new Float32Array([1, 256]) }
  const names: string[] = []
  const known = new Map<string, unknown>()
  const answers: Record<string, (...given: any[]) => unknown> = {
    getParameter: (which: number) => numbers[names[which]!] ?? 16,
    getExtension: () => null,
    getShaderParameter: () => true,
    getProgramParameter: (_program: unknown, which: number) => (names[which] === 'ACTIVE_UNIFORMS' ? 0 : true),
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    checkFramebufferStatus: () => card.FRAMEBUFFER_COMPLETE,
    getUniformLocation: (_program: unknown, name: string) => ({ name }),
    isContextLost: () => false,
    getError: () => 0,
  }
  const card = new Proxy({} as WebGL2RenderingContext, {
    get(_target, name: string) {
      let value = known.get(name)
      if (value === undefined) {
        if (/^[A-Z]/.test(name)) value = names.push(name) - 1
        else {
          const answer = answers[name] ?? (name.startsWith('create') ? () => ({}) : () => undefined)
          value = (...given: unknown[]) => {
            calls.set(name, (calls.get(name) ?? 0) + 1)
            return answer(...given)
          }
        }
        known.set(name, value)
      }
      return value
    },
  })
  return card
}

/** Letters without a picture, half as wide as high. */
function idleFonts(): void {
  interface Font { height: number }
  let font: Font = { height: 12 }
  WinGdi.gdi32 = {
    CreateFont: (cHeight: number): HFONT => ({ height: Math.abs(cHeight) }),
    CreateCompatibleDC: () => ({}),
    CreateDIBSection(_hdc: object, wide: number, high: number, bits: Ref<Uint8Array | null>) {
      bits.value = new Uint8Array(wide * high * 4)
      return {}
    },
    SelectObject(_hdc: object, chosen: object) {
      if ('height' in chosen) font = chosen as Font
    },
    SetBkColor() {},
    SetTextColor() {},
    GetTextMetrics(_hdc: object, metrics: TEXTMETRIC) {
      metrics.tmHeight = font.height
      metrics.tmAscent = Math.round(font.height * 0.8)
      metrics.tmDescent = font.height - metrics.tmAscent
    },
    ExtTextOutW() {},
    GetTextExtentPoint32W(_hdc: object, text: string, size: SIZE) {
      size.cx = Math.ceil(font.height / 2) * text.length
      size.cy = font.height
    },
    AddFontResource: () => 1,
    RemoveFontResource: () => true,
  }
}

const canvas = { width, height, getContext: idleCard, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
installDirect3D({ canvas, present() {} })
idleFonts()
let clock = 0
Clock.timeGetTime = () => Math.floor(clock)
WinMainFile.clientWidth = width
WinMainFile.clientHeight = height
mountFolder('', nodeFolder(resolve(folder)))
mountFolder('C:\\Generals\\', nodeFolder(resolve(folder, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')

G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new Win32GameEngine()
G.TheGameEngine = engine
engine.init_int_char(7, ['generals', '-xres', String(width), '-yres', String(height), '-noshellmap', '-quickstart'])
engine.update()

const display = G.TheDisplay!
const logic = G.TheGameLogic!
const draw = display.DRAW
let isDrawing = false
let drawing = 0
display.DRAW = function () {
  if (!isDrawing) return
  const begun = performance.now()
  draw.call(this)
  drawing += performance.now() - begun
}
const round = (): void => {
  clock += 1000 / 30
  engine.update()
}

/** Where most objects of players stand near each other. */
function busiestPlace(): Coord3D {
  interface Cell { place: Coord3D, count: number }
  const cells = new Map<string, Cell>()
  let best: Cell | null = null
  for (let object = logic.getFirstObject(); object; object = object.getNextObject()) {
    const player = object.getControllingPlayer()
    if (!player || player === G.ThePlayerList!.getNeutralPlayer()) continue
    const { x, y } = object.getPosition()
    const key = `${Math.floor(x / 250)} ${Math.floor(y / 250)}`
    const cell = cells.get(key) ?? { place: new Coord3D(x, y, 0), count: 0 }
    cells.set(key, cell)
    cell.count++
    if (!best || cell.count > best.count) best = cell
  }
  return best!.place
}

function battle(isDrawn: boolean, sums: number[] | null): void {
  startSkirmish({ map: values.map!, seed: Number(values.seed), slots: values.slots, cash: 10000, speed: 30 })
  const from = Number(values.from)
  const last = from + Number(values.pictures)
  isDrawing = isDrawn && sums !== null
  while (logic.getFrame() < (sums ? last : from)) {
    round()
    sums?.push(logic.getCRC(1) >>> 0)
  }
}

if (values.sums) {
  const sums: number[] = []
  battle(values.sums === 'drawn', sums)
  writeFileSync(1, sums.join('\n'))
} else {
  battle(true, null)
  isDrawing = true
  for (let i = 0; i < 20; i++) {
    G.TheTacticalView!.lookAt(busiestPlace())
    round() // The first pictures load textures and make shaders.
  }
  calls.clear()
  drawing = 0
  const pictures = Number(values.pictures)
  const times: number[] = []
  const begun = performance.now()
  for (let i = 0; i < pictures; i++) {
    if (i % 30 === 0) G.TheTacticalView!.lookAt(busiestPlace())
    const before = drawing
    round()
    times.push(drawing - before)
  }
  const all = performance.now() - begun
  times.sort((a, b) => a - b)
  const say = (time: number): string => time.toFixed(2)
  console.log(`frame ${logic.getFrame()}, ${logic.getObjectCount()} objects, ${G.TheGameClient!.getRenderedObjectCount()} in the picture, ${G.TheParticleSystemManager!.getParticleCount()} particles`)
  console.log(`milliseconds of a picture: mean ${say(drawing / pictures)}, middle ${say(times[pictures >> 1]!)}, 95 of 100 below ${say(times[Math.floor(pictures * 0.95)]!)}, longest ${say(times.at(-1)!)}; of everything else ${say((all - drawing) / pictures)}`)
  console.log(`calls of WebGL for each picture: ${[...calls].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name, count]) => `${name} ${Math.round(count / pictures)}`).join(', ')}`)
}
process.exit()
