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

// Translated to TypeScript and changed: TARGA.H and TARGA.CPP, with the reference's checks of the sizes in the header.
// In place of a name, the functions take the bytes of the file, or null where there is no such file.
// Left out, because nothing in the game calls them: Save and EncodeImage, GetExtension, IsCompressed. Targa_Error_Handler only writes to the log.

/* ImageType definiton */
export const TGA_NOIMAGE = 0
export const TGA_CMAPPED = 1
export const TGA_TRUECOLOR = 2
export const TGA_MONO = 3
export const TGA_CMAPPED_ENCODED = 9
export const TGA_TRUECOLOR_ENCODED = 10
export const TGA_MONO_ENCODED = 11

/* ImageDescriptor definition */
export const TGAIDF_XORIGIN = 1 << 4
export const TGAIDF_YORIGIN = 1 << 5

/* Error codes */
export const TGAERR_OPEN = -1
export const TGAERR_READ = -2
export const TGAERR_NOTSUPPORTED = -6

/* Flags definitions */
export const TGAF_IMAGE = 1 << 0
export const TGAF_PAL = 1 << 1

const TGA2_SIGNATURE = 'TRUEVISION-XFILE'

const SIZEOF_TGAHeader = 18
const SIZEOF_TGA2Footer = 26
const SIZEOF_TGA2Extension = 495

/** `long` has 32 bits in the game. In the reference it has 64, so that this check never fails there. */
const LONG_MAX = 0x7fffffff

const TGA_BytesPerPixel = (a: number): number => (a + 7) >> 3

export class TGAHeader {
  IDLength = 0
  ColorMapType = 0
  ImageType = 0
  CMapStart = 0
  CMapLength = 0
  CMapDepth = 0
  XOffset = 0
  YOffset = 0
  Width = 0
  Height = 0
  PixelDepth = 0
  ImageDescriptor = 0

  /** `char` and `short` have a sign. */
  read(bytes: Uint8Array): void {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    this.IDLength = view.getInt8(0)
    this.ColorMapType = view.getInt8(1)
    this.ImageType = view.getInt8(2)
    this.CMapStart = view.getInt16(3, true)
    this.CMapLength = view.getInt16(5, true)
    this.CMapDepth = view.getInt8(7)
    this.XOffset = view.getInt16(8, true)
    this.YOffset = view.getInt16(10, true)
    this.Width = view.getInt16(12, true)
    this.Height = view.getInt16(14, true)
    this.PixelDepth = view.getInt8(16)
    this.ImageDescriptor = view.getInt8(17)
  }

  /** 0 when the header is invalid, as in ImageBufferSize. */
  PaletteBufferSize(): number {
    if (this.CMapStart < 0 || this.CMapLength <= 0) return 0
    if (this.CMapDepth !== 16 && this.CMapDepth !== 24 && this.CMapDepth !== 32) return 0
    const depth_bytes = this.CMapDepth >> 3
    return (this.CMapStart + this.CMapLength) * depth_bytes
  }

  ImagePixelCount(): number {
    return Math.max(this.Width, 0) * Math.max(this.Height, 0)
  }

  ImageBytesPerPixel(): number {
    if (this.PixelDepth !== 8 && this.PixelDepth !== 16 && this.PixelDepth !== 24 && this.PixelDepth !== 32) return 0
    return TGA_BytesPerPixel(this.PixelDepth)
  }

  ImageBufferSize(): number {
    const size = this.ImagePixelCount() * this.ImageBytesPerPixel()
    return size > LONG_MAX ? 0 : size
  }
}

/**
 * Colours stand as in the file, blue first, unless Load inverts them. The lowest line of the picture comes first, unless the caller changes
 * TGAIDF_YORIGIN between Open and Load, as the game does for its textures.
 */
export class Targa {
  Header = new TGAHeader()

  private TGAFile: Uint8Array | null = null
  private Position = 0
  private mFlags = 0
  private mImage: Uint8Array | null = null
  private mPalette: Uint8Array | null = null

  /** Reads the header. A file that is open already is not read again, so that the caller can change Header before Load. */
  Open(file: Uint8Array | null): number {
    let error = 0

    /* File already open? */
    if (this.TGAFile !== null) return 0

    this.TGAFile = file
    this.Position = 0
    if (this.TGAFile !== null) {
      /* Check for 2.0 targa file by loading the footer */
      let Extension = 0
      this.File_Seek(this.TGAFile.length - SIZEOF_TGA2Footer)
      const footer = this.File_Read(SIZEOF_TGA2Footer)
      if (footer.length !== SIZEOF_TGA2Footer) error = TGAERR_READ
      else if (String.fromCharCode(...footer.subarray(8, 24)) === TGA2_SIGNATURE) {
        /* If this a 2.0 file with an extension? */
        Extension = new DataView(footer.buffer, footer.byteOffset).getInt32(0, true)
      }

      /* Read in Extension data */
      if (!error && Extension !== 0) {
        this.File_Seek(Extension)
        if (this.File_Read(SIZEOF_TGA2Extension).length !== SIZEOF_TGA2Extension) error = TGAERR_READ
      }

      /* Read in header. */
      this.File_Seek(0)
      const header = this.File_Read(SIZEOF_TGAHeader)
      if (header.length !== SIZEOF_TGAHeader) error = TGAERR_READ
      else this.Header.read(header)

      /* Skip the ID field */
      if (!error && this.Header.IDLength !== 0) this.File_Seek(this.Position + this.Header.IDLength)
    } else error = TGAERR_OPEN

    /* Close on any error! */
    if (error) this.Close()
    return error
  }

