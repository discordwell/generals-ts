/**
 * Asks clang what in the C++ leaves an order or a value open, and prints it as lines of facts. tools/order.ts puts the facts of all files together.
 *
 *   F node name place         a function with a body, or a variable outside of functions
 *   E node node               the first calls, constructs, destroys or uses the second; e: on its own object, l: on an object that only it knows,
 *                             n: it only names a function, so that somebody can call it later
 *   O node node               the first overrides the second
 *   R node thing, W ...       the function reads or writes a field, a variable or memory of a type; r, w: of its own object
 *   S kind node place text    a place that leaves something open; kinds are in site()
 *   P place operand k thing   what one operand of an open expression does: k is one of the letters above, and a local variable begins with '.'
 *   N node fields             a constructor leaves these fields without a value
 *   U node place type ctor    an object that is not made by new, and its constructor
 */
#include "clang/AST/ASTConsumer.h"
#include "clang/AST/ASTContext.h"
#include "clang/AST/ParentMapContext.h"
#include "clang/AST/RecursiveASTVisitor.h"
#include "clang/Frontend/CompilerInstance.h"
#include "clang/Frontend/FrontendActions.h"
#include "clang/Index/USRGeneration.h"
#include "clang/Lex/Lexer.h"
#include "clang/Tooling/CommonOptionsParser.h"
#include "clang/Tooling/Tooling.h"
#include "llvm/Support/raw_ostream.h"
#include <map>
#include <set>
#include <string>

using namespace clang;
using std::string;

static llvm::cl::OptionCategory options("order");
static llvm::cl::opt<string> source("source", llvm::cl::desc("folder of the C++; what lies outside of it is a library"), llvm::cl::init("/"), llvm::cl::cat(options));
static std::set<string> printed; // over all files of this run

static void line(const string &s) {
  if (printed.insert(s).second) llvm::outs() << s << '\n';
}

class Visitor : public RecursiveASTVisitor<Visitor> {
  using Base = RecursiveASTVisitor<Visitor>;
  ASTContext &ctx;
  const SourceManager &sm;
  std::vector<const Decl *> owner; // the function or variable whose code is being read
  string operand;                  // set while the operands of an open expression are read

  string place(SourceLocation l) {
    PresumedLoc p = sm.getPresumedLoc(sm.getExpansionLoc(l));
    if (p.isInvalid()) return "?";
    StringRef name = p.getFilename();
    if (name.consume_front(source)) name.consume_front("/");
    return name.str() + ":" + std::to_string(p.getLine());
  }
  std::map<FileID, bool> libraries;
  bool system(const Decl *d) {
    FileID f = sm.getFileID(sm.getExpansionLoc(d->getLocation()));
    auto known = libraries.find(f);
    if (known != libraries.end()) return known->second;
    StringRef name = sm.getFilename(sm.getExpansionLoc(d->getLocation()));
    return libraries[f] = !name.starts_with(source) || name.contains("/_deps/") || name.contains("/vcpkg_installed/") || name.starts_with("/usr/");
  }
  string id(const Decl *d) {
    llvm::SmallString<128> s;
    if (index::generateUSRForDecl(d->getCanonicalDecl(), s)) return "";
    return string(s);
  }
  string text(const Expr *e) {
    string s = Lexer::getSourceText(sm.getExpansionRange(e->getSourceRange()), sm, ctx.getLangOpts()).str();
    for (char &c : s) if (c == '\n' || c == '\t' || c == '\r') c = ' ';
    s.erase(std::unique(s.begin(), s.end(), [](char a, char b) { return a == ' ' && b == ' '; }), s.end());
    return s.substr(0, 200);
  }
  const Decl *function() { return owner.empty() ? nullptr : owner.back(); }
  void fact(char kind, const string &thing) {
    if (thing.empty() || !function()) return;
    if (!operand.empty()) line("P\t" + operand + "\t" + kind + "\t" + thing);
    else if (thing[0] != '.') line(string(1, kind) + "\t" + id(function()) + "\t" + thing);
  }
  void site(const char *kind, const Expr *e, const string &what) {
    if (!function() || !operand.empty()) return;
    line(string("S\t") + kind + "\t" + id(function()) + "\t" + place(e->getExprLoc()) + "\t" + what);
  }
  void edge(const Decl *to, char kind = 'E') { if (to) fact(kind, id(to)); }

