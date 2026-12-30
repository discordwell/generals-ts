/* Stands in for what DataChunk.cpp, Dict.cpp, NameKeyGenerator.cpp and the strings of the reference include and do not need here. judge/chunks.ts puts it in the place of each such header. */
#pragma once
#include "types_compat.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <wchar.h>
class INI { public: const char *getNextToken() { return ""; } };
struct CRITICAL_SECTION {};
inline void InitializeCriticalSection(CRITICAL_SECTION *) {}
inline void DeleteCriticalSection(CRITICAL_SECTION *) {}
inline void EnterCriticalSection(CRITICAL_SECTION *) {}
inline void LeaveCriticalSection(CRITICAL_SECTION *) {}
#include "Lib/BaseType.h"
#include "Common/STLTypedefs.h"
#include "Common/Errors.h"
#include "Common/Debug.h"
#include "Common/AsciiString.h"
#include "Common/SubsystemInterface.h"
#include "Common/GameMemory.h"
#include "Common/NameKeyGenerator.h"
#include "Common/UnicodeString.h"

struct GlobalData {
  AsciiString getPath_UserData() const { AsciiString s; s.format("build/chunks/%d", (int)getpid()); return s; }
};
extern GlobalData *TheGlobalData;

class File {
public:
  enum { READ = 1, BINARY = 0x40 };
  const char *bytes;
  Int length;
  Int size() { return length; }
  char *readEntireAndClose() { char *copy = new char[length]; memcpy(copy, bytes, length); delete this; return copy; }
  void close() { delete this; }
};
class FileSystem {
public:
  File file;
  File *openFile(const char *name, Int) { return strcmp(name, "there") ? nullptr : new File(file); }
};
extern FileSystem *TheFileSystem;
