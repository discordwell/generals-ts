// What a machine of an evening needs beside Linux, bash and ssh: it is brought there, or a sentence says what is missing. So a machine of any firm will do, as it is when it has just been rented. docs/evening.md

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { on, send, TOOLS } from './there.ts'

/** Each program, and the package of Debian and Ubuntu that has it. */
const PROGRAMS = { git: 'git', curl: 'curl', pgrep: 'procps', ss: 'iproute2' }
/** It goes without these too, but not as quickly, or not where the certificates of others count. */
const BETTER = { zstd: 'zstd', 'update-ca-certificates': 'ca-certificates' }
const NODE = 24
/** A machine that has just begun may be installing something itself, and nobody else can meanwhile. */
const AGAIN = `again() { for try in 1 2 3 4 5 6 7 8 9 10 11 12; do bash -c "$1" && return; sleep 10; done; return 1; }`
/** For HTTPS before a relay (relays.ts). Both systems have the program in a package, of which nothing but the program is taken: as a service it would take the ports for a page of its own. Whoever is not root has to let it have the ports below 1024. */
const CADDY = `[ -x "$HOME/${TOOLS}/bin/caddy" ] && exit 0
PATH=$PATH:/usr/sbin:/sbin
taken=$(ss -Hltn 'sport = :443 or sport = :80')
[ -z "$taken" ] || { echo "another program listens at port 80 or 443 already. Lead its address to the relay yourself, and leave --https out" >&2; exit 1; }
if [ "$EUID" = 0 ]; then as=; else as='sudo -n'; fi
${AGAIN}
at=$(mktemp -d) && cd "$at" && trap 'rm -rf "$at"' EXIT
again "$as apt-get update -q" > /dev/null 2> said && apt-get download -q caddy > /dev/null 2> said && dpkg -x caddy_*.deb . || { echo "caddy cannot be fetched: $(grep . said | tail -1)" >&2; exit 1; }
if [ -n "$as" ]; then
  command -v setcap > /dev/null || again "$as env DEBIAN_FRONTEND=noninteractive apt-get install -q -y --no-install-recommends libcap2-bin" > /dev/null
  $as setcap cap_net_bind_service=+ep usr/bin/caddy || exit 1
fi
mkdir -p "$HOME/${TOOLS}/bin" && $as cp --preserve=xattr usr/bin/caddy "$HOME/${TOOLS}/bin/caddy"`
/** As the machine says its processor, and as Node calls it. */
const KINDS: { [machine: string]: string } = { x86_64: 'x64', aarch64: 'arm64' }
const SECONDS = 600

const wanted = (programs: object): string => Object.entries(programs).map(([program, its]) => `command -v ${program} > /dev/null || need+=" ${its}"`).join('\n')
/** What is missing is installed, where that is allowed. What it says last is its processor and its Node. */
const INSTALL = `PATH=$PATH:/usr/sbin:/sbin
need=
${wanted(PROGRAMS)}
must=$need
${wanted(BETTER)}
if [ -n "$need" ]; then
  as=no
  if [ "$EUID" = 0 ]; then as=; elif sudo -n true 2> /dev/null; then as='sudo -n'; fi
  isDone=
  if [ "$as" != no ] && command -v apt-get > /dev/null; then
    ${AGAIN}
    again "$as env DEBIAN_FRONTEND=noninteractive bash -c 'apt-get update -q && apt-get install -q -y --no-install-recommends$need'" > /dev/null 2>&1 && isDone=yes
  fi
  [ -n "$isDone" ] || [ -z "$must" ] || { echo "these are missing, and cannot be installed from here:$must" >&2; exit 1; }
fi
uname -m
node --version 2> /dev/null; true`

/** Node for such a processor, as its makers hand it out, in a folder here. */
async function nodeFor(machine: string, own: string): Promise<string> {
  const kind = KINDS[machine]
  if (!kind) throw new Error(`there is no Node for ${machine}`)
  const folder = join(own, 'node', kind), name = `node-${process.version}-linux-${kind}.tar.gz`, file = join(folder, name)
  if (existsSync(file)) return folder
  const from = async (what: string): Promise<Buffer> => {
    const answer = await fetch(`https://nodejs.org/dist/${process.version}/${what}`)
    if (!answer.ok) throw new Error(`nodejs.org says ${answer.status} for ${what}`)
    return Buffer.from(await answer.arrayBuffer())
  }
  const [packed, sums] = await Promise.all([from(name), from('SHASUMS256.txt')])
  if (!sums.toString().split('\n').includes(`${createHash('sha256').update(packed).digest('hex')}  ${name}`)) throw new Error(`what nodejs.org gave as ${name} is something else`)
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  writeFileSync(file, packed)
  return folder
}
/** Of the machine's own Node, 'v24.1.0' or nothing. */
export const isNewEnough = (version: string): boolean => Number(/^v(\d+)\./.exec(version)?.[1] ?? 0) >= NODE

/** `own`: a folder here for what is fetched once. Two machines at the same time fetch it once. */
const fetching = new Map<string, Promise<string>>()
export async function prepare(name: string, own: string): Promise<void> {
  const [machine = '', version = ''] = (await on(name, INSTALL, { seconds: SECONDS })).split('\n')
  if (isNewEnough(version)) return
  console.log(`${name}: has ${version ? `Node ${version}` : 'no Node'}, and gets ${process.version}`)
  const folder = await (fetching.get(machine) ?? fetching.set(machine, nodeFor(machine, own)).get(machine)!)
  await send(folder, name, TOOLS)
  await on(name, `cd ${TOOLS} && tar --no-same-owner --strip-components=1 -xzf node-*.tar.gz && rm -f node-*.tar.gz && node --version`, { seconds: 120 })
}
export const prepareHttps = (name: string): Promise<string> => on(name, CADDY, { seconds: SECONDS })
/** What was brought goes. What was installed is the system's now. */
export const takeAway = (name: string): Promise<string> => on(name, `rm -rf "$HOME/${TOOLS}"`)
