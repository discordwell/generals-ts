// The fonts that go with the idle card (idlecard.ts), for programs that run the engine in Node.

import { type HFONT, type Ref, type SIZE, type TEXTMETRIC, WinGdi } from '../src/engine/all.ts'

/** Letters without a picture, half as wide as high. */
export function idleFonts(): void {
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
