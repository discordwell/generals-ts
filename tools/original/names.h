// What the strings, NameKeyGenerator, Dict and BitFlags of the C++ ask of the rest of the engine, in small. judge/names.ts puts it in the place of these headers.
#pragma once
#include <algorithm>
#include <bitset>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cwchar>
#include <cwctype>
#include <map>
#include <string>
#include <vector>
#include <Precompiled/BasePrecomp.h>
#include <Lib/BaseType.h>
#include <Utility/stringex.h>

#define DEBUG_ASSERTCRASH(c, m) ((void)0)
#define DEBUG_CRASH(m) ((void)0)
#define DEBUG_LOG(m) ((void)0)

struct MemoryPoolObject { virtual ~MemoryPoolObject() {} };
inline void deleteInstance(MemoryPoolObject* p) { delete p; }
#define MEMORY_POOL_GLUE_WITH_USERLOOKUP_CREATE(C, name) public: virtual ~C() override; private:
#define newInstance(C) new C

// Memory that was used before is full of rubbish, so nothing counts on zeroes by chance.
struct DynamicMemoryAllocator {
  int getActualAllocationSize(int n) { return (n + 15) & ~15; }
  void* allocateBytes(int n, const char*) { return calloc(1, n); }
  void* allocateBytesDoNotZero(int n, const char*) { return memset(malloc(n), 0xAB, n); }
  void freeBytes(void* p) { free(p); }
};
extern DynamicMemoryAllocator* TheDynamicMemoryAllocator;

struct ScopedCriticalSection { ScopedCriticalSection(void*) {} };
extern void *TheAsciiStringCriticalSection, *TheUnicodeStringCriticalSection;

#include "Common/AsciiString.h"
#include "Common/UnicodeString.h"

struct SubsystemInterface {
  virtual ~SubsystemInterface() {}
  virtual void init() = 0;
  virtual void reset() = 0;
  virtual void update() = 0;
};

enum { INI_INVALID_NAME_LIST = 1, INI_INVALID_DATA };
struct INI {
  std::vector<std::string> tokens;
  size_t next = 0;
  const char* getNextTokenOrNull() { return next < tokens.size() ? tokens[next++].c_str() : nullptr; }
  const char* getNextToken() { const char* t = getNextTokenOrNull(); if (!t) throw INI_INVALID_DATA; return t; }
  static Int scanIndexList(const char* token, const char* const* names) {
    for (Int i = 0; names[i]; ++i) if (strcasecmp(names[i], token) == 0) return i;
    throw INI_INVALID_DATA;
  }
};

enum ObjectID : Int { INVALID_ID = 0 };
typedef UnsignedShort PlayerMaskType;
class Object;
struct Snapshot {
  virtual ~Snapshot() {}
  virtual void crc(struct Xfer*) = 0;
  virtual void xfer(struct Xfer*) = 0;
  virtual void loadPostProcess() = 0;
};

typedef UnsignedByte XferVersion;
enum XferMode { XFER_INVALID, XFER_SAVE, XFER_LOAD, XFER_CRC };
enum { XFER_READ_ERROR = 6, XFER_MODE_UNKNOWN = 8 };
// Writes down what it is given, and gives it back when loading.
struct Xfer {
  XferMode mode = XFER_SAVE;
  std::vector<std::string> pieces;
  size_t next = 0;
  XferMode getXferMode() { return mode; }
  std::string piece() { return next < pieces.size() ? pieces[next++] : std::string("0"); }
  void xferVersion(XferVersion* v, XferVersion) { if (mode == XFER_LOAD) *v = atoi(piece().c_str()); else pieces.push_back(std::to_string(*v)); }
  void xferInt(Int* v) { if (mode == XFER_LOAD) *v = atoi(piece().c_str()); else pieces.push_back(std::to_string(*v)); }
  void xferAsciiString(AsciiString* s) { if (mode == XFER_LOAD) *s = piece().c_str(); else pieces.push_back(s->str()); }
  void xferUser(void* data, Int size) {
    std::string hex;
    char b[3];
    for (Int i = 0; i < size; i++) { snprintf(b, 3, "%02x", ((unsigned char*)data)[i]); hex += b; }
    pieces.push_back(hex);
  }
};

#include "Common/NameKeyGenerator.h"
