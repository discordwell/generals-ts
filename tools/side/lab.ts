// Seven small machines out of one, to try our side of an evening (docs/evening.md) and to break it: two relays, two that play, one more on which nothing is yet, one with two browsers, and ours, each with a disk, an address and programs of its own, and with a door for HTTPS
// before it as a proxy is. Lines can be cut and disks filled here without hurting anybody. Linux with Docker, and sudo for the disks.
//
//   node tools/side/lab.ts up FOLDER [r1,side]   makes them, or only these, where others are on other machines: in the place of each of those something stands that leads to the files build/evening-lab/lab/far/NAME-443 and NAME-22, to which
//                                        ssh -R can lead its doors. Its own doors are at 127.0.0.1:47443 and 47022, and one more for each of r1, r2, m1, m2. FOLDER has Zero Hour, for the browsers
//   node tools/side/lab.ts side WORDS    node tools/evening-side.ts WORDS on ours. `up` gets the names and addresses by itself, with --calls those that play have none, and with --named people come by a name on a
//                                        server of its own
//   node tools/side/lab.ts bare          behind `up`: four more, as somebody has just rented them: Debian 13 and Ubuntu 24.04 with sshd and nothing else, two for root and two for a user with sudo, two of them with systemd. All ports are shut but for ssh
//                                        and, on the two relays, 80 and 443; to b4 only IPv6 leads. Their certificates come from a server as Let's Encrypt has it. `side up --bare` makes the evening on these, and programs play the short match
//   node tools/side/lab.ts down          takes them away
//
// The others have no system of their own: they see that of this one, and cannot write into it.

import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

export const FOUR = ['r1', 'r2', 'm1', 'm2'] as const
/** In the place of one that is gone: evening-side.ts replace. */
export const NEW = 'm3'
const DOORS = [...FOUR, NEW] as const
type Doors = (typeof DOORS)[number]
/** The server of the name by which people come. It only leads to the first relay. */
const BY_NAME = 'https://name.evening.test'
/** As somebody rents them, in the place of r1, r2, m1 and m2: their system, who signs in, whether it has systemd, which looks after whoever signs in and takes his folder in memory away when he goes, and what its firewall lets in. */
const BARE = {
  b1: { system: 'debian:13', user: 'root', isBooted: true, ports: [22, 80, 443] }, b2: { system: 'ubuntu:24.04', user: 'guest', isBooted: true, ports: [22, 80, 443] },
  b3: { system: 'ubuntu:24.04', user: 'root', isBooted: false, ports: [22] }, b4: { system: 'debian:13', user: 'guest', isBooted: false, ports: [22], six: 'fd00:e7e::b4' },
} as const satisfies { [name: string]: { system: string; user: string; isBooted: boolean; ports: readonly number[]; six?: string } }
/** Who gives certificates to them: https://github.com/letsencrypt/pebble */
const GIVER = 'evening-lab-giver', GIVES = 'ghcr.io/letsencrypt/pebble:latest'
const ALL = [...DOORS, 'name', 'pages', 'side'] as const
export type Name = (typeof ALL)[number]
const root = resolve(import.meta.dirname, '../..')
export const LAB = join(root, 'build/evening-lab')
const NET = 'evening-lab', SIX = 'fd00:e7e::/64', IMAGE = 'evening-lab:empty'
/** Megabytes of each disk. */
const DISK = 7000
const PORTS = { r1: 8080, r2: 8080, m1: 8100, m2: 8100, m3: 8100 }

