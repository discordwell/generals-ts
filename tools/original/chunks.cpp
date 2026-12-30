/* Runs the reference's CompressionManager, DataChunkOutput and DataChunkInput on the tasks that judge/chunks.ts sends. The same tasks run in the port. */
#include "PreRTS.h"
#include "Common/DataChunk.h"
#include "Compression.h"
#include "EAC/codex.h"
#include "EAC/refcodex.h"
#include <string>
#include <sys/resource.h>
#include <vector>

GlobalData theGlobalData, *TheGlobalData = &theGlobalData;
FileSystem theFileSystem, *TheFileSystem = &theFileSystem;

SubsystemInterface::SubsystemInterface() {}
SubsystemInterface::~SubsystemInterface() {}
/* No task needs these. The LZH library is not published. */
size_t Utf8_To_Wide_Len(const char *, size_t) { abort(); }
size_t Utf8_To_Wide(wchar_t *, size_t, const char *, size_t) { abort(); }
size_t Wide_To_Utf8_Len(const wchar_t *, size_t) { abort(); }
size_t Wide_To_Utf8(char *, size_t, const wchar_t *, size_t) { abort(); }
UnsignedInt CalcNewSize(UnsignedInt) { abort(); }
Bool DecompressMemory(void *, Int, void *, Int &) { abort(); }
Bool CompressMemory(void *, Int, void *, Int &) { abort(); }

/* What a task gives goes into `out`, and with its length before it to the program's output. */
static std::string all, out;
static size_t at;
static unsigned u8() { return (unsigned char)all[at++]; }
static unsigned u16() { unsigned a = u8(); return a | u8() << 8; }
static unsigned u32() { unsigned a = u16(); return a | u16() << 16; }
static std::string text() { unsigned n = u32(); std::string s = all.substr(at, n); at += n; return s; }
static Real real() { unsigned bits = u32(); Real r; memcpy(&r, &bits, 4); return r; }
static UnicodeString wide() { UnicodeString s; for (unsigned n = u32(); n; n--) s.concat((WideChar)u16()); return s; }
static void put32(unsigned v) { out.append((const char *)&v, 4); }
static void putText(const std::string &s) { put32(s.size()); out += s; }

/* A buffer of exactly this length in which the bytes that nobody writes are known. */
struct Buffer { std::vector<char> v; Buffer(size_t n) : v(n, 0x5a) {} };

static void pack() {
  std::string source = text();
  Int room = source.size() * 2 + 1000;
  Buffer packed(room), one(source.size()), two(source.size());
  Int length = CompressionManager::compressData(COMPRESSION_REFPACK, source.data(), source.size(), packed.v.data(), room);
  putText(std::string(packed.v.data(), length));
  /* Electronic Arts' decoder and the reference's. */
  Int used = 0;
  Bool same = REF_decode(one.v.data(), packed.v.data() + 8, &used) == (int)source.size() && used == length - 8 && !memcmp(one.v.data(), source.data(), source.size());
  same = same && CompressionManager::decompressData(packed.v.data(), length, two.v.data(), source.size()) == (Int)source.size() && !memcmp(two.v.data(), source.data(), source.size());
  put32(same);
}

static void unpack() {
  Int room = u32();
  std::string packed = text();
  put32(CompressionManager::getCompressionType(packed.data(), packed.size()));
  put32(CompressionManager::isDataCompressed(packed.data(), packed.size()));
  put32(CompressionManager::getUncompressedSize(packed.data(), packed.size()));
  Buffer dest(room);
  CompressionType type = CompressionManager::getCompressionType(packed.data(), packed.size());
  put32(type > COMPRESSION_REFPACK ? 0 : CompressionManager::decompressData((void *)packed.data(), packed.size(), dest.v.data(), room));
  putText(std::string(dest.v.data(), room));
}

struct Collect : OutputStream { virtual Int write(const void *p, Int n) override { bytes.append((const char *)p, n); return n; } std::string bytes; };

