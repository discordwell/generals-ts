/* Mouse and keyboard of the original, with stand-ins for Windows and for the rest of the game. judge/input.ts builds this, sends the same events to it and to the port, and compares what comes out. */
#include <assert.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <wctype.h>
#include <deque>
#include <string>
#include <vector>

typedef int Int; typedef unsigned int UnsignedInt; typedef bool Bool; typedef float Real; typedef unsigned char UnsignedByte; typedef unsigned short UnsignedShort; typedef short Short;
typedef unsigned short WideChar; typedef char Char; typedef int NameKeyType; typedef unsigned int Color;
#define TRUE true
#define FALSE false
#define BitTest(x, i) (((x) & (i)) != 0)
#define BitSet(x, i) ((x) |= (i))
#define DEBUG_CRASH(m) ((void)0)
#define DEBUG_LOG(m) ((void)0)
#define DEBUG_ASSERTCRASH(c, m) ((void)0)
#define RELEASE_CRASH(m) abort()
#define REAL_TO_INT(x) ((Int)(x))
#define GameIsAlpha iswalpha
#define min(a, b) ((a) < (b) ? (a) : (b))

static std::vector<int> out;
static void put(int word) { out.push_back(word); }
static void put(Real real) { int word; memcpy(&word, &real, 4); put(word); }

struct ICoord2D { Int x, y; };
struct IRegion2D { ICoord2D lo, hi; };
struct RGBAColorInt { UnsignedInt red, green, blue, alpha; };
struct RGBColor { Real red, green, blue; };
static Color GameMakeColor(UnsignedByte r, UnsignedByte g, UnsignedByte b, UnsignedByte a) { return (a << 24) | (r << 16) | (g << 8) | b; }

template <class C> struct StringOf : std::basic_string<C> {
  StringOf() {}
  template <class D> StringOf(const D *s) { for (; *s; s++) this->push_back((C)*s); }
  bool isEmpty() const { return this->empty(); }
  bool isNotEmpty() const { return !this->empty(); }
  const C *str() const { return this->c_str(); }
  void set(const C *s) { *this = StringOf(s); }
  int compareNoCase(const char *s) const { return strcasecmp((const char *)this->c_str(), s); }
};
typedef StringOf<char> AsciiString;
typedef StringOf<WideChar> UnicodeString;

struct SubsystemInterface { virtual ~SubsystemInterface() {} virtual void init() = 0; virtual void reset() = 0; virtual void update() = 0; };

/* Files of the original's kind are judge/ini.ts's work. */
struct INI {
  const char *getNextToken() { return ""; }
  void initFromINI(void *, const void *) {}
  void load(AsciiString, int, void *) {}
  static void parseAsciiString(), parseRGBAColorInt(), parseReal(), parseBool(), parseICoord2D(), parseInt(), parseUnsignedInt(), parsePercentToReal();
  static void parseMouseCursorDefinition(INI *), parseMouseDefinition(INI *);
};
#define PARSE(name) void INI::name() {}
PARSE(parseAsciiString) PARSE(parseRGBAColorInt) PARSE(parseReal) PARSE(parseBool) PARSE(parseICoord2D) PARSE(parseInt) PARSE(parseUnsignedInt) PARSE(parsePercentToReal)
struct FieldParse { const char *token; void (*parse)(); void *data; long offset; };
enum { INI_LOAD_OVERWRITE };