  /** A class that is not looked into: a call that is not const changes the object. */
  bool closed(const CXXMethodDecl *m) { return system(m) || closedName(m->getParent()); }
  static bool closedName(const CXXRecordDecl *r) { return r->getName() == "AsciiString" || r->getName() == "UnicodeString"; }

  /** A function of a library's container that is not const but changes nothing. */
  bool looks(const CXXMethodDecl *m) {
    static const std::set<string> names{"begin", "end", "rbegin", "rend", "front", "back", "at", "data", "find", "lower_bound", "upper_bound", "equal_range", "top", "operator*", "operator->", "get"};
    if (m->isConst() || (system(m) && names.count(m->getNameAsString()))) return true;
    return system(m) && m->getOverloadedOperator() == OO_Subscript && !m->getParent()->getName().contains("map");
  }

  /** Whose is it: 'l' of a local variable or a temporary, 'e' of the function's own object, 'E' of anybody. */
  char owned(const Expr *e) {
    e = e->IgnoreParenCasts();
    if (isa<CXXThisExpr>(e)) return 'e';
    if (auto *m = dyn_cast<MemberExpr>(e)) return isa<FieldDecl>(m->getMemberDecl()) && (!m->isArrow() || isa<CXXThisExpr>(m->getBase()->IgnoreParenCasts())) ? owned(m->getBase()) : 'E';
    if (auto *s = dyn_cast<ArraySubscriptExpr>(e)) return s->getBase()->IgnoreParenCasts()->getType()->isArrayType() ? owned(s->getBase()) : 'E';
    if (auto *r = dyn_cast<DeclRefExpr>(e)) {
      auto *v = dyn_cast<VarDecl>(r->getDecl());
      return v && v->hasLocalStorage() && !v->getType()->isReferenceType() && !v->getType()->isPointerType() ? 'l' : 'E';
    }
    if (isa<MaterializeTemporaryExpr>(e) || isa<CXXBindTemporaryExpr>(e) || isa<CXXConstructExpr>(e) || (e->isPRValue() && !e->getType()->isPointerType())) return 'l';
    return 'E';
  }

  /** The field, variable or memory that an expression stands for is read or written: each field on the way to it that is no pointer, too. */
  void touch(char kind, const Expr *e) {
    e = e->IgnoreParenCasts();
    if (auto *m = dyn_cast<MemberExpr>(e)) {
      if (auto *f = dyn_cast<FieldDecl>(m->getMemberDecl())) {
        char o = owned(m);
        if (o != 'l') fact(o == 'e' ? char(tolower(kind)) : kind, id(f));
        if (!m->isArrow()) touch(kind, m->getBase());
      } else if (isa<VarDecl>(m->getMemberDecl())) fact(kind, id(m->getMemberDecl()));
    } else if (auto *r = dyn_cast<DeclRefExpr>(e)) {
      auto *v = dyn_cast<VarDecl>(r->getDecl());
      if (!v) return;
      if (!v->hasLocalStorage()) fact(kind, id(v));
      else if (v->getType()->isReferenceType()) memory(kind, v->getType().getNonReferenceType());
      else fact(kind, "." + v->getNameAsString() + "@" + std::to_string(sm.getFileOffset(v->getLocation())));
    } else if (auto *s = dyn_cast<ArraySubscriptExpr>(e)) {
      if (s->getBase()->IgnoreParenCasts()->getType()->isArrayType()) touch(kind, s->getBase());
      else memory(kind, e->getType());
    } else if (auto *u = dyn_cast<UnaryOperator>(e)) {
      if (u->getOpcode() == UO_Deref) memory(kind, e->getType());
      else if (u->getOpcode() == UO_AddrOf || u->isIncrementDecrementOp()) touch(kind, u->getSubExpr());
    } else if (auto *c = dyn_cast<CXXOperatorCallExpr>(e)) {
      if (c->getOperator() == OO_Subscript) touch(kind, c->getArg(0));
      else if (e->isGLValue()) memory(kind, e->getType());
    } else if (isa<CallExpr>(e) && e->isGLValue()) memory(kind, e->getType());
  }
  void memory(char kind, QualType t) {
    t = t.getCanonicalType().getUnqualifiedType();
    fact(kind, "*" + t.getAsString());
    if (auto *r = t->getAsCXXRecordDecl()) if (r->hasDefinition() && !system(r)) for (auto *f : r->fields()) fact(kind, id(f));
  }

