/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: render2dsentence.cpp and render2dsentence.h, with the reference's repairs: a character that is too large for its texture or its font makes a larger texture
// or is left out, and measuring a text changes nothing. Left out what nobody calls: Get_Text_Extents, Set_Base_Location, Make_Additive,
// Set_Shader, Get_Draw_Extents, Set_Texture_Size_Hint and Set_Mono_Spaced.
//
// A character is kept as an array of its own and not in buffers for many of them.

import {
  ANTIALIASED_QUALITY, CLIP_DEFAULT_PRECIS, DEFAULT_CHARSET, type D3DLOCKED_RECT, DX8Wrapper, ETO_OPAQUE, FW_BOLD, FW_NORMAL, type HDC, MIP_LEVELS_1, OUT_DEFAULT_PRECIS, RECT, RGB,
  RectClass, type Ref, Render2DClass, SIZE, SurfaceClass, SurfaceClass_SurfaceDescription, TEXTMETRIC, TextureClass, TextureFilterClass_FILTER_TYPE_NONE,
  TextureFilterClass_TEXTURE_ADDRESS_CLAMP, VARIABLE_PITCH, Vector2, WinGdi, compareNoCase, ref,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround

const TEXTURE_OFFSET = 2

const NEWLINE = 10
const SPACE = 32
const AMPERSAND = 38

/** The character at this place, and the 0 of the C++ behind the last one. */
const charAt = (text: string, i: number): number => (i < text.length ? text.charCodeAt(i) : 0)

class FontCharsClassCharDataStruct {
  Width = 0
  Height = 0
  /** its pixels in A4R4G4B4 */
  Buffer = new Uint16Array(0)
}

const rect = new RECT()
const char_size = new SIZE()

export class FontCharsClass {
  /** The font for the characters from 256 on. TR: Hack for unicode font support */
  AlternateUnicodeFont: FontCharsClass | null = null

  private GDIFontName = ''
  private PointSize = 0
  private IsBold = false
  private CharHeight = 0
  private CharOverhang = 0
  private PixelOverlap = 0
  private MemDC: HDC | null = null
  private readonly GDIBitmapBits = ref<Uint8Array | null>(null)
  private readonly ASCIICharArray: (FontCharsClassCharDataStruct | null)[] = new Array(256).fill(null)
  private readonly UnicodeCharArray = new Map<number, FontCharsClassCharDataStruct>()
  /** The texts of Store_Whole */
  private readonly Wholes = new Map<string, string>()
  private NextStrip = 0xe000 // from here on Unicode leaves the numbers to everybody

  Get_Char_Height(): number { return this.CharHeight }
  Get_Extra_Overlap(): number { return this.PixelOverlap }

  private Get_Char_Data(ch: number): FontCharsClassCharDataStruct {
    if (ch < 256) return this.ASCIICharArray[ch] ??= this.Store_GDI_Char(ch)
    const known = this.UnicodeCharArray.get(ch)
    if (known) return known // also a strip of ours, where another font has the characters
    const { AlternateUnicodeFont } = this
    if (AlternateUnicodeFont && this !== AlternateUnicodeFont) return AlternateUnicodeFont.Get_Char_Data(ch)

    // If the character wasn't found, then add it to our list
    const retval = this.Store_GDI_Char(ch)
    this.UnicodeCharArray.set(ch, retval)
    return retval
  }

  Get_Char_Width(ch: number): number { return this.Get_Char_Data(ch).Width }
  Get_Char_Spacing(ch: number): number {
    const { Width } = this.Get_Char_Data(ch)
    return Width !== 0 ? Width - this.PixelOverlap - this.CharOverhang : 0
  }

  Blit_Char(ch: number, { u16, offset, Pitch }: D3DLOCKED_RECT, x: number, y: number): void {
    const { Width, Height, Buffer } = this.Get_Char_Data(ch)
    const { PixelOverlap } = this
    const dest_inc = Pitch >> 1

    // Simply copy the data from the src buffer to the destination. The first columns lie over the end of the character before.
    const rows = Math.min(this.CharHeight, Height)
    for (let row = 0, src = 0, dest = (offset >> 1) + dest_inc * y + x; row < rows; row++, dest += dest_inc) {
      for (let col = 0; col < Width; col++) {
        const curData = Buffer[src++]!
        if (col < PixelOverlap) u16[dest + col]! |= curData
        else u16[dest + col] = curData
      }
    }
  }

  /**
   * Characters that stand for a text, each of them a strip of it. So the browser sets it as a whole, and letters that join, stand over each other or run to the left come out as they are written. Nothing wraps it.
   *
   * In this font, and not in the one for characters from 256 on: that one may have higher lines (Arial Unicode MS, which comes with a Mac), and a g would lose its foot. The browser finds elsewhere what this one lacks.
   */
  Store_Whole(text: string): string {
    let strips = this.Wholes.get(text)
    if (strips === undefined) {
      WinGdi.gdi32!.GetTextExtentPoint32W(this.MemDC!, text, char_size)
      const step = this.PointSize * 2 - this.PixelOverlap
      strips = ''
      for (let x = 0, end = char_size.cx; x < end; x += step) {
        const ch = this.NextStrip++
        this.UnicodeCharArray.set(ch, this.Store_GDI_Char(ch, text, -x, step))
        strips += String.fromCharCode(ch)
      }
      this.Wholes.set(text, strips)
    }
    return strips
  }

  /** A W begins to the left of its place. */
  private Store_GDI_Char(ch: number, string = String.fromCharCode(ch), xOrigin = ch === 87 ? 1 : 0, most = Infinity): FontCharsClassCharDataStruct {
    const gdi32 = WinGdi.gdi32!
    const { MemDC, PointSize } = this
    const width = PointSize * 2

    // Draw the character into the memory DC
    rect.right = width
    rect.bottom = width
    gdi32.ExtTextOutW(MemDC!, xOrigin, 0, ETO_OPAQUE, rect, string)

    // Get the size of the character we just drew
    gdi32.GetTextExtentPoint32W(MemDC!, string, char_size)
    char_size.cx = Math.min(char_size.cx + xOrigin, most) + this.PixelOverlap

    // Convert the pixel intensity from 8bit to 4bit and store it in our buffer
    const char_data = new FontCharsClassCharDataStruct()
    char_data.Width = char_size.cx
    char_data.Height = char_size.cy
    const Buffer = (char_data.Buffer = new Uint16Array(char_size.cx * char_size.cy))
    const bits = this.GDIBitmapBits.value!
    const cols = Math.min(char_size.cx, width)
    const rows = Math.min(char_size.cy, width)
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const pixel_value = bits[(row * width + col) * 4]!
        if (pixel_value !== 0) Buffer[row * char_size.cx + col] = 0x0fff | ((pixel_value >> 4) << 12)
      }
    }
    return char_data
  }

  private Create_GDI_Font(font_name: string): void {
    const gdi32 = WinGdi.gdi32
    if (!gdi32) return

    const doingGenerals = font_name === 'Generals'
    if (doingGenerals) font_name = 'Arial'

    // Calculate the height of the font in logical units
    const dotsPerInch = 96 // always use 96. jba.
    const font_height = -Math.round((this.PointSize * dotsPerInch) / 72)

    let fontWidth = 0 // use font default.
    if (doingGenerals) fontWidth = Math.trunc(fround(-font_height * fround(0.4))) // one pixel tighter
    this.PixelOverlap = Math.trunc(-font_height / 8)

    // Sanity check in case of perversion. :)
    if (this.PixelOverlap < 0) this.PixelOverlap = 0
    if (this.PixelOverlap > 4) this.PixelOverlap = 4

    // Create the Windows font
    const GDIFont = gdi32.CreateFont(
      font_height, fontWidth, 0, 0, this.IsBold ? FW_BOLD : FW_NORMAL, 0, false, false, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, VARIABLE_PITCH, font_name,
    )

    // Create a device context we can select the font and bitmap into, and a bitmap that we can access the bits directly of
    const MemDC = (this.MemDC = gdi32.CreateCompatibleDC(null))
    const GDIBitmap = gdi32.CreateDIBSection(MemDC, this.PointSize * 2, this.PointSize * 2, this.GDIBitmapBits)

    // Now select the BMP and font into the DC
    gdi32.SelectObject(MemDC, GDIBitmap)
    gdi32.SelectObject(MemDC, GDIFont)
    gdi32.SetBkColor(MemDC, RGB(0, 0, 0))
    gdi32.SetTextColor(MemDC, RGB(255, 255, 255))

    // Lookup the pixel height of the font
    const text_metric = new TEXTMETRIC()
    gdi32.GetTextMetrics(MemDC, text_metric)
    this.CharHeight = text_metric.tmHeight
    this.CharOverhang = doingGenerals ? 0 : text_metric.tmOverhang
  }

  Initialize_GDI_Font(font_name: string, point_size: number, is_bold: boolean): void {
    // Build a unique name from the font name and its size

    // Remember these settings
    this.GDIFontName = font_name
    this.PointSize = point_size
    this.IsBold = is_bold

    // Create the actual font object
    this.Create_GDI_Font(font_name)
  }
  Is_Font(font_name: string, point_size: number, is_bold: boolean): boolean {
    return compareNoCase(this.GDIFontName, font_name) === 0 && point_size === this.PointSize && is_bold === this.IsBold
  }
}

