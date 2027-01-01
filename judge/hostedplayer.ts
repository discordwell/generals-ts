/**
 * One player of a match that a machine plays for all (docs/hosted.md): he comes by the room as a page does, has the page's own end of it (src/guest), gives orders by himself and says what he has met with. tools/netrobot.ts sends several with
 * --hosted, each over his own line, as it does with those of judge/netplayer.ts: in Node without a screen, or on whole pages.
 */
import { Clock, G, GameMessage_Type, GlobalDataFile, orderToBytes } from '../src/engine/all.ts'
import { GuestMatch } from '../src/guest/match.ts'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { Dice } from './dice.ts'
import { GIVES_UP, type PlayerOptions, type Report, type Saying, untilAgreed } from './netplayer.ts'
import { messageOf, Person, worldNow } from './people.ts'

const FRAMES = 30
/** Milliseconds from which on it counts when nothing new is shown, as in judge/netplayer.ts. */
const NOTICED = 100
/** So long after the end he looks at the score. */
const LOOKS = 2000

/** Who sits at a match, in Node or on a page. Somebody else runs its frames, and calls `round` in each round. */
export class HostedRobot {
  readonly report: Report = { slot: -1, since: 0, delays: [], stood: [], held: [], steps: { middle: 0, most95: 0, most: 0 }, logic: [], slowest: [], thought: 0, caughtUp: null, changes: [], differs: null, hasLeft: false, over: null, roundTrip: 0, orders: 0, sent: 0, got: 0 }
  isDone = false
  private readonly guest: GuestMatch
  private readonly options: PlayerOptions
  private readonly say: (saying: Saying) => void
  private readonly dice: Dice
  private person: Person | null = null
  private frame = 0
  private ranAt = 0
  private since = 0
  private toldAt = 0
  private overAt = 0
  private given = 0
  private hasGivenUp = false
  private isTold = false

  constructor(guest: GuestMatch, options: PlayerOptions, say: (saying: Saying) => void) {
    this.guest = guest
    this.options = options
    this.say = say
    this.dice = new Dice(options.seed + 31 * options.token[0]!)
    // What he counts himself: how many orders he has given, and how often all had to be told him anew.
    const { hosted } = guest, [spoiltAt = Infinity] = options.flips ?? [], order = hosted.order.bind(hosted), again = hosted.again.bind(hosted), letters = hosted.letters.bind(hosted)
    let { misses = Infinity } = options, spoils = 12
    hosted.order = (letter, bytes) => {
      this.given++
      if (this.frame < misses || bytes.length === GIVES_UP.length) return order(letter, bytes)
      misses = Infinity
      return this.given // A planted fault: this one does not go out.
    }
    hosted.again = () => {
      say({ kind: 'anew', frame: this.frame, why: 'a letter did not fit' })
      again()
    }
    hosted.letters = () => letters().map(letter => {
      if (this.frame < spoiltAt || spoils-- <= 0) return letter
      // In its first bytes: behind what there is to say a letter has nothing but filling.
      say({ kind: 'flipped', frame: this.frame, what: 'a byte of a letter' })
      return { ...letter, bytes: letter.bytes.map((byte, i) => (i === 6 ? byte ^ 255 : byte)) }
    })
  }

  /** Whether a frame has run since the last one, and what he does then. The match is over for him when it says `isDone`. */
  round(now: number): void {
    const { guest, report, say } = this, { hosted, letters, line } = guest
    if (this.isDone) return
    this.isTold ||= hosted.isLost || line?.stands != null
    if (line && letters && letters.ran > this.frame && !line.over && G.ThePlayerList!.getLocalPlayer()) {
      const step = now - this.ranAt
      if (this.since === 0) this.begin(now)
      else if (step > NOTICED + 1000 / FRAMES) report.stood.push({ at: Math.round(this.ranAt - this.since), ms: Math.round(step), isTold: this.isTold })
      this.isTold = false
      this.ranAt = now
      this.frame = letters.ran
      if (this.frame - this.toldAt >= FRAMES) say({ kind: 'frame', frame: this.toldAt = this.frame })
      if (line.slot >= 0) this.play()
    }
    if (line?.over && this.overAt === 0) {
      this.overAt = now
      report.over = this.frame
      say({ kind: 'score', score: JSON.stringify(line.over.scores) })
    }
    if (hosted.closed && hosted.closed !== 'over') say({ kind: 'closed', reason: `by the machine: ${hosted.closed}` })
    if (!(line?.over && now - this.overAt > LOOKS) && !hosted.closed && !report.hasLeft) return
    this.isDone = true
    Object.assign(report, { roundTrip: Math.round(hosted.roundTrip), orders: this.given })
    say({ kind: 'sent', given: this.given, counted: hosted.heard })
    say({ kind: 'done', report })
  }
  private begin(now: number): void {
    const { report, say } = this, line = this.guest.line!, { onSeat } = line
    this.since = now
    report.slot = line.slot
    report.since = performance.timeOrigin + now
    say({ kind: 'playing' })
    line.onSeat = (slot, is, was) => {
      onSeat(slot, is, was)
      if (is === 'computer' || was === 'computer') report.changes.push({ frame: this.frame, slot, change: is === 'computer' ? 'computer' : 'back' })
    }
  }
  private play(): void {
    const { frame, report, options: { givesUp = Infinity, leaves = Infinity, pace } } = this, line = this.guest.line!, player = G.ThePlayerList!.getLocalPlayer()!
    if (!this.hasGivenUp && frame >= givesUp) {
      this.hasGivenUp = true
      line.send(GIVES_UP)
    } else if (!this.hasGivenUp && pace > 0 && player.isPlayerActive()) {
      this.person ??= new Person(player, this.dice, { pace, wild: 0.1, leaves: Infinity }, (_, type, args) => {
        const bytes = type === GameMessage_Type.MSG_SELF_DESTRUCT ? null : orderToBytes(messageOf(player, type, args))
        if (bytes) line.send(bytes)
      })
      this.person.frame(worldNow())
    }
    if (frame >= leaves && !report.hasLeft) {
      report.hasLeft = true
      line.leave()
    }
  }
}

/** In Node. The engine has to stand already. */
export async function playHosted(options: PlayerOptions, say: (saying: Saying) => void): Promise<never> {
  const breathe = (): Promise<void> => new Promise(done => setTimeout(done, 4)), { address } = options
  const client = new Client({ connect: abreast(address), code: options.code, token: Uint8Array.from(options.token), name: options.name, hasStates: false })
  await untilAgreed(client, options, say, breathe)
  const { match, ticket } = client.played!
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
  Clock.QueryPerformanceCounter = () => performance.now()
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false })
  const guest = GuestMatch.at([address.replace(/line$/, `play/${match}`)], ticket, () => {}), robot = new HostedRobot(guest, options, say)
  for (; !robot.isDone; await breathe()) {
    client.step()
    for (const _ of client.events());
    if (client.closed) say({ kind: 'closed', reason: client.closed })
    guest.update(performance.now())
    const network = G.TheNetwork
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    if (network?.isInGame()) {
      network.liteupdate()
      for (let due = network.framesDue(); due > 0; due--) {
        network.UPDATE()
        if (!network.isFrameDataReady()) break
        guest.logic.UPDATE()
        G.TheMessageStream!.propagateMessages()
      }
    } else if (G.TheGameLogic!.isInGame() || G.TheWritableGlobalData!.m_pendingFile) {
      network?.UPDATE()
      guest.logic.UPDATE()
    }
    robot.round(performance.now())
    if (client.closed) break
  }
  for (;; await breathe()) client.step()
}
