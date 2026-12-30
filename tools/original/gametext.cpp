/* What GameText.cpp, unchanged, makes of many files. judge/gametext.ts compiles this, writes the files and holds the port against it.
   The headers that GameText.cpp includes are empty files; what it uses of them stands here. wchar_t is 16 bits wide (-fshort-wchar). */
#include <algorithm>
#include <cstdarg>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
#include <string>
#include <strings.h>
#include <vector>
#include <wctype.h>

typedef char Char;
typedef wchar_t WideChar;
typedef bool Bool;
typedef int Int;
typedef void *HWND;
typedef uint32_t FileInstance;
enum LanguageID { LANGUAGE_ID_US };
#define TRUE true
#define FALSE false
#define NEW new
#define _cdecl
#define __cdecl
#define FALLTHROUGH
#define DEBUG_LOG(x)
#define DEBUG_LOG_RAW(x)
#define DEBUG_CRASH(x)
#define DEBUG_ASSERTCRASH(x, y)
#define stricmp strcasecmp

/* The class's memory is zero, so that what the C++ leaves uninitialised is the same in each run. */
void *operator new(size_t n) { return calloc(1, n); }
void *operator new[](size_t n) { return calloc(1, n); }
void operator delete(void *p) noexcept { free(p); }
void operator delete[](void *p) noexcept { free(p); }
void operator delete(void *p, size_t) noexcept { free(p); }
void operator delete[](void *p, size_t) noexcept { free(p); }

class AsciiString {
  std::string s;
public:
  AsciiString(const char *p = "") : s(p) {}
  const char *str() const { return s.c_str(); }
  void format(const char *f, ...) { char b[2048]; va_list a; va_start(a, f); vsnprintf(b, sizeof b, f, a); va_end(a); s = b; }
  void translate(const class UnicodeString &) {}
};
class UnicodeString {
  std::u16string s; /* The C++ library's functions for wchar_t count with 32 bits. */
public:
  UnicodeString() {}
  UnicodeString(const WideChar *p) { while (*p) s += *p++; }
  const WideChar *str() const { return (const WideChar *)s.c_str(); }
  bool operator==(const UnicodeString &o) const { return s == o.s; }
  void translate(const AsciiString &a) { s.clear(); for (const char *p = a.str(); *p; p++) s += (WideChar)*p; }
  /* Only for L"MISSING: '%hs'". Microsoft's library widens each byte of a %hs without a sign. */
  void format(const WideChar *f, const char *label) {
    s.clear();
    while (*f) if (*f == '%') { f += 3; while (*label) s += (unsigned char)*label++; } else s += *f++;
  }
  void format_va(const WideChar *, va_list) {}
};
struct SubsystemInterface { virtual ~SubsystemInterface() {} virtual void init() = 0; virtual void reset() = 0; virtual void update() = 0; };

/* WinMain.cpp */
const Char *g_strFile = "data\\Generals.str", *g_csfFile = "data\\%s\\Generals.csf";

/* A read at the end of the file, for the 30000th time: the C++ would never stop. */
struct Endless {};
struct File {
  enum { READ = 1, TEXT = 32, BINARY = 64, BUFFERSIZE = 0, CURRENT = 1 };
  const std::string &data;
  size_t pos = 0;
  int empty = 0;
  File(const std::string &d) : data(d) {}
  Int read(void *b, Int n) {
    size_t left = data.size() - pos, k = std::min<size_t>(n, left);
    if (!k && ++empty > 30000) throw Endless();
    memcpy(b, data.data() + pos, k);
    pos += k;
    return k;
  }
  void seek(Int n, int) { pos = std::min(data.size(), pos + n); }
  void close() { delete this; }
};
static std::string files[3];
static bool there[3];
struct FileSystem {
  File *openFile(const char *name, int, int = 0, FileInstance instance = 0) {
    int i = !strcmp(name, "data\\Generals.str") ? 0 : !strcmp(name, "data\\english\\Generals.csf") ? 1 : !strcmp(name, "map.str") ? 2 : 3;
    return i < 3 && there[i] && !instance ? new File(files[i]) : NULL;
  }
} theFileSystem, *TheFileSystem = &theFileSystem;
struct LanguageFilter {
  void filterLine(UnicodeString &line) { for (WideChar *c = (WideChar *)line.str(); *c; c++) if (*c == 'q') *c = '*'; }
} theLanguageFilter, *TheLanguageFilter;
AsciiString GetRegistryLanguage() { return "english"; }
HWND ApplicationHWnd;
void SetWindowText(HWND, const char *) {}
void SetWindowTextW(HWND, const WideChar *) {}

#define protected public
#include GAMETEXT

static void put(const char *s) { for (; *s; s++) printf("%02x", (unsigned char)*s); putchar(' '); }
static void put(const WideChar *s) { for (; *s; s++) printf("%x.", (uint16_t)*s); putchar(' '); }
static void ask(GameTextManager *g, const std::string &label) {
  Bool exists;
  UnicodeString text = g->fetch(AsciiString(label.c_str()), &exists);
  printf("%d", exists);
  put(text.str());
}
static void dump(GameTextManager *g, StringInfo *info, StringLookUp *lut, int count) {
  printf("count %d\n", count);
  for (int i = 0; info && i < count; i++) {
    std::string label = info[i].label.str();
    if (label.empty() && !*info[i].text.str()) continue;
    printf("%d ", i);
    put(label.c_str()), put(info[i].text.str()), put(info[i].speech.str());
    ask(g, label), ask(g, label + "?");
    for (auto &c : label) if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')) c ^= 32;
    ask(g, label);
    puts("");
  }
  for (int i = 0; lut && i < count; i++) if (*lut[i].label->str() || *lut[i].info->text.str()) printf("%d ", (int)(lut[i].info - info));
  puts("");
}
static void prefix(GameTextManager *g, const char *p) {
  for (auto &s : g->getStringsWithLabelPrefix(p)) if (*s.str()) put(s.str());
  puts("");
}

int main(int, char **argv) {
  FILE *f = fopen(argv[1], "rb");
  int size;
  for (int n = 0; ; n++) {
    for (int i = 0; i < 3; i++) {
      if (fread(&size, 4, 1, f) != 1) return 0;
      there[i] = size >= 0;
      files[i].resize(there[i] ? size : 0);
      if (size > 0 && fread(&files[i][0], size, 1, f) != 1) return 1;
    }
    TheLanguageFilter = n & 1 ? &theLanguageFilter : NULL;
    printf("case %d\n", n);
    GameTextManager *g = (GameTextManager *)CreateGameTextInterface();
    try {
      ask(g, "early");
      g->init();
      dump(g, g->m_stringInfo, g->m_stringLUT, g->m_textCount);
      ask(g, "");
      g->initMapStringFile("map.str");
      dump(g, g->m_mapStringInfo, g->m_mapStringLUT, g->m_mapTextCount);
      prefix(g, ""), prefix(g, "a"), prefix(g, "TEST:"), prefix(g, "TEST:b");
      std::string label = g->m_mapTextCount ? g->m_mapStringInfo[0].label.str() : "";
      g->reset();
      there[0] = false;
      g->init();
      ask(g, label);
      g->deinit();
      ask(g, label);
      puts("");
      delete g;
    } catch (Endless) { puts("\nendless"); }
  }
}
