// The two relays of an evening, on machines that are given to it: what tools/relay.ts needs is put there, and is gone afterwards. docs/evening.md

import { execFile, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { bringHome, on, send } from './there.ts'

const root = resolve(import.meta.dirname, '../..')
/** In the home folder of the machine. `page` in it is the repository. */
export const PLACE = 'evening-relay'
/** The program makes the page on the machine itself, and tries it. */
const MADE_IN = 900
/** Milliseconds for a certificate */
const OPEN_IN = 120_000

const git = (folder: string, ...words: string[]): string => {
  const { status, stdout, stderr } = spawnSync('git', ['-C', folder, ...words], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`git ${words[0]}: ${stderr.trim()}`)
  return stdout.trim()
}
/** The same for what takes a while: whoever watches meanwhile has to hear the four. */
const fetched = async (folder: string, from: string, ref: string): Promise<void> => void await promisify(execFile)('git', ['-C', folder, 'fetch', '-q', '--depth', '1', from, ref])
const has = (ref: string): boolean => spawnSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', ref]).status === 0

export const commitHere = (): string => git(root, 'rev-parse', 'HEAD')

/** The repository without its past, with the builds of the engine beside it (tools/rust/built.ts). */
export async function withRepository<T>(work: (folder: string) => Promise<T>): Promise<T> {
  const folder = mkdtempSync(join(tmpdir(), 'evening-')), from = `file://${root}`
  try {
    git(folder, 'init', '-q')
    await fetched(folder, from, 'HEAD')
    git(folder, 'update-ref', '--no-deref', 'HEAD', 'FETCH_HEAD')
    for (const branch of ['engine-built', 'drawpage-built'].map(name => `refs/remotes/origin/${name}`)) if (has(branch)) await fetched(folder, from, `${branch}:${branch}`)
    // So the page knows that everybody can read its source there.
    if (git(root, 'branch', '--remotes', '--contains', 'HEAD') !== '') git(folder, 'update-ref', 'refs/remotes/origin/main', 'HEAD')
    git(folder, 'remote', 'add', 'origin', (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }).repository)
    return await work(folder)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** In the shell of the machine: the programs that run in this folder. */
const ours = (place: string): string => `ours() { for at in /proc/[0-9]*/cwd; do case "$(readlink $at)/" in "$HOME/${place}/"*) pid=\${at#/proc/}; echo "\${pid%/cwd}";; esac; done; pgrep -f "^caddy run --config $HOME/${place}/"; }
`
/** What nobody else may read, as files beside the page: the key that relays or machines know each other by, and the word with which a host gets a machine for his room. */
export interface Secrets { key?: string; pass?: string }
/** How a relay is started. `words`: those behind `node tools/relay.ts`. */
export interface Start {
  secrets: Secrets
  words: readonly string[]
  environment?: readonly string[]
  /** HTTPS of its own before the port, for this address, which leads to this machine. */
  https?: Https | undefined
}
/** `from`: who gives the certificate, or '': Let's Encrypt. They give only some each week for one name, so what it got the last time lies here in the folder `kept`. */
export interface Https { address: string; port: number; from: string; kept: string }
/** In PLACE. */
const DOOR = 'https', FAULTS = 'faults.log'
/** What goes wrong with a certificate is written down, and nothing of whoever comes. The server of a name that leads here (--name) may ask for that name, and says itself who comes: the relay knows by its address whom it may believe. */
const doorOf = ({ address, port, from }: Https): string => `{
  admin off
${from && `  acme_ca ${from}\n`}  servers {
    protocols h1 h2
  }
  log {
    output file {$XDG_DATA_HOME}/${FAULTS} {
      roll_size 5MiB
      roll_keep 1
    }
    level ERROR
    include tls http.acme_client
  }
}
${new URL(address).host}, :443 {
  reverse_proxy 127.0.0.1:${port} {
    header_up X-Forwarded-For "{http.request.header.X-Forwarded-For}, {remote_host}"
  }
}
`
/** What starts it, and again whenever it has ended. Linux tells nobody in which folder a program is that may have the ports below 1024, so that one says it in its words. */
const loop = ({ secrets, words, environment = [], https }: Start): string => `cat > run.sh <<'END'
#!/bin/bash
cd "$(dirname "$0")/page"
# What npm and others keep for another time goes with all the rest.
export HOME=\${PWD%/page}/home TMPDIR=\${PWD%/page}/home
mkdir -p "$HOME"
${environment.map(word => `export ${word}\n`).join('')}${https ? `while :; do XDG_DATA_HOME=\${PWD%/page}/${DOOR} caddy run --config "\${PWD%/page}/${DOOR}/Caddyfile" --adapter caddyfile; sleep 1; done > /dev/null 2>&1 &\n` : ''}while :; do
  node tools/relay.ts ${[...words, ...Object.keys(secrets).map(name => `--${name}=../${name}`)].join(' ')}
  echo "it has ended ($?), and starts again"
  sleep 1
done
END
`
/** A relay that runs there all year as a service (tools/relay.ts install) has the same port. It goes on when the evening is over. Nobody is thrown out of a room there. */
const SERVICE = 'generals-relay', BEFORE = '.evening-before'
/** Ends what of ours runs there and puts the repository and the secrets there. `rooms`: a folder with those of another relay (copies.ts), which stand there then. */
export async function put(name: string, repository: string, how: Start, rooms = ''): Promise<void> {
  const { secrets, https } = how
  await on(name, `export XDG_RUNTIME_DIR=/run/user/$(id -u)
systemctl --user is-active -q ${SERVICE} 2> /dev/null || exit 0
port=$(systemctl --user show ${SERVICE} -p ExecStart --value | grep -o 'relay.ts [0-9]*' | grep -o '[0-9]*$')
people=$(curl -s -m 5 "http://127.0.0.1:$port/health" | grep -o '"players":[0-9]*' | grep -o '[0-9]*$')
[ "\${people:-0}" -gt 0 ] && { echo "the relay that runs there as a service has $people players" >&2; exit 1; }
systemctl --user stop ${SERVICE} && touch ${BEFORE}`)
  await on(name, `${ours(PLACE)}cd "$HOME"; kill -9 $(ours) 2> /dev/null; rm -rf "$HOME/${PLACE}"; mkdir -p ${PLACE}/page; chmod 700 ${PLACE}`)
  await send(repository, name, `${PLACE}/page`)
  if (rooms) await send(rooms, name, `${PLACE}/page/build/relay/given`)
  if (https && existsSync(https.kept)) await send(https.kept, name, `${PLACE}/${DOOR}`)
  await on(name, `set -e
cd ${PLACE}
umask 077
git -C page reset -q --hard
${Object.entries(secrets).map(([name, secret]) => `cat > ${name} <<'END'
${secret}
END
`).join('')}${https ? `mkdir -p ${DOOR}
cat > ${DOOR}/Caddyfile <<'END'
${doorOf(https)}END
` : ''}${loop(how)}chmod 700 run.sh`)
}
/** Waits until somebody from outside gets to it by HTTPS, and keeps its certificate here. */
export async function isOpen(name: string, { address, kept }: Https): Promise<void> {
  for (const end = Date.now() + OPEN_IN; !await fetch(`${address}/health`, { signal: AbortSignal.timeout(4000) }).then(answer => answer.ok, () => false); await new Promise(done => setTimeout(done, 1000))) {
    if (Date.now() < end) continue
    const last = await on(name, `tail -1 ${PLACE}/${DOOR}/${FAULTS} 2> /dev/null; true`).catch(() => ''), said = last.startsWith('{') ? (JSON.parse(last) as { error?: string }).error : ''
    throw new Error(`${name}: ${address} does not open. That name has to lead to this machine, and ports 80 and 443 have to be open. ${said ? `The certificate: ${said.slice(0, 400)}` : ''}`)
  }
  mkdirSync(kept, { recursive: true, mode: 0o700 })
  await bringHome(name, `${PLACE}/${DOOR}`, kept)
}
/** Starts it, unless it runs. */
export const start = async (name: string): Promise<void> => void await on(name, `${ours(PLACE)}pgrep -f 'tools/relay.ts [0-9]' | grep -qxFf <(ours) && exit 0
kill -9 $(ours) 2> /dev/null
cd "$HOME/${PLACE}" # Not before: this shell would be one of ours.
setsid nohup ./run.sh >> log 2>&1 < /dev/null &
sleep 1
kill -0 $!`)
/** Ends the program, and the loop around it starts it again. For one that does not answer any more: its games lie on the disk. */
export const restart = async (name: string): Promise<void> => void await on(name, `${ours(PLACE)}kill -9 $(pgrep -f 'tools/relay.ts [0-9]' | grep -xFf <(ours))`)
/** Where the rooms lie, of this commit. */
export const roomsAt = (commit: string): string => `${PLACE}/page/build/relay/${commit}/build/rooms`
/** It runs with other words from now on. Its rooms lie on the disk, and stand again after some seconds. */
export async function change(name: string, how: Start): Promise<void> {
  await on(name, `set -e
cd ${PLACE}
umask 077
rm -f run.sh # The one that runs is being read.
${loop(how)}chmod 700 run.sh`)
  await on(name, `${ours(PLACE)}kill -9 $(ours) 2> /dev/null; true`)
  await start(name)
}
/** Waits until the page is made and the relay hands it out. */
export async function isReady(name: string): Promise<void> {
  await on(name, `cd ${PLACE}/page
for i in $(seq ${MADE_IN / 2}); do
  node tools/relay.ts look 2> /dev/null | grep -q '"commit":"[0-9a-f]' && exit 0
  [ $(grep -ac 'starts again' ../log) -gt 2 ] && { grep -a 'has failed\\|is not taken\\|^Error' ../log | tail -1 >&2; exit 1; }
  sleep 2
done
echo "the page is not ready after ${MADE_IN / 60} minutes" >&2
exit 1`, { seconds: MADE_IN + 30 })
}

/** What can grow without anybody needing it: older logs, all but the last lines of this one, and pages of other versions that nobody uses. Gives the megabytes that are free then. */
export const clean = async (name: string): Promise<number> => Number(await on(name, `cd "$HOME"
rm -f ${PLACE}/page/build/relay/log.old
for log in ${PLACE}/log match-machine/log; do [ -f $log ] && tail -c 200000 $log > /dev/shm/evening-log && cat /dev/shm/evening-log > $log; rm -f /dev/shm/evening-log; done
ls -1d match-machine/save-past/* 2> /dev/null | sort -V | head -n -1 | while read old; do rm -rf "$HOME/$old"; done
df -Pm . | awk 'NR == 2 { print $4 }'`))

/** Ends it and takes everything away. Gives what is still there. */
export const wipe = (name: string, place = PLACE): Promise<string> => on(name, `${ours(place)}cd "$HOME"
if [ -d ${place}/page/tools ]; then door=/run/user/$(id -u)/generals-relay-$(printf %s "$HOME/${place}/page" | sha256sum | cut -c1-16); fi
kill -9 $(ours) 2> /dev/null
sleep 0.5
rm -rf "$HOME/${place}" $door
[ -e ${BEFORE} ] && XDG_RUNTIME_DIR=/run/user/$(id -u) systemctl --user start ${SERVICE} && rm -f ${BEFORE}
[ -e "$HOME/${place}" ] && echo "the folder"
ours
true`, { seconds: 120 })
