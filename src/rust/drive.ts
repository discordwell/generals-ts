// What the engine in Rust has to know of a vehicle that it draws (rust/engine/src/lean.rs): how its locomotor lets it lean and how far it does by now, its treads and wheels, and which bones they and its turrets move. All of it comes back with the
// vehicle, and the client goes on from there.

import {
  type Drawable, DrawableLocoInfo, G, type Locomotor, LocomotorAppearance, ModelConditionInfo, type Object as Thing, type RenderObjClass, RenderObjClass_Material_Override, TREAD_LEFT, TREAD_RIGHT, W3DModelDraw, W3DOverlordTankDraw, W3DTankDraw, W3DTankTruckDraw, W3DTruckDraw,
  W3DVolumetricShadow,
} from '../engine/all.ts'

/** The places of `Drive`, one word each */
const NAMES = [
  'appearance', 'maxSpeed', 'accelPitchLimit', 'decelPitchLimit', 'bounceKick', 'pitchStiffness', 'rollStiffness', 'pitchDamping', 'rollDamping', 'pitchByZVel', 'thrustRoll', 'wobbleRate', 'maxWobble', 'minWobble', 'forwardVel', 'lateralVel', 'forwardAccel', 'lateralAccel',
  'uniformAxialDamping', 'maxWheelExtension', 'wheelTurnAngle', 'hasSuspension', 'rudderDegree', 'rudderRate', 'elevatorDegree', 'elevatorRate',
  'pitch', 'pitchRate', 'roll', 'rollRate', 'yaw', 'accelPitch', 'accelPitchRate', 'accelRoll', 'accelRollRate', 'overlapZVel', 'overlapZ', 'wobble', 'yawModulator', 'pitchModulator',
  'frontLeft', 'frontRight', 'rearLeft', 'rearRight', 'wheelAngle', 'framesAirborneCounter', 'framesAirborne',
  'treads', 'treadRate', 'treadPivot', 'treadDrive', 'treadLeft', 'treadRight', 'lookedX', 'lookedY',
  'wheelRate', 'slideRate', 'canSlide', 'turnsBack', 'frontTurned', 'rearTurned', 'midFrontTurned', 'midRearTurned', 'isSliding',
  'hasVolume', 'reach', 'lowest', 'seatX', 'seatY', 'seatZ',
] as const
type Name = (typeof NAMES)[number]
export const DRIVE_WORDS = NAMES.length
const at = Object.fromEntries(NAMES.map((name, place) => [name, place])) as Record<Name, number>
/** These are whole numbers, all others reals. */
const WHOLE: ReadonlySet<Name> = new Set(['appearance', 'hasSuspension', 'framesAirborneCounter', 'framesAirborne', 'treads', 'canSlide', 'turnsBack', 'isSliding', 'hasVolume'])

/** What of DrawableLocoInfo and of its wheels goes there and back, by its name here */
const LOCO = {
  pitch: 'm_pitch', pitchRate: 'm_pitchRate', roll: 'm_roll', rollRate: 'm_rollRate', yaw: 'm_yaw', accelPitch: 'm_accelerationPitch', accelPitchRate: 'm_accelerationPitchRate', accelRoll: 'm_accelerationRoll', accelRollRate: 'm_accelerationRollRate',
  overlapZVel: 'm_overlapZVel', overlapZ: 'm_overlapZ', wobble: 'm_wobble', yawModulator: 'm_yawModulator', pitchModulator: 'm_pitchModulator',
} as const satisfies Partial<Record<Name, keyof DrawableLocoInfo>>
const WHEELS = {
  frontLeft: 'm_frontLeftHeightOffset', frontRight: 'm_frontRightHeightOffset', rearLeft: 'm_rearLeftHeightOffset', rearRight: 'm_rearRightHeightOffset', wheelAngle: 'm_wheelAngle', framesAirborneCounter: 'm_framesAirborneCounter', framesAirborne: 'm_framesAirborne',
} as const satisfies Partial<Record<Name, keyof DrawableLocoInfo['m_wheelInfo']>>
const TURNED = { frontTurned: 'm_frontWheelRotation', rearTurned: 'm_rearWheelRotation', midFrontTurned: 'm_midFrontWheelRotation', midRearTurned: 'm_midRearWheelRotation' } as const

