import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DamageType, RTS, WeaponSet, type Xfer, XferMode } from '../src/engine/all.ts'

test('in Generals a loaded unit still knows which kinds of damage its weapons deal', () => {
  RTS.GENERALS = true
  const file: unknown[] = []
  /** Writes each value into `file`, or reads them again in the same order. */
  const xfer = (mode: XferMode): Xfer => new Proxy({}, {
    get: (_, name) => name === 'getXferMode' ? () => mode : (it: { value: unknown }) => { if (mode === XferMode.XFER_SAVE) file.push(it.value); else it.value = file.shift() },
  }) as Xfer

  const saved = new WeaponSet(), loaded = new WeaponSet()
  saved.m_totalDamageTypeMask.set(DamageType.DAMAGE_DISARM)
  saved.xfer(xfer(XferMode.XFER_SAVE))
  loaded.m_totalDamageTypeMask.set(DamageType.DAMAGE_SNIPER)
  loaded.xfer(xfer(XferMode.XFER_LOAD))
  assert.equal(loaded.hasWeaponToDealDamageType(DamageType.DAMAGE_DISARM), true)
  assert.equal(loaded.hasWeaponToDealDamageType(DamageType.DAMAGE_SNIPER), false)
})
