/* What INI.cpp makes of many small files. judge/ini.ts compiles this twice, with the file of Electronic Arts and with that of the reference
   (then REFERENCE is defined), and holds the port against both. INI.h, INIException.h, GameCommon.h, Damage.h, BitFlags.h and Errors.h are the real ones.
   The other headers that INI.cpp includes are empty files; what it uses of them stands here. */
#include <bitset>
#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <set>
#include <string>
#include <strings.h>
#include <type_traits>
#include <vector>

typedef float Real;
typedef int Int;
typedef unsigned int UnsignedInt;
typedef unsigned short UnsignedShort;
typedef short Short;
typedef unsigned char UnsignedByte;
typedef char Byte;
typedef char Char;
typedef bool Bool;
typedef int64_t Int64;
typedef uint64_t UnsignedInt64;
typedef UnsignedInt ObjectID;
enum { INVALID_ID = 0 };
#define PI 3.14159265359f
#define TRUE true
#define FALSE false
#define CPP_11(x) x
#define FUNCTION_DELETE = delete
#define ARRAY_SIZE(x) (sizeof(x) / sizeof(x[0]))
#define DEBUG_LOG(x)
#define DEBUG_CRASH(x)
#define DEBUG_ASSERTCRASH(x, y)
#define stricmp strcasecmp
#define strnicmp strncasecmp
#define newInstance(x) new x

struct RGBColor { Real red, green, blue; };
struct RGBAColorInt { UnsignedInt red, green, blue, alpha; };
struct Coord3D { Real x, y, z; void zero() { x = y = z = 0; } };
struct Coord2D { Real x, y; };
struct ICoord2D { Int x, y; };

class AsciiString {
  std::string s;
public:
  AsciiString(const char *p = "") : s(p) {}
  const char *str() const { return s.c_str(); }
  int getLength() const { return s.size(); }
  bool isEmpty() const { return s.empty(); }
  void set(const char *p) { s = p; }
  void concat(char c) { s += c; }
  void concat(const char *p) { s += p; }
  const char *find(char c) const { return strchr(s.c_str(), c); }
  bool endsWithNoCase(const char *p) const { return s.size() >= strlen(p) && !strcasecmp(s.c_str() + s.size() - strlen(p), p); }
  void truncateBy(int n) { s.resize(s.size() - n); }
};
inline bool endsWithNoCase(const char *s, const char *p) { return AsciiString(s).endsWithNoCase(p); }
inline const char *getFirstPathSeparator(const char *s) { return strpbrk(s, "\\/"); }
class UnicodeString {
  std::string s;
public:
  UnicodeString(const char *p = "") : s(p) {}
  const char *str() const { return s.c_str(); }
  bool isEmpty() const { return s.empty(); }
  void set(const char *p) { s = p; }
};
struct less_than_nocase { bool operator()(const AsciiString &a, const AsciiString &b) const { return strcasecmp(a.str(), b.str()) < 0; } };
typedef std::set<AsciiString, less_than_nocase> FilenameList;

enum ObjectStatusTypes : int { OBJECT_STATUS_NONE };
class Snapshot { virtual void crc(class Xfer *) = 0; virtual void xfer(class Xfer *) = 0; virtual void loadPostProcess() = 0; };
class Xfer { public: UnsignedInt sum = 0; void xferUser(void *p, int n) { for (sum = sum * 31 + n; n > 0; n--) sum = sum * 31 + *(*(unsigned char **)&p)++; } };
typedef Xfer XferCRC;
inline void setFPMode() {}