  /** Works out where an expression lies, without reading what lies there. */
  void locate(const Expr *e) {
    const Expr *x = e->IgnoreParens();
    if (auto *c = dyn_cast<ImplicitCastExpr>(x)) if (c->isGLValue()) return locate(c->getSubExpr());
    if (x->isGLValue()) {
      if (auto *m = dyn_cast<MemberExpr>(x)) if (isa<FieldDecl>(m->getMemberDecl())) { if (m->isArrow()) TraverseStmt(m->getBase()); else locate(m->getBase()); return; }
      if (auto *r = dyn_cast<DeclRefExpr>(x)) if (isa<VarDecl>(r->getDecl())) return;
      if (auto *s = dyn_cast<ArraySubscriptExpr>(x)) if (s->getBase()->IgnoreParenCasts()->getType()->isArrayType()) { locate(s->getBase()->IgnoreParenCasts()); TraverseStmt(const_cast<Expr *>(s->getIdx())); return; }
      if (auto *u = dyn_cast<UnaryOperator>(x)) if (u->getOpcode() == UO_Deref) { TraverseStmt(u->getSubExpr()); return; }
    }
    TraverseStmt(const_cast<Expr *>(e));
  }

  /** Does it hold an address, or bytes between its fields that belong to nobody? A string's address counts for its text when it is compared, not when its bytes are taken. */
  string inside(QualType t, bool compared) {
    t = ctx.getBaseElementType(t).getCanonicalType();
    if (t->isPointerType() || t->isReferenceType()) return "address";
    auto *r = t->getAsCXXRecordDecl();
    if (!r || !r->hasDefinition() || r->isDependentType()) return "";
    if (compared && (closedName(r) || r->getName() == "StringClass" || r->getName() == "WideStringClass" || (system(r) && r->getName() != "pair" && r->getName() != "tuple"))) return "";
    if (!compared && r->isPolymorphic()) return "address";
    uint64_t used = 0;
    string found;
    for (auto &b : r->bases()) { used += b.getType()->getAsCXXRecordDecl()->isEmpty() ? 0 : ctx.getTypeSize(b.getType()); if (found.empty()) found = inside(b.getType(), compared); }
    for (auto *f : r->fields()) { used += f->isBitField() ? f->getBitWidthValue(ctx) : ctx.getTypeSize(f->getType()); if (found.empty() || found == "gap") if (string s = inside(f->getType(), compared); !s.empty()) found = s; }
    return found.empty() && !r->isUnion() && !r->isEmpty() && used < ctx.getTypeSize(t) ? "gap" : found;
  }

  /** Is it a container whose walk depends on addresses or on a hash? */
  string open(QualType t) {
    auto *r = t.getNonReferenceType().getCanonicalType()->getAsCXXRecordDecl();
    if (!r) return "";
    std::vector<const CXXRecordDecl *> todo{r};
    while (!todo.empty()) {
      auto *c = todo.back();
      todo.pop_back();
      if (auto *s = dyn_cast<ClassTemplateSpecializationDecl>(c)) {
        StringRef n = s->getName();
        if (s->isInStdNamespace() && n.contains("unordered_")) return "hash " + r->getNameAsString();
        if (s->isInStdNamespace() && (n == "map" || n == "set" || n == "multimap" || n == "multiset")) {
          QualType key = s->getTemplateArgs()[0].getAsType();
          if (key->isPointerType() || (key->isRecordType() && inside(key, true) == "address")) return "pointer " + key.getAsString();
        }
        if (s->isInStdNamespace() && n == "priority_queue") return "heap";
      }
      if (c->hasDefinition()) for (auto &b : c->bases()) if (auto *d = b.getType()->getAsCXXRecordDecl()) todo.push_back(d);
    }
    return "";
  }

