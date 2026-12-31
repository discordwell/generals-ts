/** The state of a game against others, as far as it has to be the same on every machine. */
import { BoneFXUpdate, G, Object as GameObject, ParticleUplinkCannonUpdate, refTo, type Script, Snapshot, TeamFactory, type Xfer } from '../src/engine/all.ts'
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

/** What modules keep of the picture alone, and what differs from machine to machine: numbers of particles, random numbers of the client, and a speed that is worked out when somebody asks for it. */
const LOOKS = /^m_(particleSystems|\w*[sS]ystemIDs?|exhaustID|shapeEffects|pulsePhase|nextBurstFrame|velMag)$/

function blank(value: unknown): unknown {
  if (typeof value === 'number') return 0
  // Rows of a table may lie in one buffer.
  if (value instanceof Int32Array || value instanceof Uint32Array) return new Int32Array(new ArrayBuffer(value.buffer.byteLength), value.byteOffset, value.length)
  return Array.isArray(value) ? value.map(blank) : null
}

function withoutLooks(object: GameObject, then: () => void): void {
  const kept: [module: object, looks: object][] = []
  for (const module of object.getBehaviorModules()) {
    const looks = Object.fromEntries(Object.entries(module).filter(([name]) => LOOKS.test(name)))
    kept.push([module, looks])
    Object.assign(module, Object.fromEntries(Object.entries(looks).map(([name, value]) => [name, blank(value)])))
    if (module instanceof BoneFXUpdate) module.m_particleSystemIDs = []
    else if (module instanceof ParticleUplinkCannonUpdate) {
      const { m_laserBeamIDs } = module
      kept.push([module, { m_laserBeamIDs }])
      module.m_laserBeamIDs = m_laserBeamIDs.map(id => (id ? 1 : 0))
    }
  }
  then()
  for (const [module, looks] of kept) Object.assign(module, looks)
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