/* A store finds each name, and nothing for one that begins with an x. */
template <class T> T *find(const char *name) {
  static std::map<std::string, T> all;
  if (*name == 'x') return NULL;
  T &t = all[name];
  t.name = name;
  return &t;
}
struct Named { std::string name; };
#define STORE(T, store, function) struct T : Named {}; struct store##Class { T *function(const char *n) { return find<T>(n); } T *function(const AsciiString &n) { return find<T>(n.str()); } } store##One, *store = &store##One;
STORE(Image, TheMappedImageCollection, findImageByName)
STORE(Anim2DTemplate, TheAnim2DCollection, findTemplate)
STORE(ThingTemplate, TheThingFactory, findTemplate)
STORE(ArmorTemplate, TheArmorStore, findArmorTemplate)
STORE(WeaponTemplate, TheWeaponStore, findWeaponTemplate)
STORE(FXList, TheFXListStore, findFXList)
STORE(ParticleSystemTemplate, TheParticleSystemManager, findTemplate)
STORE(DamageFX, TheDamageFXStore, findDamageFX)
STORE(ObjectCreationList, TheObjectCreationListStore, findObjectCreationList)
STORE(UpgradeTemplate, TheUpgradeCenter, findUpgrade)
STORE(SpecialPowerTemplate, TheSpecialPowerStore, findSpecialPowerTemplate)
struct GameText { UnicodeString fetch(const char *n) { return *n == 'x' ? UnicodeString() : UnicodeString((std::string("text of ") + n).c_str()); } } TheGameTextOne, *TheGameText = &TheGameTextOne;

struct AudioEventRTS { std::string name; int infos; void setEventName(AsciiString n) { name = n.str(); } };
struct GameAudio { void getInfoForAudioEvent(AudioEventRTS *e) { e->infos++; } } TheAudioOne, *TheAudio = &TheAudioOne;
#ifdef REFERENCE
struct DynamicAudioEventRTS : AudioEventRTS { DynamicAudioEventRTS() { infos = 0; } };
template <class T> struct RefCountPtr {
  T *p;
  void Clear() { p = NULL; }
  T *Peek() const { return p; }
  T *operator->() const { return p; }
  bool operator==(std::nullptr_t) const { return !p; }
  explicit operator bool() const { return p; }
};
template <class T> RefCountPtr<T> Create_No_Add_Ref(T *p) { return RefCountPtr<T>{p}; }
#else
struct DynamicAudioEventRTS { AudioEventRTS m_event; DynamicAudioEventRTS() { m_event.infos = 0; } void deleteInstance() {} };
#endif

struct GameClientRandomVariable {
  enum DistributionType { CONSTANT, UNIFORM, GAUSSIAN, TRIANGULAR, LOW_BIAS, HIGH_BIAS } m_type;
  static const char *const DistributionTypeNames[];
  Real m_low, m_high;
  void setRange(Real low, Real high, DistributionType type) { m_low = low; m_high = high; m_type = type; }
};
const char *const GameClientRandomVariable::DistributionTypeNames[] = {"CONSTANT", "UNIFORM", "GAUSSIAN", "TRIANGULAR", "LOW_BIAS", "HIGH_BIAS", NULL};

enum ScienceType : int {};
typedef std::vector<ScienceType> ScienceVec;
struct ScienceStore { ScienceType friend_lookupScience(const char *n) { if (*n == 'x') throw 1; return (ScienceType)(strlen(n) * 256 + (unsigned char)*n); } } TheScienceStoreOne, *TheScienceStore = &TheScienceStoreOne;

#define WWSyncPerSecond 30
namespace WWMath { inline Real Ceilf(Real x) { return ceilf(x); } }
struct ScriptEngine { static void parseScriptAction(class INI *); static void parseScriptCondition(class INI *); };

/* The files are the pieces of one large file: the length, then the text. */
struct File {
  enum { READ = 1 };
  const char *text;
  int length, at;
  File *convertToRAMFile() { return this; }
  void close() {}
  int size() { return length; }
  char *readEntireAndClose() { char *p = new char[length + 1]; memcpy(p, text, length); return p; }
  int read(void *to, int n) { if (n > length - at) n = length - at; memcpy(to, text + at, n); at += n; return n; }
} files[1 << 17];
int fileCount;
std::vector<std::string> opened, inFolder;
struct FileSystem {
  File *openFile(const char *name, int) {
    if (*name != '#') { opened.push_back(name); static File empty; empty.at = 0; empty.length = 0; return &empty; }
    File *f = &files[atoi(name + 1)];
    f->at = 0;
    return f;
  }
  bool doesFileExist(const char *) { return false; }
  void getFileListInDirectory(const AsciiString &folder, const AsciiString &, FilenameList &list, Bool) { for (size_t i = 0; i < inFolder.size(); i++) list.insert((folder.str() + inFolder[i]).c_str()); }
} TheFileSystemOne, *TheFileSystem = &TheFileSystemOne;

