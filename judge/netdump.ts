/** The state of a game against others, as far as it has to be the same on every machine. */
import { G, Object as GameObject, ParticleUplinkCannonUpdate, refTo, type Script, Snapshot, StealthUpdate, StructureToppleUpdate, TeamFactory, type Xfer } from '../src/engine/all.ts'
import { XferJudge } from './dump.ts'
import { allScripts, type LocalScripts, localScripts } from './localscripts.ts'

/** The scripts with their counters, without those that follow the player at this machine: judge/localscripts.ts. */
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

/** Random numbers of the client that modules keep for what is only seen, and the numbers of its drawables, which are other ones on each machine. */
function withoutLooks(object: GameObject, then: () => void): void {
  const kept: (() => void)[] = []
  for (const module of object.getBehaviorModules()) {
    if (module instanceof StealthUpdate) {
      const { m_pulsePhase } = module
      kept.push(() => { module.m_pulsePhase = m_pulsePhase })
      module.m_pulsePhase = 0
    } else if (module instanceof StructureToppleUpdate) {
      const { m_nextBurstFrame } = module
      kept.push(() => { module.m_nextBurstFrame = m_nextBurstFrame })
      module.m_nextBurstFrame = 0
    } else if (module instanceof ParticleUplinkCannonUpdate) {
      const ids = module.m_laserBeamIDs.slice()
      kept.push(() => module.m_laserBeamIDs.set(ids))
      module.m_laserBeamIDs.forEach((id, i, all) => (all[i] = id ? 1 : 0))
    }
  }
  then()
  for (const giveBack of kept) giveBack()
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
    } else if (snapshot instanceof GameObject) withoutLooks(snapshot, () => super.xferSnapshot(snapshot))
    else super.xferSnapshot(snapshot)
  }
}
