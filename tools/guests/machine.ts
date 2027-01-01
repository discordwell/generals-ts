// What differs between Windows, macOS and Linux for somebody who unpacks the download and starts it there.

import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { missingArchives } from '../../src/browser/page/folders.ts'
import { writeBig } from './big.ts'

const { platform } = process
const isWindows = platform === 'win32', isMac = platform === 'darwin'
export const wait = (milliseconds: number): Promise<void> => new Promise(resolve => setTimeout(resolve, milliseconds))
const run = (program: string, words: string[], timeout = 120_000): string => execFileSync(program, words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout })
/** Windows' own, which is on every machine: a newer one need not be. */
const shell = (text: string, timeout?: number): string => run(join(process.env.SystemRoot!, 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `$ErrorActionPreference = 'Stop'; ${text}`], timeout)
const quoted = (text: string): string => `'${text.replaceAll("'", "''")}'`

/** With blanks, brackets and letters that no old program expects. */
export const FOLDER = join(homedir(), 'Downloads', 'Générals für Ünal (1)')

/** Unpacks as the system's own window does, with the mark that a browser lays on what comes from the internet. */
export function unpack(zip: string): string {
  rmSync(FOLDER, { recursive: true, force: true })
  mkdirSync(FOLDER, { recursive: true })
  if (isWindows) {
    shell(`Set-Content -LiteralPath ${quoted(zip)} -Stream Zone.Identifier -Value "[ZoneTransfer]\`r\`nZoneId=3"; $shell = New-Object -ComObject Shell.Application; $shell.NameSpace(${quoted(FOLDER)}).CopyHere($shell.NameSpace(${quoted(zip)}).Items(), 0x614)`)
  } else if (isMac) {
    run('ditto', ['-x', '-k', zip, FOLDER])
    run('xattr', ['-r', '-w', 'com.apple.quarantine', `0083;${Math.floor(Date.now() / 1000).toString(16)};Safari;`, FOLDER])
  } else run('unzip', ['-q', zip, '-d', FOLDER])
  const [only] = readdirSync(FOLDER)
  if (only === undefined) throw new Error('The system has unpacked nothing.')
  return join(FOLDER, only)
}

/** Puts a program in the place of the one that opens an address in the usual browser. It writes the address down, since that has a ticket that is good once. */
export class Opener {
  private readonly folder = join(tmpdir(), 'opener')
  private readonly file = join(this.folder, 'opened')
  constructor() {
    rmSync(this.folder, { recursive: true, force: true })
    mkdirSync(this.folder, { recursive: true })
    if (isWindows) {
      const source = join(this.folder, 'opener.cs')
      writeFileSync(source, `class Opener { static void Main(string[] words) { System.IO.File.AppendAllText(@"${this.file}", words[words.Length - 1] + "\\n"); } }`)
      run(join(process.env.SystemRoot!, 'Microsoft.NET/Framework/v4.0.30319/csc.exe'), ['/nologo', `/out:${join(this.folder, 'rundll32.exe')}`, source])
    } else {
      const program = join(this.folder, isMac ? 'open' : 'xdg-open')
      writeFileSync(program, `#!/bin/sh\necho "$1" >> "${this.file}"\n`)
      chmodSync(program, 0o755)
    }
  }
  /** As on a machine without Node.js: only the system's own folders, and the stand-in before them. */
  path(isReal = false): string {
    const own = isWindows ? [join(process.env.SystemRoot!, 'System32'), process.env.SystemRoot!] : ['/usr/bin', '/bin', '/usr/sbin', '/sbin']
    return [...(isReal ? [] : [this.folder]), ...own].join(delimiter)
  }
  private read(): string[] { return existsSync(this.file) ? readFileSync(this.file, 'utf8').split('\n').filter(Boolean) : [] }
  async next(before = this.count, seconds = 90): Promise<string | null> {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(50)) if (this.read().length > before) return this.read()[before]!
    return null
  }
  get count(): number { return this.read().length }
}