/** A part of a text in one line, and where it stands on its surface. */
interface SentenceDataStruct {
  readonly Surface: SurfaceClass
  readonly ScreenRect: RectClass
  readonly UVRect: RectClass
}
/** A surface that is no texture yet. */
interface PendingSurfaceStruct {
  readonly Surface: SurfaceClass
  readonly Renderers: Render2DClass[]
}
interface RendererDataStruct {
  readonly Renderer: Render2DClass
  readonly Surface: SurfaceClass
}

const screen_rect = new RectClass()
const uv_rect = new RectClass()
const clipped_rect = new RectClass()
const clipped_uv_rect = new RectClass()
const notCenteredHotkeyX = ref(0)
const notCenteredHotkeyY = ref(0)
const surface_desc = new SurfaceClass_SurfaceDescription()

export class Render2DSentenceClass {
  private readonly SentenceData: SentenceDataStruct[] = []
  private readonly PendingSurfaces: PendingSurfaceStruct[] = []
  private readonly Renderers: RendererDataStruct[] = []
  private Font: FontCharsClass | null = null
  private readonly Location = new Vector2()
  private readonly Cursor = new Vector2()
  /** where the next character goes on the surface */
  private TextureOffsetI = 0
  private TextureOffsetJ = 0
  private TextureStartX = 0
  private CurrTextureSize = 0
  private CurSurface: SurfaceClass | null = null
  private WrapWidth = 0
  /** Determines whether or not to center each line */
  private Centered = false
  private readonly ClipRect = new RectClass()
  private IsClippedEnabled = false
  private ParseHotKey = false
  private useHardWordWrap = false
  private Locked: D3DLOCKED_RECT | null = null

