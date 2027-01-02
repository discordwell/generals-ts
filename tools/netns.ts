// Bad lines on one Linux machine, made by the kernel itself: one place for the relay and one for each player, every one with a network of its own, and between them a delay, losses and breaks.
// Needs sudo without a password, for ip and tc. For tools/loss.ts, tools/netrobot.ts, tools/netpages.ts and tools/evening.ts.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { userInfo } from 'node:os'

export interface Line {
  /** Milliseconds there and back. */
  delay: number
  /** Of a hundred packets so many are lost on the way there, and as many on the way back. */
  loss: number
  /** Milliseconds by which a packet is sooner or later than the delay says, on each way. They stay in their order. */
  uneven?: number
  /** Kilobits a second that go through on each way. What is more waits in a queue as long as that of a usual router. */
  rate?: number
}

const sudo = (...words: string[]): string => execFileSync('sudo', ['-n', ...words], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

/** Where the kernel's tools keep the networks that have a name. `ip netns list` ends with an error when one vanishes while it lists them, and where many rooms are played one does all the time. */
const PLACES = '/run/netns'
const placesHere = (): string[] => (existsSync(PLACES) ? readdirSync(PLACES) : [])
const remove = (place: string): void => {
  sudo('ip', 'netns', 'del', place)
  sudo('rm', '-rf', `/etc/netns/${place}`)
}
/** Milliseconds after which the networks of a run in which no program is left are those of one that was killed. */
const LEFT = 3_600_000
/** What runs of tools/netrobot.ts and tools/evening.ts have left that were killed before they could take it down. */
function removeLeft(): void {
  const old = placesHere().filter(place => /^(nr|ev)\d+-(relay|\d+)$/.test(place)), runOf = (place: string): string => place.replace(/-[^-]+$/, '')
  for (const run of new Set(old.map(runOf))) {
    const places = old.filter(place => runOf(place) === run)
    try {
      if (places.every(place => Date.now() - statSync(`${PLACES}/${place}`).mtimeMs > LEFT && sudo('ip', 'netns', 'pids', place).trim() === '')) places.forEach(remove)
    } catch { /* Somebody else takes it down just now. */ }
  }
}

export class Network {
  private readonly name: string
  readonly lines: Line[]
  private readonly here: number | null

  /**
   * One line for each player. They are taken down with close(), also what an earlier run with this name has left. With `here` the players have no networks of their own: whoever calls the relay by the address of
   * a player goes over that one's line. The number is another one for each run on this machine, eight apart.
   */
  constructor(name: string, lines: Line[], here: number | null = null) {
    this.name = name
    this.lines = lines
    this.here = here
    this.close()
    removeLeft()
    sudo('ip', 'netns', 'add', this.place('relay'))
    this.inside('relay', 'ip', 'link', 'set', 'lo', 'up')
    for (const [player, line] of lines.entries()) {
      const place = this.place(player), ours = `${name}r${player}`, theirs = `${name}p${player}`
      if (here === null) sudo('ip', 'netns', 'add', place)
      sudo('ip', 'link', 'add', ours, 'type', 'veth', 'peer', 'name', theirs)
      sudo('ip', 'link', 'set', ours, 'netns', this.place('relay'))
      if (here === null) sudo('ip', 'link', 'set', theirs, 'netns', place)
      this.inside('relay', 'ip', 'addr', 'add', `${this.address(player)}/24`, 'dev', ours)
      this.inside(player, 'ip', 'addr', 'add', `${this.net(player)}.2/24`, 'dev', theirs)
      this.inside('relay', 'ip', 'link', 'set', ours, 'up')
      this.inside(player, 'ip', 'link', 'set', theirs, 'up')
      this.inside(player, 'ip', 'link', 'set', 'lo', 'up')
      this.set(player, line)
    }
  }

  private place(who: number | 'relay'): string { return `${this.name}-${who}` }
  private net(player: number): string { return [198, 18, (this.here ?? 0) + player].join('.') }
  /** The relay, as this player sees it. */
  address(player: number): string { return `${this.net(player)}.1` }

  /** Whoever asks his system for this name in the network of a player gets the relay as he sees it. */
  call(player: number, name: string): void {
    const folder = `/etc/netns/${this.place(player)}`
    sudo('mkdir', '-p', folder)
    sudo('sh', '-c', `printf '127.0.0.1 localhost\\n${this.address(player)} ${name}\\n' > ${folder}/hosts`)
  }

  /** The words before a command that shall run there, as the user who runs this. */
  words(who: number | 'relay'): string[] { return ['sudo', '-n', '-E', 'ip', 'netns', 'exec', this.place(who), 'sudo', '-n', '-E', '-u', userInfo().username, 'env', `PATH=${process.env.PATH}`] }
  private inside(who: number | 'relay', ...words: string[]): string { return this.here !== null && who !== 'relay' ? sudo(...words) : sudo('ip', 'netns', 'exec', this.place(who), ...words) }

  /** Another line from now on. A loss of 100 is a line that is broken. */
  set(player: number, { delay, loss, uneven = 0, rate }: Line): void {
    const netem = ['root', 'netem', 'limit', rate ? '200' : '100000', 'delay', `${delay / 2}ms`, ...(uneven ? [`${uneven}ms`] : []), 'loss', `${loss}%`, ...(rate ? ['rate', `${rate}kbit`] : uneven ? ['rate', '50mbit'] : [])]
    this.inside('relay', 'tc', 'qdisc', 'replace', 'dev', `${this.name}r${player}`, ...netem)
    this.inside(player, 'tc', 'qdisc', 'replace', 'dev', `${this.name}p${player}`, ...netem)
  }

  /** Ends one of the player's TCP connections to the relay, as a web server or tunnel on the way does now and then. */
  snip(player: number, port: number): void {
    const from = ['dst', `${this.net(player)}.2`, 'sport', '=', `:${port}`]
    const ports = this.inside('relay', 'ss', '-Htn', 'state', 'established', ...from).trim().split('\n').map(line => line.trim().split(/\s+/)[3]?.split(':').at(-1)).filter(Boolean)
    if (ports.length > 0) this.inside('relay', 'ss', '-K', ...from, 'dport', '=', `:${ports[Math.floor(Math.random() * ports.length)]}`)
  }

  /** To every program of the player. */
  signal(player: number, name: 'STOP' | 'CONT'): void {
    const pids = sudo('ip', 'netns', 'pids', this.place(player)).split('\n').filter(Boolean)
    if (pids.length > 0) sudo('kill', `-${name}`, ...pids)
  }

  /** Bytes with all their headers that the player has sent and got so far. */
  traffic(player: number): { up: number; down: number } {
    const [{ stats64 }] = JSON.parse(this.inside(player, 'ip', '-s', '-j', 'link', 'show', 'dev', `${this.name}p${player}`)) as [{ stats64: { rx: { bytes: number }; tx: { bytes: number } } }]
    return { up: stats64.tx.bytes, down: stats64.rx.bytes }
  }

  close(): void {
    placesHere().filter(place => place.startsWith(`${this.name}-`)).forEach(remove)
  }
}