type Wheeled = W3DTruckDraw | W3DTankTruckDraw
const isWheeled = (module: W3DModelDraw): module is Wheeled => module.constructor === W3DTruckDraw || module.constructor === W3DTankTruckDraw
const isTank = (module: W3DModelDraw): module is W3DTankDraw => module.constructor === W3DTankDraw || module.constructor === W3DOverlordTankDraw
/** Whether Rust draws such a module as the client does. */
export function isDriven(module: W3DModelDraw): boolean {
  // Somebody who sits on it is drawn behind it, by where it is.
  if (module instanceof W3DOverlordTankDraw) return !module.getDrawable()!.getObject()?.getContain()?.friend_getRider()
  return module.constructor === W3DModelDraw || isTank(module) || isWheeled(module)
}

export interface Joint { bone: number; part: number; art: number }
const FRONT_WHEEL = 4, REAR_WHEEL = 5
export const BARREL = 6
/** Which bones move beside what its animation says, or null if one of them moves as Rust does not know. */
export function jointsOf(module: W3DModelDraw, robj: RenderObjClass): Joint[] | null {
  const joints: Joint[] = [], state = module.m_curState!
  const add = (bone: number, part: number, art = 0): void => { if (bone !== 0) joints.push({ bone, part, art }) }
  if (state.m_validStuff & ModelConditionInfo.TURRETS_VALID) for (const [which, turret] of state.m_turrets.entries()) {
    add(turret.m_turretAngleBone, which, turret.m_turretArtAngle)
    add(turret.m_turretPitchBone, 2 + which, turret.m_turretArtPitch)
  }
  if (isWheeled(module)) {
    if ((module instanceof W3DTruckDraw && module.m_cabBone !== 0) || (module instanceof W3DTankTruckDraw && module.m_midFrontLeftTireBone !== 0)) return null
    const pair = (left: number, right: number, kind: number, offset: number, turned: number): void => {
      if (left === 0) return
      add(left, kind | (offset << 3) | (turned << 6))
      add(right, kind | ((offset + 1) << 3) | (turned << 6))
    }
    pair(module.m_frontLeftTireBone, module.m_frontRightTireBone, FRONT_WHEEL, 0, 0)
    pair(module.m_rearLeftTireBone, module.m_rearRightTireBone, REAR_WHEEL, 2, 1)
    pair(module.m_midFrontLeftTireBone, module.m_midFrontRightTireBone, FRONT_WHEEL, 0, 2)
    pair(module.m_midRearLeftTireBone, module.m_midRearRightTireBone, REAR_WHEEL, 2, 3)
    if (module instanceof W3DTruckDraw) pair(module.m_midMidLeftTireBone, module.m_midMidRightTireBone, REAR_WHEEL, 2, 3)
  }
  const barrels = new Set<number>()
  for (const slot of state.m_weaponBarrelInfoVec) for (const { m_recoilBone } of slot) barrels.add(m_recoilBone)
  for (const bone of barrels) add(bone, BARREL, -(module.getRecoil(bone) ?? 0))
  const moved = new Set(joints.map(({ bone }) => bone))
  if (moved.size !== joints.length || !(robj.Get_HTree()?.Held_Bones ?? []).every(bone => moved.has(bone))) return null
  return joints.sort((a, b) => a.bone - b.bone)
}