  destroy(): void {
    this.Font = null
    this.Reset()
  }

  Peek_Font(): FontCharsClass | null { return this.Font }
  Set_Font(font: FontCharsClass | null): void {
    this.Reset()
    this.Font = font
  }

  Set_Location(x: number, y: number): void { this.Location.Set(x, y) }
  Set_Wrapping_Width(width: number): boolean {
    if (this.WrapWidth === width) return false
    this.WrapWidth = width
    return true
  }
  Set_Word_Wrap_Centered(isCentered: boolean): boolean {
    if (this.Centered === isCentered) return false
    this.Centered = isCentered
    return true
  }
  Set_Hot_Key_Parse(parseHotKey: boolean): void { this.ParseHotKey = parseHotKey }
  Set_Use_Hard_Word_Wrap(useHardWrap: boolean): void { this.useHardWordWrap = useHardWrap }

  Set_Clipping_Rect(left: number, top: number, right: number, bottom: number): void {
    this.ClipRect.Set(left, top, right, bottom)
    this.IsClippedEnabled = true
  }

  /** Of the reference: is there anything to draw? */
  Has_Sentence_Data(): boolean { return this.SentenceData.length > 0 }

  Reset_Polys(): void { for (const { Renderer } of this.Renderers) Renderer.Reset() }