  void walk(const Expr *e, const string &container, const string &how) {
    static const std::set<string> single{"find", "end", "cend", "empty", "size", "clear", "erase", "insert", "emplace", "operator[]", "at", "count", "contains", "reserve", "rehash", "max_load_factor"};
    if (!container.empty() && !single.count(how)) site("walk", e, container + "\t" + how);
  }

  /** Reads the operands of an expression one by one, when at least two of them do more than name a constant. */
  void operands(const char *kind, const Expr *e, std::vector<const Expr *> list) {
    if (!operand.empty() || !function() || e->isTypeDependent()) return;
    int busy = 0, acting = 0;
    for (auto *&o : list) {
      if (auto *d = dyn_cast_or_null<CXXDefaultArgExpr>(o)) o = d->getExpr();
      if (!o) continue;
      if (!o->isEvaluatable(ctx)) busy++;
      if (o->HasSideEffects(ctx)) acting++;
    }
    if (busy < 2 || !acting) return;
    string at = place(e->getExprLoc()) + ":" + std::to_string(sm.getExpansionColumnNumber(e->getExprLoc()));
    site(kind, e, at + "\t" + text(e));
    int i = 0;
    for (auto *o : list) {
      operand = id(function()) + "@" + at + "@" + kind + "\t" + std::to_string(i++);
      if (!o) continue;
      if (i == 1 && string(kind) == "compound") TraverseStmt(const_cast<Expr *>(o));
      else locate(o);
    }
    operand.clear();
  }