/** The program of whoever hosts, as its start file starts it. */
export class Host {
  private readonly child: ChildProcess
  /** All that it has written. */
  text = ''
  isOver = false
  constructor(folder: string, path: string, words: string[] = []) {
    const [program, ...start] = isWindows ? [join(process.env.SystemRoot!, 'System32/cmd.exe'), '/d', '/c', join(folder, 'host.cmd')] : ['/bin/sh', join(folder, 'host.sh')]
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^path$/i.test(name)))
    this.child = spawn(program!, [...start, ...words], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...env, PATH: path } })
    for (const stream of [this.child.stdout!, this.child.stderr!]) stream.setEncoding('utf8').on('data', (piece: string) => (this.text += piece))
    this.child.once('exit', () => (this.isOver = true))
    this.child.stdin!.on('error', () => {})
  }
  press(key: string): void { this.child.stdin!.write(key) }
  async says(what: RegExp, seconds: number, from = 0): Promise<RegExpExecArray | null> {
    for (const end = Date.now() + seconds * 1000; Date.now() < end && !this.isOver; await wait(50)) {
      const found = what.exec(this.text.slice(from))
      if (found) return found
    }
    return what.exec(this.text.slice(from))
  }
  async end(): Promise<boolean> {
    this.press('q')
    for (let i = 0; i < 100 && !this.isOver; i++) await wait(50)
    const isGood = this.isOver
    this.child.kill()
    return isGood
  }
}

