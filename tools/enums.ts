/**
 * Writes the enums of the engine's headers, and the lists of names that go with them, from clang's syntax tree.
 *
 *   node tools/enums.ts <GeneralsMD/Code of Electronic Arts> > src/engine/enums.ts
 *   node tools/enums.ts <GeneralsMD/Code of Electronic Arts> --prove
 *   node tools/enums.ts <GeneralsMD/Code of Electronic Arts> --against <folder of GeneralsX, or Generals/Code of Electronic Arts>
 *
 * --prove writes a C++ program that includes the same headers and prints every value and name, runs it, and compares it with src/engine/enums.ts.
 * It also counts the enums and lists in what the preprocessor gives, so that none is lost.
 * --against lists what differs in GeneralsX, as it is built for Linux with RETAIL_COMPATIBLE_CRC 1, or in Generals.
 */
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'

/** Lists and enums that stand in a .cpp file. Everything in a header is taken anyway. */
const IN_CPP: Record<string, string[]> = {
  'Common/BitFlags.cpp': ['ModelConditionFlags::s_bitNameList', 'ArmorSetFlags::s_bitNameList'],
  'Common/GameLOD.cpp': ['StaticGameLODNames', 'DynamicGameLODNames', 'CPUNames', 'VideoNames'],
  'Common/RandomValue.cpp': ['GameClientRandomVariable::DistributionTypeNames', 'GameLogicRandomVariable::DistributionTypeNames'],
  'Common/Audio/GameAudio.cpp': ['TheSpeakerTypes'],
  'Common/INI/INIAudioEventInfo.cpp': ['theAudioPriorityNames', 'theSoundTypeNames', 'theAudioControlNames'],
  'Common/RTS/AcademyStats.cpp': ['TheAcademyClassificationTypeNames'],
  'Common/RTS/Handicap.cpp': ['Handicap::htNames', 'Handicap::ttNames'],
  'Common/RTS/SpecialPower.cpp': ['SpecialPowerMaskType::s_bitNameList'],
  'Common/System/DisabledTypes.cpp': ['DisabledMaskType::s_bitNameList'],
  'Common/System/GameCommon.cpp': ['TheVeterancyNames', 'TheRelationshipNames'],
  'Common/System/GameType.cpp': ['TimeOfDayNames', 'WeatherNames'],
  'Common/System/KindOf.cpp': ['KindOfMaskType::s_bitNameList'],
  'Common/System/ObjectStatusTypes.cpp': ['ObjectStatusMaskType::s_bitNameList'],
  'Common/System/Upgrade.cpp': ['TheUpgradeTypeNames'],
  'GameClient/Drawable.cpp': ['TheDrawableIconNames'],
  'GameClient/Eva.cpp': ['TheEvaMessageNames'],
  'GameClient/FXList.cpp': ['ViewShakeFXNugget::shakeTypeNames', 'TerrainScorchFXNugget::scorchTypeNames'],
  'GameClient/GUI/ControlBar/ControlBarScheme.cpp': ['AnimTypeNames'],
  'GameClient/GUI/GameWindowManagerScript.cpp': ['WindowStatusNames', 'WindowStyleNames'],
  'GameClient/Input/Mouse.cpp': ['Mouse::RedrawModeName', 'Mouse::CursorININames'],
  'GameClient/MessageStream/MetaEvent.cpp': ['GameMessageMetaTypeNames'],
  'GameLogic/Object/Locomotor.cpp': ['TheLocomotorPriorityNames'],
  'GameLogic/Object/ObjectCreationList.cpp': ['DebrisDisposition', 'DebrisDispositionNames'],
  'GameLogic/Object/WeaponSet.cpp': ['WeaponSetFlags::s_bitNameList'],
  'GameLogic/Object/SpecialPower/OCLSpecialPower.cpp': ['TheOCLCreateLocTypeNames'],
  'GameLogic/Object/Update/SpectreGunshipDeploymentUpdate.cpp': ['TheGunshipCreateLocTypeNames'],
  'GameLogic/Object/Update/StructureCollapseUpdate.cpp': ['TheStructureCollapsePhaseNames'],
  'GameLogic/ScriptEngine/Scripts.cpp': ['TheShellHookNames', 'Surfaces', 'ShakeIntensities', 'TheObjectFlagsNames'],
  'GameLogic/System/Damage.cpp': ['DamageTypeFlags::s_bitNameList'],
  'W3DDevice/GameClient/Drawable/Draw/W3DModelDraw.cpp': ['INIReadFlagsType', 'ACBits', 'ACBitsNames'],
}
/** Enums that hold any number in the C++, and name only a few: identities, layers of bridges, and how many frames to sleep. */
const ANY_NUMBER = ['ObjectID', 'DrawableID', 'FormationID', 'NameKeyType', 'Dict_DictPairKeyType', 'ScienceType', 'ParticleSystemID', 'ProductionID', 'WaypointID', 'PathfindLayerEnum',
  'UpdateSleepTime', 'StateReturnType']