  /** Fields of a class that have no value after the given constructor's list; the constructor's code is looked through for assignments. */
  struct Assigned : RecursiveASTVisitor<Assigned> {
    std::set<const Decl *> fields;
    std::set<const FunctionDecl *> seen;
    bool all = false;
    void left(const Expr *e) {
      e = e->IgnoreParenCasts();
      if (auto *m = dyn_cast<MemberExpr>(e)) { fields.insert(m->getMemberDecl()->getCanonicalDecl()); if (!m->isArrow()) left(m->getBase()); }
      else if (auto *s = dyn_cast<ArraySubscriptExpr>(e)) left(s->getBase());
      else if (auto *u = dyn_cast<UnaryOperator>(e)) left(u->getSubExpr());
      else if (isa<CXXThisExpr>(e)) all = true;
    }
    bool VisitBinaryOperator(BinaryOperator *b) { if (b->isAssignmentOp()) left(b->getLHS()); return true; }
    bool VisitUnaryOperator(UnaryOperator *u) { if (u->getOpcode() == UO_AddrOf) left(u->getSubExpr()); return true; }
    bool VisitCXXOperatorCallExpr(CXXOperatorCallExpr *c) { if (c->isAssignmentOp()) left(c->getArg(0)); return true; }
    bool VisitCallExpr(CallExpr *c) {
      auto *f = c->getDirectCallee();
      if (f) for (unsigned i = 0; i < c->getNumArgs() && i < f->getNumParams(); i++) {
        QualType t = f->getParamDecl(i)->getType();
        if ((t->isReferenceType() && !t->getPointeeType().isConstQualified()) || isa<CXXThisExpr>(c->getArg(i)->IgnoreParenCasts()) || c->getArg(i)->IgnoreParenCasts()->getType()->isArrayType()) left(c->getArg(i));
      }
      if (auto *m = dyn_cast<CXXMemberCallExpr>(c)) {
        const Expr *o = m->getImplicitObjectArgument()->IgnoreParenCasts();
        const FunctionDecl *d = nullptr;
        if (isa<CXXThisExpr>(o) && f && f->hasBody(d) && seen.insert(d).second) TraverseStmt(d->getBody());
        else if (isa<MemberExpr>(o) && m->getMethodDecl() && !m->getMethodDecl()->isConst()) left(o);
      }
      return true;
    }
  };
  static bool plain(QualType t) { return t->isScalarType() || (t->isArrayType() && t->getBaseElementTypeUnsafe()->isScalarType()); }
  void unset(const CXXConstructorDecl *c) {
    if (c->isCopyOrMoveConstructor() || !c->isDefined()) return;
    const FunctionDecl *d = nullptr;
    if (!c->hasBody(d) && !c->isDefaulted()) return;
    auto *def = d ? cast<CXXConstructorDecl>(d) : c;
    Assigned a;
    if (def->getBody()) a.TraverseStmt(def->getBody());
    if (a.all) return;
    string fields;
    for (auto *i : def->inits()) {
      if (i->isDelegatingInitializer()) return;
      if (i->isMemberInitializer()) a.fields.insert(i->getMember()->getCanonicalDecl());
    }
    for (auto *f : def->getParent()->fields()) {
      if (a.fields.count(f->getCanonicalDecl()) || f->hasInClassInitializer() || f->isUnnamedBitfield()) continue;
      QualType t = ctx.getBaseElementType(f->getType());
      if (plain(f->getType())) fields += " " + f->getNameAsString();
      else if (auto *r = t->getAsCXXRecordDecl()) for (auto *k : r->ctors()) if (k->isDefaultConstructor()) fields += " " + f->getNameAsString() + "=" + id(k);
    }
    for (auto &b : def->getParent()->bases()) {
      auto *r = b.getType()->getAsCXXRecordDecl();
      const CXXConstructorDecl *used = nullptr;
      for (auto *i : def->inits()) if (i->isBaseInitializer() && i->getBaseClass()->getAsCXXRecordDecl() == r)
        if (auto *x = dyn_cast<CXXConstructExpr>(i->getInit()->IgnoreImplicit())) used = x->getConstructor();
      if (used) fields += " :" + r->getNameAsString() + "=" + id(used);
    }
    if (!fields.empty()) line("N\t" + id(c) + "\t" + fields.substr(1));
  }

public:
  explicit Visitor(ASTContext &c) : ctx(c), sm(c.getSourceManager()) {}
  bool shouldVisitTemplateInstantiations() const { return true; }
  bool shouldVisitImplicitCode() const { return true; }

  bool TraverseDecl(Decl *d) {
    if (!d) return true;
    auto *f = dyn_cast<FunctionDecl>(d);
    auto *v = dyn_cast<VarDecl>(d);
    bool own = (f && f->doesThisDeclarationHaveABody()) || (v && !v->hasLocalStorage() && !isa<ParmVarDecl>(v));
    if ((f || v) && own && system(d)) return true;
    if (f && f->isDependentContext()) return true;
    if (!own || operand.size()) return Base::TraverseDecl(d);
    line("F\t" + id(d) + "\t" + cast<NamedDecl>(d)->getQualifiedNameAsString() + "\t" + place(d->getLocation()));
    if (!owner.empty()) edge(d);
    owner.push_back(d);
    if (v && v->hasInit() && !v->isStaticLocal() && !v->hasConstantInitialization()) line("S\tstatic\t" + id(d) + "\t" + place(d->getLocation()) + "\t" + v->getType().getAsString());
    if (auto *c = dyn_cast<CXXConstructorDecl>(d)) unset(c);
    if (auto *x = dyn_cast<CXXDestructorDecl>(d)) destroyed(x->getParent(), true);
    bool r = Base::TraverseDecl(d);
    owner.pop_back();
    return r;
  }

  bool VisitCXXMethodDecl(CXXMethodDecl *m) {
    if (!system(m)) for (auto *o : m->overridden_methods()) line("O\t" + id(m) + "\t" + id(o));
    return true;
  }

