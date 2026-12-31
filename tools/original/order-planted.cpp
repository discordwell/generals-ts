// Faults planted on purpose, one in each line that ends in a number: tools/order.ts has to list all of them, and `quiet` never.
#include <algorithm>
#include <cstring>
#include <functional>
#include <map>
#include <set>
#include <unordered_map>
#include <vector>
static unsigned seed = 1;
int draw() { seed = seed * 7 + 1; return seed & 15; }
int pair(int a, int b) { return a - b; }
struct Spot { int x, y; Spot() {} Spot(int a, int b) : x(a), y(b) {} };
struct Base { virtual int go() = 0; virtual ~Base() {} };
struct One : Base { int go() override { return draw(); } };
struct Host {
  std::unordered_map<int, int> table;
  std::map<Base *, int> byAddress;
  int count = 0;
  int bump() { return ++count; }
  int peek() const { return count; }
  void walk() { for (auto &p : table) count += p.second; } // 1
  void addresses() { for (auto i = byAddress.begin(); i != byAddress.end(); ++i) count++; } // 2
  void own() { count += bump(); } // 3
};
int two() { return pair(draw(), draw()); } // 4
Spot made() { return Spot(draw(), draw()); } // 5
int called(Base *a, Base *b) { return a->go() - b->go(); } // 6
int looked(Host &h) { return pair(h.bump(), h.peek()); } // 7
int pointer(int (*f)(), Host &h) { return pair(f(), h.peek()); } // 8
int unset() { Spot p; return p.x; } // 9
void ties(std::vector<Spot> &v) { std::sort(v.begin(), v.end(), [](const Spot &a, const Spot &b) { return a.x < b.x; }); } // 10
bool above(Base *a, Base *b) { return a < b; } // 11
int index(int *a) { int i = draw(); a[i] = i++; return i; } // 12
int early = two(); // 13
int late = early + draw(); // 14
int later(int a, int b = draw()) { return a - b; }
int defaulted() { return later(draw()); } // 15
int paired(std::set<std::pair<Base *, int>> &s) { return s.begin()->second; } // 16
int kept(std::function<int()> &f, Host &h) { return pair(f(), h.peek()); } // 17
struct Gap { char a; int b; };
bool same(const Gap &a, const Gap &b) { return !memcmp(&a, &b, sizeof(Gap)); } // 18
int quiet(Host &h) { return pair(h.peek(), h.peek()); }
