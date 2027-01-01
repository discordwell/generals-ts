/**
 * One player of a match that a machine plays for all (docs/hosted.md), without a screen: he comes by the room as a page does, has the page's own end of it (src/guest), gives orders by himself and says what he has met with. tools/netrobot.ts
 * sends several with --hosted, each over his own line, as it does with those of judge/netplayer.ts.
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

/** The engine has to stand already. */
export async function playHosted(options: PlayerOptions, say: (saying: Saying) => void): Promise<never> {
  const breathe = (): Promise<void> => new Promise(done => setTimeout(done, 4)), { address, seed, pace, givesUp = Infinity, leaves = Infinity, flips = [], misses = Infinity } = options
  const client = new Client({ connect: abreast(address), code: options.code, token: Uint8Array.from(options.token), name: options.name, hasStates: false })
  await untilAgreed(client, options, say, breathe)
  const { match, ticket } = client.played!
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
  Clock.QueryPerformanceCounter = () => performance.now()
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false })
  const guest = GuestMatch.at([address.replace(/line$/, `play/${match}`)], ticket, () => {}), { hosted } = guest, dice = new Dice(seed + 31 * options.token[0]!), faults = [...flips]
  const report: Report = { slot: -1, since: 0, delays: [], stood: [], held: [], steps: { middle: 0, most95: 0, most: 0 }, logic: [], slowest: [], thought: 0, caughtUp: null, changes: [], differs: null, hasLeft: false, over: null, roundTrip: 0, orders: 0, sent: 0, got: 0 }
  let frame = 0, ranAt = 0, playsSince = 0, given = 0, hasGivenUp = false, isTold = false, person: Person | null = null, overAt = 0, toldAt = 0

  // What he counts himself: how many orders he has given, and how often all had to be told him anew.
  const { order } = hosted, again = hosted.again.bind(hosted), letters = hosted.letters.bind(hosted)
  hosted.order = (letter, bytes) => {
    given++
    if (frame < misses || given % 7 !== 0) return order.call(hosted, letter, bytes)
    return given // A planted fault: it does not go out.
  }
  hosted.again = () => {
    say({ kind: 'anew', frame, why: 'a letter did not fit' })
    again()
  }
  hosted.letters = () => letters().map(letter => {
    if (frame < (faults[0] ?? Infinity)) return letter
    say({ kind: 'flipped', frame: faults.shift()!, what: 'half of a letter is gone' })
    return { ...letter, bytes: letter.bytes.slice(0, letter.bytes.length >> 1) }
  })

  const play = (): void => {
    const now = performance.now(), { line } = guest, player = G.ThePlayerList!.getLocalPlayer()
    if (!line) return
    const step = now - ranAt
    if (playsSince === 0) {
      playsSince = now
      report.slot = line.slot
      report.since = performance.timeOrigin + now
      say({ kind: 'playing' })
      const { onSeat } = line
      line.onSeat = (slot, is, was) => {
        onSeat(slot, is, was)
        if (is === 'computer' || was === 'computer') report.changes.push({ frame, slot, change: is === 'computer' ? 'computer' : 'back' })
      }
    } else if (step > NOTICED + 1000 / FRAMES) report.stood.push({ at: Math.round(ranAt - playsSince), ms: Math.round(step), isTold })
    isTold = false
    ranAt = now
    frame = guest.letters!.ran
    if (frame - toldAt >= FRAMES) say({ kind: 'frame', frame: toldAt = frame })
    if (line.slot < 0 || !player || line.over) return
    if (!hasGivenUp && frame >= givesUp) {
      hasGivenUp = true
      line.send(GIVES_UP)
    } else if (!hasGivenUp && pace > 0 && player.isPlayerActive()) {
      person ??= new Person(player, dice, { pace, wild: 0.1, leaves: Infinity }, (_, type, args) => {
        const bytes = type === GameMessage_Type.MSG_SELF_DESTRUCT ? null : orderToBytes(messageOf(player, type, args))
        if (bytes) line.send(bytes)
      })
      person.frame(worldNow())
    }
    if (frame >= leaves && !report.hasLeft) {
      report.hasLeft = true
      line.leave()
    }
  }
  for (;; await breathe()) {
    const now = performance.now()
    client.step()
    for (const _ of client.events());
    if (client.closed) say({ kind: 'closed', reason: client.closed })
    guest.update(now)
    isTold ||= hosted.isLost || guest.line?.stands != null
    const network = G.TheNetwork
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    if (network?.isInGame()) {
      network.liteupdate()
      for (let due = network.framesDue(); due > 0; due--) {
        network.UPDATE()
        if (!network.isFrameDataReady()) break
        guest.logic.UPDATE()
        play()
        G.TheMessageStream!.propagateMessages()
      }
    } else if (G.TheGameLogic!.isInGame() || G.TheWritableGlobalData!.m_pendingFile) {
      network?.UPDATE()
      guest.logic.UPDATE()
    }
    const over = guest.line?.over
    if (over && overAt === 0) {
      overAt = now
      report.over = frame
      say({ kind: 'score', score: JSON.stringify(over.scores) })
    }
    if (hosted.closed && hosted.closed !== 'over') say({ kind: 'closed', reason: `by the machine: ${hosted.closed}` })
    if ((over && now - overAt > LOOKS) || hosted.closed || client.closed || report.hasLeft) break
  }
  Object.assign(report, { roundTrip: Math.round(hosted.roundTrip), orders: given })
  say({ kind: 'sent', given, counted: hosted.heard })
  say({ kind: 'done', report })
  for (;; await breathe()) client.step()
}
