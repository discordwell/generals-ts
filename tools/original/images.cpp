/* What the C++ makes of pictures: the reference's or Electronic Arts' own TARGA.CPP and ddsfile.cpp, in a surrounding of a few lines.
   judge/images.ts writes the sources without their #include lines to build/images, compiles this, and does the same with the port. */
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <iterator>
#include <limits.h>
#include <utility>
#include <vector>

#define WWINLINE inline
#define __forceinline inline
#define WWASSERT(x)
#define WWASSERT_PRINT(x, y)
#define WWDEBUG_SAY(x)
#define W3DNEWARRAY new
#define MSGW3DNEWARRAY(x) new
#define DX8_ErrorCode(x) (x)
#define DDSCAPS2_CUBEMAP 0x00000200
#define DDSCAPS2_VOLUME 0x00200000
#define malloc(size) calloc(1, size)

struct StringClass { StringClass(int, bool) {} void Format(const char *, ...) {} const char *str() const { return ""; } };
class Vector4;
struct Vector3 { float V[3]; Vector3(float x, float y, float z) : V{x, y, z} {} float operator[](int i) const { return V[i]; } };
inline void Recolor(unsigned &, const Vector3 &) {}
inline void Bitmap_Assert(bool) {}

/* The game reads through RAMFile, which stops at both ends of the file. */
static const unsigned char *file_data;
static int file_size;
struct FileClass {
  enum { READ = 1, WRITE = 2 };
  int at = 0;
  bool Is_Available() { return true; }
  int Open(int = READ) { at = 0; return 1; }
  void Close() {}
  int Size() { return file_size; }
  unsigned long Get_Date_Time() { return 0; }
  int Read(void *buffer, int size) { size = std::min(size, file_size - at); memcpy(buffer, file_data + at, size); at += size; return size; }
  int Seek(int to, int from = SEEK_SET) { to += from == SEEK_CUR ? at : from == SEEK_END ? file_size : 0; return at = std::clamp(to, 0, file_size); }
  int Write(void *, int) { return 0; }
};
struct FileFactoryClass { FileClass *Get_File(const char *) { return new FileClass; } void Return_File(FileClass *f) { delete f; } } factory;
static FileFactoryClass *_TheFileFactory = &factory, *_TheWritingFileFactory = &factory;
struct file_auto_ptr { FileClass *f; file_auto_ptr(FileFactoryClass *, const char *) : f(new FileClass) {} ~file_auto_ptr() { delete f; } FileClass *operator->() { return f; } };

#define FOURCC(n) ('D' | 'X' << 8 | 'T' << 16 | ('0' + n) << 24)
enum D3DFORMAT : unsigned {
  D3DFMT_UNKNOWN, D3DFMT_R8G8B8, D3DFMT_A8R8G8B8, D3DFMT_X8R8G8B8, D3DFMT_R5G6B5, D3DFMT_X1R5G5B5, D3DFMT_A1R5G5B5, D3DFMT_A4R4G4B4, D3DFMT_X4R4G4B4,
  D3DFMT_A8, D3DFMT_L8, D3DFMT_A8L8, D3DFMT_V8U8, D3DFMT_D16, D3DFMT_D15S1, D3DFMT_D24S8, D3DFMT_D24X8, D3DFMT_D24X4S4, D3DFMT_D32,
  D3DFMT_DXT1 = FOURCC(1), D3DFMT_DXT2 = FOURCC(2), D3DFMT_DXT3 = FOURCC(3), D3DFMT_DXT4 = FOURCC(4), D3DFMT_DXT5 = FOURCC(5)
};
struct D3DSURFACE_DESC { D3DFORMAT Format; unsigned Width, Height; };
struct D3DLOCKED_RECT { int Pitch; void *pBits; };
struct IDirect3DSurface8 { int GetDesc(D3DSURFACE_DESC *) { return 0; } int LockRect(D3DLOCKED_RECT *, void *, int) { return 0; } int UnlockRect() { return 0; } };

#ifdef EA
#define long int /* 32 bits, as in the original's compiler */
#endif
#include "../../build/images/TARGA.h"
#include "../../build/images/ww3dformat.h"
unsigned Get_Bytes_Per_Pixel(WW3DFormat) { return 4; }
static WW3DFormat D3DFormat_To_WW3DFormat(D3DFORMAT f) { return f >= D3DFMT_DXT1 && f <= D3DFMT_DXT5 && f << 8 == D3DFMT_DXT1 << 8 ? WW3DFormat(WW3D_FORMAT_DXT1 + (f >> 24) - '1') : WW3D_FORMAT_UNKNOWN; }
#include "../../build/images/bitmaphandler.h"
#include "../../build/images/ddsfile.h"
#include "../../build/images/TARGA.cpp"
#include "../../build/images/ddsfile.cpp"
#ifndef EA
namespace RHI { enum class GfxPixelFormat { Unknown, BC1RGBAUnorm, BC2RGBAUnorm, BC3RGBAUnorm }; }
namespace GeneralsX { namespace Graphics { namespace Common { bool isCompressedFormat(D3DFORMAT); void decode565(uint16_t, uint8_t[4]); } } }
#include "../../build/images/D3D8FormatUtils.cpp"
#endif

