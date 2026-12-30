// Runs calls that judge/names.ts makes up on the C++ and prints what they give, one line for each. Strings are characters in hex with points between them, "-" is the empty one.
#include "names.h"
#include "Common/Dict.h"
#include "Common/KindOf.h"
#include "Common/ModelState.h"
#include "Common/DisabledTypes.h"
#include "Common/ObjectStatusTypes.h"
#include "Common/SpecialPowerMaskType.h"
#include "Common/SparseMatchFinder.h"
#include "GameLogic/ArmorSet.h"
#include "GameLogic/WeaponSetFlags.h"
#include "GameLogic/Damage.h"
#include "lists.inc"
#include <iostream>
#include <sstream>

DynamicMemoryAllocator* TheDynamicMemoryAllocator = new DynamicMemoryAllocator;
void *TheAsciiStringCriticalSection, *TheUnicodeStringCriticalSection;
// UPGRADE_MAX_COUNT is 512 in the reference and 128 in Electronic Arts' code, which the port follows.
typedef BitFlags<128, struct UpgradeMaskTypeTag> UpgradeMaskType;
template <> const char* const UpgradeMaskType::s_bitNameList[] = {nullptr};

static std::istringstream in;
static std::string word() { std::string s; in >> s; return s; }
static int num() { return (int)strtoll(word().c_str(), nullptr, 10); }
static std::wstring wide() {
  std::wstring s;
  std::string w = word();
  if (w == "-") return s;
  std::istringstream parts(w);
  for (std::string c; std::getline(parts, c, '.');) s += (wchar_t)strtoul(c.c_str(), nullptr, 16);
  return s;
}
static std::string narrow() { std::string s; for (wchar_t c : wide()) s += (char)c; return s; }

static std::string out;
static void say(const std::string& s) { if (!out.empty()) out += ' '; out += s; }
static void say(const char* s) { say(std::string(s)); }
static void say(long long n) { say(std::to_string(n)); }
static std::string hex(unsigned c) { char b[16]; snprintf(b, 16, "%x", c); return b; }
static void say(const AsciiString& a) { std::string s; for (const char* p = a.str(); *p; p++) s += (s.empty() ? "" : ".") + hex((unsigned char)*p); say(s.empty() ? "-" : s); }
static void say(const UnicodeString& a) { std::string s; for (const WideChar* p = a.str(); *p; p++) s += (s.empty() ? "" : ".") + hex(*p); say(s.empty() ? "-" : s); }
static void sayReal(Real r) { unsigned u; memcpy(&u, &r, 4); say(hex(u)); }
static int sign(int n) { return (n > 0) - (n < 0); }

template <class S, class T> static void strings(const std::string& op, T get) {
  if (op == "compare") { S a(get().c_str()), b(get().c_str()); say(sign(a.compare(b))); say(sign(a.compareNoCase(b))); say(a == b); say(a < b); }
  else if (op == "trim") { S a(get().c_str()); a.trim(); say(a); }
  else if (op == "last") { S a(get().c_str()); a.removeLastChar(); say(a); }
  else if (op == "token") {
    S a(get().c_str()), t(get().c_str());
    auto seps = get();
    say(seps.empty() ? a.nextToken(&t) : a.nextToken(&t, seps.c_str()));
    say(t);
    say(a);
  } else if (op == "formatInt") { auto f = get(); S a; a.format(f.c_str(), num()); say(a); }
  else if (op == "formatReal") { auto f = get(); S a; a.format(f.c_str(), strtod(word().c_str(), nullptr)); say(a); }
  else if (op == "formatString") { auto f = get(); auto s = get(); S a; a.format(f.c_str(), s.c_str()); say(a); }
}

static StaticNameKey* staticKey;
static void names(const std::string& op) {
  if (op == "key") say(NAMEKEY(narrow().c_str()));
  else if (op == "lowercaseKey") say(TheNameKeyGenerator->nameToLowercaseKey(narrow().c_str()));
  else if (op == "name") say(KEYNAME((NameKeyType)num()));
  else if (op == "newStatic") { staticKey = new StaticNameKey((new std::string(narrow()))->c_str()); }
  else if (op == "static") say(staticKey->key());
  else if (op == "parse") { INI ini; ini.tokens.push_back(narrow()); NameKeyType k; NameKeyGenerator::parseStringAsNameKeyType(&ini, nullptr, &k, nullptr); say(k); }
  else if (op == "sync") TheNameKeyGenerator->syncNameKeyID();
  else if (op == "init") TheNameKeyGenerator->init();
  else if (op == "reset") TheNameKeyGenerator->reset();
}