/** The words of `Drive` and of its joints, or null if Rust cannot draw it. */
export function driveOf(draw: Drawable, thing: Thing, module: W3DModelDraw, robj: RenderObjClass): Uint32Array | null {
  const ai = thing.getAIUpdateInterface(), loco = ai?.getCurLocomotor() ?? null, joints = jointsOf(module, robj)
  if (!joints) return null
  const words = new Uint32Array(DRIVE_WORDS + 1 + 3 * joints.length), reals = new Float32Array(words.buffer)
  const put = (name: Name, value: number | boolean): void => void ((WHOLE.has(name) ? words : reals)[at[name]] = Number(value))
  if (loco) putLocomotor(put, loco)
  put('maxSpeed', ai?.getCurLocomotorSpeed() ?? 0)
  const info = draw.m_locoInfo ?? new DrawableLocoInfo()
  for (const name of Object.keys(LOCO) as (keyof typeof LOCO)[]) put(name, info[LOCO[name]])
  for (const name of Object.keys(WHEELS) as (keyof typeof WHEELS)[]) put(name, info.m_wheelInfo[WHEELS[name]])
  if (isTank(module)) {
    const data = module.getW3DTankDrawModuleData()
    putTreads(put, module, 1, data.m_treadAnimationRate, data.m_treadDriveSpeedFraction)
    put('treadPivot', data.m_treadPivotSpeedFraction)
    put('lookedX', module.m_lastDirection.x)
    put('lookedY', module.m_lastDirection.y)
  } else if (isWheeled(module)) {
    const data = module instanceof W3DTruckDraw ? module.getW3DTruckDrawModuleData() : module.getW3DTankTruckDrawModuleData()
    if (module instanceof W3DTankTruckDraw) putTreads(put, module, 2, module.getW3DTankTruckDrawModuleData().m_treadAnimationRate, module.getW3DTankTruckDrawModuleData().m_treadDriveSpeedFraction)
    if (module.m_frontLeftTireBone || module.m_rearLeftTireBone) put('wheelRate', data.m_rotationSpeedMultiplier)
    put('slideRate', data.m_powerslideRotationAddition)
    put('canSlide', module.canSlide())
    put('isSliding', module.m_isPowersliding)
    put('turnsBack', module instanceof W3DTruckDraw)
    for (const name of Object.keys(TURNED) as (keyof typeof TURNED)[]) put(name, TURNED[name] in module ? (module as unknown as Record<string, number>)[TURNED[name]]! : 0)
  }
  const seat = module.getW3DModelDrawModuleData().getAttachToDrawableBoneOffset(draw)
  if (seat) {
    put('seatX', seat.X)
    put('seatY', seat.Y)
    put('seatZ', seat.Z)
  }
  const shadow = robj.Own_Shadow
  if (shadow instanceof W3DVolumetricShadow && shadow.m_isEnabled && !shadow.m_isInvisibleEnabled) {
    put('hasVolume', true)
    put('reach', shadow.getReach(false))
    put('lowest', G.TheTerrainRenderObject!.getMinHeight())
  }
  words[DRIVE_WORDS] = joints.length
  for (const [number, { bone, part, art }] of joints.entries()) {
    const place = DRIVE_WORDS + 1 + 3 * number
    words[place] = bone
    words[place + 1] = part
    reals[place + 2] = art
  }
  return words
}
function putLocomotor(put: (name: Name, value: number | boolean) => void, loco: Locomotor): void {
  put('appearance', loco.getAppearance())
  put('accelPitchLimit', loco.getAccelPitchLimit())
  put('decelPitchLimit', loco.getDecelPitchLimit())
  put('bounceKick', loco.getBounceKick())
  put('pitchStiffness', loco.getPitchStiffness())
  put('rollStiffness', loco.getRollStiffness())
  put('pitchDamping', loco.getPitchDamping())
  put('rollDamping', loco.getRollDamping())
  put('pitchByZVel', loco.getPitchByZVelCoef())
  put('thrustRoll', loco.getThrustRoll())
  put('wobbleRate', loco.getWobbleRate())
  put('maxWobble', loco.getMaxWobble())
  put('minWobble', loco.getMinWobble())
  put('forwardVel', loco.getForwardVelCoef())
  put('lateralVel', loco.getLateralVelCoef())
  put('forwardAccel', loco.getForwardAccelCoef())
  put('lateralAccel', loco.getLateralAccelCoef())
  put('uniformAxialDamping', loco.getUniformAxialDamping())
  put('maxWheelExtension', loco.getMaxWheelExtension())
  put('wheelTurnAngle', loco.getWheelTurnAngle())
  put('hasSuspension', loco.hasSuspension())
  put('rudderDegree', loco.getRudderCorrectionDegree())
  put('rudderRate', loco.getRudderCorrectionRate())
  put('elevatorDegree', loco.getElevatorCorrectionDegree())
  put('elevatorRate', loco.getElevatorCorrectionRate())
}
function putTreads(put: (name: Name, value: number) => void, module: W3DTankDraw | W3DTankTruckDraw, kind: number, rate: number, drive: number): void {
  if (module.m_treadCount === 0) return
  put('treads', kind)
  put('treadRate', rate)
  put('treadDrive', drive)
  const [left, right] = treadsOf(module)
  put('treadLeft', left?.customUVOffset.X ?? 0)
  put('treadRight', right?.customUVOffset.X ?? 0)
}
/** Those whose offset stands in its row: CrateModels says that a tread which is not the right one is the left one. */
function treadsOf({ m_treads, m_treadCount }: W3DTankDraw | W3DTankTruckDraw): [RenderObjClass_Material_Override | null, RenderObjClass_Material_Override | null] {
  const all = m_treads.slice(0, m_treadCount)
  return [all.find(tread => tread.m_type === TREAD_LEFT) ?? all.find(tread => tread.m_type !== TREAD_RIGHT) ?? null, all.find(tread => tread.m_type === TREAD_RIGHT) ?? null].map(tread => tread?.m_materialSettings ?? null) as [RenderObjClass_Material_Override | null, RenderObjClass_Material_Override | null]
}

