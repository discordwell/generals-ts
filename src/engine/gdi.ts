// Fonts of Windows, GDI32.dll, as render2dsentence.cpp and GlobalLanguage.cpp call it. src/browser/gdi.ts draws the characters. Without a screen there is none: then WinGdi.gdi32 is null.

import type { RECT } from './d3d8.ts'
import type { Ref } from './ref.ts'

export const FW_NORMAL = 400
export const FW_BOLD = 700
export const DEFAULT_CHARSET = 1
export const OUT_DEFAULT_PRECIS = 0
export const CLIP_DEFAULT_PRECIS = 0
export const ANTIALIASED_QUALITY = 4
export const VARIABLE_PITCH = 2
export const ETO_OPAQUE = 2

/** COLORREF, with red in its lowest byte. */
export const RGB = (r: number, g: number, b: number): number => r | (g << 8) | (b << 16)

export class SIZE {
  cx = 0
  cy = 0
}

/** Of TEXTMETRIC what the game reads. */
export class TEXTMETRIC {
  /** pixels from the top of the highest character to the bottom of the lowest */
  tmHeight = 0
  tmAscent = 0
  tmDescent = 0
  tmOverhang = 0
}

/** What belongs to a handle only the implementation knows. */
export type HDC = object
export type HGDIOBJ = object
export type HFONT = HGDIOBJ
export type HBITMAP = HGDIOBJ

export interface Gdi32 {
  /** A negative height is the size of the letters in pixels, without what stands above them. A width of 0 is the one that the font has at this height. */
  CreateFont(
    cHeight: number, cWidth: number, cEscapement: number, cOrientation: number, cWeight: number, bItalic: number, bUnderline: boolean, bStrikeOut: boolean, iCharSet: number, iOutPrecision: number,
    iClipPrecision: number, iQuality: number, iPitchAndFamily: number, pszFaceName: string,
  ): HFONT
  CreateCompatibleDC(hdc: HDC | null): HDC
  /** Always 32 bits for a pixel, blue first, and the uppermost line first, in place of the BITMAPINFO. The pixels are up to date after each function that draws. */
  CreateDIBSection(hdc: HDC, width: number, height: number, ppvBits: Ref<Uint8Array | null>): HBITMAP
  SelectObject(hdc: HDC, h: HGDIOBJ): void
  SetBkColor(hdc: HDC, color: number): void
  SetTextColor(hdc: HDC, color: number): void
  GetTextMetrics(hdc: HDC, lptm: TEXTMETRIC): void
  ExtTextOutW(hdc: HDC, x: number, y: number, options: number, lprect: RECT, lpString: string): void
  GetTextExtentPoint32W(hdc: HDC, lpString: string, psizl: SIZE): void
  /** Takes the fonts of a file for the time that the game runs. Gives their number, 0 if there is no such file. */
  AddFontResource(name: string): number
  RemoveFontResource(name: string): boolean
}

export const WinGdi = { gdi32: null as Gdi32 | null }