  void destroyed(const CXXRecordDecl *r, bool parts, char own = 'l') {
    if (!r || !r->hasDefinition()) return;
    if (!parts) { if (auto *x = r->getDestructor()) edge(x, own); return; }
    for (auto *f : r->fields()) destroyed(ctx.getBaseElementType(f->getType())->getAsCXXRecordDecl(), false, 'e');
    for (auto &b : r->bases()) destroyed(b.getType()->getAsCXXRecordDecl(), false, 'e');
  }

  bool VisitVarDecl(VarDecl *v) {
    if (!v->hasLocalStorage() || isa<ParmVarDecl>(v) || !function()) return true;
    QualType t = ctx.getBaseElementType(v->getType());
    if (auto *r = t->getAsCXXRecordDecl()) destroyed(r, false);
    const Expr *init = v->getInit() ? v->getInit()->IgnoreImplicit() : nullptr;
    string at = "\t" + place(v->getLocation()) + "\t" + t.getAsString() + " " + v->getNameAsString() + "\t";
    if (!init && !v->isCXXForRangeDecl()) line("U\t" + id(function()) + at + (plain(v->getType()) ? "scalar" : "none"));
    return true;
  }

  bool called(const Expr *e) {
    auto parents = ctx.getParents(*e);
    auto *cast = parents.empty() ? nullptr : parents[0].get<ImplicitCastExpr>();
    if (!cast) return false;
    auto above = ctx.getParents(*cast);
    auto *call = above.empty() ? nullptr : above[0].get<CallExpr>();
    return call && call->getCallee() == cast;
  }
  bool VisitDeclRefExpr(DeclRefExpr *e) {
    if (auto *f = dyn_cast<FunctionDecl>(e->getDecl())) { if (!isa<CXXMethodDecl>(f) || cast<CXXMethodDecl>(f)->isStatic()) edge(f, called(e) ? 'E' : 'n'); }
    else if (auto *v = dyn_cast<VarDecl>(e->getDecl())) {
      if (!v->hasLocalStorage()) edge(v);
      touch('R', e);
    }
    return true;
  }
  bool VisitMemberExpr(MemberExpr *e) {
    if (auto *f = dyn_cast<CXXMethodDecl>(e->getMemberDecl())) edge(f, f->isStatic() ? 'E' : owned(e->getBase()));
    else touch('R', e);
    return true;
  }
  bool VisitUnaryOperator(UnaryOperator *e) {
    if (e->isIncrementDecrementOp()) touch('W', e->getSubExpr());
    if (e->getOpcode() == UO_Deref) touch('R', e);
    return true;
  }
  bool VisitArraySubscriptExpr(ArraySubscriptExpr *e) { touch('R', e); return true; }
  bool VisitCXXDeleteExpr(CXXDeleteExpr *e) {
    if (!e->getDestroyedType().isNull()) destroyed(e->getDestroyedType()->getAsCXXRecordDecl(), false, 'E');
    return true;
  }
  bool VisitCXXBindTemporaryExpr(CXXBindTemporaryExpr *e) { destroyed(e->getType()->getAsCXXRecordDecl(), false); return true; }

  bool VisitBinaryOperator(BinaryOperator *e) {
    const Expr *l = e->getLHS(), *r = e->getRHS();
    if (e->isAssignmentOp()) {
      touch('W', l);
      operands(e->isCompoundAssignmentOp() ? "compound" : "assign", e, {l, r});
    } else if (!e->isLogicalOp() && e->getOpcode() != BO_Comma) operands(e->isShiftOp() ? "shift" : "binary", e, {l, r});
    if (e->isRelationalOp() && l->getType()->isAnyPointerType()) site("address", e, text(e));
    if (e->getOpcode() == BO_Sub && l->getType()->isAnyPointerType() && r->getType()->isAnyPointerType()) site("address", e, text(e));
    return true;
  }
  bool VisitCastExpr(CastExpr *e) {
    if (e->getCastKind() == CK_PointerToIntegral) site("address", e, text(e));
    return true;
  }

