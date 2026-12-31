/* What the headers of the engine need of Windows, DirectX and GameSpy, whose own headers are not published with it: just enough for clang to read them.
   No value here reaches an enum of the engine, but for the keys of DirectInput. */
#pragma once
#include <cfloat>
#include <climits>
#include <cmath>
#include <cstdarg>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <cwchar>
#include <fstream>
#include <new>

typedef unsigned int UINT;
typedef unsigned short WORD, USHORT;
typedef unsigned char BYTE;
typedef int BOOL, INT;
typedef wchar_t WCHAR, *LPWSTR, *BSTR;
typedef const wchar_t *LPCWSTR;
typedef char CHAR, TCHAR, *LPSTR, *LPTSTR;
typedef const char *LPCSTR, *LPCTSTR;
typedef void *HANDLE, *HWND, *HINSTANCE, *HMODULE, *HDC, *HBITMAP, *HFONT, *HKEY, *HICON, *HMONITOR, *LPVOID;
struct RECT { int left, top, right, bottom; };
struct POINT { int x, y; };
struct D3DXMATRIX {};
struct D3DXVECTOR4 {};

#ifdef _WIN32
#include <ext/hash_map>
namespace std { using __gnu_cxx::hash; using __gnu_cxx::hash_map; }
typedef unsigned long DWORD, ULONG, *LPDWORD;
typedef long LONG, HRESULT, LPARAM, WPARAM, LRESULT;
typedef __int64 LONGLONG;
typedef int SOCKET;
struct GUID {};
typedef const GUID &REFIID, &REFGUID;
typedef void *LPDISPATCH;
typedef float FLOAT;
struct LARGE_INTEGER { LONGLONG QuadPart; };
struct RGNDATA {};
struct PALETTEENTRY { BYTE peRed, peGreen, peBlue, peFlags; };
struct IUnknown { virtual HRESULT QueryInterface(REFIID, void **) = 0; virtual ULONG AddRef() = 0; virtual ULONG Release() = 0; };
#define CONST const
#define WINBOOL int
#define DEFINE_GUID(...)
#define STDMETHOD(m) virtual HRESULT m
#define STDMETHOD_(t, m) virtual t m
#define PURE = 0
#define THIS void
#define THIS_
#define DECLARE_INTERFACE_(a, b) struct a : public b
#define DECLARE_INTERFACE(a) struct a
struct CRITICAL_SECTION {};
struct SYSTEMTIME { WORD wYear, wMonth, wDayOfWeek, wDay, wHour, wMinute, wSecond, wMilliseconds; };
struct sockaddr_in {};
#define CALLBACK
#define WINAPI
#define S_OK 0
#define WAIT_OBJECT_0 0
#define _tcslen strlen
#define _tcsclen strlen
#define _tcscmp strcmp
#define _tcsicmp stricmp
extern "C" {
long InterlockedIncrement(long *);
long InterlockedDecrement(long *);
int _stricmp(const char *, const char *);
int stricmp(const char *, const char *);
int _wcsicmp(const wchar_t *, const wchar_t *);
DWORD WaitForSingleObject(HANDLE, DWORD);
BOOL ReleaseMutex(HANDLE);
void InitializeCriticalSection(CRITICAL_SECTION *);
void DeleteCriticalSection(CRITICAL_SECTION *);
void EnterCriticalSection(CRITICAL_SECTION *);
void LeaveCriticalSection(CRITICAL_SECTION *);
}
#else
#include <cstdint>
typedef uint32_t DWORD, ULONG, *LPDWORD, COLORREF;
typedef int32_t LONG, HRESULT;
typedef int64_t LONGLONG;
union LARGE_INTEGER { struct { DWORD LowPart; LONG HighPart; }; LONGLONG QuadPart; };
struct MEMORYSTATUS { DWORD dwLength, dwMemoryLoad; size_t dwTotalPhys, dwAvailPhys, dwTotalPageFile, dwAvailPageFile, dwTotalVirtual, dwAvailVirtual; };
#endif

typedef int GPProfile, GPEnum, GPResult, GPErrorCode, *GPConnection;
enum RoomType { TitleRoom };
enum { GP_NICK_LEN = 1, GP_EMAIL_LEN, GP_PASSWORD_LEN, GP_STATUS_STRING_LEN, GP_LOCATION_STRING_LEN, GP_COUNTRYCODE_LEN, GP_REASON_LEN };

/* DirectInput numbers a key by its scan code, with 0x80 added when the keyboard sends 0xE0 first. */
#ifdef _WIN32
enum {
  DIK_ESCAPE = 0x01, DIK_1, DIK_2, DIK_3, DIK_4, DIK_5, DIK_6, DIK_7, DIK_8, DIK_9, DIK_0, DIK_MINUS, DIK_EQUALS, DIK_BACK, DIK_TAB,
  DIK_Q, DIK_W, DIK_E, DIK_R, DIK_T, DIK_Y, DIK_U, DIK_I, DIK_O, DIK_P, DIK_LBRACKET, DIK_RBRACKET, DIK_RETURN, DIK_LCONTROL,
  DIK_A, DIK_S, DIK_D, DIK_F, DIK_G, DIK_H, DIK_J, DIK_K, DIK_L, DIK_SEMICOLON, DIK_APOSTROPHE, DIK_GRAVE, DIK_LSHIFT, DIK_BACKSLASH,
  DIK_Z, DIK_X, DIK_C, DIK_V, DIK_B, DIK_N, DIK_M, DIK_COMMA, DIK_PERIOD, DIK_SLASH, DIK_RSHIFT, DIK_NUMPADSTAR, DIK_LALT, DIK_SPACE, DIK_CAPSLOCK,
  DIK_F1, DIK_F2, DIK_F3, DIK_F4, DIK_F5, DIK_F6, DIK_F7, DIK_F8, DIK_F9, DIK_F10, DIK_NUMLOCK, DIK_SCROLL,
  DIK_NUMPAD7, DIK_NUMPAD8, DIK_NUMPAD9, DIK_NUMPADMINUS, DIK_NUMPAD4, DIK_NUMPAD5, DIK_NUMPAD6, DIK_NUMPADPLUS,
  DIK_NUMPAD1, DIK_NUMPAD2, DIK_NUMPAD3, DIK_NUMPAD0, DIK_NUMPADPERIOD, DIK_F11 = 0x57, DIK_F12,
  DIK_NUMPADENTER = 0x9C, DIK_RCONTROL, DIK_NUMPADSLASH = 0xB5, DIK_SYSRQ = 0xB7, DIK_RALT, DIK_HOME = 0xC7, DIK_UPARROW, DIK_PGUP,
  DIK_LEFTARROW = 0xCB, DIK_RIGHTARROW = 0xCD, DIK_END = 0xCF, DIK_DOWNARROW, DIK_PGDN, DIK_INSERT, DIK_DELETE
};
#endif
