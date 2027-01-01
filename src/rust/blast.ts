// The sphere of an EMP in the picture: it grows and changes its colour by itself. Whom it disables and when it is gone comes from Rust.

import { EMPUpdate, type Object as Thing } from '../engine/all.ts'
import { ofThisGame } from './thisgame.ts'

const blasts = ofThisGame(new Map<Thing, EMPUpdate>())

/** Of a thing that is new */
export function seeBlast(thing: Thing): void {
  for (const module of thing.getBehaviorModules()) if (module instanceof EMPUpdate) {
    module.doDisableAttack = () => {}
    blasts.set(thing, module)
  }
}
/** Once a frame */
export function swell(frame: number): void {
  for (const [thing, blast] of blasts) {
    // Its last update would kill it.
    if (thing.isDestroyed() || frame >= blast.m_dieFrame) blasts.delete(thing)
    else blast.update()
  }
}
