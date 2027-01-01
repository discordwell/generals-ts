/** The state of a game against others, as far as it has to be the same on every machine. */
import { G, Object as GameObject, refTo, type Script, Snapshot, Squad, TeamFactory, type Xfer } from '../src/engine/all.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import { withoutLooks } from '../src/rust/looks.ts'
import { XferJudge } from './dump.ts'
import { allScripts, type LocalScripts, localScripts } from '../src/rust/localscripts.ts'

/** The scripts with their counters, without those that follow the player at this machine: src/rust/localscripts.ts. */
class SharedScripts extends Snapshot {
  private local: LocalScripts | null = null
  private all: Script[] = []
  override crc(): void {}
  override loadPostProcess(): void {}
  override xfer(xfer: Xfer): void {
    const all = allScripts()
    // A computer that takes somebody's place brings scripts of its own.
    if (!this.local || all.length !== this.all.length || all.some((script, i) => script !== this.all[i])) {
      this.local = localScripts()
      this.all = all
      for (const harm of this.local.harmful) console.log(`  a script that follows the local player touches the game: ${harm}`)
    }
    const { scripts, variables } = this.local
    for (const script of all) if (!scripts.has(script)) xfer.xferSnapshot(script)
    const { m_counters, m_flags } = G.TheScriptEngine!
    for (const counter of m_counters) if (counter.name && !variables.has(counter.name)) xfer.xferInt(refTo(counter, 'value'))
    for (const flag of m_flags) if (flag.name && !variables.has(flag.name)) xfer.xferBool(refTo(flag, 'value'))
  }
}

export class XferNetwork extends XferJudge {
  private readonly shared = new SharedScripts()
  protected override scripts(): [string, Snapshot | null][] { return [['SharedScripts', this.shared]] }
  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot instanceof TeamFactory) {
      // They lie in the order in which their names got numbers, and a machine that has played other games before has given them in another order. Nothing but a saved game sees it.
      const kept = snapshot.m_prototypes
      snapshot.m_prototypes = new Map([...kept].sort(([, a], [, b]) => a.getID() - b.getID()))
      super.xferSnapshot(snapshot)
      snapshot.m_prototypes = kept
    } else if (snapshot instanceof Squad) {
      // The numbers of the dead go out of it when somebody asks for the others, as a number key does. Everybody who reads it leaves them out.
      const kept = snapshot.m_objectIDs
      snapshot.m_objectIDs = kept.filter(id => G.TheGameLogic!.findObjectByID(id) !== null)
      super.xferSnapshot(snapshot)
      snapshot.m_objectIDs = kept
    } else if (snapshot instanceof GameObject) withoutLooks([snapshot], () => super.xferSnapshot(snapshot))
    else super.xferSnapshot(snapshot)
  }
}

export interface Dump { every?: number; frame(): void; finish(): void }
/** Something for a file of this name, as base64. */
export type Keep = (name: string, data: string) => void
export function base64(bytes: Uint8Array): string {
  let text = ''
  for (let at = 0; at < bytes.length; at += 0x6000) text += btoa(String.fromCharCode(...bytes.subarray(at, at + 0x6000)))
  return text
}
/** With `rust`, the engine in Rust in the place of the logic: of each frame, or each `every`th, a sum for each part of its state, of the first of `detail` all of it, and at the end the game, as `rust/x run line` plays it again. */
export const dumpOf = (rust: RustLogic | null, say: (text: string) => void, detail: string | undefined, every: number, keep: Keep): Dump => !rust ? new XferNetwork(say, detail, every) : {
  frame() {
    const frame = G.TheNetwork?.getLastFrame() ?? G.TheGameLogic!.getFrame()
    if (frame % every === 0) say(`frame ${frame} draws\n${rust.isHealing ? 'block healing 0\n' : rust.sums().map(part => `block ${part}\n`).join('')}`)
    if (frame === parseInt(detail ?? '')) keep(`${frame}.state`, base64(rust.state()))
  },
  finish() {
    say('end\n')
    keep('game', base64(rust.history()))
  },
}