/** What stands on the screen, with the windows of the system. */
export function desktop(file: string): void {
  try {
    if (isMac) run('screencapture', ['-x', file])
    else if (isWindows) shell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $at = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $it = New-Object System.Drawing.Bitmap $at.Width, $at.Height; [System.Drawing.Graphics]::FromImage($it).CopyFromScreen(0, 0, 0, 0, $it.Size); $it.Save(${quoted(file)})`)
  } catch (error) {
    console.log(`no picture of the screen: ${String(error).split('\n')[0]}`)
  }
}

/** What the windows on the screen are called, the system's questions among them. */
export function windows(): string[] {
  try {
    const said = isWindows ? shell('Get-Process | Where-Object MainWindowTitle | ForEach-Object { $_.ProcessName + ": " + $_.MainWindowTitle }')
      : isMac ? run('osascript', ['-e', `set found to ""
tell application "System Events"
  repeat with program in (every process)
    repeat with one in windows of program
      set found to found & name of program & ": " & name of one & linefeed
    end repeat
  end repeat
end tell
return found`]) : ''
    return said.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  } catch (error) {
    return [`cannot be asked: ${String(error).split('\n')[1] ?? error}`]
  }
}
/** Which browsers hold a connection to a program on this machine, as the page does to the server of the game's files. */
export function browsersHere(): string[] {
  try {
    const said = isWindows ? shell("Get-NetTCPConnection -State Established -RemoteAddress 127.0.0.1 -ErrorAction SilentlyContinue | ForEach-Object { (Get-Process -Id $_.OwningProcess).ProcessName }")
      : run('/bin/sh', ['-c', "lsof -nP -iTCP@127.0.0.1 -sTCP:ESTABLISHED -Fc | sed -n 's/^c//p'"])
    return [...new Set(said.split(/\r?\n/))].filter(name => /edge|chrome|firefox|safari|webkit/i.test(name))
  } catch {
    return []
  }
}
/** A double click on the start file, with all the questions that the system has for a file from the internet. They hold up whoever asked for it, so nobody waits for that. */
export function doubleClick(folder: string): void {
  if (isWindows) spawn('powershell.exe', ['-NoProfile', '-Command', `Start-Process -FilePath ${quoted(join(folder, 'host.cmd'))}`], { stdio: 'ignore' })
  else if (isMac) spawn('open', [join(folder, 'host.command')], { stdio: 'ignore' })
}
/** "Run" in Windows' question about a file from the internet. */
export function sayRun(): void {
  if (isWindows) shell("Add-Type -AssemblyName Microsoft.VisualBasic, System.Windows.Forms; [Microsoft.VisualBasic.Interaction]::AppActivate('Open File - Security Warning'); Start-Sleep 1; [System.Windows.Forms.SendKeys]::SendWait('%r')")
}
/** What Windows tells programs that read a screen aloud: the windows of the system and of browsers, which no page and no WebDriver sees. */
const SCREEN = "Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes; $ui = [System.Windows.Automation.AutomationElement]; $down = [System.Windows.Automation.TreeScope]::Descendants; function one($kind, $value) { New-Object System.Windows.Automation.PropertyCondition($kind, $value) }; "
/** What does not answer soon is asked again. */
const look = (text: string): string => {
  try {
    return shell(SCREEN + text, 25_000)
  } catch {
    return ''
  }
}
const ofKind = (kind: 'Button' | 'Edit'): string => `(one $ui::ControlTypeProperty ([System.Windows.Automation.ControlType]::${kind}))`
/** Names of the buttons that can be pressed, without those of Windows' own bar. */
export function buttons(): string[] {
  const all = [...new Set(look(`$ui::RootElement.FindAll($down, ${ofKind('Button')}) | ForEach-Object { $_.Current.Name }`).split(/\r?\n/).filter(Boolean))]
  return all.slice(all.indexOf('Show Desktop') + 1)
}
/** Says whether there was one with that name. */
export function pressButton(name: string): boolean {
  return look(`$it = $ui::RootElement.FindFirst($down, (New-Object System.Windows.Automation.AndCondition((one $ui::NameProperty ${quoted(name)}), ${ofKind('Button')}))); if ($it) { $it.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); 'yes' }`).includes('yes')
}
/** Writes the folder into Windows' own window for choosing one and presses its button. That window speaks by messages, as in 1995. Gives its title, or '' when it is not there. */
export function chooseFolder(path: string): string {
  return look(`Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public static class Chooser {
  delegate bool Each(IntPtr window, IntPtr more);
  [DllImport("user32")] static extern bool EnumWindows(Each each, IntPtr more);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32")] static extern IntPtr GetDlgItem(IntPtr window, int id);
  [DllImport("user32")] static extern bool PostMessage(IntPtr window, int message, IntPtr a, IntPtr b);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr window, int message, IntPtr a, string b);
  public static string Choose(string path) {
    string title = "";
    EnumWindows((window, more) => {
      IntPtr field = GetDlgItem(window, 1152), button = GetDlgItem(window, 1);
      if (!IsWindowVisible(window) || field == IntPtr.Zero || button == IntPtr.Zero) return true;
      StringBuilder text = new StringBuilder(200);
      GetWindowText(window, text, 200);
      title = text + ".";
      SendMessage(field, 0x000C, IntPtr.Zero, path); // WM_SETTEXT
      Thread.Sleep(500);
      PostMessage(button, 0x00F5, IntPtr.Zero, IntPtr.Zero); // BM_CLICK
      return false;
    }, IntPtr.Zero);
    return title;
  }
}
"@
[Chooser]::Choose(${quoted(path)})`).trim()
}

/** Ends whoever listens there. */
export function endAt(port: number): void {
  try {
    if (isWindows) shell(`Get-NetTCPConnection -LocalPort ${port} -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`)
    else run('/bin/sh', ['-c', `kill $(lsof -ti tcp:${port} -sTCP:LISTEN)`])
  } catch {} // Nobody does.
}

/** Where a shop or a disc puts the two games. Archives with the names that the page asks for, and nothing of the game in them. */
export interface Place { name: string; zeroHour: string; generals: string; before?(): void; /** What was written beside the two folders. */ after?(): void }

const put = (file: string, text: string | Uint8Array = ''): void => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}
/** One that is whole, or the program would look on for a better copy. There is nothing of the game in it. */
const ARCHIVE = writeBig([{ name: 'Art\\Textures\\none.dds', content: 'none' }])
export function install(place: Place): void {
  for (const game of ['generals', 'zeroHour'] as const) for (const name of missingArchives(game, [])) put(join(place[game], name), ARCHIVE)
  put(join(place.zeroHour, 'Data/Scripts/SkirmishScripts.scb'))
  place.before?.()
}
export function remove(place: Place): void {
  for (const folder of [place.zeroHour, place.generals]) rmSync(folder, { recursive: true, force: true })
  place.after?.()
}

const key = (path: string, name: string, value: string): Pick<Place, 'before' | 'after'> => ({
  before: () => void run('reg', ['add', path, '/v', name, '/t', 'REG_SZ', '/d', value, '/f', '/reg:32']),
  after: () => void run('reg', ['delete', path, '/f', '/reg:32']),
})
const STEAM = { generals: 'steamapps/common/Command and Conquer Generals', zeroHour: 'steamapps/common/Command & Conquer Generals - Zero Hour' }

export function places(): Place[] {
  const home = homedir(), within = (folder: string, generals: string, zeroHour: string): Pick<Place, 'generals' | 'zeroHour'> => ({ generals: join(folder, generals), zeroHour: join(folder, zeroHour) })
  if (isWindows) {
    // GitHub's Arm machines have no D.
    const other = existsSync('D:\\') ? 'D:\\' : 'C:\\', x86 = 'C:\\Program Files (x86)', library = join(other, 'SteamLibrary'), list = join(x86, 'Steam/steamapps/libraryfolders.vdf')
    const steam = key('HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath', join(x86, 'Steam'))
    return [
      { name: 'Steam, in a library on another disk', ...within(library, STEAM.generals, STEAM.zeroHour),
        before() { steam.before!(); put(list, `"libraryfolders"\n{\n\t"1"\n\t{\n\t\t"path"\t\t"${library.replaceAll('\\', '\\\\')}"\n\t}\n}\n`) }, after() { steam.after!(); rmSync(list) } },
      { name: 'the EA app', ...within('C:\\Program Files\\EA Games\\Command and Conquer Generals Zero Hour', 'Command and Conquer Generals', 'Command and Conquer Generals Zero Hour'),
        ...key('HKLM\\SOFTWARE\\EA Games\\Command and Conquer Generals Zero Hour', 'Install Dir', 'C:\\Program Files\\EA Games\\Command and Conquer Generals Zero Hour\\') },
      { name: 'The First Decade', ...within(join(x86, 'EA Games/Command & Conquer The First Decade'), 'Command & Conquer(tm) Generals', 'Command & Conquer(tm) Generals Zero Hour'),
        ...key('HKLM\\SOFTWARE\\Electronic Arts\\EA Games\\Command and Conquer The First Decade', 'Path', join(x86, 'EA Games/Command & Conquer The First Decade\\')) },
      { name: 'an old disc', ...within(join(x86, 'EA Games'), 'Command & Conquer Generals', 'Command & Conquer Generals Zero Hour'),
        ...key('HKLM\\SOFTWARE\\Electronic Arts\\EA Games\\Command and Conquer Generals Zero Hour', 'InstallPath', join(x86, 'EA Games/Command & Conquer Generals Zero Hour\\')) },
      { name: 'a copied folder that nothing knows of, in OneDrive', ...within(join(home, 'OneDrive/Spiele/Alte Spiele'), 'Generals', 'Zero Hour') },
    ]
  }
  if (isMac) return [
    { name: "Steam's console", ...within(join(home, 'Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/steamapps/content'), 'app_2229870/depot_2229871', 'app_2732960/depot_2732961') },
    { name: 'CrossOver', ...within(join(home, 'Library/Application Support/CrossOver/Bottles/C&C/drive_c/Program Files (x86)/EA Games'), 'Command & Conquer Generals', 'Command & Conquer Generals Zero Hour') },
    { name: 'a copied folder in Downloads', ...within(join(home, 'Downloads/Alte Spiele'), 'Generals', 'Zero Hour') },
    { name: 'a copied folder in iCloud', ...within(join(home, 'Library/Mobile Documents/com~apple~CloudDocs/Spiele'), 'Generals', 'Zero Hour') },
  ]
  return [
    { name: 'Steam', ...within(join(home, '.local/share/Steam'), STEAM.generals, STEAM.zeroHour) },
    { name: 'a copied folder', ...within(join(home, 'Alte Spiele'), 'Generals', 'Zero Hour') },
  ]
}
