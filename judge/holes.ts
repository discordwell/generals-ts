/**
 * A frame with holes, for an engine that is not whole yet. Both engines load the same saved game and run the same frames with the same parts of the engine missing, and then have to stand the same.
 *
 *   node judge/port.ts <game> --start "load <file.sav>" --last <frame> --dump <file> --turns PhysicsBehavior,AIUpdateInterface --parts paths,touch --holes damage,make,Object.setTeam --deeds <file>
 *
 * --turns  only modules of these classes have a turn, or `all`. The others wait for the next frame.
 * --parts  only these parts of a frame run beside them: scripts, terrain, orders, paths, players, build, touch, destroy, delayed, victory, or `all`
 * --holes  these deeds (judge/deeds.ts), by their kind or by name, are not done: they give back nothing. What makes something new cannot do that: there the turn ends
 * --deeds  a line for each deed that a hole has swallowed: the frame, who had his turn, its name, on whom, and what was handed over
 *
 * The new engine writes the same lines from the same place (its list of deeds), so an area can be compared from the day on which it stands alone.
 */
import * as Engine from '../src/engine/all.ts'
import { eachDeed, said } from './deeds.ts'

const { G } = Engine
type Method = (this: object, ...args: unknown[]) => unknown
export const PARTS: Record<string, [{ prototype: object }, string]> = {
  scripts: [Engine.ScriptEngine, 'update'], terrain: [Engine.TerrainLogic, 'update'], orders: [Engine.GameLogic, 'processCommandList'], paths: [Engine.Pathfinder, 'processPathfindQueue'], players: [Engine.PlayerList, 'update'],
  build: [Engine.BuildAssistant, 'update'], touch: [Engine.PartitionManager, 'update'], destroy: [Engine.GameLogic, 'processDestroyList'], delayed: [Engine.WeaponStore, 'update'], victory: [Engine.VictoryConditions, 'update'],
}

/** Ends the turn of whoever wants something new that nobody can make. */
class NothingMade extends Error {}

/** `begun` says whether the game is loaded: until then everything runs. */
export function makeHoles({ turns = 'all', parts = 'all', holes = '', out }: { turns?: string; parts?: string; holes?: string; out?: (line: string) => void }, begun: () => boolean): void {
  const wantedTurns = turns === 'all' ? null : new Set(turns.split(','))
  for (const name of wantedTurns ?? []) if (!(name in Engine)) throw new Error(`there is no class ${name}`)
  for (const [name, c] of Object.entries(Engine)) {
    if (typeof c !== 'function' || !(c.prototype instanceof Engine.UpdateModule)) continue
    const prototype = c.prototype as { update?: Method }, update = prototype.update
    if (!update) continue
    prototype.update = function (...args) {
      // An heir that is wanted still calls the update() of its base.
      if (this.constructor !== c || !begun()) return update.apply(this, args)
      if (wantedTurns && !wantedTurns.has(name)) return Engine.UpdateSleepTime.UPDATE_SLEEP_NONE
      try { return update.apply(this, args) } catch (e) {
        if (e instanceof NothingMade) return Engine.UpdateSleepTime.UPDATE_SLEEP_NONE
        throw e
      }
    }
  }
  if (parts !== 'all') {
    const wanted = new Set(parts.split(',').filter(Boolean))
    for (const name of wanted) if (!PARTS[name]) throw new Error(`there is no part ${name}: ${Object.keys(PARTS).join(', ')}`)
    for (const [name, [{ prototype }, method]] of Object.entries(PARTS)) {
      if (wanted.has(name)) continue
      const old = (prototype as Record<string, Method>)[method]!
      ;(prototype as Record<string, Method>)[method] = function (...args) { return begun() ? undefined : old.apply(this, args) }
    }
  }
  const missing = new Set<string>(holes.split(',').filter(Boolean)), met = new Set<string>()
  eachDeed((name, kind, old) => {
    if (!missing.has(kind) && !missing.has(name)) return null
    met.add(missing.has(kind) ? kind : name)
    return function (...args) {
      if (!begun()) return old.apply(this, args)
      const u = G.TheGameLogic!.m_curUpdateModule
      out?.(`${G.TheGameLogic!.getFrame()} ${u ? `${u.m_module.constructor.name}#${u.m_object?.getID()}` : '-'} ${name} ${whose(this)} ${args.map(a => said(a)).join(' ')}\n`)
      if (kind === 'make') throw new NothingMade(name)
      return null
    }
  })
  for (const name of missing) if (!met.has(name)) throw new Error(`there is no deed ${name}: judge/deeds.ts has their names`)
}

function whose(o: object): string {
  if (o instanceof Engine.Object || o instanceof Engine.Player || o instanceof Engine.Team) return said(o)
  if (o instanceof Engine.ObjectModule) return said(o.getObject())
  return '-'
}
