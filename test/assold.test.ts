import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { copyEngine } from '../judge/retail/arithmetic.ts'
import type { Object as GameObject } from '../src/engine/all.ts'
import { asSold } from '../tools/sold.ts'

/** When this stops at a place that is no longer there, somebody has changed a line of the engine that judge/retail/places.ts names: put the new line there. */
test('the engine can be copied as Visual C++ made it, and a register keeps what is too small for a float', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'as-sold-'))
  try {
    copyEngine(join(folder, 'engine'))
    const { arctan, cosine, sine, x87less, x87real, x87stored, x87turn } = await import(pathToFileURL(join(folder, 'engine/src/engine/x87.ts')).href) as Record<'arctan' | 'cosine' | 'sine' | 'x87less' | 'x87real' | 'x87stored' | 'x87turn', (x: number, y?: number) => number>
    const a = 1 + 2 ** -23, small = a * 2 ** -130
    assert.notEqual(Math.fround(small), small)
    assert.equal(x87real(small), small)
    assert.equal(x87real(a * a * 2 ** -130), (1 + 2 ** -22) * 2 ** -130) // rounded to 24 bits all the same
    assert.equal(x87real(-small * 2 ** -149), -small * 2 ** -149)
    assert.equal(x87real(a * a), Math.fround(a * a))
    assert.ok(Object.is(x87real(-0), -0))
    const tie = (1 + 2 ** -22 + 2 ** -23 - 2 ** -25) * 2 ** -127 // the register makes it the middle between two such numbers, and the store takes the even one
    assert.equal(Math.fround(tie), (1 + 2 ** -22) * 2 ** -127)
    assert.equal(x87stored(tie), (1 + 2 ** -21) * 2 ** -127)
    const quarter = Math.fround(Math.PI / 2), angle = Math.atan2(2 ** -24, 1) // a little less than 2 ** -24, which would be the middle
    assert.equal(Math.fround(quarter - angle), quarter - 2 ** -23)
    assert.equal(x87less(quarter, angle), quarter)
    assert.equal(x87less(angle, quarter), -quarter)
    assert.equal(x87less(quarter, 2 ** -24), quarter - 2 ** -23)
    // What the processor says where the 54th bit of a sine decides, and where a double is enough.
    for (const [angle, x, is] of [[-0.23705384135246277, 0.9007471203804016, -0.2115313559770584], [-0.36014097929000854, -0.20970028638839722, 0.07389967888593674], [-0.39574936032295227, -0.3701775074005127, 0.1427033394575119]] as const) {
      assert.notEqual(Math.fround(Math.sin(angle) * x), is)
      assert.equal(x87turn(sine(angle), x), is)
      assert.equal(x87turn(-sine(angle), x), -is)
    }
    for (const angle of [-7, -3.5, -1, -0.5, 0.25, 1, 2, 4, 6, 100].map(Math.fround)) {
      assert.equal(x87turn(sine(angle), 0.7), x87real(Math.sin(angle) * 0.7))
      assert.equal(x87turn(cosine(angle), 0.7), x87real(Math.cos(angle) * 0.7))
    }
    for (const [y, x, angle, is] of [[73.25774383544922, -121.56690979003906, 2.599252462387085, 0.0000019222886749048484], [2.846605062484741, -70.01029205322266, 3.1009552478790283, -1.8374803900655934e-8], [-54.86936569213867, 128.09664916992188, -0.4046991765499115, -2.4584759117374233e-8]] as const) {
      assert.notEqual(Math.fround(Math.atan2(y, x) - angle), is)
      assert.equal(x87less(arctan(y, x), angle), is)
      assert.equal(x87less(angle, arctan(y, x)), -is)
    }
    // A turret that looks backwards: what the compiler knows to be multiplied by zero is zero without a sign.
    const { Object: Turned, Matrix3D } = await import(pathToFileURL(join(folder, 'engine/src/engine/all.ts')).href) as typeof import('../src/engine/all.ts'), bone = new Matrix3D()
    const tank = Object.assign(Object.create(Turned.prototype), {
      getDrawable: () => ({ getProjectileLaunchOffset: () => true, getPristineBonePositions: () => 1 }),
      getAI: () => ({ getTurretRotAndPitch: (_: unknown, angle: { value: number }) => { angle.value = 2.5 } }),
      convertBonePosToWorldPos: (_: unknown, from: InstanceType<typeof Matrix3D>, __: unknown, to: InstanceType<typeof Matrix3D>) => to.set(from),
    }) as GameObject
    assert.ok(tank.getSingleLogicalBonePositionOnTurret(0, 'bone', null, bone))
    assert.deepEqual([...bone.Row].map(it => Object.is(it, -0)), Array.from({ length: 12 }, () => false))
    // Whoever sits in something that is gone sits in whatever lies in its place now.
    const of = (name: string): Promise<unknown> => import(pathToFileURL(join(folder, 'engine/src/engine', name)).href)
    const { givePlaceBack, takePlace } = await of('pool.ts') as typeof import('../judge/retail/pool.ts'), { Object: Thing } = await of('all.ts') as { Object: typeof GameObject }
    const made = (): GameObject & { m_place: ReturnType<typeof takePlace> } => { const it = Object.create(Thing.prototype); it.m_place = takePlace(it); return it }
    const transport = made(), rider = made()
    rider.m_containedBy = transport
    givePlaceBack(transport.m_place)
    assert.equal(rider.getContainedBy(), transport)
    const [plane, other] = [made(), made()]
    assert.equal(rider.getContainedBy(), plane)
    givePlaceBack(other.m_place)
    givePlaceBack(plane.m_place)
    assert.equal(made().m_place, plane.m_place) // the last one first
    for (let i = 0; i < 2000; ++i) made()
    rider.m_containedBy = null
    assert.equal(rider.getContainedBy(), null)
  } finally { rmSync(folder, { recursive: true, force: true }) }
})

/** tools/page.ts goes on without it when it cannot be built, and then a recording of that program comes to another game without a word. */
test('the page can be given that copy as one file', async () => {
  const { outputFiles } = await build({ entryPoints: [join(import.meta.dirname, '../src/engine/all.ts')], bundle: true, write: false, format: 'esm', plugins: [asSold], logLevel: 'silent' })
  for (const only of ['x87turn', 'takePlace']) assert.ok(outputFiles[0]!.text.includes(only), only)
})