#include "Common/GameCommon.h"
#ifdef REFERENCE
const Int rate = 30;
const Real rates[] = {30.0f / 1000.0f, 1000.0f / 30.0f, 30.0f, 1.0f / 30.0f};
const Int &LOGICFRAMES_PER_SECOND = rate;
const Real &LOGICFRAMES_PER_MSEC_REAL = rates[0], &MSEC_PER_LOGICFRAME_REAL = rates[1], &LOGICFRAMES_PER_SECONDS_REAL = rates[2], &SECONDS_PER_LOGICFRAME_REAL = rates[3];
#endif
#define DEFINE_DEATH_NAMES
#include "GameLogic/Damage.h"
#include "names.inc"
DamageTypeFlags DAMAGE_TYPE_FLAGS_NONE;
#ifdef REFERENCE
DamageTypeFlags DAMAGE_TYPE_FLAGS_ALL(DamageTypeFlags::kInitSetAll);
#endif
#include "INI.cpp"

#ifdef REFERENCE
typedef SimulationFrameValue<Real> DurationReal;
typedef SimulationFrameValue<UnsignedInt> DurationUnsignedInt;
typedef SimulationFrameValue<UnsignedShort> DurationUnsignedShort;
typedef SimulationRateValue<Real> RateReal;
typedef SimulationAccelerationValue<Real> AccelerationReal;
typedef RefCountPtr<DynamicAudioEventRTS> DynamicSound;
#else
typedef Real DurationReal, RateReal, AccelerationReal;
typedef UnsignedInt DurationUnsignedInt;
typedef UnsignedShort DurationUnsignedShort;
typedef DynamicAudioEventRTS *DynamicSound;
#endif

/* One field for each parse function. */
struct Wagon {
  UnsignedByte m_byte; Short m_short; UnsignedShort m_unsignedShort; Int m_int; UnsignedInt m_unsignedInt; Real m_real, m_positive, m_angle; RateReal m_angularVelocity;
  Bool m_bool; UnsignedInt m_bitInInt; AsciiString m_string, m_quoted; std::vector<AsciiString> m_strings, m_append; ScienceVec m_sciences; UnicodeString m_label;
  const Image *m_image; const Anim2DTemplate *m_anim; Real m_percent; Byte m_bits8; UnsignedInt m_bits32; RGBColor m_rgb; RGBAColorInt m_rgba; Color m_color; Coord3D m_coord3; Coord2D m_coord2;
  ICoord2D m_icoord2; DynamicSound m_dynamicSound; AudioEventRTS m_sound; const ThingTemplate *m_thing; const ArmorTemplate *m_armor; const WeaponTemplate *m_weapon; const FXList *m_fx;
  const ParticleSystemTemplate *m_particles; const DamageFX *m_damageFX; const ObjectCreationList *m_ocl; const UpgradeTemplate *m_upgrade; const SpecialPowerTemplate *m_power; ScienceType m_science;
  Int m_index; Byte m_byteIndex; Int m_lookup; GameClientRandomVariable m_random; DurationReal m_durationReal; DurationUnsignedInt m_duration; DurationUnsignedShort m_durationShort;
  RateReal m_velocity; AccelerationReal m_acceleration; VeterancyLevelFlags m_veterancy; std::vector<AsciiString> m_sounds; DamageTypeFlags m_damageTypes; DeathTypeFlags m_deathTypes;
  struct Axle { Real m_load; Int m_wheels[3]; } m_front, m_rear;
  std::string m_other;
  void init();
} wagon;

const char *const flagNames[] = {
#include "flags.inc"
  NULL};
const LookupListRec lookup[] = {{"Near", 7}, {"Far", -300000}, {"near", 8}, {NULL, 0}};

