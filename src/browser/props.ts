// The small things of a map that the logic does not know (W3DPropBuffer), where there is a model of our own for them. With several players those are a hundred kinds: lamps, benches, stalls, planters, graves. They went past the crate, so nobody
// ever saw ours in their place. They never move: the crate is told once where they stand (rust/draw/src/standing.rs), and then only when one is built over, or comes out of the shroud.

import { G, type PropRows, type TPropType, toLower, type W3DPropBuffer } from '../engine/all.ts'
import { MARK, RowWriter, SET, type Shown } from './cratelook.ts'
import { type OwnAddress, ownFor } from './cratemodels.ts'
import type { Recorder } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import type { CrateRows } from './rows.ts'

export class CrateProps implements PropRows {
  private readonly tape: Recorder
  private readonly rows: Pick<CrateRows, 'models' | 'standing'>
  private readonly ours: ReadonlyMap<string, OwnAddress>
  private readonly writer: RowWriter
  private readonly kinds = new WeakMap<TPropType, boolean>()
  /** What the crate knows already */
  private told: W3DPropBuffer | null = null
  private version = -1

  constructor(tape: Recorder, rows: Pick<CrateRows, 'models' | 'standing'>, ours: ReadonlyMap<string, OwnAddress>) {
    this.tape = tape
    this.rows = rows
    this.ours = ours
    this.writer = new RowWriter(rows.models)
  }

  /** The crate gets to know the model with the first question, and our file is fetched then. It draws the game's until that is there, and with "Graphics: Original". */
  has(type: TPropType): boolean {
    let has = this.kinds.get(type)
    if (has === undefined) this.kinds.set(type, (has = ownFor(this.ours, toLower(type.m_robjName), null) !== undefined && this.rows.models.know(type.m_robj, null).look !== null))
    return has
  }

  tell(props: W3DPropBuffer): void {
    if (this.told === props && this.version === props.m_version) return
    this.told = props
    this.version = props.m_version
    // All kinds of the map at once, so that none of ours comes only when the camera does.
    for (const type of props.m_propTypes) this.has(type)
    const { writer, rows } = this, marks = G.TheTerrainRenderObject?.getShroud() ? MARK.SHROUDED : 0
    // The light of the map without that of lamps and fires, and no shadow: as the game draws them. The shroud darkens them twice (`Unit::sun` of format.rs).
    const shown: Shown = { set: SET.MAP, marks, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: -1 }
    writer.begin()
    // Those out of sight too, or it would be told of all again in each picture in which the camera comes to another one.
    props.m_props.forEach((prop, number) => {
      const { m_robj: robj } = prop
      prop.isShown = robj !== null && this.has(props.m_propTypes[prop.propType]!) && props.isOpen(prop)
      if (robj && prop.isShown) writer.add(robj, rows.models.know(robj, null), number + 1, shown)
    })
    if (writer.count === 0 && rows.standing === 0) return
    rows.standing = writer.count
    this.tape.tellCrate(TELL.PROPS, 0, Uint32Array.of(writer.count), writer.rows)
  }
}
