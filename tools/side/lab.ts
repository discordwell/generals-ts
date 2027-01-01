// Six small machines out of one, to try our side of an evening (docs/evening.md) and to break it: two relays, two that play, one with two browsers, and ours, each with a disk, an address and programs of its own, and with a door for HTTPS
// before it as a proxy is. Lines can be cut and disks filled here without hurting anybody. Linux with Docker, and sudo for the disks.
//
//   node tools/side/lab.ts up FOLDER     makes them. FOLDER has Zero Hour, for the browsers
//   node tools/side/lab.ts side WORDS    node tools/evening-side.ts WORDS on ours. `up` gets the names and addresses by itself
//   node tools/side/lab.ts down          takes them away
//
// The machines have no system of their own: they see that of this one, and cannot write into it.

import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

export const FOUR = ['r1', 'r2', 'm1', 'm2'] as const
const ALL = [...FOUR, 'pages', 'side'] as const
export type Name = (typeof ALL)[number]
const root = resolve(import.meta.dirname, '../..')
export const LAB = join(root, 'build/evening-lab')
const NET = 'evening-lab', IMAGE = 'evening-lab:empty'
/** Megabytes of each disk. */
const DISK = 7000
const PORTS = { r1: 8080, r2: 8080, m1: 8100, m2: 8100 }

