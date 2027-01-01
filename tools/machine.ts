// A machine that plays the matches of rooms with Anti-maphack (docs/hosted.md): one command puts there what it needs, and one takes all of it away again. With two relays beside them tools/evening-side.ts does all of this, and looks after the four.
//
//   node tools/machine.ts pack FOLDER                 builds the program and takes out of the game in FOLDER what the rules read, into build/machine. On a machine with cargo
//   node tools/machine.ts up A [B]                    puts it on these, by their names for ssh, and starts it there. B stands by for A
//   node tools/machine.ts look A [B]                  whether it runs, and what it has said last
//   node tools/machine.ts wipe A [B]                  ends it, takes everything away, and looks whether anything is left
//
//   --url A=https://...    where the others reach the port of a machine, for each of the two: such an address leads to its port 8100, with TLS. Without it A and B are names that both can reach.
//   --relay https://R      the machines call this relay and open nothing themselves, so they need no address, and their port is for programs on the machine itself. The relay is started with their checksums and has no key. For two relays that stand by for each other it is given twice
//   --other A=ADDRESS:PORT where A finds the other one, when neither its name nor its address with TLS leads there: a tunnel of one's own, such as `ssh -R`
//   --port 8100
//   --places N             so many matches at once on each, of up to eight players: a program for each, ten ports apart, in a group of the system of its own with a limit of processors and memory (machine/places.sh). One that falls takes no other with it, and stands again by itself
//   --processors P, --memory GB     that limit. Else twice its even share of the processors, two at least, and its share of nine tenths of the memory, four at most
//   --beside               on the last of them a second program, two ports higher, for matches of more than eight beside a large one (docs/multiplayer.md). It has only what the first one leaves over
//   --beside-url https://...   where the relay reaches that one, when not by the name of the machine
//
// `up` says at the end with which words the relay has to be started. The key lies in build/machine-key, and on the machines.

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { STEP } from './relay/machines.ts'
import { on, send } from './side/there.ts'

const root = resolve(import.meta.dirname, '..'), packed = join(root, 'build/machine'), keyFile = join(root, 'build/machine-key')
/** In the home folder of the machine. Nothing of it lies anywhere else. */
export const PLACE = 'match-machine'

/** One of them. `url`: where the others reach its port, with TLS. Without it they reach its name. `other`: where it finds the other one all the same. */
export interface Playing { name: string; url?: string; other?: string }

function run(program: string, words: readonly string[], env?: NodeJS.ProcessEnv): string {
  const { status, stdout, error } = spawnSync(program, words, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'], ...(env && { env }) })
  if (error) throw error
  if (status !== 0) throw new Error(`${program} ${words.join(' ').slice(0, 200)} has ended with ${status}`)
  return stdout
}
const commit = (): string => run('git', ['-C', root, 'rev-parse', 'HEAD']).trim()

export function pack(folder: string): void {
  const generals = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: '1', STATIC: '1', ZEROHOUR: resolve(folder), GENERALS: existsSync(generals) ? resolve(generals) : '' }
  rmSync(packed, { recursive: true, force: true })
  mkdirSync(packed, { recursive: true })
  const program = run(join(root, 'rust/x'), ['run', 'host', 'where'], env).trim()
  cpSync(program, join(packed, 'host'))
  for (const name of ['tunnel.mjs', 'calls.mjs', 'places.sh']) cpSync(join(root, 'tools/machine', name), join(packed, name))
  process.stdout.write(run(program, ['files', `to=${join(packed, 'game')}`, `maps=${join(root, 'maps')}`], env))
  writeFileSync(join(packed, 'commit'), commit())
}
/** Of which commit that is which lies here, or '': nothing does. */
export const packedCommit = (): string => existsSync(join(packed, 'commit')) ? readFileSync(join(packed, 'commit'), 'utf8') : ''