/* What is written and drawn. */
struct GameFont {};
struct DisplayString {
  UnicodeString text;
  void setText(UnicodeString t) { text = t; }
  UnicodeString getText() { return text; }
  Int getTextLength() { return text.size(); }
  void reset() { text.clear(); }
  void setFont(GameFont *) {}
  void setWordWrap(Int width) { put(20); put(width); }
  void getSize(Int *width, Int *height) { *width = 7 * (Int)text.size(); *height = 13; }
  void setClipRegion(IRegion2D *r) { put(21); put(r->lo.x); put(r->lo.y); put(r->hi.x); put(r->hi.y); }
  void draw(Int x, Int y, Color color, Color drop) { put(22); put((Int)text.size()); put(x); put(y); put((Int)color); put((Int)drop); }
};
static struct { DisplayString *newDisplayString() { return new DisplayString; } void freeDisplayString(DisplayString *s) { delete s; } } displayStrings, *TheDisplayStringManager = &displayStrings;
static struct { GameFont *getFont(AsciiString, Int, Bool) { return NULL; } } fonts, *TheFontLibrary = &fonts;
static struct { struct { AsciiString name; Int size; Bool bold; } m_tooltipFontName; Int adjustFontSize(Int size) { return size; } } language, *TheGlobalLanguageData = &language;
static struct {
  UnsignedInt width, height;
  UnsignedInt getWidth() { return width; }
  UnsignedInt getHeight() { return height; }
  void drawFillRect(Int x, Int y, Int w, Int h, Color c) { put(23); put(x); put(y); put(w); put(h); put((Int)c); }
  void drawOpenRect(Int x, Int y, Int w, Int h, Real line, Color c) { put(24); put(x); put(y); put(w); put(h); put(line); put((Int)c); }
} display = { 800, 600 }, *TheDisplay = &display;
static struct { Bool m_winCursors, m_scriptDebug; } globalData = { true, false }, *TheGlobalData = &globalData;
static struct { UnicodeString fetch(const char *label) { return label; } } gameText, *TheGameText = &gameText;
namespace ScriptEngine { enum { FADE_NONE, FADE_ADD }; }
static struct { int fade; int getFade() { return fade; } } scriptEngine, *TheScriptEngine = &scriptEngine;
static struct { UnsignedInt frame; UnsignedInt getFrame() { return frame; } } gameClient, *TheGameClient = &gameClient;
static struct { void setIsActive(Bool) {} Bool getQuitting() { return false; } } gameEngine, *TheGameEngine = &gameEngine;
static struct { void loseFocus() {} void regainFocus() {} } audio, *TheAudio = &audio;

struct GameMessage {
#include "messages.h"
  void appendPixelArgument(ICoord2D p) { put(2); put(p.x); put(p.y); }
  void appendIntegerArgument(Int i) { put(3); put(i); }
};
static struct { GameMessage *appendMessage(int type) { static GameMessage message; put(1); put(type); return &message; } } stream, *TheMessageStream = &stream;

/* Windows. */
typedef unsigned int UINT, DWORD; typedef uintptr_t WPARAM; typedef intptr_t LPARAM, LRESULT; typedef int HRESULT, BOOL; typedef const char *LPCSTR; typedef void *HINSTANCE, *HWND;
typedef struct Cursor { int id; } *HCURSOR;
typedef intptr_t HKL;
struct POINT { int x, y; }; struct RECT { int left, top, right, bottom; };
#define CALLBACK
#define LOWORD(l) ((unsigned short)((uintptr_t)(l) & 0xffff))
#define HIWORD(l) ((unsigned short)(((uintptr_t)(l) >> 16) & 0xffff))
enum { VK_ESCAPE = 0x1b, VK_CAPITAL = 0x14, WA_INACTIVE = 0, HTCLIENT = 1, SC_SIZE = 0xF000, SC_MOVE = 0xF010, SC_MAXIMIZE = 0xF030, SC_KEYMENU = 0xF100, SC_MONITORPOWER = 0xF170,
  WM_ACTIVATE = 6, WM_SETFOCUS = 7, WM_KILLFOCUS = 8, WM_SIZE = 5, WM_CLOSE = 0x10, WM_QUERYENDSESSION = 0x11, WM_ERASEBKGND = 0x14, WM_ACTIVATEAPP = 0x1c, WM_SETCURSOR = 0x20, WM_NCHITTEST = 0x84,
  WM_KEYDOWN = 0x100, WM_SYSCOMMAND = 0x112, WM_MOUSEMOVE = 0x200, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_LBUTTONDBLCLK, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_RBUTTONDBLCLK, WM_MBUTTONDOWN, WM_MBUTTONUP,
  WM_MBUTTONDBLCLK, WM_POWERBROADCAST = 0x218 };
static HWND ApplicationHWnd; HINSTANCE ApplicationHInstance;
static UnsignedInt now;
static UnsignedInt timeGetTime() { return now; }
static bool isCapsOn;
static int layout;
static int GetKeyState(int) { return isCapsOn; }
static HKL GetKeyboardLayout(int) { return layout; }
static void ScreenToClient(HWND, POINT *) {}
static void GetClientRect(HWND, RECT *r) { *r = { 0, 0, (int)display.width, (int)display.height }; }
static void GetWindowRect(HWND w, RECT *r) { GetClientRect(w, r); }
static void ClipCursor(void *) {}
static void PostQuitMessage(int) {}
static LRESULT DefWindowProc(HWND, UINT, WPARAM, LPARAM) { return 0; }
static void SetCursor(HCURSOR c) { put(10); put(c ? c->id : -1); }
/* The names are data\cursors\c<number>.ANI and data\cursors\c<number>x<direction>.ANI. */
static HCURSOR LoadCursorFromFile(const char *name) {
  int id = 0;
  for (; *name; name++) if (*name >= '0' && *name <= '9') id = id * 10 + *name - '0'; else if (*name == 'x') id = id * 100 + 1;
  return new Cursor{ id };
}
#define wsprintf sprintf