static Dict* dicts[6] = {new Dict, new Dict(5), new Dict, new Dict, new Dict, new Dict};
static void dict(const std::string& op) {
  Dict& d = *dicts[num()];
  if (op == "assign") { d = *dicts[num()]; return; }
  if (op == "copy") { int from = num(); Dict* made = new Dict(*dicts[from]); for (auto& p : dicts) if (p == &d) { delete p; p = made; break; } return; }
  if (op == "clear") { d.clear(); return; }
  if (op == "dump") {
    say(d.getPairCount());
    for (Int i = -1; i <= d.getPairCount(); i++) { say(d.getNthKey(i)); say(d.getNthType(i)); }
    for (Int i = 0; i < d.getPairCount(); i++) { say(d.getNthBool(i)); say(d.getNthInt(i)); sayReal(d.getNthReal(i)); say(d.getNthAsciiString(i)); say(d.getNthUnicodeString(i)); }
    return;
  }
  NameKeyType key = (NameKeyType)num();
  if (op == "setBool") d.setBool(key, num());
  else if (op == "setInt") d.setInt(key, num());
  else if (op == "setReal") d.setReal(key, (Real)strtod(word().c_str(), nullptr));
  else if (op == "setAsciiString") d.setAsciiString(key, narrow().c_str());
  else if (op == "setUnicodeString") d.setUnicodeString(key, UnicodeString(wide().c_str()));
  else if (op == "remove") say(d.remove(key));
  else if (op == "copyPairFrom") d.copyPairFrom(*dicts[num()], key);
  else if (op == "get") {
    Bool e;
    say(d.getType(key));
    say(d.known(key, Dict::DICT_REAL));
    say(d.getBool(key, &e)); say(e);
    say(d.getInt(key, &e)); say(e);
    sayReal(d.getReal(key, &e)); say(e);
    say(d.getAsciiString(key, &e)); say(e);
    say(d.getUnicodeString(key)); 
  }
}

template <class F> struct Matchable {
  std::vector<F> yes;
  Int getConditionsYesCount() const { return yes.size(); }
  const F& getNthConditionsYes(Int i) const { return yes[i]; }
};