  void arguments(const FunctionDecl *f, llvm::ArrayRef<const Expr *> args) {
    if (!f) return;
    for (unsigned i = 0; i < args.size(); i++) {
      const Expr *a = args[i];
      QualType t = i < f->getNumParams() ? f->getParamDecl(i)->getType() : a->getType();
      bool writes = (t->isReferenceType() || t->isPointerType()) && !t->getPointeeType().isConstQualified();
      if (writes && (t->isReferenceType() || isa<UnaryOperator>(a->IgnoreParenCasts()) || a->IgnoreParenCasts()->getType()->isArrayType())) touch('W', a);
      else if (writes && system(f)) memory('W', t->getPointeeType());
    }
    // The functions of a library call back what they were given: an order, a hash, a comparison.
    if (!system(f) || (isa<CXXMethodDecl>(f) && looks(cast<CXXMethodDecl>(f)))) return;
    auto called = [&](const TemplateArgumentList *l) {
      if (l) for (auto &a : l->asArray()) if (a.getKind() == TemplateArgument::Type) if (auto *r = a.getAsType().getNonReferenceType()->getAsCXXRecordDecl())
        if (!system(r) && r->hasDefinition()) {
          for (auto *m : r->methods()) if (m->isOverloadedOperator() || isa<CXXConstructorDecl>(m) || isa<CXXDestructorDecl>(m)) edge(m);
        }
    };
    called(f->getTemplateSpecializationArgs());
    if (auto *m = dyn_cast<CXXMethodDecl>(f)) if (auto *s = dyn_cast<ClassTemplateSpecializationDecl>(m->getParent())) called(&s->getTemplateArgs());
  }

  bool VisitCallExpr(CallExpr *e) {
    const FunctionDecl *f = e->getDirectCallee();
    if (!f) fact('W', "*anything"); // through a pointer to a function
    llvm::ArrayRef<const Expr *> args(e->getArgs(), e->getNumArgs());
    std::vector<const Expr *> list(args.begin(), args.end());
    auto *method = f ? dyn_cast<CXXMethodDecl>(f) : nullptr;
    if (auto *o = dyn_cast<CXXOperatorCallExpr>(e)) {
      OverloadedOperatorKind k = o->getOperator();
      if (f) edge(f, method && !method->isStatic() ? owned(args[0]) : 'E');
      if (method && !method->isStatic()) {
        if (!looks(method) && closed(method)) touch('W', args[0]);
        arguments(f, args.drop_front());
      } else arguments(f, args);
      if (k == OO_Call) list.erase(list.begin());
      if (k != OO_AmpAmp && k != OO_PipePipe && k != OO_Comma && k != OO_Subscript && k != OO_Arrow)
        operands(k == OO_Equal ? "assign" : o->isAssignmentOp() ? "compound" : k == OO_LessLess || k == OO_GreaterGreater ? "shift" : k == OO_Call ? "call" : "binary", e, list);
      if (method && k == OO_Call && system(method) && method->getParent()->getName() == "function") fact('W', "*anything");
      if (method && k == OO_Equal) walk(e, open(args[0]->getType()), "operator=");
      return true;
    }
    arguments(f, args);
    if (auto *m = dyn_cast<CXXMemberCallExpr>(e)) {
      const Expr *o = m->getImplicitObjectArgument();
      if (method && !looks(method) && closed(method)) { if (o->getType()->isPointerType()) memory('W', o->getType()->getPointeeType()); else touch('W', o); }
      if (method && system(method)) walk(e, open(o->getType()->isPointerType() ? o->getType()->getPointeeType() : o->getType()), method->getNameAsString());
      // The object against the arguments: settled since C++17, open before.
      std::vector<const Expr *> both{o};
      both.insert(both.end(), args.begin(), args.end());
      if (args.size()) operands("object", e, both);
    }
    operands("call", e, list);
    if (f && f->isInStdNamespace() && isa<FunctionDecl>(f) && !method) {
      static const std::set<string> orders{"sort", "stable_sort", "partial_sort", "nth_element", "partition", "stable_partition", "make_heap", "push_heap", "pop_heap", "sort_heap",
        "min_element", "max_element", "random_shuffle", "shuffle", "unique", "next_permutation"};
      if (orders.count(f->getNameAsString())) site("sort", e, text(e));
    }
    if (f && !method && system(f)) for (auto *a : args) walk(e, open(a->getType()), f->getNameAsString());
    if (f && f->getNameAsString() == "qsort") site("sort", e, text(e));
    // Memory that is saved, compared or added to a checksum as it lies.
    static const std::set<string> bytes{"xferUser", "xferImplementation", "computeCRC", "memcmp"};
    if (f && f->getDeclName().isIdentifier() && bytes.count(f->getNameAsString())) for (auto *a : args) {
      QualType t = a->IgnoreParenCasts()->getType();
      if (!t->isPointerType() && !t->isArrayType()) continue;
      string s = inside(t->isPointerType() ? t->getPointeeType() : QualType(t->getBaseElementTypeUnsafe(), 0), false);
      if (!s.empty()) site("raw", e, s + "\t" + text(e));
    }
    if (method && system(method) && method->getParent()->getName() == "list" && (method->getNameAsString() == "sort" || method->getNameAsString() == "merge")) site("sort", e, text(e));
    return true;
  }