/** A machine that calls listens to itself alone. The second one comes to it over a tunnel that ends there. */
const ofCaller = (relays: readonly string[]): string[] => relays.length > 0 ? ['at=127.0.0.1'] : []
/** What a relay has to know of a machine that calls it: --machines=call:... */
export const wordOf = (secret: string): string => `call:${createHash('sha256').update(secret).digest('hex')}`
/** Where the relay finds them: ws://A:8100+ws://B:8100 */
export const addressesOf = (all: readonly Playing[], port: number): string => all.map(({ name, url }) => (url ?? `ws://${name}:${port}`).replace(/^http/, 'ws')).join('+')
/** At which address of its own a machine finds the other one. */
export const otherOf = (one: Playing, other: Playing, port: number): string => one.other ?? (other.url ? `127.0.0.1:${port + 1}` : `${other.name}:${port}`)

const tunnelTo = (port: number, url: string): string => `cat > tunnel.sh <<'END'
#!/bin/bash
while :; do node tunnel.mjs ${port + 1} ${JSON.stringify(url)}; sleep 1; done
END
`
/** In the shell of the machine: the programs of ours that run there, whoever has started them. The one for matches beside a large one has a folder of its own, so that nobody takes it for the first one. */
const OURS = `ours() { for pid in $(pgrep -f "$1"); do [ "$(readlink /proc/$pid/cwd)" = "$HOME/${PLACE}$2" ] && echo "$pid"; done; }
all='host (keep|stand) |tunnel[.]|calls[.]|run[.]sh'
`
/** What `pack` has made, into a folder there. It says when that Linux cannot run it. */
export async function sendPacked(name: string, place: string): Promise<void> {
  await send(packed, name, place)
  await on(name, `missing=$(ldd ${place}/host 2>&1 | grep -i 'not found\\|not a dynamic' | head -2); [ -z "$missing" ] || { echo "the program that plays does not run on this Linux, which is older than the one that built it, or has another processor: $missing" >&2; exit 1; }`)
}
/** Ends what of ours runs there, takes it away, and puts everything there anew. It does not start it. `calls`: the relays that it calls, when nobody calls it, and the secret that it has for them. `save`: a folder
 * with a match, as another machine had it on its disk (tools/side/copies.ts). It goes on with that. */
export async function put(one: Playing, other: Playing | undefined, key: string, port: number, environment: readonly string[] = [], calls: { relays: readonly string[]; secret: string } = { relays: [], secret: '' }, save = ''): Promise<void> {
  const { relays, secret } = calls
  if (packedCommit() === '') throw new Error('node tools/machine.ts pack FOLDER comes first')
  const words = [`port=${port}`, ...ofCaller(relays), 'key=key', 'save=save', ...other ? [`other=${otherOf(one, other, port)}`] : []], throughTunnel = other?.url && !one.other
  await on(one.name, `${end}mkdir -p ${PLACE} && chmod 700 ${PLACE}`)
  await sendPacked(one.name, PLACE)
  if (save) await send(save, one.name, `${PLACE}/save`)
  // The program speaks plain WebSocket. Through an address with TLS it reaches the other one by a small program beside it.
  await on(one.name, `set -e
cd ${PLACE}
umask 077
cat > key <<'END'
${key}
END
cat > secret <<'END'
${secret}
END
cat > calls.sh <<'END'
#!/bin/bash
while :; do node calls.mjs ${port} secret key ${relays.map(relay => JSON.stringify(relay)).join(' ')}; sleep 1; done
END
${tunnelTo(port, other?.url ?? '')}cat > run.sh <<'END'
#!/bin/bash
cd "$(dirname "$0")"
${environment.map(word => `export ${word}\n`).join('')}${throughTunnel ? './tunnel.sh >> log 2>&1 &\n' : ''}# What was packed lies there as loose files, as a mod would, and has none in it.
${relays.length > 0 ? './calls.sh >> log 2>&1 &\n' : ''}export ZEROHOUR=$PWD/game GENERALS= MODS=yes
exec ./host keep ${['stand', ...words].join(' ')}
END
chmod 700 run.sh tunnel.sh calls.sh`)
}
/** The other one of this machine is at another address from now on. Whoever plays here notices nothing. */
export const leadTo = async (name: string, port: number, url: string): Promise<void> => void await on(name, `${OURS}cd ${PLACE} || exit 1
umask 077
rm -f tunnel.sh # The one that runs is being read.
${tunnelTo(port, url)}chmod 700 tunnel.sh
kill -9 $(ours 'tunnel[.]') 2> /dev/null
setsid nohup ./tunnel.sh >> log 2>&1 < /dev/null &
sleep 1
kill -0 $!`)
/** What every place of a machine can have at most. 0: see places.sh. */
export interface Limits { places: number; processors: number; memory: number }
/** And where several matches are played at once, behind `put`. Says what each of them may have. */
export const startPlaces = (one: Playing, other: Playing | undefined, port: number, { places, processors, memory }: Limits, relays: readonly string[] = []): Promise<string> =>
  on(one.name, `chmod 700 ${PLACE}/places.sh && ${PLACE}/places.sh up ${[places, processors, Math.round(memory * 1024), port, STEP, other ? otherOf(one, other, port) : '-', ...relays].map(word => JSON.stringify(String(word))).join(' ')}`)