template <class F> static void sayBits(const F& f) { std::string s; for (Int i = 0; i < f.size(); i++) if (f.test(i)) s += (s.empty() ? "" : ".") + hex(i); say(s.empty() ? "-" : s); }
template <class F> static void flags(const std::string& op) {
  static F f[4];
  static std::vector<Matchable<F>> infos;
  static SparseMatchFinder<Matchable<F>, F> finder;
  if (op == "size") { say(f[0].size()); return; }
  if (op == "names") { for (const char* const* n = F::getBitNames(); *n; n++) say(*n); return; }
  if (op == "nameFromBit") { const char* n = F::getNameFromSingleBit(num()); say(n ? n : "null"); return; }
  if (op == "fromName") { say(F::getSingleBitFromName(narrow().c_str())); return; }
  if (op == "infos") {
    infos.clear();
    finder.clear();
    for (int n = num(); n > 0; n--) { Matchable<F> m; for (int k = num(); k > 0; k--) { F y; for (wchar_t c : wide()) y.set(c); m.yes.push_back(y); } infos.push_back(m); }
    return;
  }
  if (op == "changeInfo") { int n = num(); infos[n].yes[0] = f[num()]; return; }
  F& a = f[num()];
  if (op == "find") { auto* found = finder.findBestInfo(infos, a); say(found ? found - &infos[0] : -1); return; }
  if (op == "init") { int n = num(), x = num(), y = num(), z = num(); a = n == 0 ? F() : n == 1 ? F(F::kInit, x) : n == 2 ? F(F::kInit, x, y) : F(F::kInit, x, y, z); }
  else if (op == "set") { int i = num(), v = num(); a.set(i, v); }
  else if (op == "test") { int i = num(); say(a.test(i)); return; }
  else if (op == "nameIfSet") { int i = num(); const char* n = a.getBitNameIfSet(i); say(n ? n : "null"); return; }
  else if (op == "setByName") say(a.setBitByName(narrow().c_str()));
  else if (op == "assign") a = f[num()];
  else if (op == "flip") a.flip();
  else if (op == "clear") a.clear();
  else if (op == "clearFlags") a.clear(f[num()]);
  else if (op == "setFlags") a.set(f[num()]);
  else if (op == "clearAndSet") { int c = num(), s = num(); a.clearAndSet(f[c], f[s]); }
  else if (op == "ask") {
    F &b = f[num()], &c = f[num()];
    say(a == b); say(a != b); say(a.testForAny(b)); say(a.testForAll(b)); say(a.testForNone(b)); say(a.count()); say(a.any());
    say(a.countIntersection(b)); say(a.countInverseIntersection(b)); say(a.anyIntersectionWith(b)); say(a.testSetAndClear(b, c));
    return;
  } else if (op == "describe") { AsciiString s; a.buildDescription(&s); say(s); return; }
  else if (op == "parse" || op == "parseFromINI" || op == "parseSingleBitFromINI") {
    INI ini;
    for (int n = num(); n > 0; n--) ini.tokens.push_back(narrow());
    if (op == "parseSingleBitFromINI") { Int bit; F::parseSingleBitFromINI(&ini, nullptr, &bit, nullptr); say(bit); return; }
    AsciiString str("before");
    if (op == "parse") { a.parse(&ini, &str); say(str); } else F::parseFromINI(&ini, nullptr, &a, nullptr);
  } else if (op == "xfer") {
    Xfer x;
    x.mode = (XferMode)num();
    for (int n = num(); n > 0; n--) x.pieces.push_back(narrow());
    a.xfer(&x);
    for (auto& p : x.pieces) say(p.empty() ? "-" : p);
  }
  sayBits(a);
}

int main() {
  TheNameKeyGenerator = new NameKeyGenerator;
  for (std::string line; std::getline(std::cin, line);) {
    in.clear();
    in.str(line);
    out.clear();
    std::string kind = word(), op = word();
    try {
      if (kind == "ascii") {
        if (op == "none") say(AsciiString(narrow().c_str()).isNone());
        else if (op == "ends") { AsciiString a(narrow().c_str()), b(narrow().c_str()); say(a.startsWith(b)); say(a.startsWithNoCase(b)); say(a.endsWith(b)); say(a.endsWithNoCase(b)); }
        else if (op == "lower") { AsciiString a(narrow().c_str()); a.toLower(); say(a); }
        else if (op == "translate") { AsciiString a; a.translate(UnicodeString(wide().c_str())); say(a); }
        else strings<AsciiString>(op, narrow);
      } else if (kind == "unicode") {
        if (op == "translate") { UnicodeString a; a.translate(AsciiString(narrow().c_str())); say(a); }
        else strings<UnicodeString>(op, wide);
      } else if (kind == "names") names(op);
      else if (kind == "dict") dict(op);
      else if (kind == "ModelConditionFlags") flags<ModelConditionFlags>(op);
      else if (kind == "ArmorSetFlags") flags<ArmorSetFlags>(op);
      else if (kind == "WeaponSetFlags") flags<WeaponSetFlags>(op);
      else if (kind == "KindOfMaskType") flags<KindOfMaskType>(op);
      else if (kind == "DisabledMaskType") flags<DisabledMaskType>(op);
      else if (kind == "ObjectStatusMaskType") flags<ObjectStatusMaskType>(op);
      else if (kind == "SpecialPowerMaskType") flags<SpecialPowerMaskType>(op);
      else if (kind == "DamageTypeFlags") flags<DamageTypeFlags>(op);
      else if (kind == "UpgradeMaskType") flags<UpgradeMaskType>(op);
    } catch (std::out_of_range&) { say("out_of_range"); }
    catch (...) { say("throw"); }
    puts(out.c_str());
  }
}
