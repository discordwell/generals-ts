/** Reads the C++ with clang: Electronic Arts' headers as for Windows, and GeneralsX as it is built for Linux. */
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

/** Headers of the libraries that the engine needs, besides those that its own headers include. */
const LIBRARIES = ['Compression.h', 'WWMath/aaplane.h', 'WWMath/colmath.h', 'WWMath/culltype.h', 'WWMath/plane.h', 'WWMath/tri.h', 'WW3D2/rendobj.h']

/** Headers of Windows, DirectX and GameSpy that are not published. tools/original/absent.h stands for each of them. */
const ABSENT = `atlbase.h atlcom.h comutil.h D3DX8.h D3DX8Core.h D3DX8Math.h D3DX8Tex.h dinput.h dsound.h bink.h mss.h oaidl.h windowsx.h ddraw.h direct.h EABrowserDispatch/BrowserDispatch.h EXCPT.H fstream.h GameSpy/GP/GP.h GameSpy/gstats/gpersist.h
  GameSpy/Peer/Peer.h hash_map imagehlp.h io.h lmcons.h mapicode.h mmsystem.h new.h objbase.h ocidl.h oleauto.h process.h shellapi.h shlguid.h shlobj.h snmp.h
  TCHAR.H unknwn.h vfw.h windows.h windows_base.h winerror.h wininet.h winreg.h winsock.h winsock2.h wmsdk.h`.split(/\s+/)

export interface Place { offset?: number; file?: string; line?: number; tokLen?: number; expansionLoc?: Place; spellingLoc?: Place }
export interface Node {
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

export const build = resolve('build/clang')
mkdirSync(build, { recursive: true })
export const run = promisify(execFile)
const clangFolder = (await run('clang', ['-print-resource-dir'])).stdout.trim()

export const headersOf = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(f => /^(Common|GameClient|GameLogic|GameNetwork)\/.*\.h$/.test(f))
export const unique = (list: string[]): string[] => [...new Set(list)].sort()

export interface Source {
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
export function overlay(name: string, folders: [string, string][], changed: Map<string, string> = new Map()): string {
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

/** What draws: WW3D2 and the device layer. Left out: the browser window of 2003, films of the screen, the level editor's and CD drives. */
export const drawing = (code: string): string[] => unique([
  ...readdirSync(join(code, 'Libraries/Source/WWVegas/WW3D2')).filter(f => f.endsWith('.h')).map(f => `WW3D2/${f}`),
  ...readdirSync(join(code, 'GameEngineDevice/Include'), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.h')),
].filter(f => !/(dx8webbrowser|framgrab|W3DWebBrowser|W3DGranny|Win32CDManager|W3DAssetManagerExposed|Win32BIGFile|Win32LocalFile|MilesAudioManager|BinkVideoPlayer|Win32GameEngine)/i.test(f)))

/** The release build of GameEngine.dsp. */
export function electronicArts(name: string, code: string, changed?: Map<string, string>): Source {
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

export function generalsX(folder: string): Source {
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
export function including(name: string, files: string[]): string {
  const path = join(build, `${name}.cpp`)
  writeFileSync(path, files.map(f => `#include "${f}"\n`).join(''))
  return path
}

export const LOOSE = ['-w', '-ferror-limit=0', '-fno-access-control', '-Xclang', '-fallow-pch-with-compiler-errors']

/**
 * The declarations of the outermost level that lie in the source's own files, each with the file that clang named last.
 * The whole tree has 600 MB, so it is cut while it comes.
 */
export async function* declarations(source: Source, args: string[]): AsyncGenerator<{ node: Node; file: string }> {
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