  bool VisitCXXForRangeStmt(CXXForRangeStmt *s) {
    walk(s->getRangeInit(), open(s->getRangeInit()->getType()), "for");
    return true;
  }

  bool VisitCXXConstructExpr(CXXConstructExpr *e) {
    llvm::ArrayRef<const Expr *> args(e->getArgs(), e->getNumArgs());
    edge(e->getConstructor(), 'l');
    arguments(e->getConstructor(), args);
    if (!e->isListInitialization()) operands("call", e, args.vec());
    if (!function() || !operand.empty()) return true;
    if (e->getConstructor()->isCopyOrMoveConstructor()) walk(e, open(e->getType()), "copy");
    // new gives memory that is zero, and a field was counted with its class.
    for (DynTypedNode n = DynTypedNode::create(*e);;) {
      auto parents = ctx.getParents(n);
      if (parents.empty()) break;
      n = parents[0];
      if (n.get<CXXNewExpr>() || n.get<CXXCtorInitializer>() || n.get<CXXConstructorDecl>()) return true;
      if (auto *v = n.get<VarDecl>()) { if (!v->hasLocalStorage()) return true; break; }
      if (n.get<CXXConstructExpr>() || n.get<CallExpr>() || n.get<CompoundStmt>()) break;
    }
    if (!e->getConstructor()->isCopyOrMoveConstructor() && !e->requiresZeroInitialization())
      line("U\t" + id(function()) + "\t" + place(e->getExprLoc()) + "\t" + e->getType().getAsString() + "\t" + id(e->getConstructor()));
    return true;
  }
};

class Consumer : public ASTConsumer {
  void HandleTranslationUnit(ASTContext &c) override {
    StringRef name = c.getSourceManager().getFileEntryRefForID(c.getSourceManager().getMainFileID())->getName();
    name.consume_front(source);
    if (c.getDiagnostics().hasErrorOccurred()) llvm::outs() << "S\tbroken\t\t" << name << "\t\n";
    Visitor(c).TraverseDecl(c.getTranslationUnitDecl());
  }
};

class Action : public ASTFrontendAction {
  std::unique_ptr<ASTConsumer> CreateASTConsumer(CompilerInstance &, StringRef) override { return std::make_unique<Consumer>(); }
};

int main(int argc, const char **argv) {
  auto parser = tooling::CommonOptionsParser::create(argc, argv, options);
  if (!parser) { llvm::errs() << toString(parser.takeError()); return 2; }
  tooling::ClangTool tool(parser->getCompilations(), parser->getSourcePathList());
  tool.setPrintErrorMessage(false);
  return tool.run(tooling::newFrontendActionFactory<Action>().get());
}