/** What of a vehicle can become another without another model, movement or locomotor, as numbers */
export interface DriveLooks { maxSpeed: number; treads: number; canSlide: boolean; hasVolume: boolean }
export function looksOfDrive(thing: Thing, module: W3DModelDraw, robj: RenderObjClass, looks: DriveLooks): boolean {
  const maxSpeed = thing.getAIUpdateInterface()?.getCurLocomotorSpeed() ?? 0, treads = isTank(module) || module instanceof W3DTankTruckDraw ? module.m_treadCount : 0, canSlide = isWheeled(module) && module.canSlide()
  const shadow = robj.Own_Shadow, hasVolume = shadow instanceof W3DVolumetricShadow && shadow.m_isEnabled && !shadow.m_isInvisibleEnabled
  const isSame = looks.maxSpeed === maxSpeed && looks.treads === treads && looks.canSlide === canSlide && looks.hasVolume === hasVolume
  looks.maxSpeed = maxSpeed
  looks.treads = treads
  looks.canSlide = canSlide
  looks.hasVolume = hasVolume
  return isSame
}

/** It is the client's again, as far as Rust has come with it. */
export function takeBack(words: Uint32Array, draw: Drawable, module: W3DModelDraw): void {
  const reals = new Float32Array(words.buffer, words.byteOffset, words.length), get = (name: Name): number => (WHOLE.has(name) ? words : reals)[at[name]]!
  if (draw.m_locoInfo || LEANS.has(get('appearance'))) {
    const info = (draw.m_locoInfo ??= new DrawableLocoInfo())
    for (const name of Object.keys(LOCO) as (keyof typeof LOCO)[]) info[LOCO[name]] = get(name)
    for (const name of Object.keys(WHEELS) as (keyof typeof WHEELS)[]) info.m_wheelInfo[WHEELS[name]] = get(name)
  }
  if (isTank(module) || module instanceof W3DTankTruckDraw) {
    const [left, right] = treadsOf(module)
    for (const { m_type, m_materialSettings } of module.m_treads.slice(0, module.m_treadCount)) m_materialSettings.customUVOffset.X = m_type === TREAD_RIGHT && right ? get('treadRight') : left ? get('treadLeft') : m_materialSettings.customUVOffset.X
  }
  if (isTank(module)) {
    module.m_lastDirection.x = get('lookedX')
    module.m_lastDirection.y = get('lookedY')
  }
  if (isWheeled(module)) for (const name of Object.keys(TURNED) as (keyof typeof TURNED)[]) if (TURNED[name] in module) (module as unknown as Record<string, number>)[TURNED[name]] = get(name)
}
const LEANS: ReadonlySet<number> = new Set([
  LocomotorAppearance.LOCO_WHEELS_FOUR, LocomotorAppearance.LOCO_MOTORCYCLE, LocomotorAppearance.LOCO_TREADS, LocomotorAppearance.LOCO_HOVER, LocomotorAppearance.LOCO_WINGS, LocomotorAppearance.LOCO_THRUST,
])
/** Whether the client leans such a one by its physics (Drawable::calcPhysicsXform). */
export const leans = (appearance: LocomotorAppearance): boolean => LEANS.has(appearance)
