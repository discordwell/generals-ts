// The fonts of Windows in the worker, for src/engine/gdi.ts: a canvas draws each character once, and the engine copies it into its own textures.
//
// Windows rounds the width of each character to whole pixels, and so does this. Where the browser has no Arial, Times New Roman or Courier New, free fonts with the same widths stand in for them.

import arimo from '@fontsource/arimo/files/arimo-latin-400-normal.woff2'
import arimoBold from '@fontsource/arimo/files/arimo-latin-700-normal.woff2'
import arimoExt from '@fontsource/arimo/files/arimo-latin-ext-400-normal.woff2'
import arimoExtBold from '@fontsource/arimo/files/arimo-latin-ext-700-normal.woff2'
import cousine from '@fontsource/cousine/files/cousine-latin-400-normal.woff2'
import cousineBold from '@fontsource/cousine/files/cousine-latin-700-normal.woff2'
import cousineExt from '@fontsource/cousine/files/cousine-latin-ext-400-normal.woff2'
import cousineExtBold from '@fontsource/cousine/files/cousine-latin-ext-700-normal.woff2'
import tinos from '@fontsource/tinos/files/tinos-latin-400-normal.woff2'
import tinosBold from '@fontsource/tinos/files/tinos-latin-700-normal.woff2'
import tinosExt from '@fontsource/tinos/files/tinos-latin-ext-400-normal.woff2'
import tinosExtBold from '@fontsource/tinos/files/tinos-latin-ext-700-normal.woff2'
import { FW_BOLD, type Gdi32, type HBITMAP, type HDC, type HFONT, type SIZE, type TEXTMETRIC, WinGdi } from '../engine/gdi.ts'
import type { GameFile } from './page/folders.ts'

declare const self: { readonly fonts: FontFaceSet }

interface Family {
  /** What stands in for it: the regular and the bold letters of Western Europe, and those of its east. */
  readonly standIn: string
  readonly files: readonly [string, string, string, string]
  /**
   * Up to this size in pixels a line is one pixel higher than its scaled letters: the hints of these fonts lift the accents of the capitals, and Windows has a table of the heights for them.
   */
  readonly liftedTo: number
}

const ARIAL = 'Arial'
const FAMILIES: Readonly<Record<string, Family>> = {
  [ARIAL]: { standIn: 'Arimo', files: [arimo, arimoBold, arimoExt, arimoExtBold], liftedTo: 13 },
  'Times New Roman': { standIn: 'Tinos', files: [tinos, tinosBold, tinosExt, tinosExtBold], liftedTo: 16 },
  'Courier New': { standIn: 'Cousine', files: [cousine, cousineBold, cousineExt, cousineExtBold], liftedTo: 13 },
}
/** Old fonts of Windows that are pictures of letters. A browser draws none of them. */
const PICTURES: Readonly<Record<string, string>> = { courier: 'Courier New', fixedsys: 'Courier New' }

/** The mean width of a letter of Arial, regular and bold, for a height of 1: what the width in CreateFont is compared with. */
const AVERAGE_WIDTH = 904 / 2048
const AVERAGE_WIDTH_BOLD = 983 / 2048

class Font {
  declare readonly css: string
  declare readonly size: number
  /** how much wider or narrower than by nature */
  scaleX = 1
  ascent = 0
  height = 0
  constructor(css: string, size: number) {
    this.css = css
    this.size = size
  }
}
class Bitmap {
  declare readonly width: number
  declare readonly height: number
  declare readonly bits: Uint8Array
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.bits = new Uint8Array(width * height * 4)
  }
}
class DeviceContext {
  font: Font | null = null
  bitmap: Bitmap | null = null
  textColor = '#000'
  bkColor = '#fff'
}

const cssColor = (color: number): string => `rgb(${color & 255} ${(color >> 8) & 255} ${(color >> 16) & 255})`

let context: OffscreenCanvasRenderingContext2D

function select(font: Font): void {
  context.font = font.css
  context.fontKerning = 'none'
  context.textRendering = 'geometricPrecision'
}

/** Files of fonts from the game's folder, by their paths in small letters. */
const resources = new Set<string>()