static NameKeyType key() { return TheNameKeyGenerator->nameToKey(text().c_str()); }

static void write() {
  Collect stream;
  {
    DataChunkOutput chunks(&stream);
    for (;;) {
      char what = u8();
      if (what == 'E') break;
      if (what == 'O') { std::string name = text(); chunks.openDataChunk(name.c_str(), u16()); }
      if (what == 'C') chunks.closeDataChunk();
      if (what == 'r') chunks.writeReal(real());
      if (what == 'i') chunks.writeInt(u32());
      if (what == 'b') chunks.writeByte(u8());
      if (what == 'a') chunks.writeAsciiString(AsciiString(text().c_str()));
      if (what == 'u') chunks.writeUnicodeString(wide());
      if (what == 'y') { std::string s = text(); chunks.writeArrayOfBytes(s.data(), s.size()); }
      if (what == 'k') chunks.writeNameKey(key());
      if (what == 'd') {
        Dict d;
        for (unsigned n = u16(); n; n--) {
          unsigned type = u8();
          NameKeyType k = key();
          if (type == 0) d.setBool(k, u8());
          if (type == 1) d.setInt(k, u32());
          if (type == 2) d.setReal(k, real());
          if (type == 3) d.setAsciiString(k, AsciiString(text().c_str()));
          if (type == 4) d.setUnicodeString(k, wide());
        }
        chunks.writeDict(d);
      }
    }
  }
  putText(stream.bytes);
}

/* What a reading task saw, as lines of text. */
static std::string saw;
static std::vector<std::string> steps;
static int left;
static void say(const char *what, long long value) { saw += what; saw += ' '; saw += std::to_string(value); saw += '\n'; }
static void sayText(const char *what, const char *s, size_t n) { saw += what; for (size_t i = 0; i < n; i++) { char hex[4]; snprintf(hex, 4, " %02x", (unsigned char)s[i]); saw += hex; } saw += '\n'; }
static void sayText(const AsciiString &s) { sayText("ascii", s.str(), s.getLength()); }
static void sayWide(const UnicodeString &s) { saw += "wide"; for (int i = 0; i < s.getLength(); i++) saw += ' ' + std::to_string((unsigned)s.getCharAt(i)); saw += '\n'; }
static void sayReal(Real r) { unsigned bits; memcpy(&bits, &r, 4); say("real", r != r ? -1 : (long long)bits); }

static void sayDict(const Dict &d) {
  say("dict", d.getPairCount());
  for (int i = 0; i < d.getPairCount(); i++) {
    say("key", d.getNthKey(i));
    switch (d.getNthType(i)) {
      case Dict::DICT_BOOL: say("bool", d.getNthBool(i)); break;
      case Dict::DICT_INT: say("int", d.getNthInt(i)); break;
      case Dict::DICT_REAL: sayReal(d.getNthReal(i)); break;
      case Dict::DICT_ASCIISTRING: sayText(d.getNthAsciiString(i)); break;
      case Dict::DICT_UNICODESTRING: sayWide(d.getNthUnicodeString(i)); break;
      default: say("none", 0);
    }
  }
}

static void sayState(DataChunkInput &file) {
  sayText(file.getChunkLabel());
  say("version", file.getChunkVersion());
  say("size", file.getChunkDataSize());
  say("left", file.getChunkDataSizeLeft());
  say("ends", file.atEndOfChunk() * 2 + file.atEndOfFile());
}

