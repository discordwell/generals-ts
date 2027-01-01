/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: WaveGuideUpdate.cpp and WaveGuideUpdate.h.

import {
  AudioEventRTS, BridgeInfo, CommandSourceType, Coord2D, Coord3D, Cos, DamageInfo, DamageType, DeathType, DisabledType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValue, INI, KindOfType,
  LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, Matrix3D, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, ParticleSystemID,
  type ParticleSystemTemplate, Sin, StaticNameKey, TOPPLE_OPTIONS_NO_BOUNCE, TOPPLE_OPTIONS_NO_FX, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime,
  WaveGuideUpdate_MAX_SHAPE_EFFECTS as MAX_SHAPE_EFFECTS, WaveGuideUpdate_MAX_WAVEGUIDE_SHAPE_POINTS as MAX_WAVEGUIDE_SHAPE_POINTS, type Waypoint, type Xfer, XferMode, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('WaveGuideUpdate')

const PATH_EXTRA_DISTANCE = 10 * PATHFIND_CELL_SIZE_F

const makeShapePoints = (): Coord3D[] => Array.from({ length: MAX_WAVEGUIDE_SHAPE_POINTS }, () => new Coord3D())

// Of what update calls, and only GameLogic calls that.
const doShapeEffects_pos = new Coord3D()
const doShoreEffects_effectPoints = makeShapePoints()
const doDamage_v = new Coord3D()

const dataFieldParse: readonly FieldParse<WaveGuideUpdateModuleData>[] = [
  ['WaveDelay', INI.parseDurationReal, null, 'm_waveDelay'],
  ['YSize', INI.parseReal, null, 'm_ySize'],
  ['LinearWaveSpacing', INI.parseReal, null, 'm_linearWaveSpacing'],
  ['WaveBendMagnitude', INI.parseReal, null, 'm_waveBendMagnitude'],
  ['WaterVelocity', INI.parseVelocityReal, null, 'm_waterVelocity'],
  ['PreferredHeight', INI.parseReal, null, 'm_preferredHeight'],
  ['ShorelineEffectDistance', INI.parseReal, null, 'm_shorelineEffectDistance'],
  ['DamageRadius', INI.parseReal, null, 'm_damageRadius'],
  ['DamageAmount', INI.parseReal, null, 'm_damageAmount'],
  ['ToppleForce', INI.parseReal, null, 'm_toppleForce'],
  ['RandomSplashSound', INI.parseAudioEventRTS, null, 'm_randomSplashSound'],
  ['RandomSplashSoundFrequency', INI.parseInt, null, 'm_randomSplashSoundFrequency'],
  ['BridgeParticle', INI.parseParticleSystemTemplate, null, 'm_bridgeParticle'],
  ['BridgeParticleAngleFudge', INI.parseAngleReal, null, 'm_bridgeParticleAngleFudge'],
  ['LoopingSound', INI.parseAudioEventRTS, null, 'm_loopingSound'],
  [null, null, null, 0],
]

export class WaveGuideUpdateModuleData extends UpdateModuleData {
  /** delay in frames to start the wave from when we become enabled */
  m_waveDelay = 0
  /** size of object in Y */
  m_ySize = 0
  /** linear waves get created at this resolution across the object */
  m_linearWaveSpacing = 0
  /** for curved waveshape, larger # = more straight */
  m_waveBendMagnitude = 0
  /** (in distance per frame) this amount of force is applied to the water */
  m_waterVelocity = 0
  /** this is our preferred water height after the wave passes */
  m_preferredHeight = 0
  /** this far behind the wave we "hit" the shore */
  m_shorelineEffectDistance = 0
  /** damage distance from sample points to do damage */
  m_damageRadius = 0
  m_damageAmount = 0
  /** force strength we topple things with */
  m_toppleForce = 0
  /** random splash sound to play sometimes during the wave */
  m_randomSplashSound = new AudioEventRTS()
  /** number from 1-100 that must be above to play */
  m_randomSplashSoundFrequency = 0
  /** Particle system to play when the wave hits a bridge. The C++ does not set it: null, as all memory. */
  m_bridgeParticle: ParticleSystemTemplate | null = null
  /** angle to offset the bridge particle system */
  m_bridgeParticleAngleFudge = 0
  /** Sound that plays once wave guide is triggered. */
  m_loopingSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** The bytes of an array of Coord3D, as xferUser takes them. */
function xferShapePoints(xfer: Xfer, points: Coord3D[]): void {
  const data = new Float32Array(MAX_WAVEGUIDE_SHAPE_POINTS * 3)
  points.forEach((p, i) => data.set([p.x, p.y, p.z], i * 3))
  xfer.xferUser(data, data.byteLength)
  if (xfer.getXferMode() === XferMode.XFER_LOAD) {
    points.forEach((p, i) => {
      p.x = data[i * 3]!
      p.y = data[i * 3 + 1]!
      p.z = data[i * 3 + 2]!
    })
  }
}

/** Update module for the waver wave objects to create flooding. */
export class WaveGuideUpdate extends UpdateModule {
  /** frame we became active on */
  m_activeFrame = 0
  // water waves objects are disabled by default when they are created
  // doh, except that (for now) you can't disable something in its ctor
  m_needDisable = true
  /** set to TRUE after we're enabled and in motion */
  m_initialized = false
  /** array that will be our "shape" of sample points to affect the water */
  m_shapePoints = makeShapePoints()
  /** m_shapePoints transformed into current world coords */
  m_transformedShapePoints = makeShapePoints()
  /** particle effects on the wavefront */
  m_shapeEffects: ParticleSystemID[][] = Array.from({ length: MAX_WAVEGUIDE_SHAPE_POINTS }, () => Array.from({ length: MAX_SHAPE_EFFECTS }, () => ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID))
  m_shapePointCount = 0
  /** frame we last tried to play a splash sound on */
  m_splashSoundFrame = 0
  /** the final destination of the waveguide path */
  m_finalDestination = new Coord3D()

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new WaveGuideUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getWaveGuideUpdateModuleData(): WaveGuideUpdateModuleData {
    return this.getModuleData() as WaveGuideUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new WaveGuideUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, WaveGuideUpdateModuleData.buildFieldParse)
    return data
  }

  /** Start the waveguide moving along its waypoint path, bringing water destruction and havok upon the land */
  startMoving(): boolean {
    const waveGuide = this.getObject()!
    const data = this.getWaveGuideUpdateModuleData()

    const loopingSound = data.m_loopingSound.clone()
    loopingSound.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(loopingSound)

    const waypoint = G.TheTerrainLogic!.getWaypointByName('WaveGuide1')
    if (waypoint) {
      // traverse the entire waypoint path, there must be one link in the path, and
      // at any of the links there cannot be multiple choices of where to go next
      let verify: Waypoint | null = waypoint
      const met = new Set<Waypoint>()
      while (verify) {
        // can't have more than one link. A way that leads back into itself has no end: the original never comes out of it.
        if (verify.getNumLinks() > 1 || met.has(verify)) return false
        met.add(verify)

        // set our destination location to this waypoint position
        this.m_finalDestination.set(verify.getLocation()!)

        // on to the next
        verify = verify.getLink(0)
      }

      // there must be at least one link
      const next = waypoint.getLink(0)
      if (next === null) return false

      // get vector from first waypoint to next waypoint
      const v = new Coord2D()
      v.x = fround(next.getLocation()!.x - waypoint.getLocation()!.x)
      v.y = fround(next.getLocation()!.y - waypoint.getLocation()!.y)

      // turn vector into angle
      const angle = v.toAngle()

      // orient the waveguide the same direction
      waveGuide.setOrientation(angle)

      // get the ai update interface for the waveguide
      const ai = waveGuide.getAIUpdateInterface()
      if (ai) {
        // instantly move to waypoint location on the terrain
        const pos = new Coord3D()
        pos.x = waypoint.getLocation()!.x
        pos.y = waypoint.getLocation()!.y
        pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
        waveGuide.setPosition(pos)

        // follow the waypoint path here
        ai.aiFollowWaypointPath(waypoint, CommandSourceType.CMD_FROM_AI)

        // make sure it doesn't stop or slow down at each waypoint along the path if the path
        // we're following consists of multiple nodes
        ai.setPathExtraDistance(PATH_EXTRA_DISTANCE)
      }
    }

    return true // all is well
  }

  /** The wave guide has started moving ... this is called once */
  initWaveGuide(): boolean {
    // start the waveguide movement
    if (!this.startMoving()) return false // don't begin moving
    this.makeSpray()
    return true // all is well
  }

  /** What is seen of it from its beginning: all that the page does of initWaveGuide when the rules are in Rust. */
  makeSpray(): void {
    // compute the wave shape points
    this.computeWaveShapePoints()

    const wave1 = G.TheParticleSystemManager!.findTemplate('WaveSpray01')
    const wave2 = G.TheParticleSystemManager!.findTemplate('WaveSpray02')
    const wave3 = G.TheParticleSystemManager!.findTemplate('WaveSpray03')

    // create wavespray particle system and attach to object
    for (let i = 0; i < this.m_shapePointCount; i++) {
      this.createSpray(wave1, i, 0)
      this.createSpray(wave2, i, 1)

      // create spray 3 every few points across the wave
      if (i % 5 === 0) this.createSpray(wave3, i, 2)
    }
  }

  /** Stands three times in initWaveGuide in the C++. */
  createSpray(wave: ParticleSystemTemplate | null, i: number, j: number): void {
    const particleSys = G.TheParticleSystemManager!.createParticleSystem(wave)
    if (particleSys) {
      particleSys.setPosition(this.m_shapePoints[i]!)
      particleSys.attachToObject(this.getObject())
      this.m_shapeEffects[i]![j] = particleSys.getSystemID()
    }
  }

  /**
   * Build an array of points that will represent the wavefront. These points are created in local object space and can be put through the
   * transform matrix of the object to get the world position given the waveguides' current position and orientation.
   */
  computeWaveShapePoints(): void {
    const modData = this.getWaveGuideUpdateModuleData()

    const halfY = toInt(fround(modData.m_ySize / 2))

    // y is an Int, also after a spacing with a fraction
    for (let y = -halfY; y < halfY; y = toInt(fround(y + modData.m_linearWaveSpacing))) {
      // sanity
      if (this.m_shapePointCount >= MAX_WAVEGUIDE_SHAPE_POINTS) break

      // if there is a bend magnitude we will use a form of "y = x^2" to make a parabola
      // that forms the wavefront ... otherwise we just make a straight line
      const point = this.m_shapePoints[this.m_shapePointCount]!
      if (modData.m_waveBendMagnitude) point.x = fround(fround(-Math.imul(y, y) | 0) / modData.m_waveBendMagnitude)
      else point.x = 0
      point.y = fround(y)
      point.z = 0
      this.m_shapePointCount++
    }
  }

  /**
   * Given the current position and orientation of the wave guide, transform all the wave shape points so we can quickly access them for
   * multiple reasons
   */
  transformWaveShape(): void {
    const waveGuide = this.getObject()!

    for (let i = 0; i < this.m_shapePointCount; i++) {
      // transform the point
      const transformed = this.m_transformedShapePoints[i]!
      waveGuide.transformPoint(this.m_shapePoints[i]!, transformed)

      // the Z of the transformed point will be on the terrain
      transformed.z = G.TheTerrainLogic!.getGroundHeight(transformed.x, transformed.y)
    }
  }

  /** The particle systems that make up the wave shape need to maintain a position that is just above the ground */
  doShapeEffects(): void {
    const modData = this.getWaveGuideUpdateModuleData()

    const pos = doShapeEffects_pos
    for (let i = 0; i < this.m_shapePointCount; i++) {
      for (let j = 0; j < MAX_SHAPE_EFFECTS; j++) {
        // get the particle system here
        const particleSys = G.TheParticleSystemManager!.findParticleSystem(this.m_shapeEffects[i]![j]!)
        if (particleSys) {
          // we have the height of the terrain at this shape point in the transformed shape
          // point array ... just set the LOCAL position for the particle system to reflect
          // this Z *IF* that Z will not take us above the target water height
          if (this.m_transformedShapePoints[i]!.z < modData.m_preferredHeight) {
            particleSys.getPosition(pos)
            pos.z = this.m_transformedShapePoints[i]!.z
            particleSys.setPosition(pos)
          }
        }
      }
    }
  }

  /** Given all our sample points, make the wave go */
  doWaterMotion(): void {
    const modData = this.getWaveGuideUpdateModuleData()

    for (let i = 0; i < this.m_shapePointCount; i++) {
      // push up the water here
      const point = this.m_transformedShapePoints[i]!
      G.TheTerrainVisual!.addWaterVelocity(point.x, point.y, modData.m_waterVelocity, modData.m_preferredHeight)
    }
  }

  /** Any points in our wave that are on the shoreline that are close enough to the effect points for the shore will do those effects */
  doShoreEffects(): void {
    // this is expensive to do *all* the time
    if (G.TheGameLogic!.getFrame() & 0x1) return

    const waveGuide = this.getObject()!
    const modData = this.getWaveGuideUpdateModuleData()

    // setup an array of points just behind the front of the wave where the first wave
    // "crest" is rising up ... we will use these points to make collide with shore effects
    const effectPoints = doShoreEffects_effectPoints
    for (let i = 0; i < this.m_shapePointCount; i++) {
      // setup point to be a distance "behind" the wave shape points
      const effectPoint = effectPoints[i]!
      const shapePoint = this.m_shapePoints[i]!
      effectPoint.x = fround(shapePoint.x - modData.m_shorelineEffectDistance)
      effectPoint.y = shapePoint.y
      effectPoint.z = shapePoint.z

      // transform the point
      waveGuide.transformPoint(effectPoint, effectPoint)
    }

    // go across the shape of our wave ... when we detect a transition from underground to
    // above ground or vice verse, that is a shoreline ... play an effect between those points
    const left = G.TheParticleSystemManager!.findTemplate('WaveSplashLeft01')
    const right = G.TheParticleSystemManager!.findTemplate('WaveSplashRight01')
    let underWater = true
    for (let i = 0; i < this.m_shapePointCount; i++) {
      // get the point in question
      const point = effectPoints[i]!

      // get terrain height at this point
      const terrainZ = G.TheTerrainLogic!.getGroundHeight(point.x, point.y)

      // is the terrain at this point below or above the preferred water height
      if (terrainZ > modData.m_preferredHeight) {
        // if we were previously 'under' we are not any longer, this is a shore
        // note that we're ignoring the first point i = 0
        if (underWater && i !== 0) {
          const prevPoint = effectPoints[i - 1]! // the prev point is actually on the water so we'll use it

          const particleSystem = G.TheParticleSystemManager!.createParticleSystem(right)
          if (particleSystem) particleSystem.setPosition(prevPoint)
        }

        // we are now 'above'
        underWater = false
      } else {
        // if we were previously 'above' we are not any longer, this is a shore
        // note that we're ignoring the first point i = 0
        if (!underWater && i !== 0) {
          const particleSystem = G.TheParticleSystemManager!.createParticleSystem(left)
          if (particleSystem) particleSystem.setPosition(point)
        }

        // we are now 'under'
        underWater = true
      }
    }
  }

  /** Do damage to things that have fallen victim in the path of this enormous wave */
  doDamage(): void {
    const waveGuide = this.getObject()!
    const modData = this.getWaveGuideUpdateModuleData()

    // iterate over all our sample points and kill stuff around us
    for (let i = 0; i < this.m_shapePointCount; i++) {
      const transformed = this.m_transformedShapePoints[i]!

      // scan objects around us and do damage to objects we have "passed over" and are behind us
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
        transformed, modData.m_damageRadius, DistanceCalculationType.FROM_CENTER_2D, null)!
      const v = doDamage_v
      for (let obj = iter.first(); obj; obj = iter.next()) {
        // ignore all waveguide types
        if (obj.isKindOf(KindOfType.KINDOF_WAVEGUIDE)) continue

        // ignore bridge towers ... water waves will destroy bridges by colliding with
        // the actual bridge object in the *center* of the bridge, not the towers
        if (obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) continue

        // get other object position
        const objPos = obj.getPosition()!

        // only damage objects that are below the preferred height of the wave doing the damage,
        // bridges are an exception as their object is raised above the ground, but we'll
        // say the water is destroying the foundation of it
        if (objPos.z > modData.m_preferredHeight && !obj.isKindOf(KindOfType.KINDOF_BRIDGE)) continue

        // get the vector from us to the object
        v.x = fround(objPos.x - transformed.x)
        v.y = fround(objPos.y - transformed.y)
        v.z = 0 // forget Z, this is really a top down 2D calculation
        v.normalize()

        // Meant as the cosine of the angle between our forward direction and the vector to the object.
        // A fault of the C++: it takes the position of the point and not the direction.
        const angle = fround(fround(fround(v.x * transformed.x) + fround(v.y * transformed.y)) + fround(v.z * transformed.z))

        // we will only do damage if the object is "behind" the wave
        if (angle < 0) {
          // if object was not wet before we kill it and play effects
          if (!obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_WET)) {
            const splash = G.TheParticleSystemManager!.findTemplate('WaveHit01')

            // create particle system at position
            const particleSystem = G.TheParticleSystemManager!.createParticleSystem(splash)
            if (particleSystem) {
              // we will use the position of the shape point (in local space) with the
              // Z of the object we're killin
              const pos = new Coord3D()
              pos.x = this.m_shapePoints[i]!.x
              pos.y = this.m_shapePoints[i]!.y
              pos.z = obj.getPosition()!.z
              particleSystem.setPosition(pos)
              particleSystem.attachToObject(waveGuide)
            }

            // this object is now wet
            obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_WET))

            // some things can be toppled ... ooo, xtra special of us!
            const toppleVector = new Coord3D()
            toppleVector.x = fround(obj.getPosition()!.x - transformed.x)
            toppleVector.y = fround(obj.getPosition()!.y - transformed.y)
            toppleVector.z = 0
            obj.topple(toppleVector, modData.m_toppleForce, TOPPLE_OPTIONS_NO_BOUNCE | TOPPLE_OPTIONS_NO_FX)

            // do a lot of water damage
            const damageInfo = new DamageInfo()
            damageInfo.in.m_damageType = DamageType.DAMAGE_WATER
            damageInfo.in.m_deathType = DeathType.DEATH_FLOODED
            damageInfo.in.m_sourceID = waveGuide.getID()
            damageInfo.in.m_amount = modData.m_damageAmount
            obj.attemptDamage(damageInfo)

            // set flooded condition for model and turn off shadows cause we're inside water,
            // note that we want to do this after we damage the object so that we switch
            // off the shadows on the new model data loaded after damage is dealt
            const draw = obj.getDrawable()
            if (draw) {
              draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_FLOODED)
              draw.setShadowsEnabled(false)
            }

            // Temp demo hack, replace bridges destroyed with the special destroyed bridge art
            if (obj.isKindOf(KindOfType.KINDOF_BRIDGE)) {
              const ttn = G.TheThingFactory!.findTemplate('WaterWaveBridge')
              const newBridge = G.TheThingFactory!.newObject(ttn, null)

              if (newBridge) {
                let angle = 0

                // get the bridge represented by the object we're killing
                const oldBridge = G.TheTerrainLogic!.findBridgeAt(obj.getPosition())
                if (oldBridge) {
                  const bridgeInfo = new BridgeInfo()

                  // get the bridge info
                  oldBridge.getBridgeInfo(bridgeInfo)

                  // compute the angle of the object based on the angle of the bridge
                  const v = new Coord2D()
                  v.x = fround(bridgeInfo.to.x - bridgeInfo.from.x)
                  v.y = fround(bridgeInfo.to.y - bridgeInfo.from.y)
                  angle = v.toAngle()
                }

                // put new bridge looking object in the world
                newBridge.setPosition(obj.getPosition())
                newBridge.setOrientation(angle)

                // create and attach a wave hit bridge particle system to the new object
                const particleSystem = G.TheParticleSystemManager!.createParticleSystem(modData.m_bridgeParticle)
                if (particleSystem) {
                  const u = new Coord3D()
                  const x = new Coord3D()
                  const y = new Coord3D()
                  const z = new Coord3D()
                  const transform = new Matrix3D()

                  z.x = 0
                  z.y = 0
                  z.z = 1

                  // angle is rotated, because we computed from 'from' and 'to' points of
                  // the bridge going *across* the valley, not pointing *down* it
                  u.x = Cos(fround(angle + modData.m_bridgeParticleAngleFudge))
                  u.y = Sin(fround(angle + modData.m_bridgeParticleAngleFudge))
                  u.z = 0

                  Coord3D.crossProduct(z, u, y)
                  Coord3D.crossProduct(y, z, x)

                  transform.Set(
                    x.x, y.x, z.x, obj.getPosition()!.x,
                    x.y, y.y, z.y, obj.getPosition()!.y,
                    x.z, y.z, z.z, obj.getPosition()!.z,
                  )

                  particleSystem.setLocalTransform(transform)
                }

                // destroy the old bridge and bridge object
                G.TheTerrainLogic!.deleteBridge(oldBridge)
              }
            }
          }
        }
      }
      iter.destroy()
    }
  }

  override update(): UpdateSleepTime {
    const waveGuide = this.getObject()!

    if (this.m_needDisable) {
      this.m_needDisable = false
      this.getObject()!.setDisabled(DisabledType.DISABLED_DEFAULT)
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // do nothing if we're disabled
    if (waveGuide.isDisabled()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // get module data
    const modData = this.getWaveGuideUpdateModuleData()

    // set the frame we became active on if not set
    if (this.m_activeFrame === 0) this.m_activeFrame = G.TheGameLogic!.getFrame()

    // if we're waiting for a delay check it and get out of here
    if (fround((G.TheGameLogic!.getFrame() - this.m_activeFrame) >>> 0) < modData.m_waveDelay) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // when we become enabled we will start particle effects for our wave
    if (!this.m_initialized) {
      // start the effects we need
      if (!this.initWaveGuide()) {
        // initialization failed, destroy object and get out of here
        G.TheGameLogic!.destroyObject(this.getObject())
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }

      // we are now in motion
      this.m_initialized = true
    }

    // every half second we try to play a random splash sound
    if (fround((G.TheGameLogic!.getFrame() - this.m_splashSoundFrame) >>> 0) > LOGICFRAMES_PER_SECOND / 2) {
      // mark that we've had the opportunity to play
      this.m_splashSoundFrame = G.TheGameLogic!.getFrame()

      // pick a random number and play according to frequency
      if (GameLogicRandomValue(1, 100) > modData.m_randomSplashSoundFrequency) {
        const randomSplash = modData.m_randomSplashSound.clone()
        randomSplash.setObjectID(waveGuide.getID())
        G.TheAudio!.addAudioEvent(randomSplash)
      }
    }

    // transform the wave shape points once for the current position ... we have this array
    // because we access this data several times and don't want to recompute it every time
    this.transformWaveShape()

    // see if we are close enough to the end of our journey on the waypoint path
    const currentPos = waveGuide.getPosition()!
    const distSquared = PATH_EXTRA_DISTANCE * PATH_EXTRA_DISTANCE
    const vx = fround(this.m_finalDestination.x - currentPos.x)
    const vy = fround(this.m_finalDestination.y - currentPos.y)
    if (fround(fround(vx * vx) + fround(vy * vy)) <= distSquared) {
      const waveSplash = G.TheParticleSystemManager!.findTemplate('WaveSplash01')

      // create splash effect
      const particleSys = G.TheParticleSystemManager!.createParticleSystem(waveSplash)
      if (particleSys) particleSys.setLocalTransform(waveGuide.getTransformMatrix())

      // destroy object
      G.TheGameLogic!.destroyObject(waveGuide)

      // update the radar with the final new water levels
      G.TheRadar!.refreshTerrain(G.TheTerrainLogic)

      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // do wavefront effects
    this.doShapeEffects()

    // do water effects
    this.doWaterMotion()

    // do shore effects
    this.doShoreEffects()

    // do damage to things in our way
    this.doDamage()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_activeFrame'))
    xfer.xferBool(refTo(this, 'm_needDisable'))
    xfer.xferBool(refTo(this, 'm_initialized'))
    xferShapePoints(xfer, this.m_shapePoints)
    xferShapePoints(xfer, this.m_transformedShapePoints)

    const shapeEffects = Int32Array.from(this.m_shapeEffects.flat())
    xfer.xferUser(shapeEffects, shapeEffects.byteLength)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      for (let i = 0; i < MAX_WAVEGUIDE_SHAPE_POINTS; i++) for (let j = 0; j < MAX_SHAPE_EFFECTS; j++) this.m_shapeEffects[i]![j] = shapeEffects[i * MAX_SHAPE_EFFECTS + j]!
    }

    xfer.xferInt(refTo(this, 'm_shapePointCount'))
    xfer.xferUnsignedInt(refTo(this, 'm_splashSoundFrame'))
    xfer.xferCoord3D(this.m_finalDestination)
  }
}