/* DirectInput. */
enum : int { DI_OK = 0, S_FALSE = 1, DIERR_INPUTLOST = (int)0x8007001e, DIERR_NOTACQUIRED = (int)0x8007000c, DIERR_OTHERAPPHASPRIO = (int)0x80070005, DIERR_INVALIDPARAM = (int)0x80070057, DIERR_NOTINITIALIZED = (int)0x80070015 };
#define FAILED(hr) ((hr) < 0)
struct DIDEVICEOBJECTDATA { DWORD dwOfs, dwData, dwTimeStamp, dwSequence; };
struct DIPROPDWORD { struct { DWORD dwSize, dwHeaderSize, dwObj, dwHow; } diph; DWORD dwData; }; typedef DIPROPDWORD DIPROPHEADER;
enum { DIPH_DEVICE, DIPROP_BUFFERSIZE, DISCL_FOREGROUND = 0, DISCL_NONEXCLUSIVE = 0, GUID_SysKeyboard = 0, IID_IDirectInput8 = 0, c_dfDIKeyboard_ = 0 };
static int c_dfDIKeyboard;
static bool isInFront = false;
static struct IDirectInputDevice8 {
  std::deque<DIDEVICEOBJECTDATA> data; bool isAcquired = false; DWORD sequence = 0;
  HRESULT SetDataFormat(void *) { return DI_OK; }
  HRESULT SetCooperativeLevel(HWND, DWORD) { return DI_OK; }
  HRESULT SetProperty(int, void *) { return DI_OK; }
  HRESULT Acquire() { if (!isInFront) { isAcquired = false; return DIERR_OTHERAPPHASPRIO; } if (isAcquired) return S_FALSE; isAcquired = true; return DI_OK; }
  HRESULT Unacquire() { return DI_OK; }
  HRESULT GetDeviceData(int, DIDEVICEOBJECTDATA *to, DWORD *count, int) { if (data.empty()) *count = 0; else { *to = data.front(); to->dwSequence = ++sequence; data.pop_front(); } return DI_OK; }
  void Release() {}
} device, *devicePointer = &device;
typedef IDirectInputDevice8 *LPDIRECTINPUTDEVICE8;
static struct IDirectInput8 { HRESULT CreateDevice(int, LPDIRECTINPUTDEVICE8 *to, void *) { *to = devicePointer; return DI_OK; } void Release() {} } directInput;
typedef IDirectInput8 *LPDIRECTINPUT8;
static HRESULT DirectInput8Create(HINSTANCE, int, int, void **to, void *) { *to = &directInput; return DI_OK; }
#define DIRECTINPUT_VERSION 0x800
#include "enums.h"
#define protected public

/* Copies of the original's files, without their own includes. */
#include "Keyboard.h"
#include "Keyboard.cpp"
#include "Mouse.h"
#include "Mouse.cpp"
#include "Win32Mouse.h"
#include "Win32Mouse.cpp"
#include "Win32DIKeyboard.h"
#include "Win32DIKeyboard.cpp"

Win32Mouse *TheWin32Mouse;
static Bool ApplicationIsWindowed, gInitializing, gDoPaint, isWinMainActive;
static DWORD TheMessageTime;
static struct { bool serviceIMEMessage(HWND, UINT, WPARAM, LPARAM) { return false; } int result() { return 0; } } *TheIMEManager = NULL;
static void Reset_D3D_Device(bool) {}
#include "WndProc.cpp"

