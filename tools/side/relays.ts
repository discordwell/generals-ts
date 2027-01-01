// The two relays of an evening, on machines that are given to it: what tools/relay.ts needs is put there, and is gone afterwards. docs/evening.md

import { execFile, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { on, send } from './there.ts'

const root = resolve(import.meta.dirname, '../..')
/** In the home folder of the machine. `page` in it is the repository. */
export const PLACE = 'evening-relay'
/** The program makes the page on the machine itself, and tries it. */
const MADE_IN = 900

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
const ours = (place: string): string => `ours() { for at in /proc/[0-9]*/cwd; do case "$(readlink $at)/" in "$HOME/${place}/"*) pid=\${at#/proc/}; echo "\${pid%/cwd}";; esac; done; }
`
/** What starts it, and again whenever it has ended */
/** What nobody else may read, as files beside the page: the key that relays or machines know each other by, and the word with which a host gets a machine for his room. */
export interface Secrets { key?: string; pass?: string }
const loop = (secrets: Secrets, words: readonly string[], environment: readonly string[]): string => `cat > run.sh <<'END'
#!/bin/bash
cd "$(dirname "$0")/page"
${environment.map(word => `export ${word}\n`).join('')}while :; do
  node tools/relay.ts ${[...words, ...Object.keys(secrets).map(name => `--${name}=../${name}`)].join(' ')}
  echo "it has ended ($?), and starts again"
  sleep 1
done
END
`
/** A relay that runs there all year as a service (tools/relay.ts install) has the same port. It goes on when the evening is over. Nobody is thrown out of a room there. */
const SERVICE = 'generals-relay', BEFORE = '.evening-before'
/** Ends what of ours runs there and puts the repository and the secrets there. `words`: those behind `node tools/relay.ts`. `rooms`: a folder with those of another relay (copies.ts), which stand there then. */
export async function put(name: string, repository: string, secrets: Secrets, words: readonly string[], environment: readonly string[] = [], rooms = ''): Promise<void> {
  await on(name, `export XDG_RUNTIME_DIR=/run/user/$(id -u)
systemctl --user is-active -q ${SERVICE} 2> /dev/null || exit 0
port=$(systemctl --user show ${SERVICE} -p ExecStart --value | grep -o 'relay.ts [0-9]*' | grep -o '[0-9]*$')
people=$(curl -s -m 5 "http://127.0.0.1:$port/health" | grep -o '"players":[0-9]*' | grep -o '[0-9]*$')
[ "\${people:-0}" -gt 0 ] && { echo "the relay that runs there as a service has $people players" >&2; exit 1; }
systemctl --user stop ${SERVICE} && touch ${BEFORE}`)
  await on(name, `${ours(PLACE)}cd "$HOME"; kill -9 $(ours) 2> /dev/null; rm -rf "$HOME/${PLACE}"; mkdir -p ${PLACE}/page; chmod 700 ${PLACE}`)
  await send(repository, name, `${PLACE}/page`)
  if (rooms) await send(rooms, name, `${PLACE}/page/build/relay/given`)
  await on(name, `set -e
cd ${PLACE}
umask 077
git -C page reset -q --hard
${Object.entries(secrets).map(([name, secret]) => `cat > ${name} <<'END'
${secret}
END
`).join('')}${loop(secrets, words, environment)}chmod 700 run.sh`)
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
export async function change(name: string, secrets: Secrets, words: readonly string[], environment: readonly string[] = []): Promise<void> {
  await on(name, `set -e
cd ${PLACE}
umask 077
rm -f run.sh # The one that runs is being read.
${loop(secrets, words, environment)}chmod 700 run.sh`)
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