const FieldParse axleTable[] = {
  {"Load", INI::parseReal, NULL, offsetof(Wagon::Axle, m_load)},
  {"SecondWheel", INI::parseInt, NULL, offsetof(Wagon::Axle, m_wheels[1])},
  {NULL, NULL, NULL, 0}};
void parseAxle(INI *ini, void *, void *store, const void *) { ini->initFromINI(store, axleTable); }
void parseOther(INI *ini, void *instance, void *store, const void *userData) {
  if (instance != &wagon) throw 1;
  *(std::string *)store += std::string((const char *)userData) + "=" + ini->getNextToken() + ";";
}
const FieldParse wagonTable[] = {
#define F(token, parse, userData, field) {token, INI::parse, (void *)(userData), offsetof(Wagon, field)},
#include "fields.inc"
#undef F
  {"Axle", parseAxle, NULL, offsetof(Wagon, m_rear)},
  {"Int", INI::parseReal, NULL, offsetof(Wagon, m_real)}, /* The first line of a name counts. */
  {NULL, NULL, NULL, 0}};
const FieldParse otherTable[] = {{"Load", INI::parseReal, NULL, offsetof(Wagon, m_real)}, {NULL, parseOther, NULL, offsetof(Wagon, m_other)}};

std::string called;
#define BLOCK(name) void name(INI *) { called += #name; }
#include "blocks.inc"
void INI::parseArmorDefinition(INI *ini) { ini->initFromINI(&wagon, wagonTable); }
void INI::parseWeaponTemplateDefinition(INI *ini) {
  MultiIniFieldParse p;
  p.add(axleTable, offsetof(Wagon, m_front));
  p.add(otherTable);
  ini->initFromINIMulti(&wagon, p);
}
void seventeen(MultiIniFieldParse &p) { for (int i = 0; i < 17; i++) p.add(axleTable); }
void INI::parseScienceDefinition(INI *ini) { ini->initFromINIMultiProc(&wagon, seventeen); }
void INI::parseRankDefinition(INI *ini) { ini->initFromINI(NULL, axleTable); }
void INI::parseTerrainRoadDefinition(INI *ini) { ini->initFromINI(&wagon, NULL); }

struct Out {
  std::string s;
  template <class T> typename std::enable_if<std::is_arithmetic<T>::value || std::is_enum<T>::value, Out &>::type operator<<(T v) {
    uint32_t bits = 0;
    memcpy(&bits, &v, sizeof v);
    char b[12];
    snprintf(b, sizeof b, "%x ", bits);
    s += b;
    return *this;
  }
  Out &operator<<(const std::string &v) { s += "'" + v + "' "; return *this; }
  Out &operator<<(const AsciiString &v) { return *this << std::string(v.str()); }
  Out &operator<<(const UnicodeString &v) { return *this << std::string(v.str()); }
  Out &operator<<(const Named *v) { return *this << (v ? v->name : std::string("null")); }
  template <class T> Out &operator<<(const std::vector<T> &v) { *this << (int)v.size(); for (size_t i = 0; i < v.size(); i++) *this << v[i]; return *this; }
  Out &operator<<(const AudioEventRTS &v) { return *this << v.name << v.infos; }
  Out &operator<<(const DamageTypeFlags &v) { for (int i = 0; i < DAMAGE_NUM_TYPES; i++) s += v.test(i) ? '1' : '0'; s += ' '; return *this; }
};
#ifdef REFERENCE
template <class T, int P> Out &operator<<(Out &o, const SimulationValue<T, P> &v) { return o << (T)v; }
Out &operator<<(Out &o, const DynamicSound &v) { return v ? o << *(AudioEventRTS *)v.Peek() : o << std::string("null"); }
#else
Out &operator<<(Out &o, const DynamicSound &v) { return v ? o << v->m_event : o << std::string("null"); }
#endif