  Close(): void {
    this.TGAFile = null
  }

  /** Loads into the palette and image buffers. A buffer that is null is not filled. */
  private LoadBuffers(file: Uint8Array | null, invert_image: boolean): number {
    let error = 0

    /* Open the Targa */
    if (this.Open(file) === 0) {
      /* Process ColorMap (palette) */
      if (this.Header.ColorMapType === 1) {
        const depth = this.Header.CMapDepth >> 3
        const size = this.Header.CMapLength * depth

        /* Load the palette from the TGA if a palette buffer is provided otherwise we will skip it. */
        if (this.mPalette !== null && this.Header.CMapLength > 0) {
          const bufferSize = this.Header.PaletteBufferSize()
          if (bufferSize > 0 && bufferSize <= this.mPalette.length) {
            /* Read in the palette, starting at its first color entry. */
            const palette = this.File_Read(size)
            this.mPalette.set(palette, this.Header.CMapStart * depth)
            if (palette.length !== size) error = TGAERR_READ
          } else error = TGAERR_NOTSUPPORTED
        } else this.File_Seek(this.Position + size)
      }

      /* Load the image data from the TGA if an image buffer is provided otherwise we are done. */
      if (!error && this.mImage !== null) {
        const size = this.Header.ImageBufferSize()
        if (size > 0 && size <= this.mImage.length) {
          switch (this.Header.ImageType) {
            case TGA_CMAPPED:
            case TGA_TRUECOLOR:
            case TGA_MONO: {
              const image = this.File_Read(size)
              this.mImage.set(image)
              if (image.length !== size) error = TGAERR_READ
              else if (this.Header.ImageType === TGA_TRUECOLOR && invert_image) this.InvertImage()
              break
            }

            case TGA_CMAPPED_ENCODED:
              error = this.DecodeImage()
              break

            case TGA_TRUECOLOR_ENCODED:
              error = this.DecodeImage()
              if (error === 0 && invert_image) this.InvertImage()
              break

            default:
              error = TGAERR_NOTSUPPORTED
              break
          }
        } else error = TGAERR_NOTSUPPORTED

        /* Arrange the image so that the origin position (coordinate 0,0) is the lower left hand corner of the image. */
        if (!error) {
          if (this.Header.ImageDescriptor & TGAIDF_XORIGIN) {
            this.XFlip()
            this.Header.ImageDescriptor &= ~TGAIDF_XORIGIN
          }
          if (this.Header.ImageDescriptor & TGAIDF_YORIGIN) {
            this.YFlip()
            this.Header.ImageDescriptor &= ~TGAIDF_YORIGIN
          }
        }
      }

      /* Close the Targa */
      this.Close()
    } else error = TGAERR_OPEN

    return error
  }

  /** Loads into buffers that this function allocates, or into those that the caller has set. */
  Load(file: Uint8Array | null, flags: number, invert_image = true): number {
    let error = 0

    /* Open the file to get the header. */
    if (this.Open(file) === 0) {
      /* Allocate palette memory if requested to and the targa has one. */
      if (flags & TGAF_PAL && this.Header.ColorMapType === 1) {
        /* Dispose of any previous palette. */
        if (this.mPalette !== null && this.mFlags & TGAF_PAL) {
          this.mPalette = null
          this.mFlags &= ~TGAF_PAL
        }

        /* Only allocate a palette if the client hasn't assigned one. */
        if (this.mPalette === null) {
          const size = this.Header.PaletteBufferSize()
          if (size > 0) {
            this.mPalette = new Uint8Array(size)
            this.mFlags |= TGAF_PAL /* We allocated the palette. */
          } else error = TGAERR_NOTSUPPORTED
        }
      }

      /* Allocate image memory if requested to. */
      if (!error && flags & TGAF_IMAGE) {
        /* Dispose of any previous image. */
        if (this.mImage !== null && this.mFlags & TGAF_IMAGE) {
          this.mImage = null
          this.mFlags &= ~TGAF_IMAGE
        }

        /* Only allocate an image if the client hasn't assigned one. */
        if (this.mImage === null) {
          const size = this.Header.ImageBufferSize()
          if (size > 0) {
            this.mImage = new Uint8Array(size)
            this.mFlags |= TGAF_IMAGE /* We allocated the image. */
          } else error = TGAERR_NOTSUPPORTED
        }
      }

      /* Read in the file contents. */
      if (!error) error = this.LoadBuffers(file, invert_image)

      /* Close the file. */
      this.Close()
    } else error = TGAERR_OPEN

    return error
  }