  Reset(): void {
    this.Release_Current_Surface()

    // Free each renderer
    for (const { Renderer } of this.Renderers) Renderer.destroy()
    this.Renderers.length = 0

    this.Cursor.Set(0, 0)

    for (const { Surface } of this.PendingSurfaces) Surface.Release_Ref()
    this.PendingSurfaces.length = 0
    this.Reset_Sentence_Data()
  }

  private Unlock(): void {
    if (this.Locked === null) return
    this.CurSurface!.Unlock()
    this.Locked = null
  }

  private Release_Current_Surface(): void {
    // Make sure we unlock the current surface (if necessary)
    this.Unlock()
    this.CurSurface?.Release_Ref()
    this.CurSurface = null
  }

  Render(): void {
    // Build any textures that are pending
    this.Build_Textures()

    // Ask each renderer to draw its contents
    for (const { Renderer } of this.Renderers) Renderer.Render()
  }

  Get_Formatted_Text_Extents(text: string): Vector2 { return this.Build_Sentence_Not_Centered(text, null, null, true) }

  private Reset_Sentence_Data(): void {
    // Release our hold on each texture used in the sentence
    for (const { Surface } of this.SentenceData) Surface.Release_Ref()
    this.SentenceData.length = 0
  }

  private Build_Textures(): void {
    if (!this.PendingSurfaces.length && !this.CurSurface) return

    this.Release_Current_Surface()
    this.TextureOffsetI = 0
    this.TextureOffsetJ = 0
    this.TextureStartX = 0

    // Convert all pending surfaces to textures
    for (const { Surface, Renderers } of this.PendingSurfaces) {
      // Get the dimensions of the surface
      Surface.Get_Description(surface_desc)

      // Create the new texture
      const new_texture = new TextureClass(surface_desc.Width, surface_desc.Width, WW3DFormat.WW3D_FORMAT_A4R4G4B4, MIP_LEVELS_1)
      const texture_surface = new_texture.Get_Surface_Level()!

      const filter = new_texture.Get_Filter()
      filter.Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      filter.Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      filter.Set_Min_Filter(TextureFilterClass_FILTER_TYPE_NONE)
      filter.Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_NONE)
      filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)

      // Copy the contents of the texture from the surface
      DX8Wrapper._Copy_DX8_Rects(Surface.Peek_D3D_Surface()!, null, 0, texture_surface.Peek_D3D_Surface()!, null)
      texture_surface.Release_Ref()

      // Assign this texture to any renderers that need it
      for (const renderer of Renderers) renderer.Set_Texture(new_texture)