/** A match from elsewhere lies there from now on (tools/side/copies.ts), in the place of its own. Nothing may run there. */
export async function giveMatch(name: string, save: string): Promise<void> {
  await on(name, `${OURS}[ -z "$(ours 'host stand ')" ] && rm -rf "$HOME/${PLACE}/save"`)
  await send(save, name, `${PLACE}/save`)
}
/** Starts it, unless it runs: a match that lies there goes on. */
export const start = async (name: string): Promise<void> => void await on(name, `${OURS}cd ${PLACE}
[ -n "$(ours 'host stand ')" ] && exit 0
kill -9 $(ours "$all") 2> /dev/null
setsid nohup ./run.sh >> log 2>&1 < /dev/null &
sleep 2
kill -0 $!`)
/** And the one for matches beside a large one, unless it runs. Nobody stands by for it, and it waits whenever the first one has something to do. `relays`: it calls them as the first one does, with a secret of its own. Gives the checksum of that. */
export const startBeside = (name: string, port: number, relays: readonly string[] = [], { secret = randomBytes(32).toString('hex'), environment = [] as readonly string[] } = {}): Promise<string> => on(name, `${OURS}mkdir -p ${PLACE}/beside && cd ${PLACE}/beside
umask 077
${environment.map(word => `export ${word}\n`).join('')}[ -s secret ] || printf %s ${secret} > secret
${relays.length > 0 ? 'sha256sum < secret | cut -d" " -f1' : ''}
[ -n "$(ours 'host stand ' /beside)" ] && exit 0
export ZEROHOUR=$HOME/${PLACE}/game GENERALS= MODS=yes
${relays.length > 0 ? `setsid nohup bash -c 'while :; do node ../calls.mjs ${port} secret ../key ${relays.map(relay => JSON.stringify(relay)).join(' ')}; sleep 1; done' >> log 2>&1 < /dev/null &
` : ''}setsid nohup nice -n 19 ../host keep stand ${[`port=${port}`, ...ofCaller(relays)].join(' ')} key=../key save=save >> log 2>&1 < /dev/null &
sleep 2
kill -0 $!`)
/** Ends the program, and what starts it again does so at once. For one that does not answer any more. */
export const restart = async (name: string): Promise<void> => void await on(name, `${OURS}kill -9 $(ours 'host stand ')`)

/** How it stands, for a person. */
export const look = (name: string): Promise<string> => on(name, `${OURS}cd ${PLACE} 2> /dev/null || { echo "nothing is there"; exit 0; }
[ -d place-0 ] && { ./places.sh look; exit 0; }
[ -n "$(ours "$all")" ] && echo runs || echo "DOES NOT RUN"
tail -5 log
[ -d beside ] && { echo "For matches beside it:"; tail -1 beside/log; }
du -sh . | cut -f1`)

