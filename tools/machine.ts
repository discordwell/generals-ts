// A machine that plays the matches of rooms with Anti-maphack (docs/hosted.md): one command puts there what it needs, and one takes all of it away again.
//
//   node tools/machine.ts pack FOLDER                 builds the program and takes out of the game in FOLDER what the rules read, into build/machine. On a machine with cargo
//   node tools/machine.ts up A [B]                    puts it on these, by their names for ssh, and starts it there. B stands by for A
//   node tools/machine.ts look A [B]                  whether it runs, and what it has said last
//   node tools/machine.ts wipe A [B]                  ends it, takes everything away, and looks whether anything is left
//
//   --url A=https://...    where the others reach the port of a machine, for each of the two: such an address leads to its port 8100, with TLS. Without it A and B are names that both can reach.
//   --port 8100
//
// `up` says at the end with which words the relay has to be started. The key lies in build/machine-key, and on the machines.

import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const root = resolve(import.meta.dirname, '..'), packed = join(root, 'build/machine'), keyFile = join(root, 'build/machine-key')
/** In the home folder of the machine. Nothing of it lies anywhere else. */
const PLACE = 'match-machine'

const { values, positionals: [command, ...names] } = parseArgs({ allowPositionals: true, options: { url: { type: 'string', multiple: true, default: [] }, port: { type: 'string', default: '8100' } } })
const USAGE = 'usage: node tools/machine.ts pack FOLDER | up A [B] | look A [B] | wipe A [B]: see the head of tools/machine.ts'

function run(program: string, words: readonly string[], options: { input?: string; env?: NodeJS.ProcessEnv } = {}): string {
  const { status, stdout, error } = spawnSync(program, words, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: [options.input === undefined ? 'ignore' : 'pipe', 'pipe', 'inherit'], ...options })
  if (error) throw error
  if (status !== 0) throw new Error(`${program} ${words.join(' ').slice(0, 200)} has ended with ${status}`)
  return stdout
}
const on = (name: string, script: string): string => run('ssh', [name, 'bash -s'], { input: script })

function pack(folder: string): void {
  const generals = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: '1', ZEROHOUR: resolve(folder), GENERALS: existsSync(generals) ? resolve(generals) : '' }
  rmSync(packed, { recursive: true, force: true })
  mkdirSync(packed, { recursive: true })
  const program = run(join(root, 'rust/x'), ['run', 'host', 'where'], { env }).trim()
  cpSync(program, join(packed, 'host'))
  cpSync(join(root, 'tools/machine/tunnel.mjs'), join(packed, 'tunnel.mjs'))
  process.stdout.write(run(program, ['files', `to=${join(packed, 'game')}`, `maps=${join(root, 'maps')}`], { env }))
}

/** Where the others find this machine. */
const urlOf = (name: string): string | undefined => values.url.find(text => text.startsWith(`${name}=`))?.slice(name.length + 1)

function up(all: readonly string[]): void {
  if (!existsSync(join(packed, 'host'))) throw new Error('node tools/machine.ts pack FOLDER comes first')
  const key = randomBytes(32).toString('hex'), { port } = values
  writeFileSync(keyFile, key, { mode: 0o600 })
  for (const name of all) {
    const other = all.find(it => it !== name), url = other && urlOf(other)
    // The program speaks plain WebSocket. Through an address with TLS it reaches the other one by a small program beside it.
    const tunnel = url ? `node tunnel.mjs ${Number(port) + 1} ${JSON.stringify(url)} >> log 2>&1 &\n` : ''
    const words = [`port=${port}`, 'key=key', 'save=save', ...other ? [`other=${url ? `127.0.0.1:${Number(port) + 1}` : `${other}:${port}`}`] : []]
    console.log(`${name}: puts everything there`)
    on(name, end + `mkdir -p ${PLACE} && chmod 700 ${PLACE}`)
    const sent = spawnSync('bash', ['-c', 'set -o pipefail; tar -C "$1" -cz . | ssh "$2" "tar -C ' + PLACE + ' -xz"', 'send', packed, name], { stdio: 'inherit' })
    if (sent.status !== 0) throw new Error(`${name}: not everything has come there`)
    on(name, `set -e
cd ${PLACE}
umask 077
cat > key <<'END'
${key}
END
cat > run.sh <<'END'
#!/bin/bash
cd "$(dirname "$0")"
${tunnel}export ZEROHOUR=$PWD/game GENERALS=
exec ./host keep stand ${words.join(' ')}
END
chmod 700 run.sh
setsid nohup ./run.sh >> log 2>&1 < /dev/null &
sleep 2
kill -0 $!`)
  }
  look(all)
  console.log(`The relay: node tools/relay.ts PORT --machines=${all.map(name => (urlOf(name) ?? `ws://${name}:${port}`).replace(/^http/, 'ws')).join('+')} --key=${keyFile}`)
}

function look(all: readonly string[]): void {
  for (const name of all) console.log(`${name}: ${on(name, `cd ${PLACE} 2> /dev/null || { echo "nothing is there"; exit 0; }
pgrep -f "^./host stand" > /dev/null && echo runs || echo "DOES NOT RUN"
tail -5 log
du -sh . | cut -f1`).trim().replaceAll('\n', '\n  ')}`)
}

/** What runs there, whoever has started it */
const end = `for pid in $(pgrep -f "^(\\./host (keep|stand)|node tunnel.mjs) "); do [ "$(readlink /proc/$pid/cwd)" = "$HOME/${PLACE}" ] && kill -9 "$pid"; done
sleep 0.5
rm -rf "$HOME/${PLACE}"
`
function wipe(all: readonly string[]): void {
  let isClean = true
  for (const name of all) {
    const left = on(name, end + `[ -e "$HOME/${PLACE}" ] && echo "the folder"
pgrep -af "^\\./host (keep|stand)"
find "$HOME" /tmp /var/tmp /dev/shm -xdev \\( -iname "*.w3d" -o -iname "*.map" -o -iname "state-*" \\) -path "*${PLACE}*" 2> /dev/null | head
true`).trim()
    isClean &&= left === ''
    console.log(`${name}: ${left === '' ? 'nothing is left' : `STILL THERE: ${left}`}`)
  }
  if (isClean) rmSync(keyFile, { force: true })
  else process.exitCode = 1
}

if (command === 'pack' && names.length === 1) pack(names[0]!)
else if (command === 'up' && (names.length === 1 || names.length === 2)) up(names)
else if (command === 'look' && names.length > 0) look(names)
else if (command === 'wipe' && names.length > 0) wipe(names)
else throw new Error(USAGE)