void Wagon::init() {
  *this = Wagon();
  m_byte = 0xa5; m_short = -2; m_unsignedShort = 0xfffe; m_int = -3; m_unsignedInt = 4; m_real = m_positive = m_angle = m_percent = 0.5f; m_angularVelocity = 0.5f;
  m_bitInInt = 0x80000001; m_append.push_back("kept"); m_strings = m_append; m_bits8 = 0x41; m_bits32 = 0x80000100; m_index = m_lookup = 9;
#ifndef REFERENCE
  m_dynamicSound = NULL;
#endif
}
std::string dump() {
  Out o;
  Wagon &w = wagon;
  o << w.m_byte << w.m_short << w.m_unsignedShort << w.m_int << w.m_unsignedInt << w.m_real << w.m_positive << w.m_angle << w.m_angularVelocity << w.m_bool << w.m_bitInInt << w.m_string << w.m_quoted
    << w.m_strings << w.m_append << w.m_sciences << w.m_label << w.m_image << w.m_anim << w.m_percent << w.m_bits8 << w.m_bits32 << w.m_rgb.red << w.m_rgb.green << w.m_rgb.blue
    << w.m_rgba.red << w.m_rgba.green << w.m_rgba.blue << w.m_rgba.alpha << w.m_color << w.m_coord3.x << w.m_coord3.y << w.m_coord3.z << w.m_coord2.x << w.m_coord2.y << w.m_icoord2.x << w.m_icoord2.y
    << w.m_dynamicSound << w.m_sound << w.m_thing << w.m_armor << w.m_weapon << w.m_fx << w.m_particles << w.m_damageFX << w.m_ocl << w.m_upgrade << w.m_power << w.m_science << w.m_index
    << w.m_byteIndex << w.m_lookup << w.m_random.m_low << w.m_random.m_high << w.m_random.m_type << w.m_durationReal << w.m_duration << w.m_durationShort << w.m_velocity << w.m_acceleration
    << w.m_veterancy << w.m_sounds << w.m_damageTypes << w.m_deathTypes << w.m_front.m_load << w.m_front.m_wheels[1] << w.m_rear.m_load << w.m_rear.m_wheels[1] << w.m_other << called;
  return o.s;
}
void put(const std::string &s) { uint32_t n = s.size(); fwrite(&n, 4, 1, stdout); fwrite(s.data(), 1, n, stdout); }

/* ini files: for each file, what came of it. ini numbers: for each line the bits of the number after sscanf, after strtof and after scanReal. */
int main(int argc, char **argv) {
  std::string all;
  static char block[1 << 16];
  for (size_t n; (n = fread(block, 1, sizeof block, stdin)) > 0;) all.append(block, n);
#ifndef REFERENCE
  freopen("/dev/null", "w", stderr);
#endif
  if (!strcmp(argv[1], "numbers")) {
    for (char *line = strtok(&all[0], "\n"); line; line = strtok(NULL, "\n")) {
      Real r[3] = {0, strtof(line, NULL), INI::scanReal(line)};
      sscanf(line, "%f", &r[0]);
      fwrite(r, 4, 3, stdout);
    }
    return 0;
  }
  for (const char *p = all.data(), *end = p + all.size(); p < end; fileCount++) {
    uint32_t n;
    memcpy(&n, p, 4);
    files[fileCount].text = p + 4;
    files[fileCount].length = n;
    p += 4 + n;
  }
  static INI ini;
  for (int i = 0; i < fileCount; i++) {
    wagon.init();
    called = "";
    Xfer sum;
    std::string end = "read";
    try {
      ini.load(("#" + std::to_string(i)).c_str(), INI_LOAD_OVERWRITE, &sum);
    } catch (INIException &e) {
      end = std::string("INIException ") + e.mFailureMessage;
    } catch (...) {
      end = "thrown";
    }
    put(end + "|" + std::to_string(sum.sum) + " " + std::to_string(ini.getLineNum()) + " " + ini.getFilename().str() + "|" + dump());
  }
  for (int i = 2; i < argc; i++) inFolder.push_back(argv[i]);
#ifdef REFERENCE
  ini.loadDirectory("some\\folder", INI_LOAD_OVERWRITE, NULL);
#else
  ini.loadDirectory("some\\folder", TRUE, INI_LOAD_OVERWRITE, NULL);
#endif
  std::string list;
  for (size_t i = 0; i < opened.size(); i++) list += opened[i] + "\n";
  put(list);
}