export const run = (program: string, ...words: string[]): string => execFileSync(program, words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const docker = (...words: string[]): string => run('docker', ...words)
const box = (name: Name): string => `evening-lab-${name}`
/** Where they stand on several machines: EVENING_LAB=r1=NAME,side=NAME, by the names of those for ssh. */
const machines = new Map((process.env.EVENING_LAB ?? '').split(',').filter(word => word.includes('=')).map(word => word.split('=') as [Name, string]))
const quote = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`
/** The command for a program on the machine on which this one stands. */
export const commandAt = (name: Name, ...words: string[]): [string, string[]] => {
  const machine = machines.get(name)
  return machine ? ['ssh', ['-o', 'ControlMaster=auto', '-o', 'ControlPath=/tmp/evening-lab-%C', '-o', 'ControlPersist=60', machine, words.map(quote).join(' ')]] : [words[0]!, words.slice(1)]
}
const runAt = (name: Name, ...words: string[]): string => {
  const [program, rest] = commandAt(name, ...words)
  return run(program, ...rest)
}
/** With EVENING_LAB=real it is no lab but the evening that `evening-side.ts up` has made ready from here, on machines of its own (breaks.ts). */
interface Real { relays: ({ name: string; url: string } | null)[]; machines: ({ name: string } | null)[]; pages: { name: string; folder: string }; ssh: string }
const real = process.env.EVENING_LAB === 'real' ? JSON.parse(readFileSync(join(root, 'build/evening-side/evening.json'), 'utf8')) as Real : null
/** Where the evening is, and where the pages find the game. */
export const addressNow = (): string => { const { name = '', relays } = JSON.parse(written('evening.json')) as { name?: string; relays: { url: string }[] }; return name || relays[0]!.url }
export const game = real ? real.pages.folder : '/game'
const realName = (name: Name): string => name === 'pages' ? real!.pages.name : [...real!.relays, ...real!.machines][FOUR.indexOf(name as 'r1')]!.name
/** The command for a program on one of them. */
export const commandOf = (name: Name, ...words: string[]): [string, string[]] => !real ? commandAt(name, 'docker', 'exec', '-e', 'PLAYWRIGHT_BROWSERS_PATH=/browsers', '-e', 'NODE_EXTRA_CA_CERTS=/lab/cert.pem', box(name), ...words)
  : name === 'side' ? [words[0]!, words.slice(1)] : ['ssh', [...real.ssh ? ['-F', real.ssh] : [], '-o', 'BatchMode=yes', realName(name), words.map(quote).join(' ')]]
/** What it prints. */
export function inside(name: Name, ...words: string[]): string {
  const [program, rest] = commandOf(name, ...words)
  return run(program, ...rest)
}
/** The same, and it may fail. */
export function tryInside(name: Name, ...words: string[]): string {
  const [program, rest] = commandOf(name, ...words)
  return spawnSync(program, rest, { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout ?? ''
}

/** What stands before the port, as a web server or a tunnel does. */
export const openDoor = (name: Doors, port = PORTS[name]): void => void runAt(name, 'docker', 'exec', '-d', '-w', '/', box(name), 'node', '/repository/tools/side/proxy.ts', String(port), '/lab/key.pem', '/lab/cert.pem')
export const openName = (to = 'r1'): void => void runAt('name', 'docker', 'exec', '-d', '-w', '/', '-e', 'NODE_EXTRA_CA_CERTS=/lab/trust.pem', box('name'), 'node', '/repository/tools/side/proxy.ts', `https://${to}.evening.test`, '/lab/key.pem', '/lab/cert.pem')
export const shutDoor = (name: Doors | 'name'): void => void tryInside(name, 'pkill', '-9', '-f', 'side/proxy.ts')
/** Nothing leaves it any more, and nobody is told. */
const line = (name: Name, ...words: string[]): void => void runAt(name, 'sudo', '-n', 'nsenter', '-t', runAt(name, 'docker', 'inspect', '-f', '{{.State.Pid}}', box(name)), '-n', 'tc', 'qdisc', ...words)
export const cut = (name: Name): void => line(name, 'replace', 'dev', 'eth0', 'root', 'netem', 'loss', '100%')
export const join_ = (name: Name): void => line(name, 'del', 'dev', 'eth0', 'root')
/** The whole machine, as when its power goes, and when it is on again. */
export const powerOff = (name: Name): void => void runAt(name, 'docker', 'kill', box(name))
export const powerOn = (name: Doors): void => {
  runAt(name, 'docker', 'start', box(name))
  openDoor(name)
}

/** The address of this one, which is gone, leads to the new machine. */
export function leadToNew(old: (typeof FOUR)[number]): void {
  runAt(NEW, 'docker', 'network', 'disconnect', NET, box(NEW))
  runAt(NEW, 'docker', 'network', 'connect', ...[`${old}.evening.test`, `${NEW}.evening.test`, NEW].flatMap(alias => ['--alias', alias]), NET, box(NEW))
  shutDoor(NEW)
  openDoor(NEW, PORTS[old])
}

const imageOf = (name: string): string => `evening-lab:${name}`
/** Nothing of this machine is in them but the keys. */
function bare(): void {
  const keys = join(LAB, 'lab')
  writeFileSync(join(keys, 'giver.json'), JSON.stringify({ pebble: { listenAddress: '0.0.0.0:14000', managementListenAddress: '0.0.0.0:15000', certificate: '/lab/cert.pem', privateKey: '/lab/key.pem', httpPort: 80, tlsPort: 443, ocspResponderURL: '', externalAccountBindingRequired: false } }))
  docker('run', '-d', '--name', GIVER, '--network', NET, '--network-alias', 'giver.evening.test', '-v', `${keys}:/lab:ro`, '-e', 'PEBBLE_VA_NOSLEEP=1', GIVES, '-config', '/lab/giver.json')
  for (const [name, { system, user, isBooted, ports, ...more }] of Object.entries(BARE)) {
    const image = imageOf(name), home = user === 'root' ? '/root' : `/home/${user}`, six = 'six' in more ? more.six : ''
    execFileSync('docker', ['build', '-q', '-t', image, '-'], { stdio: ['pipe', 'ignore', 'inherit'], input: `FROM ${system}
RUN apt-get update && apt-get install -y --no-install-recommends openssh-server ${user === 'root' ? '' : 'sudo'} ${isBooted ? 'systemd systemd-sysv dbus libpam-systemd' : ''} && mkdir -p /run/sshd && rm -rf /var/lib/apt/lists/*
${user === 'root' ? '' : `RUN useradd -m -s /bin/bash -p '*' ${user} && echo '${user} ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/${user}`}
${isBooted ? 'RUN systemctl mask systemd-sysctl systemd-modules-load systemd-udevd' : ''}
` })
    docker('run', '-d', '--name', `evening-lab-${name}`, '--hostname', name, '--network', NET, '--network-alias', `${name}.evening.test`, '--network-alias', name, ...(six ? ['--ip6', six] : []), '-v', `${keys}:/lab:ro`,
      ...(isBooted ? ['--privileged', '--cgroupns', 'private', '--tmpfs', '/run', image, '/sbin/init'] : ['--init', image, '/usr/sbin/sshd', '-D', '-e']))
    docker('exec', `evening-lab-${name}`, 'bash', '-c', `mkdir -p ${home}/.ssh && cp /lab/id.pub ${home}/.ssh/authorized_keys && chown -R ${user} ${home}/.ssh && chmod -R go= ${home}/.ssh`)
    shut(name, ports, six !== '')
  }
  // Whoever trusts the lab trusts what that one gives too. It makes itself a new name each time.
  const root = (): string => tryInside('side', 'curl', '-sk', 'https://giver.evening.test:15000/roots/0')
  let given = root()
  for (let i = 0; !given.includes('BEGIN') && i < 30; i++, given = root()) spawnSync('sleep', ['1'])
  writeFileSync(join(keys, 'trust.pem'), readFileSync(join(keys, 'cert.pem'), 'utf8') + given)
  shutDoor('name')
  openName('b1')
}
/** As a firm's firewall: what nobody has asked for comes in at these ports alone. `isSix`: nothing of its network reaches it by IPv4, and it reaches nothing of that, as if both had only the other kind. */
function shut(name: string, ports: readonly number[], isSix: boolean): void {
  const process = docker('inspect', '-f', '{{.State.Pid}}', `evening-lab-${name}`), subnet = docker('network', 'inspect', '-f', '{{range .IPAM.Config}}{{.Subnet}} {{end}}', NET).split(' ').find(it => it.includes('.'))!
  for (const program of ['iptables', 'ip6tables']) {
    const rule = (...words: string[]): void => void run('sudo', '-n', 'nsenter', '-t', process, '-n', program, '-w', ...words)
    rule('-A', 'INPUT', '-i', 'lo', '-j', 'ACCEPT')
    rule('-A', 'INPUT', '-m', 'conntrack', '--ctstate', 'ESTABLISHED,RELATED', '-j', 'ACCEPT')
    if (program === 'ip6tables') rule('-A', 'INPUT', '-p', 'ipv6-icmp', '-j', 'ACCEPT')
    if (program === 'ip6tables' || !isSix) for (const port of ports) rule('-A', 'INPUT', '-p', 'tcp', '--dport', String(port), '-j', 'ACCEPT')
    else rule('-A', 'OUTPUT', '-d', subnet, '-j', 'REJECT')
    rule('-P', 'INPUT', 'DROP')
  }
}
function down(): void {
  for (const name of ALL) {
    spawnSync('docker', ['rm', '-f', box(name)], { stdio: 'ignore' })
    spawnSync('sudo', ['-n', 'umount', join(LAB, 'disks', name)], { stdio: 'ignore' })
  }
  for (const name of [...Object.keys(BARE).map(name => `evening-lab-${name}`), GIVER]) spawnSync('docker', ['rm', '-f', '-v', name], { stdio: 'ignore' })
  for (const name of Object.keys(BARE)) spawnSync('docker', ['rmi', imageOf(name)], { stdio: 'ignore' })
  spawnSync('docker', ['network', 'rm', NET], { stdio: 'ignore' })
  spawnSync('docker', ['rmi', IMAGE], { stdio: 'ignore' })
  rmSync(LAB, { recursive: true, force: true })
}

function up(folder: string, here: readonly string[] = ALL): void {
  down()
  const keys = join(LAB, 'lab')
  mkdirSync(join(keys, 'far'), { recursive: true })
  // Several machines need the same keys: whoever joins them has put them there before.
  const isGiven = existsSync(join(root, 'build/evening-keys'))
  if (isGiven) cpSync(join(root, 'build/evening-keys'), keys, { recursive: true })
  const empty = mkdtempSync(join(tmpdir(), 'lab-')), node = dirname(dirname(process.execPath)), home = homedir()
  for (const name of ['bin', 'lib', 'lib64']) symlinkSync(`usr/${name}`, join(empty, name))
  // Docker puts a program of its own into sbin.
  for (const name of ['sbin', 'usr', 'etc', 'proc', 'sys', 'dev', 'tmp', 'run', 'var/tmp', 'node', 'lab', 'repository', 'game', 'browsers', home.slice(1)]) mkdirSync(join(empty, name), { recursive: true })
  for (const name of ['tmp', 'var/tmp']) chmodSync(join(empty, name), 0o1777)
  execFileSync('bash', ['-c', `tar -C ${empty} -c . | docker import - ${IMAGE}`], { stdio: 'ignore' })
  rmSync(empty, { recursive: true })

  if (!isGiven) makeKeys(keys)
  docker('network', 'create', '--ipv6', '--subnet', SIX, NET)
  const user = `${process.getuid!()}:${process.getgid!()}`
  // Where the repository borrows its objects from another one.
  const alternates = join(root, '.git/objects/info/alternates'), others = existsSync(alternates) ? readFileSync(alternates, 'utf8').split('\n').filter(Boolean) : []
  for (const name of ALL) {
    const isFour = (DOORS as readonly string[]).includes(name), called = ['-d', '--init', '--name', box(name), '--hostname', name, '--network', NET, '--network-alias', `${name}.evening.test`, '--network-alias', name, '--user', user]
    if (!here.includes(name)) {
      if (isFour) docker('run', ...called, '-v', '/usr:/usr:ro', '-v', `${node}:/node:ro`, '-v', `${keys}:/lab`, IMAGE, '/node/bin/node', '-e', `const net = require('node:net')
for (const port of [443, 22]) net.createServer(from => {
  const on = net.connect('/lab/far/${name}-' + port)
  for (const [a, b] of [[from, on], [on, from]]) a.on('error', () => b.destroy()).on('close', () => b.destroy())
  from.pipe(on).pipe(from)
}).listen(port)`)
      continue
    }
    const disk = join(LAB, 'disks', name), number = (DOORS as readonly string[]).indexOf(name)
    mkdirSync(disk, { recursive: true })
    run('truncate', '-s', `${DISK}M`, `${disk}.img`)
    run('mkfs.ext4', '-q', '-m', '0', `${disk}.img`)
    run('sudo', '-n', 'mount', '-o', 'loop', `${disk}.img`, disk)
    run('sudo', '-n', 'chown', user, disk)
    const mounts = [['/usr', '/usr'], ['/etc', '/etc'], [node, '/node'], [keys, '/lab'], [root, '/repository', name === 'side' ? 'rw' : 'ro'], [resolve(folder), '/game'], [join(home, '.cache/ms-playwright'), '/browsers'], [disk, home, 'rw'], ...others.map(path => [path, path])]
    docker('run', ...called, ...(here.length < ALL.length && isFour ? ['-p', `127.0.0.1:${47443 + number}:443`, '-p', `127.0.0.1:${47022 + number}:22`] : []), '--shm-size', '1g', '--tmpfs', `/run/user/${process.getuid!()}:uid=${process.getuid!()}`, '-w', home,
      '-e', `HOME=${home}`, '-e', 'PATH=/node/bin:/usr/local/bin:/usr/bin:/bin', ...mounts.flatMap(([from, to, how = 'ro']) => ['-v', `${from}:${to}:${how}`]), IMAGE, '/usr/sbin/sshd', '-D', '-e', '-f', '/lab/sshd')
    if (isFour) openDoor(name as Doors)
    if (name === 'name') openName()
  }
  if (here.includes('side')) inside('side', 'bash', '-c', 'mkdir -m 700 ~/.ssh && cp /lab/config ~/.ssh/config')
}
/** A certificate for the doors, and keys for ssh. */
export function makeKeys(keys: string): void {
  mkdirSync(keys, { recursive: true })
  run('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(keys, 'key.pem'), '-out', join(keys, 'cert.pem'), '-days', '3', '-subj', '/CN=evening.test', '-addext', `subjectAltName=${[...DOORS, 'name', 'giver'].map(name => `DNS:${name}.evening.test`).join(',')}`)
  cpSync(join(keys, 'cert.pem'), join(keys, 'trust.pem'))
  run('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', join(keys, 'id'))
  run('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', join(keys, 'host'))
  writeFileSync(join(keys, 'sshd'), ['HostKey /lab/host', 'AuthorizedKeysFile /lab/id.pub', 'StrictModes no', 'UsePAM no', 'PidFile none', 'Port 22', 'SetEnv PATH=/node/bin:/usr/local/bin:/usr/bin:/bin PLAYWRIGHT_BROWSERS_PATH=/browsers'].join('\n'))
  writeFileSync(join(keys, 'config'), [...Object.entries(BARE).flatMap(([name, { user, ...more }]) => [`Host ${name}`, `User ${user}`, ...('six' in more ? [`HostName ${more.six}`] : [])]), 'Host *', 'IdentityFile /lab/id', 'StrictHostKeyChecking no', 'UserKnownHostsFile /dev/null', 'LogLevel ERROR'].join('\n'))
}

/** With these the browsers take our certificate. */
export const browserWords = (): string => real ? '' : `--browser=--ignore-certificate-errors-spki-list=${inside('side', 'bash', '-c', 'openssl x509 -in /lab/cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64')}`
/** The words for `up` on ours. */
function words(isCalling: boolean, isNamed: boolean, isBare: boolean): string[] {
  if (isBare) return ['b1=https://b1.evening.test', 'b2=https://b2.evening.test', 'b3', 'b4', '--https', '--certificates', 'https://giver.evening.test:14000/dir', '--environment', 'NODE_EXTRA_CA_CERTS=/lab/trust.pem', '--environment', 'SSL_CERT_FILE=/lab/trust.pem', ...isNamed ? ['--name', BY_NAME] : []]
  return [...FOUR.map(name => isCalling && name.startsWith('m') ? name : `${name}=https://${name}.evening.test`), '--pages', 'pages:/game', ...isNamed ? ['--name', BY_NAME] : [], '--environment', 'NODE_EXTRA_CA_CERTS=/lab/cert.pem', browserWords(), '--until', new Date(Date.now() + 24 * 3600_000).toISOString()]
}
/** Behind `side up`: the two that play have no address, and call the relays. */
const CALLS = '--calls'
/** And people come by a name whose server only leads to the first relay. */
const NAMED = '--named'
/** On the four that were just rented. */
const ON_BARE = '--bare'
/** evening-side.ts on ours. Gives how it has ended. */
export function side(...given: string[]): number {
  const [program, rest] = commandAt('side', 'docker', 'exec', '-w', '/repository', '-e', 'NODE_EXTRA_CA_CERTS=/lab/trust.pem', box('side'), 'node', 'tools/evening-side.ts', ...given.filter(word => ![CALLS, NAMED, ON_BARE].includes(word)), ...(given[0] === 'up' ? words(given.includes(CALLS), given.includes(NAMED), given.includes(ON_BARE)) : []))
  return spawnSync(program, rest, { stdio: 'inherit' }).status ?? 1
}
/** What that program writes down. */
export const written = (file: 'log' | 'now.json' | 'evening.json'): string => tryInside('side', 'cat', `${real ? root : '/repository'}/build/evening-side/${file}`)
/** Whether the page beside the host is there by this relay. */
export const hasPage = (name: 'r1' | 'r2'): boolean =>
  tryInside('pages', 'curl', '-sk', '-m', '2', `${real ? real.relays[name === 'r1' ? 0 : 1]?.url : `https://${name}.evening.test`}/side/${(JSON.parse(written('evening.json')) as { secret: string }).secret}/now`).startsWith('{')

if (process.argv[1] === import.meta.filename) {
  const [command, ...rest] = process.argv.slice(2)
  if (command === 'up' && rest[0] && existsSync(rest[0])) up(rest[0], rest[1]?.split(','))
  else if (command === 'keys' && rest[0]) makeKeys(resolve(rest[0]))
  else if (command === 'side') process.exitCode = side(...rest)
  else if (command === 'bare') bare()
  else if (command === 'down') down()
  else throw new Error('usage: node tools/side/lab.ts up FOLDER [NAMES] | bare | keys FOLDER | side WORDS | down')
}