/** Headers of the libraries that the engine needs, besides those that its own headers include. */
const LIBRARIES = ['Compression.h', 'WWMath/aaplane.h', 'WWMath/colmath.h', 'WWMath/culltype.h', 'WWMath/plane.h', 'WWMath/tri.h', 'WW3D2/rendobj.h']

/** Headers of Windows, DirectX and GameSpy that are not published. tools/original/absent.h stands for each of them. */
const ABSENT = `atlbase.h atlcom.h comutil.h D3DX8Math.h dinput.h direct.h EABrowserDispatch/BrowserDispatch.h EXCPT.H fstream.h GameSpy/GP/GP.h GameSpy/gstats/gpersist.h
  GameSpy/Peer/Peer.h hash_map imagehlp.h io.h lmcons.h mapicode.h mmsystem.h new.h objbase.h ocidl.h oleauto.h process.h shellapi.h shlguid.h shlobj.h snmp.h
  TCHAR.H unknwn.h vfw.h windows.h windows_base.h winerror.h wininet.h winreg.h winsock.h winsock2.h wmsdk.h`.split(/\s+/)

/** What Visual C++ 6 accepts and clang does not. Only --prove needs it, since a program with errors does not run. */
const FOR_CLANG: [file: string, from: string | RegExp, to: string][] = [
  ['GameEngine/Include/Common/GameCommon.h', /OBJCLASS::dlink_/g, '&OBJCLASS::dlink_'],
  ['GameEngine/Include/Common/GameMemory.h', /inline void\*? __cdecl operator (new|delete)\[\].*void \*p\).*/g, ''],
  ['GameEngine/Include/Common/Override.h', /OVERRIDE\(OVERRIDE<T> &overridable\)/g, 'OVERRIDE(const OVERRIDE<T> &overridable)'],
  ['GameEngine/Include/GameClient/Display.h', 'FILE *fp = NULL );', 'FILE *fp );'],
  ['GameEngine/Include/GameLogic/PartitionManager.h', 'return i;\n\t}', 'return 0;\n\t}'],
  ['Libraries/Source/WWVegas/WWLib/mutex.h', /__asm j.*/g, ''],
]

type Entry = string | null | { name: string | null; value: number }
interface Item {
  file: string
  line: number
  /** The C++ name with its classes; without a name of its own only the classes. */
  scope: string[]
  name: string
  alias?: string
  values?: [string, number][]
  list?: Entry[]
  /** The C++ of what stands in a .cpp file. */
  text?: string
}

interface Place { offset?: number; file?: string; line?: number; tokLen?: number; expansionLoc?: Place; spellingLoc?: Place }
interface Node {
  id: string
  kind: string
  name?: string
  value?: string
  opcode?: string
  init?: string
  loc?: Place
  range?: { begin: Place; end: Place }
  type?: { qualType: string }
  referencedDecl?: Node
  ownedTagDecl?: Node
  inner?: Node[]
}

const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { prove: { type: 'boolean' }, against: { type: 'string' } } })
if (!positionals[0]) throw new Error('usage: node tools/enums.ts <GeneralsMD/Code> [--prove | --against <GeneralsX>]')
const code = resolve(positionals[0])
const build = resolve('build/enums')
mkdirSync(build, { recursive: true })
const run = promisify(execFile)
const clangFolder = (await run('clang', ['-print-resource-dir'])).stdout.trim()

const headersOf = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(f => /^(Common|GameClient|GameLogic|GameNetwork)\/.*\.h$/.test(f))
const unique = (list: string[]): string[] => [...new Set(list)].sort()

interface Source {
  name: string
  /** For Windows every enum is an int, and a file has one name however it is spelled. */
  windows: boolean
  flags: string[]
  /** Folder names as clang gives them, and where they are. */
  root: [string, string]
  headers: string[]
  cpp: (file: string) => string | undefined
}