template <int N> static Bool parser(DataChunkInput &file, DataChunkInfo *info, void *userData) {
  say("parser", N);
  say("userData", (long long)userData);
  sayText(info->label);
  sayText(info->parentLabel);
  say("version", info->version);
  say("size", info->dataSize);
  for (char step : steps[N]) {
    if (--left < 0) throw 1;
    DataChunkVersionType ver = 0;
    char some[5] = {0};
    switch (step) {
      case 'r': sayReal(file.readReal()); break;
      case 'i': say("int", file.readInt()); break;
      case 'b': say("byte", file.readByte()); break;
      case 'a': sayText(file.readAsciiString()); break;
      case 'u': sayWide(file.readUnicodeString()); break;
      case 'y': file.readArrayOfBytes(some, 5); sayText("bytes", some, 5); break;
      case 'k': say("key", file.readNameKey()); break;
      case 'd': sayDict(file.readDict()); break;
      case 'w': for (int n = 0; n < 50 && !file.atEndOfChunk(); n++) say("int", file.readInt()); break;
      case 'p': say("parsed", file.parse((char *)userData + 1)); break;
      case 'o': sayText(file.openDataChunk(&ver)); say("version", ver); break;
      case 'c': file.closeDataChunk(); break;
      case 's': sayState(file); break;
      case 'f': return false;
    }
  }
  return true;
}
static const DataChunkParserPtr parsers[] = { parser<0>, parser<1>, parser<2>, parser<3>, parser<4>, parser<5>, parser<6>, parser<7> };

static void read() {
  std::string bytes = text();
  theFileSystem.file.bytes = bytes.data();
  theFileSystem.file.length = bytes.size();
  std::string name = text();
  std::vector<AsciiString> labels, parents;
  steps.clear();
  for (unsigned n = u8(); n; n--) { labels.push_back(text().c_str()); parents.push_back(text().c_str()); steps.push_back(text()); }
  saw.clear();
  left = 2000;
  CachedFileInputStream stream;
  say("open", stream.open(name.c_str()));
  if (name == "there") {
    DataChunkInput file(&stream);
    say("valid", file.isValidFileType());
    say("at", stream.tell());
    for (size_t i = 0; i < labels.size(); i++) file.registerParser(labels[i], parents[i], parsers[i], (void *)77);
    for (int round = 1; round < 3; round++) {
      try { say("parsed", file.parse((void *)(long long)(round * 100))); }
      catch (ErrorCode e) { say("error", e == ERROR_CORRUPT_FILE_FORMAT); }
      catch (int) { say("enough", 0); }
      say("at", stream.tell());
      sayState(file);
      file.reset();
      say("at", stream.tell());
    }
    /* The chunks one after the other, opened by hand. */
    while (!file.atEndOfFile() && --left > 0) {
      DataChunkVersionType ver;
      sayText(file.openDataChunk(&ver));
      sayState(file);
      file.closeDataChunk();
    }
    char some[5] = {0};
    say("seek", stream.absoluteSeek(3));
    say("read", stream.read(some, 5));
    sayText("bytes", some, 5);
    stream.rewind();
    say("at", stream.tell());
    say("seek", stream.absoluteSeek(bytes.size() * 1000 + 1));
    say("end", stream.eof());
    stream.close();
    say("read", stream.read(some, 5));
    say("end", stream.eof());
  }
  putText(saw);
}

int main() {
  /* A task that never ends shall not take the machine with it. */
  rlimit most = {1u << 30, 1u << 30};
  setrlimit(RLIMIT_AS, &most);
  alarm(60);
  for (char part[65536]; size_t n = fread(part, 1, sizeof part, stdin);) all.append(part, n);
  while (at < all.size()) {
    char task = u8();
    /* Each task starts with an empty table of names. */
    TheNameKeyGenerator = new NameKeyGenerator;
    TheNameKeyGenerator->init();
    if (task == 'P') pack();
    else if (task == 'U') unpack();
    else if (task == 'W') write();
    else if (task == 'R') read();
    else return 1;
    delete TheNameKeyGenerator;
    unsigned length = out.size();
    fwrite(&length, 4, 1, stdout);
    fwrite(out.data(), 1, out.size(), stdout);
    out.clear();
  }
  /* What DataChunkOutput leaves behind. */
  remove((std::string(theGlobalData.getPath_UserData().str()) + "_tmpChunk.dat").c_str());
}