static FILE *out;
static void put(int v) { fwrite(&v, 4, 1, out); }
static void put_bytes(const void *p, size_t n) { fwrite(p, 1, n, out); }

static void tga(unsigned option) {
  Targa targa;
  unsigned char palette[256 * 4] = {};
  int error = targa.Open("x.tga", TGA_READMODE);
  put(error);
  if (error) return;
  if (option & 2) targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN;
#ifdef EA
  if (option & 8) targa.SetPalette((char *)palette);
#else
  if (option & 8) targa.SetPalette((char *)palette, sizeof(palette));
#endif
  error = targa.Load("x.tga", TGAF_IMAGE | (option & 4 ? TGAF_PAL : 0), option & 1);
  put(error);
  if (error) return;
  const TGAHeader &h = targa.Header;
  for (int v : {(int)h.IDLength, (int)h.ColorMapType, (int)h.ImageType, (int)h.CMapStart, (int)h.CMapLength, (int)h.CMapDepth, (int)h.XOffset, (int)h.YOffset, (int)h.Width,
                (int)h.Height, (int)h.PixelDepth, (int)h.ImageDescriptor}) put(v);
  put_bytes(targa.GetImage(), h.Width * h.Height * TGA_BytesPerPixel(h.PixelDepth));
  if (targa.GetPalette()) put_bytes(targa.GetPalette(), option & 8 ? sizeof(palette) : (h.CMapStart + h.CMapLength) * (h.CMapDepth >> 3));
}

static void dds(unsigned reduction) {
  DDSFileClass file("x.dds", reduction);
  put(file.Is_Available());
  if (!file.Is_Available()) return;
  put(file.Load());
  put(file.Get_Format()), put(file.Get_Type()), put(file.Get_Mip_Level_Count());
  put(file.Get_Full_Width()), put(file.Get_Full_Height()), put(file.Get_Full_Depth());
  for (unsigned level = 0; level < file.Get_Mip_Level_Count(); ++level) {
    const unsigned w = file.Get_Width(level), h = file.Get_Height(level), pitch = w * 4 + 8;
    put(w), put(h), put(file.Get_Depth(level)), put(file.Get_Level_Size(level));
    /* Whole blocks are written, also where a side is no multiple of 4. */
    std::vector<unsigned char> blocks(file.Get_Level_Size(level) + 1, 0xcd), pixels(pitch * (h + 3 & ~3) + 16, 0xcd);
    file.Copy_Level_To_Surface(level, file.Get_Format(), w, h, blocks.data(), 0);
    put_bytes(blocks.data(), blocks.size());
    file.Copy_Level_To_Surface(level, WW3D_FORMAT_A8R8G8B8, w, h, pixels.data(), pitch);
    put_bytes(pixels.data(), pixels.size());
    if (!file.DDSMemory) continue;
    for (int face = 1; face < 6 && file.Get_Type() == DDS_CUBEMAP; ++face) put_bytes(file.Get_CubeMap_Memory_Pointer(face, level), file.Get_Level_Size(level));
    put(file.Get_4x4_Block(pixels.data(), pitch, WW3D_FORMAT_X8R8G8B8, level, w - 4 & ~3, h - 4 & ~3));
#ifndef EA
    if (file.Get_Format() == WW3D_FORMAT_UNKNOWN) continue;
    for (unsigned less = 0; less < 4; less += 3) { /* also sides that are no multiples of 4 */
      std::vector<uint8_t> rgba;
      GeneralsX::Graphics::Common::decodeDXT(file.Get_Memory_Pointer(level), w - less, h - less, D3DFORMAT(FOURCC(1) + ((file.Get_Format() - WW3D_FORMAT_DXT1) << 24)), rgba);
      put_bytes(rgba.data(), rgba.size());
    }
#endif
  }
}

/* The file of pictures: for each its kind (0 TGA, 1 DDS), an option, its length, its bytes. Before each result stands -1 and its number. */
int main(int, char **argv) {
  std::vector<unsigned char> all;
  FILE *in = fopen(argv[1], "rb");
  fseek(in, 0, SEEK_END), all.resize(ftell(in)), rewind(in);
  if (fread(all.data(), 1, all.size(), in) != all.size()) return 1;
  out = fopen(argv[2], "wb");
  int number = 0;
  for (size_t at = 0; at < all.size();) {
    unsigned head[3];
    memcpy(head, &all[at], 12);
    file_data = &all[at + 12], file_size = head[2];
    at += 12 + head[2];
    put(-1), put(number++);
    head[0] ? dds(head[1]) : tga(head[1]);
  }
  return fclose(out);
}