      // Release our hold on the objects
      new_texture.Release_Ref()
      Surface.Release_Ref()
    }

    // Reset the list
    this.PendingSurfaces.length = 0
  }

  /** The renderer that uses this surface as its texture */
  private Find_Renderer(surface: SurfaceClass): Render2DClass {
    for (const { Surface, Renderer } of this.Renderers) if (Surface === surface) return Renderer

    // Create a new renderer if we couldn't find an appropriate one
    const Renderer = new Render2DClass()
    Renderer.Set_Coordinate_Range(Render2DClass.Get_Screen_Resolution())
    this.Renderers.push({ Renderer, Surface: surface })

    // Now, add this renderer to the surface pending list
    for (const { Surface, Renderers } of this.PendingSurfaces) if (Surface === surface) Renderers.push(Renderer)
    return Renderer
  }

  Draw_Sentence(color = 0xffffffff): void {
    const { ClipRect } = this
    let curr_renderer: Render2DClass | null = null
    let curr_surface: SurfaceClass | null = null

    // Loop over all the parts of the sentence
    for (const data of this.SentenceData) {
      // Has the surface changed?
      if (data.Surface !== curr_surface) {
        curr_surface = data.Surface
        curr_renderer = this.Find_Renderer(curr_surface)
        curr_surface.Get_Description(surface_desc)
      }

      // Add a quad that contains this sentence chunk
      screen_rect.set(data.ScreenRect).plusEquals(this.Location)
      uv_rect.set(data.UVRect)

      // Clip the quad (as necessary)
      if (this.IsClippedEnabled) {
        // Check for completely clipped
        if (screen_rect.Right <= ClipRect.Left || screen_rect.Bottom <= ClipRect.Top) continue

        // Clip the polygons to the specified area
        clipped_rect.Left = Math.max(screen_rect.Left, ClipRect.Left)
        clipped_rect.Right = Math.min(screen_rect.Right, ClipRect.Right)
        clipped_rect.Top = Math.max(screen_rect.Top, ClipRect.Top)
        clipped_rect.Bottom = Math.min(screen_rect.Bottom, ClipRect.Bottom)
        if (clipped_rect.Right <= clipped_rect.Left || clipped_rect.Bottom <= clipped_rect.Top) continue

        // Clip the texture to the specified area
        const width = screen_rect.Width()
        const height = screen_rect.Height()
        const uv_width = uv_rect.Width()
        const uv_height = uv_rect.Height()
        clipped_uv_rect.Left = fround(uv_rect.Left + fround(uv_width * fround(fround(clipped_rect.Left - screen_rect.Left) / width)))
        clipped_uv_rect.Right = fround(uv_rect.Left + fround(uv_width * fround(fround(clipped_rect.Right - screen_rect.Left) / width)))
        clipped_uv_rect.Top = fround(uv_rect.Top + fround(uv_height * fround(fround(clipped_rect.Top - screen_rect.Top) / height)))
        clipped_uv_rect.Bottom = fround(uv_rect.Top + fround(uv_height * fround(fround(clipped_rect.Bottom - screen_rect.Top) / height)))

        // Use the clipped rectangles to render
        screen_rect.set(clipped_rect)
        uv_rect.set(clipped_uv_rect)
      }

      uv_rect.Scale(fround(1 / surface_desc.Width))
      curr_renderer!.Add_Quad_RectClass_RectClass_unsignedlong(screen_rect, uv_rect, color)
    }
  }

  private Record_Sentence_Chunk(): void {
    // Do we have anything to store?
    const { Cursor, TextureStartX, TextureOffsetI, TextureOffsetJ } = this
    const width = TextureOffsetI - TextureStartX
    if (width > 0) {
      const char_height = this.Font!.Get_Char_Height()

      // Build a structure that contains enough information to hold this portion of the sentence, and add it to our list
      const Surface = this.CurSurface!
      Surface.Add_Ref()
      this.SentenceData.push({
        Surface,
        ScreenRect: new RectClass(Cursor.X, Cursor.Y, Cursor.X + width, Cursor.Y + char_height),
        UVRect: new RectClass(TextureStartX, TextureOffsetJ, TextureOffsetI, TextureOffsetJ + char_height),
      })
    }
  }

  /** For the text from this place on. */
  private Allocate_New_Surface(text: string, start: number, justCalcExtents = false): void {
    const Font = this.Font!

    // Calculate the width of the text
    let text_width = 0
    let max_char_width = 0
    for (let index = start; index < text.length; index++) {
      const ch = text.charCodeAt(index)
      text_width += Font.Get_Char_Spacing(ch)
      max_char_width = Math.max(max_char_width, Font.Get_Char_Width(ch))
    }
    const char_height = Font.Get_Char_Height()

    // The smallest texture that the largest character fits on, of the reference. The C++ takes 64 at any rate.
    let min_pow2 = 6
    const min_extent = Math.max(max_char_width + TEXTURE_OFFSET + 1, char_height + 1)
    while (min_pow2 < 11 && 1 << min_pow2 < min_extent) min_pow2++
    const max_pow2 = Math.max(min_pow2, 8)

    // Find the best texture size for the remaining text
    this.CurrTextureSize = 1 << min_pow2
    let best_tex_mem_usage = 999999999
    for (let pow2 = min_pow2; pow2 <= max_pow2; pow2++) {
      const size = 1 << pow2
      const row_count = ((text_width / size) | 0) + 1
      const rows_per_texture = (size / (char_height + 1)) | 0

      // Can we even fit one character on this texture?
      if (rows_per_texture > 0) {
        // How many textures (at this size) would it take to render the remaining text?
        const texture_count = Math.max((row_count / rows_per_texture) | 0, 1)

        // Is this the best usage of texture memory we've found yet?
        const texture_mem_usage = texture_count * size * size
        if (texture_mem_usage < best_tex_mem_usage) {
          this.CurrTextureSize = size
          best_tex_mem_usage = texture_mem_usage
        }
      }
    }

    if (!justCalcExtents) {
      this.Release_Current_Surface()

      // Create the new surface
      const Surface = new SurfaceClass(this.CurrTextureSize, this.CurrTextureSize, WW3DFormat.WW3D_FORMAT_A4R4G4B4)
      Surface.Add_Ref()
      this.CurSurface = Surface

      // Add this surface to our list
      this.PendingSurfaces.push({ Surface, Renderers: [] })
    }

    // Reset to the upper left corner
    this.TextureOffsetI = 0
    this.TextureOffsetJ = 0
    this.TextureStartX = 0
  }

  /** Whether a & marks the character behind it as the hot key. */
  private Is_Hot_Key(text: string, i: number): boolean { return this.ParseHotKey && charAt(text, i) === AMPERSAND && charAt(text, i + 1) > SPACE }

  private Fits_Texture(char_width: number): boolean {
    return this.TextureOffsetI + char_width < this.CurrTextureSize && this.TextureOffsetJ + this.Font!.Get_Char_Height() < this.CurrTextureSize
  }

  private Blit_Char(ch: number, char_width: number): void {
    if (!this.Fits_Texture(char_width)) return

    // Ensure the surface is locked
    this.Locked ??= this.CurSurface!.Lock()

    // Blit the character to the surface
    this.Font!.Blit_Char(ch, this.Locked, this.TextureOffsetI, this.TextureOffsetJ)
  }

  private Build_Sentence_Centered(text: string, hkX: Ref<number> | null, hkY: Ref<number> | null): void {
    const { Cursor, WrapWidth } = this
    const Font = this.Font!
    const char_height = Font.Get_Char_Height()
    const extent = this.Build_Sentence_Not_Centered(text, notCenteredHotkeyX, notCenteredHotkeyY, true)

    // Start fresh
    this.Reset_Sentence_Data()
    Cursor.Set(0, 0)

    // Ensure we have a surface to start with
    if (this.CurSurface === null) this.Allocate_New_Surface(text, 0)

    // Loop over all the characters in the string
    let at = 0
    let end = false
    let hotKeyPosX = 0
    let calcHotKeyX = false
    while (!end) {
      // first find the length of the line till we wrap
      let word = at
      let word_width = 0
      let line_width = 0
      let charCount = 0
      let wordCount = 0
      for (;;) {
        // read a word
        let charWidth = 0
        while (charAt(text, word) > SPACE) {
          if (this.ParseHotKey && charAt(text, word) === AMPERSAND) {
            if (word_width !== 0 && charAt(text, word - 1) === SPACE) line_width -= word_width
            word++
            calcHotKeyX = true
          }

          charWidth = Font.Get_Char_Spacing(charAt(text, word++))
          word_width += charWidth
          wordCount++

          if (WrapWidth > 0 && word_width >= WrapWidth && this.useHardWordWrap) break
        }

        // If this word is unworthy to be on the current line, decrement the space and break
        if (WrapWidth > 0 && line_width + word_width >= WrapWidth) {
          // Take care of the case that the word is too big for the allocated space... If that's the case, drop out and process the word anyway
          if (charCount === 0) {
            charCount += wordCount - 1
            line_width += word_width - charWidth
            if (charAt(text, word) === 0) end = true
            break
          }
          charCount--
          break
        }

        // if we reached the end of the text, set the values and break, also set the end flag
        if (charAt(text, word) === 0) {
          charCount += wordCount
          line_width += word_width
          end = true
          break
        }

        // otherwise, increment the counts
        charCount += wordCount + 1
        line_width += word_width

        // We were some a new line character break and process
        if (charAt(text, word) !== SPACE) break

        // add the space to our width
        word_width = Font.Get_Char_Spacing(charAt(text, word++))
        wordCount = 0
        line_width += word_width
      }

      // we now hold the length of the line and it's width lets set our cursor position to center it
      Cursor.X = Math.max(Math.trunc((extent.X - line_width) / 2), 0)
      if (calcHotKeyX) {
        calcHotKeyX = false
        hotKeyPosX = Cursor.X + notCenteredHotkeyX.value
      }

      for (let i = 0; i <= charCount; i++) {
        // Determine how much horizontal space this character requires
        const dontBlit = this.Is_Hot_Key(text, at)
        if (dontBlit) at++
        const remaining_text = at
        const ch = charAt(text, at++)
        let char_spacing = Font.Get_Char_Spacing(ch)
        const char_width = Font.Get_Char_Width(ch)

        const exceeded_texture_width = this.TextureOffsetI + char_width >= this.CurrTextureSize
        const encountered_break_char = ch === SPACE || ch === NEWLINE || ch === 0

        // Do we need to record this portion of the sentence to its own chunk?
        if (exceeded_texture_width || encountered_break_char) {
          this.Record_Sentence_Chunk()

          // Adjust the positions
          Cursor.X += this.TextureOffsetI - this.TextureStartX
          this.TextureStartX = this.TextureOffsetI

          // Adjust the output coordinates
          if (ch === SPACE) Cursor.X += char_spacing
          else if (ch === 0 || ch === NEWLINE) break

          // Did the text extend past the edge of the texture?
          if (exceeded_texture_width) {
            this.TextureStartX = 0
            this.TextureOffsetI = 0
            this.TextureOffsetJ += char_height

            // Did the text extent completely off the texture?
            if (this.TextureOffsetJ + char_height >= this.CurrTextureSize) this.Allocate_New_Surface(text, remaining_text)
          }
        }

        // Adjust the output coordinates
        if (ch !== NEWLINE && ch !== SPACE) {
          if (dontBlit) {
            // we don't blit for a hot key character. So add extra spacing.
            char_spacing += Font.Get_Extra_Overlap()
            // Brutal hack #27 Gamma - Bolded M's are just a problem. jba.
            if (ch === 77) char_spacing++
          } else this.Blit_Char(ch, char_width)

          this.TextureOffsetI += char_spacing
        }
      }

      // reset our cursor and add a line of text to the cursor position
      Cursor.X = 0
      Cursor.Y += char_height
    }

    if (hkX) hkX.value = hotKeyPosX
    if (hkY) hkY.value = 0
  }

  private Build_Sentence_Not_Centered(text: string, hkX: Ref<number> | null, hkY: Ref<number> | null, justCalcExtents = false): Vector2 {
    const { Cursor, WrapWidth, TextureOffsetI, TextureOffsetJ, TextureStartX, CurrTextureSize } = this
    const Font = this.Font!
    const cursorX = Cursor.X
    const cursorY = Cursor.Y
    let maxX = 0

    let hotKeyPosX = 0
    let hotKeyPosY = 0
    let calcHotKeyX = false

    // Start fresh
    if (!justCalcExtents) this.Reset_Sentence_Data()
    Cursor.Set(0, 0)

    // Ensure we have a surface to start with
    if (this.CurSurface === null) this.Allocate_New_Surface(text, 0, justCalcExtents)

    this.TextureOffsetI = TEXTURE_OFFSET
    this.TextureOffsetJ = 0
    this.TextureStartX = TEXTURE_OFFSET

    const char_height = Font.Get_Char_Height()

    // Loop over all the characters in the string
    for (let at = 0; ; ) {
      // Determine how much horizontal space this character requires
      const dontBlit = this.Is_Hot_Key(text, at)
      if (dontBlit) {
        hotKeyPosY = Cursor.Y
        hotKeyPosX = calcHotKeyX ? 0 : Cursor.X + this.TextureOffsetI - this.TextureStartX
        at++
      }
      const remaining_text = at
      const ch = charAt(text, at++)
      const char_spacing = Font.Get_Char_Spacing(ch)
      const char_width = Font.Get_Char_Width(ch)

      const exceeded_texture_width = this.TextureOffsetI + char_width >= this.CurrTextureSize
      const encountered_break_char = ch === SPACE || ch === NEWLINE || ch === 0
      const wordBiggerThenLine = this.useHardWordWrap && WrapWidth !== 0 && Cursor.X + this.TextureOffsetI - this.TextureStartX + char_spacing >= WrapWidth

      // Do we need to record this portion of the sentence to its own chunk?
      if (exceeded_texture_width || encountered_break_char || wordBiggerThenLine) {
        if (!justCalcExtents) this.Record_Sentence_Chunk()

        // Adjust the positions
        Cursor.X += this.TextureOffsetI - this.TextureStartX
        maxX = Math.max(maxX, Cursor.X)
        this.TextureStartX = this.TextureOffsetI

        // Adjust the output coordinates
        if (ch === SPACE) {
          // Check to see if we need to wrap on this word-break
          if (WrapWidth > 0) {
            // Find the length of the next word
            let word = at
            let word_width = char_spacing
            while (charAt(text, word) > SPACE) {
              if (this.ParseHotKey && charAt(text, word) === AMPERSAND) word++
              word_width += Font.Get_Char_Spacing(charAt(text, word++))
            }

            // Should we wrap the next word?
            if (Cursor.X + word_width >= WrapWidth) {
              Cursor.X = 0
              Cursor.Y += char_height
              calcHotKeyX = true
            }
          }
        } else if (ch === 0) {
          break
        } else if (ch === NEWLINE || wordBiggerThenLine) {
          // we've entered this loop because we're greater then the wordwrap so we need to force a wordwrap
          Cursor.X = 0
          Cursor.Y += char_height
        }

        // Did the text extend past the edge of the texture?
        if (exceeded_texture_width) {
          this.TextureStartX = TEXTURE_OFFSET
          this.TextureOffsetI = TEXTURE_OFFSET
          this.TextureOffsetJ += char_height

          // Did the text extent completely off the texture?
          if (this.TextureOffsetJ + char_height >= this.CurrTextureSize) this.Allocate_New_Surface(text, remaining_text, justCalcExtents)
        }
      }

      if (ch !== NEWLINE) {
        if (!justCalcExtents && !dontBlit) this.Blit_Char(ch, char_width)
        this.TextureOffsetI += char_spacing
      }
    }

    const extent = new Vector2(maxX + Font.Get_Extra_Overlap(), Cursor.Y + char_height)

    Cursor.Set(cursorX, cursorY)
    this.TextureOffsetI = TextureOffsetI
    this.TextureOffsetJ = TextureOffsetJ
    this.TextureStartX = TextureStartX
    if (justCalcExtents) this.CurrTextureSize = CurrTextureSize

    if (hkX) hkX.value = hotKeyPosX
    if (hkY) hkY.value = hotKeyPosY

    return extent
  }

  Build_Sentence(text: string, hkX: Ref<number> | null, hkY: Ref<number> | null): void {
    if (this.Font === null) return

    if (this.Centered && (this.WrapWidth > 0 || text.includes('\n'))) this.Build_Sentence_Centered(text, hkX, hkY)
    else this.Build_Sentence_Not_Centered(text, hkX, hkY)
  }
}
