// The camera of the scripts of a mission.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord2D, Coord3D, G, Matrix3D, type Object as Thing, ObjectID, RTS, Vector3, View_CameraLockType, W3DView } from '../src/engine/all.ts'

/** Above 1 Zero Hour goes nearer and the first game looks down the more. In its first mission the camera of the raid looked past the tanks that were bombed. */
test('a camera that a script of the first game tilts stays where it is', () => {
  const was = RTS.GENERALS
  const place = (isFirst: boolean, pitch: number): number[] => {
    RTS.GENERALS = isFirst
    const transform = new Matrix3D(true), view: W3DView = Object.assign(Object.create(W3DView.prototype), {
      m_pos: new Coord3D(1000, 1000, 0), m_shakeOffset: new Coord2D(), m_shakerAngles: new Vector3(0, 0, 0), m_cameraOffset: new Coord3D(0, -300, 230), m_groundLevel: 10, m_zoom: 1, m_angle: 0, m_pitchAngle: 0, m_FXPitch: pitch,
    })
    view.buildCameraTransform(transform)
    const { X, Y, Z } = transform.Get_Translation()
    // The camera looks along its own -Z.
    return [X, Y, Z, transform.Row[10]!].map(number => Math.round(number * 100) / 100)
  }
  try {
    const [x, y, z, down] = place(true, 1), [tiltedX, tiltedY, tiltedZ, tiltedDown] = place(true, 1.8), nearer = place(false, 1.8)
    assert.deepEqual([tiltedX, tiltedY, tiltedZ], [x, y, z])
    assert.ok(tiltedDown! > down! + 0.1, `${tiltedDown} looks down more than ${down}`)
    assert.ok(nearer[1]! > y! + 50, 'Zero Hour goes nearer')
    assert.deepEqual(place(true, 0.5).slice(0, 3), place(false, 0.5).slice(0, 3))
  } finally { RTS.GENERALS = was }
})

test('the camera stays with whom it follows, however many frames a picture has', () => {
  const jet = { getPosition: () => at, isUsingAirborneLocomotor: () => false } as unknown as Thing, at = new Coord3D()
  const follow = (framesInAPicture: number, m_lockType: View_CameraLockType): number => {
    at.x = 0
    const view: W3DView = Object.assign(Object.create(W3DView.prototype), {
      m_pos: new Coord3D(), m_previousLookAtPosition: new Coord3D(), m_cameraLock: ObjectID.INVALID_ID, m_cameraLockDrawable: null, m_snapImmediate: false, m_lockType, m_lockDist: 10, m_shakeIntensity: 0, m_shakeOffset: new Coord2D(),
      setPosition(pos: Coord3D) { view.m_pos.set(pos) }, updateCameraMovements: () => false, setCameraTransform() {}, tellLook() {}, getAxisAlignedViewRegion() {}, adjustHeight: () => false,
    })
    Object.assign(G, {
      TheGameLogic: { findObjectByID: () => jet, isGamePaused: () => false, getFrame: () => 1 }, TheScriptEngine: { isTimeFrozenScript: () => false }, TheWritableGlobalData: { m_partitionCellSize: 40 }, TheTerrainRenderObject: { doesNeedFullUpdate: () => false },
      TheFramePacer: { getRanFrames: () => framesInAPicture }, TheGameEngine: null,
    })
    view.update() // It follows nobody yet.
    view.m_cameraLock = 1
    for (let frame = 0; frame < 12; frame += framesInAPicture) {
      at.x += 6 * framesInAPicture
      view.update()
    }
    return at.x - view.m_pos.x
  }
  for (const type of [View_CameraLockType.LOCK_TETHER, View_CameraLockType.LOCK_FOLLOW]) {
    const usual = follow(1, type), slow = follow(6, type)
    assert.ok(Math.abs(slow - usual) < 15, `${slow} behind it, and ${usual} with a picture for each frame`)
  }
})