export const run = (program: string, ...words: string[]): string => execFileSync(program, words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
export const docker = (...words: string[]): string => run('docker', ...words)
const box = (name: Name): string => `evening-lab-${name}`
/** A program on one of them, and what it prints. */
export const inside = (name: Name, ...words: string[]): string => docker('exec', box(name), ...words)

/** What stands before the port, as a web server or a tunnel does. */
export const openDoor = (name: (typeof FOUR)[number]): void => void docker('exec', '-d', '-w', '/', box(name), 'node', '/repository/tools/evening/door.ts', JSON.stringify({ to: PORTS[name], guests: 443, part: 1, certificate: { key: '/lab/key.pem', cert: '/lab/cert.pem' } }))
export const shutDoor = (name: (typeof FOUR)[number]): void => void spawnSync('docker', ['exec', box(name), 'pkill', '-9', '-f', 'evening/door.ts'])
export const cut = (name: Name): void => void docker('network', 'disconnect', NET, box(name))
export const join_ = (name: Name): void => void docker('network', 'connect', '--alias', `${name}.evening.test`, '--alias', name, NET, box(name))
/** The whole machine, as when its power goes, and when it is on again. */
export const powerOff = (name: Name): void => void docker('kill', box(name))
export const powerOn = (name: (typeof FOUR)[number]): void => {
  docker('start', box(name))
  openDoor(name)
}

function down(): void {
  for (const name of ALL) {
    spawnSync('docker', ['rm', '-f', box(name)], { stdio: 'ignore' })
    spawnSync('sudo', ['-n', 'umount', join(LAB, 'disks', name)], { stdio: 'ignore' })
  }
  spawnSync('docker', ['network', 'rm', NET], { stdio: 'ignore' })
  spawnSync('docker', ['rmi', IMAGE], { stdio: 'ignore' })
  rmSync(LAB, { recursive: true, force: true })
}

function up(folder: string): void {
  down()
  const keys = join(LAB, 'lab')
  mkdirSync(keys, { recursive: true })
  const empty = mkdtempSync(join(tmpdir(), 'lab-')), node = dirname(dirname(process.execPath)), home = homedir()
  for (const name of ['bin', 'lib', 'lib64']) symlinkSync(`usr/${name}`, join(empty, name))
  // Docker puts a program of its own into sbin.
  for (const name of ['sbin', 'usr', 'etc', 'proc', 'sys', 'dev', 'tmp', 'run', 'var/tmp', 'node', 'lab', 'repository', 'game', 'browsers', home.slice(1)]) mkdirSync(join(empty, name), { recursive: true })
  for (const name of ['tmp', 'var/tmp']) chmodSync(join(empty, name), 0o1777)
  execFileSync('bash', ['-c', `tar -C ${empty} -c . | docker import - ${IMAGE}`], { stdio: 'ignore' })
  rmSync(empty, { recursive: true })

  run('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(keys, 'key.pem'), '-out', join(keys, 'cert.pem'), '-days', '3', '-subj', '/CN=evening.test', '-addext', `subjectAltName=${FOUR.map(name => `DNS:${name}.evening.test`).join(',')}`)
  run('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', join(keys, 'id'))
  run('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', join(keys, 'host'))
  writeFileSync(join(keys, 'sshd'), ['HostKey /lab/host', 'AuthorizedKeysFile /lab/id.pub', 'StrictModes no', 'UsePAM no', 'PidFile none', 'Port 22', 'SetEnv PATH=/node/bin:/usr/local/bin:/usr/bin:/bin PLAYWRIGHT_BROWSERS_PATH=/browsers'].join('\n'))
  writeFileSync(join(keys, 'config'), ['Host *', 'IdentityFile /lab/id', 'StrictHostKeyChecking no', 'UserKnownHostsFile /dev/null', 'LogLevel ERROR'].join('\n'))
  docker('network', 'create', NET)
  const user = `${process.getuid!()}:${process.getgid!()}`
  // Where the repository borrows its objects from another one.
  const alternates = join(root, '.git/objects/info/alternates'), others = existsSync(alternates) ? readFileSync(alternates, 'utf8').split('\n').filter(Boolean) : []
  for (const name of ALL) {
    const disk = join(LAB, 'disks', name)
    mkdirSync(disk, { recursive: true })
    run('truncate', '-s', `${DISK}M`, `${disk}.img`)
    run('mkfs.ext4', '-q', '-m', '0', `${disk}.img`)
    run('sudo', '-n', 'mount', '-o', 'loop', `${disk}.img`, disk)
    run('sudo', '-n', 'chown', user, disk)
    const mounts = [['/usr', '/usr'], ['/etc', '/etc'], [node, '/node'], [keys, '/lab'], [root, '/repository', name === 'side' ? 'rw' : 'ro'], [resolve(folder), '/game'], [join(home, '.cache/ms-playwright'), '/browsers'], [disk, home, 'rw'], ...others.map(path => [path, path])]
    docker('run', '-d', '--init', '--name', box(name), '--hostname', name, '--network', NET, '--network-alias', `${name}.evening.test`, '--network-alias', name, '--user', user, '--shm-size', '1g', '--tmpfs', `/run/user/${process.getuid!()}:uid=${process.getuid!()}`, '-w', home,
      '-e', `HOME=${home}`, '-e', 'PATH=/node/bin:/usr/local/bin:/usr/bin:/bin', ...mounts.flatMap(([from, to, how = 'ro']) => ['-v', `${from}:${to}:${how}`]), IMAGE, '/usr/sbin/sshd', '-D', '-e', '-f', '/lab/sshd')
  }
  inside('side', 'bash', '-c', 'mkdir -m 700 ~/.ssh && cp /lab/config ~/.ssh/config')
  for (const name of FOUR) openDoor(name)
}

/** The words for `up` on ours. */
function words(): string[] {
  const hash = run('bash', '-c', `openssl x509 -in ${join(LAB, 'lab/cert.pem')} -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64`)
  return [...FOUR.map(name => `${name}=https://${name}.evening.test`), '--pages', 'pages:/game', '--environment', 'NODE_EXTRA_CA_CERTS=/lab/cert.pem', `--browser=--ignore-certificate-errors-spki-list=${hash}`, '--until', new Date(Date.now() + 24 * 3600_000).toISOString()]
}
/** evening-side.ts on ours. Gives how it has ended. */
export const side = (...given: string[]): number => spawnSync('docker', ['exec', '-w', '/repository', '-e', 'NODE_EXTRA_CA_CERTS=/lab/cert.pem', box('side'), 'node', 'tools/evening-side.ts', ...given, ...(given[0] === 'up' ? words() : [])], { stdio: 'inherit' }).status ?? 1
/** What the page beside the host shows, asked of this relay, as a browser does. */
export function pageAt(name: 'r1' | 'r2'): { colour: string; text: string } | null {
  const { secret } = JSON.parse(readFileSync(join(root, 'build/evening-side/evening.json'), 'utf8')) as { secret: string }
  const { stdout } = spawnSync('docker', ['exec', box('pages'), 'curl', '-sk', '-m', '2', `https://${name}.evening.test/side/${secret}/now`], { encoding: 'utf8' })
  try {
    return JSON.parse(stdout) as { colour: string; text: string }
  } catch {
    return null
  }
}

if (process.argv[1] === import.meta.filename) {
  const [command, ...rest] = process.argv.slice(2)
  if (command === 'up' && rest[0] && existsSync(rest[0])) up(rest[0])
  else if (command === 'side') process.exitCode = side(...rest)
  else if (command === 'down') down()
  else throw new Error('usage: node tools/side/lab.ts up FOLDER | side WORDS | down')
}