/** clang reads the headers through a map of files, in which upper and lower case are the same, as on Windows. */
function overlay(name: string, folders: [string, string][], changed: Map<string, string> = new Map()): string {
  const folder = (as: string, path: string): object => ({
    type: 'directory', name: as,
    contents: readdirSync(path, { withFileTypes: true }).filter(e => e.isDirectory() || e.isFile()).map(e => {
      const full = join(path, e.name)
      return e.isDirectory() ? folder(e.name, full) : { type: 'file', name: e.name, 'external-contents': changed.get(full) ?? full }
    }),
  })
  const stub = resolve('tools/original/absent.h')
  const roots = [...folders.map(([as, path]) => folder(as, path)), ...ABSENT.map(f => ({ type: 'file', name: `/absent/${f}`, 'external-contents': stub }))]
  const file = join(build, `${name}.json`)
  writeFileSync(file, JSON.stringify({ version: 0, 'case-sensitive': 'false', 'use-external-names': 'false', roots }))
  return file
}

/** The release build of GameEngine.dsp. */
function electronicArts(name: string, code: string, changed?: Map<string, string>): Source {
  const include = join(code, 'GameEngine/Include')
  const system = '/usr/include/x86_64-linux-gnu'
  const cxx = `/usr/include/c++/${readdirSync('/usr/include/c++').sort().at(-1)}`
  const defines = new Set(headersOf(include).flatMap(f => [...readFileSync(join(include, f), 'latin1').matchAll(/^#ifdef (DEFINE_\w+)/gm)].map(m => m[1]!)))
  return {
    name,
    windows: true,
    root: ['/ea', code],
    headers: ['PreRTS.h', ...unique([
      ...headersOf(include).filter(f => !/^#error.*obsolete/m.test(readFileSync(join(include, f), 'latin1'))),
      ...LIBRARIES,
    ])],
    cpp: file => ['GameEngine/Source', 'GameEngineDevice/Source'].map(f => join('/ea', f, file)).find(f => existsSync(f.replace('/ea', code))),
    flags: [
      '--target=x86_64-pc-windows-msvc', '-fmsc-version=1200', '-fgnuc-version=4.2.1', '-fms-extensions', '-fms-compatibility', '-fdelayed-template-parsing',
      '-std=gnu++98', '-nostdinc', '-ivfsoverlay', overlay(name, [['/ea', code]], changed),
      ...['GameEngine/Include/Precompiled', 'GameEngine/Include', 'GameEngineDevice/Include', 'Libraries/Include', 'Libraries/Source/Compression',
        ...['', '/WWLib', '/WWMath', '/WWDebug', '/WWSaveLoad', '/WW3D2'].map(f => `Libraries/Source/WWVegas${f}`)].map(f => `-I/ea/${f}`), '-I/absent',
      ...[cxx, cxx.replace('/usr/include', system), `${cxx}/backward`].flatMap(f => ['-isystem', f]),
      '-isystem', join(clangFolder, 'include'), '-isystem', system, '-isystem', '/usr/include',
      ...['NDEBUG', '_RELEASE', '_MBCS', '_LIB', '_WINDOWS', 'WIN32', 'Z_PREFIX', 'DEFINE_W3DANIMMODE_NAMES', ...defines].map(d => `-D${d}`),
    ],
  }
}

function generalsX(folder: string): Source {
  const parts = ['GeneralsMD/Code', 'Core']
  const includes = parts.map(p => join(folder, p, 'GameEngine/Include'))
  const headers = unique(includes.flatMap(headersOf))
  const defines = new Set(headers.flatMap(h => includes.map(i => join(i, h)).filter(existsSync)).flatMap(f => [...readFileSync(f, 'latin1').matchAll(/^#ifdef (DEFINE_\w+)/gm)].map(m => m[1]!)))
  return {
    name: 'generalsx',
    windows: false,
    root: [folder, folder],
    headers: ['Precompiled/PreRTS.h', ...headers.filter(h => !/GameSpyGameInfo/.test(h)), ...LIBRARIES],
    cpp: file => parts.flatMap(p => ['GameEngine', 'GameEngineDevice'].map(g => join(folder, p, g, 'Source', file))).find(f => existsSync(f)),
    flags: [
      '-std=c++20', '-ivfsoverlay', overlay('generalsx', []),
      ...['GeneralsMD/Code/GameEngine/Include', 'GeneralsMD/Code/GameEngineDevice/Include', 'Core/GameEngine/Include', 'Core/GameEngineDevice/Include', 'Core/Libraries/Source',
        'Core/Libraries/Source/Lib/Include', 'Core/Libraries/Source/Lib/Include/Precompiled', 'Core/Libraries/Source/Compression', 'Core/Libraries/Source/Platform',
        ...['', '/WWLib', '/WWMath', '/WWDebug', '/WWSaveLoad', '/WW3D2'].map(f => `Core/Libraries/Source/WWVegas${f}`), 'GeneralsMD/Code/Libraries/Source/WWVegas',
        'GeneralsMD/Code/Libraries/Source/WWVegas/WW3D2', 'Core/GeneralsX/CompatLib/Include', 'Core/GeneralsX/AI/Include', 'Core/GeneralsX', 'Core', 'Dependencies/Utility',
        'Dependencies/Precompiled', 'Dependencies/Precompiled/Precompiled'].map(f => `-I${join(folder, f)}`), '-I/absent', '-include', 'BasePrecomp.h',
      ...['NDEBUG', 'RTS_RELEASE', '_UNIX', 'RTS_ZEROHOUR=1', 'SAGE_USE_SDL3', 'SAGE_USE_MINIAUDIO', 'HAVE_STRLCPY', 'HAVE_STRLCAT', 'HAVE_WCSLCPY', 'HAVE_WCSLCAT',
        'RETAIL_COMPATIBLE_CRC=1', 'DEFINE_W3DANIMMODE_NAMES', ...defines].map(d => `-D${d}`),
    ],
  }
}

/** Writes a small program that only includes these files. */
function including(name: string, files: string[]): string {
  const path = join(build, `${name}.cpp`)
  writeFileSync(path, files.map(f => `#include "${f}"\n`).join(''))
  return path
}

const LOOSE = ['-w', '-ferror-limit=0', '-fno-access-control', '-Xclang', '-fallow-pch-with-compiler-errors']

/**
 * The declarations of the outermost level that lie in the source's own files, each with the file that clang named last.
 * The whole tree has 600 MB, so it is cut while it comes.
 */
async function* declarations(source: Source, args: string[]): AsyncGenerator<{ node: Node; file: string }> {
  const clang = spawn('clang++', [...source.flags, ...LOOSE, '-fsyntax-only', '-Xclang', '-ast-dump=json', ...args], { stdio: ['ignore', 'pipe', 'ignore'] })
  let file = ''
  const take = function* (text: string): Generator<{ node: Node; file: string }> {
    const before = file
    // clang names a file only when it changes. The one after "includedFrom" does not count.
    for (let at = text.lastIndexOf('"file": "'); at >= 0; at = text.lastIndexOf('"file": "', at - 1)) {
      if (/"includedFrom": \{\s*$/.test(text.slice(Math.max(0, at - 200), at))) continue
      file = text.slice(at + 9, text.indexOf('"', at + 9))
      break
    }
    if (before.startsWith(source.root[0]) || text.includes(`"file": "${source.root[0]}/`)) {
      yield { node: JSON.parse(text.slice(text.search(/^ {4}\{$/m))) as Node, file: before }
    }
  }
  const END = '\n    },\n'
  let parts: string[] = []
  let rest = ''
  for await (const piece of clang.stdout.setEncoding('latin1')) {
    const text = rest + (piece as string)
    let from = 0
    for (let end = text.indexOf(END); end >= 0; end = text.indexOf(END, from)) {
      yield* take([...parts, text.slice(from, end + 6)].join(''))
      parts = []
      from = end + 7
    }
    const cut = Math.max(from, text.length - END.length)
    parts.push(text.slice(from, cut))
    rest = text.slice(cut)
  }
  const last = [...parts, rest].join('')
  if (!last.includes('\n    }\n')) throw new Error(`clang gives no tree: clang++ ${args.join(' ')}`)
  yield* take(last.slice(0, last.lastIndexOf('\n    }\n') + 6))
}

const LIST = /^(const )?(char \*(const ?)?|LookupListRec ?)\[\d+\]$/
const isLocal = (scope: string[]): boolean => scope.includes('()')

/** Reads one translation unit. The numbers of enumerators that a list uses are looked up by name in `known`, which grows. */
async function read(source: Source, args: string[], known: Map<string, Set<number>>, keep: (item: Item) => boolean): Promise<Item[]> {
  const items: Item[] = []
  const byId = new Map<string, Item>()

  const evaluate = (n: Node): number => {
    if (n.kind === 'IntegerLiteral' || (n.kind === 'ConstantExpr' && n.value !== undefined)) return Number(n.value)
    if (n.kind === 'ImplicitCastExpr' || n.kind === 'ParenExpr' || n.kind === 'ConstantExpr' || n.kind === 'CStyleCastExpr') return evaluate(n.inner![0]!)
    if (n.kind === 'UnaryOperator' && n.opcode === '-') return -evaluate(n.inner![0]!)
    if (n.kind === 'BinaryOperator' && n.opcode === '|') return evaluate(n.inner![0]!) | evaluate(n.inner![1]!)
    const found = n.kind === 'DeclRefExpr' ? [...(known.get(n.referencedDecl!.name!) ?? [])] : []
    if (found.length !== 1) throw new Error(`cannot tell the value of ${n.kind} ${n.referencedDecl?.name ?? ''}`)
    return found[0]!
  }
  const text = (n: Node): string | null => {
    if (n.kind === 'StringLiteral') return JSON.parse(n.value!) as string
    if (n.kind === 'CXXNullPtrLiteralExpr') return null
    if (n.kind === 'ImplicitCastExpr' || n.kind === 'ParenExpr') return text(n.inner![0]!)
    if (evaluate(n) !== 0) throw new Error(`neither a text nor NULL: ${n.kind}`)
    return null
  }

  const walk = (n: Node, at: { file: string; line: number }, scope: string[]): void => {
    const move = (p?: Place): void => {
      if (!p) return
      if (p.file) at.file = p.file
      if (p.line) at.line = p.line
      move(p.spellingLoc)
      move(p.expansionLoc)
    }
    move(n.loc)
    const { file, line } = at
    move(n.range?.begin)
    move(n.range?.end)
    if (file.startsWith(source.root[0])) {
      const place = { file: file.slice(source.root[0].length + 1), line, scope: scope.filter(s => s !== '()') }
      if (n.kind === 'EnumDecl' && n.inner?.some(c => c.kind === 'EnumConstantDecl' && !c.name!.endsWith('_GLUE_NOT_IMPLEMENTED'))) {
        let last = -1
        const values = n.inner.filter(c => c.kind === 'EnumConstantDecl').map((c): [string, number] => {
          const given = c.inner?.find(i => i.kind.endsWith('Expr'))
          last = given ? evaluate(given) : last + 1
          if (source.windows) last |= 0
          known.set(c.name!, (known.get(c.name!) ?? new Set()).add(last))
          return [c.name!, last]
        })
        const item: Item = { ...place, name: n.name ?? '', values }
        byId.set(n.id, item)
        if (!isLocal(scope) || keep(item)) items.push(withText(item, n))
      }
      if (n.kind === 'TypedefDecl' && n.inner?.[0]?.ownedTagDecl) {
        const item = byId.get(n.inner[0].ownedTagDecl.id)
        if (item && !item.name) item.name = n.name!
        else if (item && item.name !== n.name) item.alias = n.name!
      }
      if (n.kind === 'VarDecl' && n.init && LIST.test(n.type!.qualType)) {
        const all = n.inner!.find(i => i.kind === 'InitListExpr')!
        const item: Item = { ...place, name: n.name! }
        if (!isLocal(scope) || keep(item)) {
          // clang writes the elements that are given; the rest of the array is zero.
          const given = (all.inner ?? []).map((e): Entry => (/LookupListRec/.test(n.type!.qualType) ? { name: text(e.inner![0]!), value: evaluate(e.inner![1]!) } : text(e)))
          const length = Number(/\[(\d+)\]/.exec(n.type!.qualType)![1])
          item.list = [...given, ...Array.from({ length: length - given.length }, () => null)]
          items.push(withText(item, n))
        }
      }
    }
    const inner = /^(CXXRecord|Namespace)Decl$/.test(n.kind) ? [...scope, n.name ?? ''] : /(Function|Method|Constructor|Destructor)Decl$/.test(n.kind) ? [...scope, '()'] : scope
    if (n.kind !== 'ClassTemplateSpecializationDecl') for (const c of n.inner ?? []) walk(c, at, inner)
  }

  const withText = (item: Item, n: Node): Item => {
    if (!item.file.endsWith('.cpp')) return item
    const [begin, end] = [n.range!.begin, n.range!.end].map(p => p.expansionLoc ?? p)
    item.text = readFileSync(join(source.root[1], item.file)).subarray(begin!.offset, end!.offset! + end!.tokLen!).toString('latin1')
    const qualified = /([\w:]+)::\w+\s*\[/.exec(item.text.split('=')[0]!)
    if (item.list && qualified) item.scope = [qualified[1]!]
    return item
  }

  for await (const { node, file } of declarations(source, args)) walk(node, { file, line: 0 }, [])
  return items.filter(keep)
}

const cppName = (item: Item): string => [...item.scope, item.name].filter(Boolean).join('::')
const tsName = (item: Item): string => cppName(item).replaceAll('::', '_')
/** An enum can have a second name from its typedef. */
const namesOf = (item: Item): string[] => [tsName(item), ...(item.alias ? [[...item.scope, item.alias].join('_')] : [])]

/** Everything that src/engine/enums.ts holds, in the order of the files. */
async function all(source: Source): Promise<Item[]> {
  const main = including(source.name, source.headers)
  const known = new Map<string, Set<number>>()
  const items = await read(source, [main], known, () => true)
  // The headers are read once, for all .cpp files.
  const pch = join(build, `${source.name}.pch`)
  await run('clang++', [...source.flags, ...LOOSE, '-x', 'c++-header', main, '-o', pch], { maxBuffer: 1 << 26 }).catch(() => undefined)
  const work = Object.entries(IN_CPP)
  await Promise.all([0, 1, 2].map(async () => {
    for (let next = work.shift(); next; next = work.shift()) {
      const [file, names] = next
      const path = source.cpp(file)
      if (!path) continue
      // A list inside a function gets the class of that function from IN_CPP.
      const named = (item: Item): string | undefined => names.find(n => n === cppName(item) || (item.scope.length === 0 && n.endsWith(`::${item.name}`)))
      const found = await read(source, ['-include-pch', pch, including(`${source.name}-${basename(file, '.cpp')}`, [path])], new Map(known), item => named(item) !== undefined)
      for (const item of found) item.scope = named(item)!.split('::').slice(0, -1)
      const missing = names.filter(n => !found.some(item => cppName(item) === n))
      if (missing.length > 0) console.error(`${source.name}: ${file} has no ${missing.join(', ')}`)
      items.push(...found)
    }
  }))
  // An #include may spell a file otherwise than the folder does.
  const spelled = new Map(source.windows ? readdirSync(source.root[1], { recursive: true, encoding: 'utf8' }).map(f => [f.toLowerCase(), f]) : [])
  for (const item of items) item.file = spelled.get(item.file.toLowerCase()) ?? item.file
  return items.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))
}

const NOTICE = readFileSync(join(code, 'GameEngine/Include/Common/KindOf.h'), 'latin1').split('*/')[0]!.replaceAll('\r', '')
const quote = (text: string | null): string => (text === null ? 'null' : `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`)

/** Puts the parts between the two ends, on one line if that is short enough. */
function wrap(head: string, parts: string[], tail: string): string {
  const line = `${head}${parts.join(', ')}${tail}`
  if (line.length <= 160) return line
  const lines = ['']
  for (const part of parts) {
    if (lines.at(-1)!.length + part.length > 156) lines.push('')
    lines[lines.length - 1] += `${lines.at(-1) ? ' ' : '  '}${part},`
  }
  return [head.trimEnd(), ...lines, tail.trimStart()].join('\n')
}

function typescript(items: Item[]): string {
  const out = [`${NOTICE}*/`, '', '// Translated to TypeScript and changed: the enums of the headers, and the lists of names that go with them. Written by tools/enums.ts; do not edit.',
    '// An enum of a class has the name of the class before its own, `Class_Enum`. The names of an enum without a name stand alone.']
  const taken = new Set<string>()
  let file = ''
  for (const item of items) {
    if (item.file !== file) out.push('', `// ${(file = item.file)}`)
    const name = tsName(item)
    for (const n of item.name ? namesOf(item) : item.values!.map(([n]) => [...item.scope, n].join('_'))) {
      if (taken.has(n)) throw new Error(`${n} stands twice`)
      taken.add(n)
    }
    if (item.list) {
      out.push(wrap(`export const ${name} = [`, item.list.map(e => (e === null || typeof e === 'string' ? quote(e) : `{ name: ${quote(e.name)}, value: ${e.value} }`)), '] as const'))
    } else if (item.name) {
      out.push(wrap(`export const ${name} = { `, item.values!.map(([n, v]) => `${n}: ${v}`), ' } as const'), `export type ${name} = ${ANY_NUMBER.includes(name) ? 'number' : `(typeof ${name})[keyof typeof ${name}]`}`)
      if (item.alias) out.push(`export { ${name} as ${namesOf(item)[1]} }`)
    } else out.push(...item.values!.map(([n, v]) => `export const ${[...item.scope, n].join('_')} = ${v}`))
  }
  return `${out.join('\n')}\n`
}

/** The C++ program that prints each value and name with its place in enums.ts. The headers are included; what stands in a .cpp file is copied from there. */
function program(items: Item[], headers: string[]): string {
  const known = new Set(items.filter(i => !i.text).flatMap(i => i.scope))
  const out = [...headers.map(h => `#include "${h}"`),
    'static void V(const char *place, long long value) { printf("%s\\t%lld\\n", place, value); }',
    'static void S(const char *place, const char *text) { printf(text ? "%s\\t\\"%s\\"\\n" : "%s\\tnull\\n", place, text); }']
  const calls: string[] = []
  for (const item of items) {
    // A list inside a function stands under its own name and may use those of the function's class. A template needs some argument.
    const local = item.text !== undefined && item.scope.length > 0 && !item.text.includes(`::${item.name}`)
    const scope = local ? '' : item.scope.map(s => (s === 'BitFlags' ? 'BitFlags<8>::' : `${s}::`)).join('')
    const list = scope + item.name
    const print = (item.values ?? []).flatMap(([n]) =>
      item.name ? namesOf(item).map(name => `V("${name}.${n}", ${scope}${n});`) : [`V("${[...item.scope, n].join('_')}", ${scope}${n});`])
    for (const [i, e] of item.list?.entries() ?? []) {
      const place = `${tsName(item)}.${i}`
      print.push(...(e === null || typeof e === 'string' ? [`S("${place}", ${list}[${i}]);`] : [`S("${place}.name", ${list}[${i}].name);`, `V("${place}.value", ${list}[${i}].value);`]))
    }
    if (item.list) print.push(`V("${tsName(item)}.length", sizeof ${list} / sizeof ${list}[0]);`)
    if (item.text && !local) out.push(`${item.name === 's_bitNameList' ? 'template<> ' : ''}${item.text};`)
    out.push(`struct P${calls.length}${local && known.has(item.scope[0]!) ? ` : ${item.scope[0]}` : ''} { static void print() {`, ...(local ? [`${item.text};`] : []), ...print, '} };')
    calls.push(`P${calls.length}::print();`)
  }
  return `${out.join('\n')}\nint main() {\n  ${calls.join('\n  ')}\n  return 0;\n}\n`
}

/** What src/engine/enums.ts holds, in the form that the program prints. */
function* printed(place: string, value: unknown): Generator<string> {
  if (typeof value === 'object' && value !== null) {
    for (const [k, v] of Object.entries(value)) yield* printed(place ? `${place}.${k}` : k, v)
    if (Array.isArray(value)) yield `${place}.length\t${value.length}`
  } else yield `${place}\t${typeof value === 'string' ? `"${value}"` : String(value)}`
}

/** Finds the enums and lists once more, in the text that the preprocessor gives, and names those that the tree and the text do not share. */
async function lost(source: Source, items: Item[]): Promise<string[]> {
  // After an #error the text goes on.
  const { stdout } = await run('clang++', [...source.flags, '-w', '-E', including(source.name, source.headers)], { maxBuffer: 1 << 28 }).catch((e: { stdout: string }) => e)
  const places: [number, string][] = []
  let text = ''
  for (const line of stdout.split('\n')) {
    const marker = /^# \d+ "([^"]*)"/.exec(line)
    if (marker) places.push([text.length, marker[1]!])
    else text += `${line}\n`
  }
  const inText: string[] = []
  for (const m of text.matchAll(/\benum\b[^;{}()]*\{([^}]*)\}/g)) {
    const file = places.findLast(([at]) => at <= m.index)![1]
    const names = m[1]!.split(',').map(e => /\w+/.exec(e)?.[0]).filter(Boolean)
    if (file.startsWith(source.root[0]) && !names[0]!.endsWith('_GLUE_NOT_IMPLEMENTED')) inText.push(`${basename(file).toLowerCase()}: ${names.join(' ')}`)
  }
  for (const m of text.matchAll(/\b(?:char\s*\*\s*(?:const\s+)?|LookupListRec\s+)(\w+)\s*\[[^\]]*\]\s*=\s*\{/g)) {
    const file = places.findLast(([at]) => at <= m.index)![1]
    if (file.startsWith(source.root[0])) inText.push(`${basename(file).toLowerCase()}: ${m[1]}[]`)
  }
  const inTree = items.filter(i => !i.text).map(i => `${basename(i.file).toLowerCase()}: ${i.values ? i.values.map(([n]) => n).join(' ') : `${i.name}[]`}`)
  const lists = (all: string[]): number => all.filter(l => l.endsWith('[]')).length
  console.error(`${inText.length - lists(inText)} enums and ${lists(inText)} lists in the text of the headers, ${inTree.length - lists(inTree)} and ${lists(inTree)} in the tree`)
  const count = (list: string[], l: string): number => list.filter(m => m === l).length
  return [...new Set([...inText, ...inTree])].filter(l => count(inText, l) !== count(inTree, l))
}

async function prove(items: Item[]): Promise<void> {
  const changed = new Map(FOR_CLANG.map(([file, from, to]) => {
    const before = readFileSync(join(code, file), 'latin1')
    const after = before.replaceAll('\r', '').replace(from, to)
    if (after === before.replaceAll('\r', '')) throw new Error(`${file} is not as expected`)
    const path = join(build, basename(file))
    writeFileSync(path, after, 'latin1')
    return [join(code, file), path] as const
  }))
  const source = electronicArts('changed', code, changed)
  const headers = ['PreRTS.h', ...new Set(items.filter(i => !i.text).map(i => `/ea/${i.file}`))]
  const file = join(build, 'program')
  writeFileSync(`${file}.cpp`, program(items, headers), 'latin1')
  // Compiled for Windows, where an enum is an int, and turned into a program for this machine: it calls nothing but printf.
  await run('clang++', [...source.flags, '-w', '-fno-access-control', '-O1', '-S', '-emit-llvm', `${file}.cpp`, '-o', `${file}.ll`], { maxBuffer: 1 << 26 })
  // An @ in a name has another meaning for the linker here.
  writeFileSync(`${file}.ll`, readFileSync(`${file}.ll`, 'latin1').replace(/"\?[^"]*"/g, n => n.replaceAll('@', '_')), 'latin1')
  await run('clang', ['-Wno-override-module', `${file}.ll`, '-o', file])
  const cpp = new Set((await run(file, { maxBuffer: 1 << 26 })).stdout.trimEnd().split('\n'))
  const ts = new Set(printed('', { ...(await import('../src/engine/enums.ts')) }))
  const wrong = [...[...cpp].filter(l => !ts.has(l)).map(l => `only in the C++: ${l}`), ...[...ts].filter(l => !cpp.has(l)).map(l => `only in enums.ts: ${l}`)]
  console.log(`${cpp.size} values and names printed by the C++, ${ts.size} in enums.ts, ${wrong.length} differ`)
  wrong.push(...(await lost(electronicArts('zerohour', code), items)).map(l => `in the text or in the tree alone: ${l}`))
  for (const l of wrong.slice(0, 20)) console.log(l)
  if (wrong.length > 0) process.exitCode = 1
}

/**
 * What differs in GeneralsX. An enumerator is looked up by its class and name, whatever its enum is called.
 * Values are compared as 32 bits: on Linux an enum without negative values is unsigned.
 */
function differences(ours: Item[], theirs: Item[]): string[] {
  const side = (items: Item[]): Map<string, [value: string, of: string]> => new Map(items.flatMap(i => [
    ...(i.values ?? []).map(([n, v]): [string, [string, string]] => [[...i.scope, n].join('::'), [String(v | 0), `${basename(i.file)} ${cppName(i)}`]]),
    ...(i.list ?? []).map((e, n): [string, [string, string]] => [`${cppName(i)}[${n}]`, [JSON.stringify(e), `${basename(i.file)} ${cppName(i)}`]]),
  ]))
  // Their headers bring in more of the libraries than ours.
  const files = new Set(ours.map(i => basename(i.file).toLowerCase()))
  const [a, b] = [side(ours), side(theirs.filter(i => /GameEngine/.test(i.file) || files.has(basename(i.file).toLowerCase())))]
  const out = new Map<string, string[]>()
  for (const name of new Set([...a.keys(), ...b.keys()])) {
    const [x, y] = [a.get(name), b.get(name)]
    if (x?.[0] !== y?.[0]) out.set((x ?? y)![1], [...(out.get((x ?? y)![1]) ?? []), `${name} ${x?.[0] ?? 'none'} -> ${y?.[0] ?? 'none'}`])
  }
  return [...out].map(([of, list]) => `${of}: ${list.join(', ')}`)
}

const ea = await all(electronicArts('zerohour', code))
if (options.prove) await prove(ea)
else if (options.against) {
  const folder = resolve(options.against)
  const other = existsSync(join(folder, 'Core')) ? generalsX(folder) : electronicArts('generals', folder)
  const items = await all(other)
  console.log(differences(ea, items).join('\n'))
  for (const l of await lost(other, items)) console.log(`in the text or in the tree alone: ${l}`)
} else process.stdout.write(typescript(ea))