struct Mouse_ : Win32Mouse {
  void print() {
    MouseIO &m = m_currMouse;
    for (int word : { 30, m.pos.x, m.pos.y, (Int)m.time, m.wheelPos, m.deltaPos.x, m.deltaPos.y, (Int)m.leftState, m.leftEvent, m.leftFrame, (Int)m.rightState, m.rightEvent, m.rightFrame,
      (Int)m.middleState, m.middleEvent, m.middleFrame, m_minX, m_maxX, m_minY, m_maxY, (Int)m_displayTooltip, m_highlightPos, m_eventsThisFrame, (Int)m_currentCursor }) put(word);
  }
};
struct Keyboard_ : DirectInputKeyboard { void print() { put(31); put((Int)m_modifiers); for (auto &k : m_keyStatus) put((Int)(k.state | k.status << 16)); } };

struct Message { UINT message; WPARAM wParam; LPARAM lParam; DWORD time; };

int main() {
  std::deque<Message> queue;
  Mouse_ *mouse = new Mouse_;
  TheMouse = TheWin32Mouse = mouse;
  for (int i = 0; i < Mouse::NUM_MOUSE_CURSORS; i++) {
    CursorInfo &c = mouse->m_cursorInfo[i];
    std::string name = "c" + std::to_string(i) + (i % 3 == 0 ? "x" : "");
    c.textureName = name.c_str();
    c.numDirections = i % 3 == 0 ? 8 : 1;
    if (i % 5 == 0) { c.cursorText = name.c_str(); c.cursorTextColor = { (UnsignedInt)i, 2, 3, 4 }; c.cursorTextDropColor = { 5, 6, (UnsignedInt)i, 8 }; }
  }
  mouse->m_dragTolerance = 25; mouse->m_dragToleranceMS = 250;
  mouse->initCursorResources();
  mouse->init();
  Keyboard_ *keyboard = new Keyboard_;
  TheKeyboard = keyboard;
  keyboard->init();

  int c[6];
  while (fread(c, 4, 6, stdin) == 6) switch (c[0]) {
    case 0: now = c[1]; break;
    case 1: device.data.push_back({ (DWORD)c[1], c[2] ? 0x80u : 0u }); break;
    case 2: queue.push_back({ (UINT)c[1], (WPARAM)(UnsignedInt)c[2], (LPARAM)(UnsignedInt)c[3], (DWORD)c[4] }); break;
    case 3: isCapsOn = c[1]; break;
    case 4: /* a frame of GameEngine */
      gameClient.frame++;
      keyboard->update(); keyboard->createStreamMessages();
      mouse->update(); mouse->createStreamMessages();
      for (; !queue.empty(); queue.pop_front()) {
        Message &m = queue.front();
        TheMessageTime = m.time;
        WndProc(NULL, m.message, m.wParam, m.lParam);
        isInFront = isWinMainActive;
      }
      TheMessageTime = 0;
      mouse->print(); keyboard->print();
      break;
    case 5: mouse->setVisibility(c[1]); break;
    case 6: mouse->setCursor((Mouse::MouseCursor)c[1]); break;
    case 7: { RGBColor color = { c[2] / 256.0f, 0.5f, 1.0f }; mouse->setCursorTooltip(UnicodeString(std::string(c[1], 'x').c_str()), c[3], c[2] ? &color : NULL, c[4] / 4.0f); break; }
    case 8: scriptEngine.fade = c[1]; mouse->drawTooltip(); mouse->drawCursorText(); break;
    case 9: mouse->setPosition(c[1], c[2]); break;
    case 10: display.width = c[1]; display.height = c[2]; mouse->setMouseLimits(); break;
    case 11: { ICoord2D a = { c[1], c[2] }, b = { c[3], c[4] }; put(mouse->isClick(&a, &b, 1000, 1000 + c[5])); break; }
    case 12: mouse->resetTooltipDelay(); break;
    case 13: mouse->m_useTooltipAltTextColor = c[1] & 1; mouse->m_useTooltipAltBackColor = c[1] & 2; mouse->m_adjustTooltipAltColor = c[1] & 4; mouse->m_tooltipAnimateBackground = c[1] & 8;
      mouse->m_tooltipFillTime = c[2]; break;
    case 14: { AsciiString name = c[1] ? "attackOBJ" : "Waypoint"; put(mouse->getCursorIndex(name)); break; }
    case 15: OurLanguage = (LanguageID)c[1]; layout = c[2]; keyboard->initKeyNames();
      for (int key = 0; key < 256; key++) { for (int state = 0; state < 3; state++) put((Int)keyboard->getPrintableKey(key, state)); put((Int)keyboard->translateKey(key)); }
      break;
  }
  fwrite(out.data(), 4, out.size(), stdout);
}
