// Where whoever hosts may have the games, on invented machines of all three systems: tools/host/search.ts. On the real ones only a part of it has been tried (docs/hosting.md).

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { type Game, type Games, missingArchives, playable } from '../src/browser/page/folders.ts'
import { findOnMachine, foldersOf, type Machine } from '../tools/host/search.ts'

interface Invented extends Machine {
  /** Puts a file there. */
  put(path: string, text?: string): void
  /** Puts all archives of a game into the folder. */
  install(game: Game, folder: string, isWhole?: boolean): void
  root: string
}

/** Nothing but the head: four letters, and how long it is. */
const ARCHIVE = 'BIGF\x08\0\0\0'

function invent(context: TestContext, system: 'win32' | 'darwin' | 'linux', more: { registry?: string; said?: (at: (path: string) => string) => string } = {}): Invented {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'machine-')))
  context.after(() => rmSync(root, { recursive: true }))
  const at = (path: string): string => join(root, path.replace(/^([a-z]):/i, '$1').replaceAll('\\', '/'))
  const home = at({ win32: 'C:\\Users\\me', darwin: '/var/root', linux: '/root' }[system])
  const put = (path: string, text = path.endsWith('.big') ? ARCHIVE : 'x'): void => {
    const file = path.startsWith('~') ? join(home, path.slice(1)) : at(path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  mkdirSync(home, { recursive: true })
  return {
    system, home, at, root, put,
    install(game, folder, isWhole = true) {
      for (const name of missingArchives(game, [])) put(`${folder}/${name}`, isWhole ? undefined : 'x')
    },
    ask: async () => more.said?.(at) ?? '',
    registry: async () => more.registry ?? '',
  }
}

async function find(machine: Machine, last: string[] = []): Promise<{ games: Games; parts: number[] }> {
  const parts: number[] = []
  return { games: await findOnMachine(machine, last, part => parts.push(part), new AbortController().signal), parts }
}
/** `isQuick`: before it looks everywhere. */
async function assertFound(machine: Machine, isQuick: boolean): Promise<Games> {
  const { games, parts } = await find(machine)
  assert.deepEqual(playable(games), ['zeroHour', 'generals'])
  if (isQuick) assert.deepEqual(parts, [], 'it had to look everywhere')
  return games
}

const REGISTRY = (key: string, ...values: [name: string, value: string][]): string =>
  `Windows Registry Editor Version 5.00\r\n\r\n[HKEY_LOCAL_MACHINE\\SOFTWARE\\${key}]\r\n${values.map(([name, value]) => `"${name}"="${value.replaceAll('\\', '\\\\')}"\r\n`).join('')}\r\n`

test('Windows: what the installer has written down, each game on a disk of its own, in a folder with other letters', async context => {
  const machine = invent(context, 'win32', { registry: REGISTRY('WOW6432Node\\Electronic Arts\\EA Games\\Generals', ['InstallPath', 'D:\\Spiele für mich\\Eins\\']) + REGISTRY('WOW6432Node\\Electronic Arts\\EA Games\\Command and Conquer Generals Zero Hour', ['InstallPath', 'E:\\Zwei']) })
  machine.install('generals', 'D:\\Spiele für mich\\Eins')
  machine.install('zeroHour', 'E:\\Zwei')
  await assertFound(machine, true)
})

test('Windows: the EA app, and The First Decade with one place for all its games', async context => {
  const app = invent(context, 'win32', { registry: REGISTRY('WOW6432Node\\EA Games\\Command and Conquer Generals Zero Hour', ['DisplayName', 'x'], ['Install Dir', 'C:\\Program Files\\EA Games\\Command and Conquer Generals Zero Hour\\']) })
  app.install('zeroHour', 'C:\\Program Files\\EA Games\\Command and Conquer Generals Zero Hour')
  app.install('generals', 'C:\\Program Files\\EA Games\\Command and Conquer Generals Zero Hour\\ZH_Generals')
  await assertFound(app, true)
  const decade = invent(context, 'win32', { registry: REGISTRY('WOW6432Node\\Electronic Arts\\EA Games\\Command and Conquer The First Decade', ['InstallPath', 'F:\\Decade']) })
  decade.install('zeroHour', 'F:\\Decade\\Command & Conquer(tm) Generals Zero Hour')
  decade.install('generals', 'F:\\Decade\\Command & Conquer(tm) Generals')
  await assertFound(decade, true)
})

test('Windows: Steam with a library on another disk', async context => {
  const machine = invent(context, 'win32', { registry: REGISTRY('WOW6432Node\\Valve\\Steam', ['InstallPath', 'C:\\Program Files (x86)\\Steam']) })
  machine.put('C:\\Program Files (x86)\\Steam\\steamapps\\libraryfolders.vdf', '"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"G:\\\\Steam Library"\n\t}\n}\n')
  machine.install('generals', 'G:\\Steam Library\\steamapps\\common\\Command and Conquer Generals')
  machine.install('zeroHour', 'G:\\Steam Library\\steamapps\\common\\Command & Conquer Generals - Zero Hour')
  await assertFound(machine, true)
})

test('Windows: nothing is written down, and the games lie on a stick', async context => {
  const machine = invent(context, 'win32')
  machine.put('C:\\Windows\\System32\\config\\INI.big')
  machine.install('generals', 'H:\\old\\things\\Generals')
  machine.install('zeroHour', 'H:\\old\\things\\ZH')
  await assertFound(machine, false)
})

test('macOS: what the console of Steam has fetched, in parts beside each other', async context => {
  const machine = invent(context, 'darwin')
  const content = '~/Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/steamapps/content'
  machine.install('generals', `${content}/app_2229870/depot_2229871`)
  machine.put(`${content}/app_2229870/depot_2229872/English.big`)
  machine.install('zeroHour', `${content}/app_2732960/depot_2732961`)
  machine.put(`${content}/app_2732960/depot_2732962/EnglishZH.big`)
  const { zeroHour, generals } = await assertFound(machine, true)
  assert.ok(zeroHour!.some(({ path }) => path === 'EnglishZH.big') && generals!.some(({ path }) => path === 'English.big'), 'the part with the language')
  // The next time from there alone.
  const again = await findOnMachine({ ...machine, home: '/nowhere' }, foldersOf({ zeroHour, generals }), () => {}, new AbortController().signal)
  assert.deepEqual([again.zeroHour!.length, again.generals!.length], [zeroHour!.length, generals!.length])
})

test('macOS: by the names that the system knows', async context => {
  const machine = invent(context, 'darwin', { said: () => '/Volumes/Old/C&C/Zero Hour/INIZH.big\n/Volumes/Old/C&C/Generals/INI.big\n/Volumes/Old/C&C/MINI.big\n' })
  machine.install('generals', '/Volumes/Old/C&C/Generals')
  machine.install('zeroHour', '/Volumes/Old/C&C/Zero Hour')
  await assertFound(machine, true)
})

for (const [where, folder] of [
  ['CrossOver', '~/Library/Application Support/CrossOver/Bottles/Games/drive_c/Program Files (x86)/EA Games'],
  ['Whisky', '~/Library/Containers/com.isaacmarovitz.Whisky/Bottles/0A1B/drive_c/Program Files/EA Games'],
  ['a wrapper', '/Applications/Zero Hour.app/Contents/SharedSupport/prefix/drive_c/GOG Games'],
  ['the disk of Windows in Parallels', '/Volumes/[C] Windows 11/Program Files (x86)/EA Games'],
] as const) {
  test(`macOS: ${where}`, async context => {
    const machine = invent(context, 'darwin')
    machine.install('generals', `${folder}/Command & Conquer Generals`)
    machine.install('zeroHour', `${folder}/Command & Conquer Generals Zero Hour`)
    await assertFound(machine, false)
  })
}

for (const steam of ['.local/share/Steam', '.var/app/com.valvesoftware.Steam/.local/share/Steam', 'snap/steam/common/.local/share/Steam']) {
  test(`Linux: Steam in ~/${steam}, with a library elsewhere`, async context => {
    const machine = invent(context, 'linux')
    machine.put(`~/${steam}/steamapps/libraryfolders.vdf`, '"libraryfolders" { "0" { "path" "/srv/games" } }')
    machine.install('generals', `~/${steam}/steamapps/common/Command and Conquer Generals`)
    machine.install('zeroHour', '/srv/games/steamapps/common/Command & Conquer Generals - Zero Hour')
    await assertFound(machine, true)
  })
}

test('Linux: what the console of Steam has fetched, and the list of all names', async context => {
  const fetched = invent(context, 'linux')
  const content = '~/.local/share/Steam/ubuntu12_32/steamapps/content'
  fetched.install('generals', `${content}/app_2229870/depot_2229871`)
  fetched.install('zeroHour', `${content}/app_2732960/depot_2732961`)
  await assertFound(fetched, true)
  const listed = invent(context, 'linux', { said: () => '/data/a/INIZH.big\n/data/b/ini.big\n/gone/INI.big\n' })
  listed.install('generals', '/data/b')
  listed.install('zeroHour', '/data/a')
  await assertFound(listed, true)
})

for (const [where, folder] of [
  ['Proton', '~/.local/share/Steam/steamapps/compatdata/3141592/pfx/drive_c/Program Files (x86)/EA Games'],
  ['Lutris', '~/Games/command-conquer/drive_c/Program Files/EA Games'],
  ['Heroic', '~/Games/Heroic/Prefixes/default/x/drive_c/Games'],
  ['Bottles', '~/.var/app/com.usebottles.bottles/data/bottles/bottles/Old/drive_c/Program Files (x86)/EA Games'],
  ['Wine', '~/.wine/drive_c/Program Files (x86)/EA Games'],
  ['a disk', '/run/media/me/OLD/Program Files (x86)/EA Games'],
  ['somewhere', '~/stuff/2003/disc images/unpacked'],
] as const) {
  test(`Linux: ${where}`, async context => {
    const machine = invent(context, 'linux')
    machine.install('generals', `${folder}/Command & Conquer Generals`)
    machine.install('zeroHour', `${folder}/Command & Conquer Generals Zero Hour`)
    for (let i = 0; i < 300; i++) machine.put(`~/work/${i % 17}/${i}/notes.txt`)
    const { parts } = await find(machine)
    await assertFound(machine, false)
    assert.ok(parts.every((part, i) => part >= (parts[i - 1] ?? 0) && part < 1.001), 'the bar goes forward')
  })
}

test('no link is followed', async context => {
  const machine = invent(context, 'linux')
  machine.install('generals', '/tmp/generals')
  machine.install('zeroHour', '/tmp/zh')
  symlinkSync(machine.at('/tmp/generals'), join(machine.home, 'generals'))
  symlinkSync(machine.at('/tmp/zh'), join(machine.home, 'zh'))
  symlinkSync('.', join(machine.home, 'circle'))
  assert.deepEqual((await find(machine)).games, { zeroHour: null, generals: null })
  machine.install('generals', '~/games/generals')
  machine.install('zeroHour', '~/games/zh')
  machine.put('/tmp/private.txt')
  symlinkSync(machine.at('/tmp/private.txt'), join(machine.home, 'games/zh/private.txt'))
  const { zeroHour } = await assertFound(machine, false)
  assert.ok(zeroHour!.every(({ path }) => path !== 'private.txt'))
})

test('it remembers, looks again when the games have moved, and does not look everywhere each time for a game that is not there', async context => {
  const machine = invent(context, 'linux')
  machine.install('generals', '~/a/generals')
  machine.install('zeroHour', '~/b/zh')
  const { games } = await find(machine)
  const again = await find({ ...machine, home: '/nowhere' }, foldersOf(games))
  assert.deepEqual(playable(again.games), ['zeroHour', 'generals'])
  assert.deepEqual(again.parts, [])
  renameSync(join(machine.home, 'b'), join(machine.home, 'c'))
  assert.deepEqual(playable((await find(machine, foldersOf(games))).games), ['generals'], 'who has only the first game does not wait')
  renameSync(join(machine.home, 'a'), join(machine.home, 'd'))
  assert.deepEqual(playable((await find(machine, foldersOf(games))).games), ['zeroHour', 'generals'])
})

test('a key ends it', async context => {
  const machine = invent(context, 'linux')
  machine.install('generals', '~/a/generals')
  assert.deepEqual(await findOnMachine(machine, [], () => {}, AbortSignal.abort()), { zeroHour: null, generals: null })
})

test('a key ends it also when a disk or a program does not answer', { timeout: 5000 }, async context => {
  const machine: Machine = { ...invent(context, 'win32'), registry: () => new Promise(() => {}) }
  assert.deepEqual(await findOnMachine(machine, [], () => {}, AbortSignal.timeout(50)), { zeroHour: null, generals: null })
})

test('when it has ended the bar moves no more, or it would stand in the window for good and take every key', async context => {
  const machine = invent(context, 'linux')
  for (let i = 0; i < 300; i++) machine.put(`~/Games/${i}/notes.txt`)
  const parts: number[] = []
  const enough = new AbortController()
  await findOnMachine(machine, [], part => {
    // The first is the folder above, and then sixteen are read at once.
    if (parts.push(part) === 2) enough.abort()
  }, enough.signal)
  const { length } = parts
  await new Promise(resolve => setTimeout(resolve, 200))
  assert.equal(parts.length, length)
})

test('a broken copy counts only when there is no whole one, wherever that lies', async context => {
  const machine = invent(context, 'linux')
  const steam = '~/.local/share/Steam/steamapps/common'
  machine.install('generals', `${steam}/Command & Conquer Generals`)
  machine.install('zeroHour', `${steam}/Command & Conquer Generals - Zero Hour`, false)
  const only = await find(machine)
  assert.deepEqual(playable(only.games), ['zeroHour', 'generals']) // The page says what is wrong with it.
  machine.install('zeroHour', '~/old disk/games/Zero Hour')
  const { games } = await find(machine)
  assert.deepEqual(playable(games), ['zeroHour', 'generals'])
  assert.match(String(games.zeroHour![0]!.source), /old disk/)
  assert.match(String(games.generals![0]!.source), /steamapps/)
  // Also when the broken one is where it was the last time.
  assert.match(String((await find(machine, foldersOf(only.games))).games.zeroHour![0]!.source), /old disk/)
})
