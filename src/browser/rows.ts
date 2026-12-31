// What the crate rust/draw draws in the place of the engine's own code, thing by thing: here each is asked for, and what is taken goes onto the tape as a row (rust/draw/src/format.rs). docs/rust-draw.md

import { Crate, type RenderObjClass, type Rows, type RTS3DScene, ShaderClass, Stage, WW3D } from '../engine/all.ts'
import type { Recorder } from './d3d8record.ts'

export class CrateRows implements Rows {
  readonly tape: Recorder
  private readonly taken: RenderObjClass[] = []

  constructor(tape: Recorder) { this.tape = tape }

  begin(_scene: RTS3DScene): void { this.taken.length = 0 }
  takes(_robj: RenderObjClass): boolean { return false }
  write(): void {}
  turn(stage: (typeof Stage)[keyof typeof Stage]): void {
    if (this.taken.length === 0 || ShaderClass.Is_Backface_Culling_Inverted()) return // It has no part in what water mirrors.
    this.tape.turn(stage, WW3D.Get_Sync_Time())
  }
}

export function installRows(tape: Recorder): void { Crate.rows = new CrateRows(tape) }