const end = `${OURS}[ -x ${PLACE}/places.sh ] && ${PLACE}/places.sh end
kill -9 $(ours "$all") $(ours "$all" /beside) $(for folder in ${PLACE}/place-*; do ours "$all" "/\${folder##*/}"; done) 2> /dev/null
sleep 0.5
rm -rf "$HOME/${PLACE}"
`
/** Ends it and takes everything away. Gives what is still there. */
export const wipe = (name: string): Promise<string> => on(name, `${end}[ -e "$HOME/${PLACE}" ] && echo "the folder"
ours "$all"
ours "$all" /beside
find "$HOME" /tmp /var/tmp /dev/shm -xdev \\( -iname "*.w3d" -o -iname "*.map" -o -iname "state-*" \\) -path "*${PLACE}*" 2> /dev/null | head
true`)

if (process.argv[1] === import.meta.filename) {
  const { values, positionals: [command, ...names] } = parseArgs({ allowPositionals: true, options: { url: { type: 'string', multiple: true, default: [] }, other: { type: 'string', multiple: true, default: [] }, relay: { type: 'string', multiple: true, default: [] }, port: { type: 'string', default: '8100' }, beside: { type: 'boolean', default: false }, 'beside-url': { type: 'string' }, places: { type: 'string', default: '1' }, processors: { type: 'string', default: '0' }, memory: { type: 'string', default: '0' } } })
  const wordFor = (name: string, words: readonly string[]): string | undefined => words.find(text => text.startsWith(`${name}=`))?.slice(name.length + 1)
  const all = names.map((name): Playing => {
    const url = wordFor(name, values.url), other = wordFor(name, values.other)
    return { name, ...(url && { url }), ...(other && { other }) }
  }), isSome = names.length === 1 || names.length === 2, port = Number(values.port)
  const limits: Limits = { places: Number(values.places), processors: Number(values.processors), memory: Number(values.memory) }, isShared = limits.places > 1
  const lookAtAll = async (): Promise<void> => { for (const name of names) console.log(`${name}: ${(await look(name)).replaceAll('\n', '\n  ')}`) }
  if (command === 'pack' && names.length === 1) pack(names[0]!)
  else if (command === 'up' && isSome) {
    if (!(limits.places >= 1 && limits.places <= 64 && limits.processors >= 0 && limits.memory >= 0)) throw new Error('--places takes 1 to 64, and --processors and --memory take numbers')
    if (isShared && all.some(({ url }) => url)) throw new Error('Behind one address with TLS there is one place. Where several matches are played on a machine it calls the relay itself: --relay')
    const key = randomBytes(32).toString('hex')
    writeFileSync(keyFile, key, { mode: 0o600 })
    const secrets: string[] = []
    for (const one of all) {
      console.log(`${one.name}: puts everything there`)
      const secret = randomBytes(32).toString('hex')
      secrets.push(secret)
      await put(one, all.find(other => other !== one), key, port, [], { relays: values.relay, secret })
      if (isShared) console.log(`${one.name}: ${await startPlaces(one, all.find(other => other !== one), port, limits, values.relay)}`)
      else await start(one.name)
    }
    const last = names.at(-1)!
    const ofBeside = values.beside ? await startBeside(last, port + 2, values.relay) : ''
    await lookAtAll()
    const beside = values.beside ? `,beside=${ofBeside ? `call:${ofBeside}` : addressesOf([{ name: last, ...(values['beside-url'] && { url: values['beside-url'] }) }], port + 2)}` : ''
    console.log(`The relay: node tools/relay.ts PORT --machines=${(values.relay.length > 0 ? secrets.map(wordOf) : all.map(one => addressesOf([one], port))).map(word => isShared ? `${word}*${limits.places}` : word).join('+')}${beside}${values.relay.length > 0 ? '' : ` --key=${keyFile}`}`)
  } else if (command === 'look' && isSome) await lookAtAll()
  else if (command === 'wipe' && isSome) {
    const left = await Promise.all(names.map(wipe))
    for (const [i, name] of names.entries()) console.log(`${name}: ${left[i] === '' ? 'nothing is left' : `STILL THERE: ${left[i]}`}`)
    if (left.every(text => text === '')) rmSync(keyFile, { force: true })
    else process.exitCode = 1
  } else throw new Error('usage: node tools/machine.ts pack FOLDER | up A [B] [--places N] | look A [B] | wipe A [B]: see the head of tools/machine.ts')
}