  /** Left to right. */
  XFlip(): void {
    const image = this.mImage!
    const depth = TGA_BytesPerPixel(this.Header.PixelDepth)
    const stride = this.Header.Width * depth
    for (let y = 0; y < this.Header.Height; y++) {
      let ptr = stride * y
      let ptr1 = ptr + stride - depth
      for (let x = 0; x < this.Header.Width >> 1; x++) {
        for (let d = 0; d < depth; d++) {
          const v = image[ptr + d]!
          image[ptr + d] = image[ptr1 + d]!
          image[ptr1 + d] = v
        }
        ptr += depth
        ptr1 -= depth
      }
    }
  }

  /** Top to bottom. Zero Hour's assembly leaves the last (stride & 15) bytes of each line where they are. Generals and the reference move them too. */
  YFlip(): void {
    const image = this.mImage!
    const stride = this.Header.Width * TGA_BytesPerPixel(this.Header.PixelDepth)
    let ptrTop = 0
    let ptrBottom = stride * (this.Header.Height - 1)
    const line = new Uint8Array(stride)
    for (let y = this.Header.Height >> 1; y; --y, ptrTop += stride, ptrBottom -= stride) {
      line.set(image.subarray(ptrTop, ptrTop + stride))
      image.copyWithin(ptrTop, ptrBottom, ptrBottom + stride)
      image.set(line, ptrBottom)
    }
  }

  /** Gives back the buffer that the caller had set before. */
  SetImage(buffer: Uint8Array | null): Uint8Array | null {
    const oldbuffer = this.mFlags & TGAF_IMAGE ? null : this.mImage
    this.mFlags &= ~TGAF_IMAGE
    this.mImage = buffer
    return oldbuffer
  }

  GetImage(): Uint8Array | null {
    return this.mImage
  }

  SetPalette(buffer: Uint8Array | null): Uint8Array | null {
    const oldbuffer = this.mFlags & TGAF_PAL ? null : this.mPalette
    this.mFlags &= ~TGAF_PAL
    this.mPalette = buffer
    return oldbuffer
  }

  GetPalette(): Uint8Array | null {
    return this.mPalette
  }

  /** Decompress Targa image data (runs of equal pixels). */
  private DecodeImage(): number {
    const mImage = this.mImage!
    let image = 0
    const depth_bytes = this.Header.ImageBytesPerPixel()
    let remaining_pixels = this.Header.ImagePixelCount()

    while (remaining_pixels > 0) {
      const packet = this.File_Read(1)
      if (packet.length !== 1) return TGAERR_READ
      const packet_header = packet[0]!

      /* The low 7 bits of the header hold the pixel count minus one.
       * If the high bit is set, one pixel follows and is repeated that many times.
       * Otherwise that many different pixels follow.
       */
      const is_repeated_pixel = (packet_header & 0x80) !== 0
      const packet_pixel_count = (packet_header & 0x7f) + 1
      if (packet_pixel_count > remaining_pixels) return TGAERR_READ

      const size = is_repeated_pixel ? depth_bytes : packet_pixel_count * depth_bytes
      const pixels = this.File_Read(size)
      if (pixels.length !== size) return TGAERR_READ
      if (is_repeated_pixel) {
        for (let c = 0; c < packet_pixel_count; c++) for (let i = 0; i < depth_bytes; i++) mImage[image++] = pixels[i]!
      } else {
        mImage.set(pixels, image)
        image += size
      }
      remaining_pixels -= packet_pixel_count
    }
    return 0
  }

  /** Invert TrueColor image data: the bytes of each pixel in reverse. */
  private InvertImage(): void {
    const buffer = this.mImage!
    const depth = TGA_BytesPerPixel(this.Header.PixelDepth)
    const size = this.Header.Width * this.Header.Height * depth

    /* 16-bit pixel layout is different that 24-bit and 32-bit. */
    if (depth > 2) {
      for (let at = 0; at < size; at += depth) {
        for (let i = 0; i < depth >> 1; i++) {
          const c = buffer[at + i]!
          buffer[at + i] = buffer[at + (depth - 1 - i)]!
          buffer[at + (depth - 1 - i)] = c
        }
      }
    }
  }

  /** As RAMFile::seek, which stops at both ends of the file. */
  private File_Seek(position: number): void {
    this.Position = Math.min(Math.max(position, 0), this.TGAFile!.length)
  }

  /** Fewer bytes than asked for at the end of the file. */
  private File_Read(size: number): Uint8Array {
    const bytes = this.TGAFile!.subarray(this.Position, this.Position + size)
    this.Position += bytes.length
    return bytes
  }
}