const gdi32: Gdi32 = {
  CreateFont(cHeight, cWidth, _cEscapement, _cOrientation, cWeight, _bItalic, _bUnderline, _bStrikeOut, _iCharSet, _iOutPrecision, _iClipPrecision, _iQuality, _iPitchAndFamily, pszFaceName): HFONT {
    const size = -cHeight
    // Windows takes Arial for a font that it does not have, with Arial's height, and so does this. The system's own font has what is in none of them.
    const wanted = PICTURES[pszFaceName.toLowerCase()] ?? pszFaceName
    const face = FAMILIES[wanted] || isThere(wanted) ? wanted : ARIAL
    const families = [...new Set([face, ARIAL])].flatMap(name => FAMILIES[name] ? [name, FAMILIES[name].standIn, `${FAMILIES[name].standIn} Ext`] : [name])
    const list = `${families.map(name => JSON.stringify(name)).join(', ')}, sans-serif`
    const bold = cWeight >= FW_BOLD ? 'bold ' : ''
    const font = new Font(`${bold}${size}px ${list}`, size)

    // Heights at a size at which nothing is rounded
    const LARGE = 2048
    select(new Font(`${bold}${LARGE}px ${list}`, LARGE))
    const { fontBoundingBoxAscent, fontBoundingBoxDescent } = context.measureText('x')
    const ascent = (fontBoundingBoxAscent / LARGE) * size
    const descent = (fontBoundingBoxDescent / LARGE) * size
    const known = FAMILIES[face]
    const lifted = known && size <= known.liftedTo ? 1 : 0
    font.ascent = known ? Math.ceil(ascent) + lifted : Math.round(ascent)
    font.height = known ? Math.ceil(ascent + descent) + lifted : font.ascent + Math.round(descent)

    if (cWidth) font.scaleX = cWidth / Math.round((bold ? AVERAGE_WIDTH_BOLD : AVERAGE_WIDTH) * size)
    return font
  },
  CreateCompatibleDC: () => new DeviceContext(),
  CreateDIBSection(_hdc, width, height, ppvBits): HBITMAP {
    const bitmap = new Bitmap(width, height)
    ppvBits.value = bitmap.bits
    return bitmap
  },
  SelectObject(hdc: HDC, h): void {
    if (h instanceof Font) (hdc as DeviceContext).font = h
    if (h instanceof Bitmap) (hdc as DeviceContext).bitmap = h
  },
  SetBkColor(hdc: HDC, color): void { (hdc as DeviceContext).bkColor = cssColor(color) },
  SetTextColor(hdc: HDC, color): void { (hdc as DeviceContext).textColor = cssColor(color) },
  GetTextMetrics(hdc: HDC, lptm: TEXTMETRIC): void {
    const { ascent, height } = (hdc as DeviceContext).font!
    lptm.tmHeight = height
    lptm.tmAscent = ascent
    lptm.tmDescent = height - ascent
    lptm.tmOverhang = 0
  },
  ExtTextOutW(hdc: HDC, x, y, _options, lprect, lpString): void {
    const { font, bitmap, textColor, bkColor } = hdc as DeviceContext
    const { width, height, bits } = bitmap!
    const { canvas } = context
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width)
      canvas.height = Math.max(canvas.height, height)
    }
    select(font!)
    context.fillStyle = bkColor
    context.fillRect(lprect.left, lprect.top, lprect.right - lprect.left, lprect.bottom - lprect.top)
    context.fillStyle = textColor
    context.setTransform(font!.scaleX, 0, 0, 1, x, y + font!.ascent)
    context.fillText(lpString, 0, 0)
    context.resetTransform()
    const { data } = context.getImageData(0, 0, width, height)
    for (let i = 0; i < data.length; i += 4) {
      bits[i] = data[i + 2]!
      bits[i + 1] = data[i + 1]!
      bits[i + 2] = data[i]!
    }
  },
  GetTextExtentPoint32W(hdc: HDC, lpString, psizl: SIZE): void {
    const { font } = hdc as DeviceContext
    select(font!)
    psizl.cx = Math.round(context.measureText(lpString).width * font!.scaleX)
    psizl.cy = font!.height
  },
  // startGDI has read all of them, since a browser takes its time for a font and the engine does not wait.
  AddFontResource: name => resources.has(name.replaceAll('\\', '/').toLowerCase()) ? 1 : 0,
  RemoveFontResource: () => true,
}

/** A browser does not say which fonts it has: with one that is missing a text is as wide as with the font behind it in the list. */
function isThere(family: string): boolean {
  const width = (list: string): number => {
    context.font = `100px ${list}`
    return context.measureText('mmmMMMwwwiii0123').width
  }
  return ['monospace', 'serif'].some(other => width(`"${family}", ${other}`) !== width(other))
}

async function addFont(family: string, source: string | ArrayBuffer, isBold: boolean): Promise<void> {
  const face = new FontFace(family, source, { weight: isBold ? '700' : '400' })
  self.fonts.add(await face.load())
}

/** The family's name in a TrueType file, and whether its letters are bold. */
function readFont(bytes: ArrayBuffer): { family: string; isBold: boolean } | null {
  const view = new DataView(bytes)
  const table = (tag: string): number | null => {
    for (let i = 0; i < view.getUint16(4); i++) {
      const at = 12 + 16 * i
      if (String.fromCharCode(...new Uint8Array(bytes, at, 4)) === tag) return view.getUint32(at + 8)
    }
    return null
  }
  const name = table('name')
  if (name === null) return null
  const os2 = table('OS/2')
  const texts = name + view.getUint16(name + 4)
  for (let i = 0; i < view.getUint16(name + 2); i++) {
    const at = name + 6 + 12 * i
    // the name of the family for Windows
    if (view.getUint16(at) !== 3 || view.getUint16(at + 6) !== 1) continue
    const text = new Uint8Array(bytes, texts + view.getUint16(at + 10), view.getUint16(at + 8))
    return { family: new TextDecoder('utf-16be').decode(text), isBold: os2 !== null && view.getUint16(os2 + 4) >= 600 }
  }
  return null
}

/** Before the engine starts. `files` are those of the game's folder: some languages bring fonts of their own. */
export async function startGDI(files: readonly GameFile[]): Promise<void> {
  context = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true })!
  const missing = Object.entries(FAMILIES).filter(([name]) => !isThere(name))
  const placeOf = (file: string): string => `url(${JSON.stringify(new URL(file, import.meta.url).href)})`
  const loading = missing.flatMap(([, { standIn, files }]) => files.map((file, i) => addFont(i < 2 ? standIn : `${standIn} Ext`, placeOf(file), i % 2 === 1)))
  for (const { path, source, size } of files) {
    if (!/\.(ttf|otf)$/i.test(path)) continue
    loading.push((async () => {
      const bytes = await (typeof source === 'string' ? await fetch(`${source}?0-${size}`) : source).arrayBuffer()
      const font = readFont(bytes)
      if (font === null) return
      await addFont(font.family, bytes, font.isBold)
      resources.add(path.toLowerCase())
    })())
  }
  // A font that cannot be had is no reason not to play: another one is taken for it.
  for (const result of await Promise.allSettled(loading)) if (result.status === 'rejected') console.warn('a font is missing', result.reason)
  WinGdi.gdi32 = gdi32
}
