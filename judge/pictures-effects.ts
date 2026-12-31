// Orders of judge/pictures.ts for single effects, and what the particles are in each frame. PicturesEffects.inl of the reference has the same, order for order, and explains them.

import type { Coord3D, DrawableID, Particle, Scorches } from '../src/engine/all.ts'

declare const Engine: typeof import('../src/engine/all.ts')

export interface EffectOrders {
  /** Whether it was one of these orders. */
  carryOut(what: string, rest: string): boolean
  /** Before each frame. */
  beginFrame(): void
  /** The part of a picture that is kept: left, top, width and height, 0 for all of it. */
  crop: number[]
  /** The lines of effects.txt since it was last asked. */
  take(): string
}

/** Makes them in the worker. */
export function prepareEffectOrders(): void {
  const { G, RandomValue } = Engine
  let lines: string[] = []
  let watched = ''
  let [watchFrom, watchTo] = [0, 0]
  let lasers: DrawableID[] = []

  const seedClient = (seed: number): void => {
    const kept = [RandomValue.theGameAudioSeed.slice(), RandomValue.theGameLogicSeed.slice(), RandomValue.theGameLogicBaseSeed] as const
    Engine.InitRandom(seed)
    RandomValue.theGameAudioSeed.set(kept[0])
    RandomValue.theGameLogicSeed.set(kept[1])
    RandomValue.theGameLogicBaseSeed = kept[2]
  }

  const { ParticleRows } = Engine
  /** Place, size, angle, opacity and colour. */
  const drawnOf = ({ m_row: row }: Particle): number[] => {
    const { f32, POS, SIZE, ANGLE_Z, ALPHA, COLOR } = ParticleRows
    return [POS, POS + 1, POS + 2, SIZE, ANGLE_Z, ALPHA, COLOR, COLOR + 1, COLOR + 2].map(field => f32[row + field]!)
  }
  const real = new Float32Array(1)
  const bits = new Uint32Array(real.buffer)
  const hex = (value: number): string => (value >>> 0).toString(16).padStart(8, '0')

  /** X Y Z of an order, Z above the ground. */
  const place = (x: string, y: string, z = '0'): Coord3D => {
    const pos = new Engine.Coord3D(Math.fround(Number(x)), Math.fround(Number(y)), 0)
    pos.z = Math.fround(Math.fround(Number(z)) + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))
    return pos
  }
  const makeObject = (name: string, pos: Coord3D): InstanceType<typeof Engine.Object> => {
    const obj = G.TheThingFactory!.newObject(G.TheThingFactory!.findTemplate(name), G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam())!
    obj.setPosition(pos)
    return obj
  }

  const orders: Record<string, (...words: string[]) => void> = {
    empty() {
      // Not reset(), after which numbers of systems that units still remember would be given out again.
      for (const sys of [...G.TheParticleSystemManager!.getAllParticleSystems()]) sys.destroy()
      const terrain = G.TheTerrainRenderObject!
      terrain.clearAllScorches()
      terrain.m_curNumScorchVertices = terrain.m_curNumScorchIndices = 0 // As the reference: Electronic Arts' code draws the marks until the next one comes.
      for (const id of lasers) {
        const draw = G.TheGameClient!.findDrawableByID(id)
        if (draw) G.TheGameClient!.destroyDrawable(draw)
      }
      lasers = []
    },
    seed(seed) { seedClient(Number(seed)) },
    particle(name, x, y, z) {
      const pos = place(x!, y!, z)
      const template = G.TheParticleSystemManager!.findTemplate(name!)
      if (template) G.TheParticleSystemManager!.createParticleSystem(template)?.setPosition(pos)
    },
    fx(name, x, y, z, x2, y2, z2) {
      const pos = place(x!, y!, z)
      const matrix = new Engine.Matrix3D()
      matrix.Make_Identity()
      matrix.Set_Translation(new Engine.Vector3(pos.x, pos.y, pos.z))
      Engine.FXList.doFXPos(G.TheFXListStore!.findFXList(name!), pos, matrix, 600, place(x2!, y2!, z2))
    },
    fxobj(name, template, x, y) { Engine.FXList.doFXObj(G.TheFXListStore!.findFXList(name!), makeObject(template!, place(x!, y!))) },
    laser(name, x, y, z, x2, y2, z2, frames) {
      const pos = place(x!, y!, z)
      const draw = G.TheThingFactory!.newDrawable(G.TheThingFactory!.findTemplate(name!))!
      draw.setPosition(pos)
      const update = draw.findClientUpdateModule(Engine.NAMEKEY('LaserUpdate')) as InstanceType<typeof Engine.LaserUpdate> | null
      update?.initLaser(null, null, pos, place(x2!, y2!, z2), '', Number(frames ?? 0))
      lasers.push(draw.getID())
    },
    scorch(type, radius, x, y) { G.TheGameClient!.addScorch(place(x!, y!), Math.fround(Number(radius)), Number(type) as Scorches) },
    power(template, name, x, y, x2, y2) {
      const obj = makeObject(template!, place(x!, y!))
      const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(name!)
      const module = obj.getSpecialPowerModule(power)
      if (!module) return console.log(`${template} has no power ${name}`)
      module.setReadyFrame(0)
      obj.doSpecialPowerAtLocation(power, place(x2!, y2!), Engine.INVALID_ANGLE, Engine.CommandOption.COMMAND_FIRED_BY_SCRIPT, true)
    },
    crop(...part) { effectOrders.crop = part.length < 4 ? [0, 0, 0, 0] : part.map(Number) },
    watch(name, from = '0', to = '0') {
      watched = name === 'off' ? '' : name!
      ;[watchFrom, watchTo] = [Number(from), Number(to)]
    },
    particles() {
      for (const sys of G.TheParticleSystemManager!.getAllParticleSystems()) {
        lines.push(`# ${sys.getTemplate()!.getName()} ${sys.getParticleTypeName()}\n`)
        for (let p = sys.getFirstParticle(); p; p = p.m_systemNext) lines.push(` ${drawnOf(p).map(value => Number(value.toPrecision(9)) + 0).join(' ')}\n`)
      }
    },
  }

  const effectOrders: EffectOrders = {
    crop: [0, 0, 0, 0],
    carryOut(what, rest) {
      const order = orders[what]
      order?.(...rest.split(/\s+/))
      return order !== undefined
    },
    beginFrame() {
      if (watched === '' || !G.TheParticleSystemManager) return
      let [sum, systems, particles] = [2166136261, 0, 0]
      for (const sys of G.TheParticleSystemManager.getAllParticleSystems()) {
        systems++
        for (let p = sys.getFirstParticle(); p; p = p.m_systemNext) {
          particles++
          for (const value of drawnOf(p)) {
            real[0] = value + 0
            sum = Math.imul(sum ^ bits[0]!, 16777619)
          }
        }
      }
      lines.push(`${watched} frame ${G.TheGameLogic!.getFrame()} systems ${systems} particles ${particles} sum ${hex(sum)} random ${hex(RandomValue.theGameClientSeed.reduce((a, b) => a ^ b))}\n`)
      if (G.TheGameLogic!.getFrame() >= watchFrom && G.TheGameLogic!.getFrame() <= watchTo) orders.particles!()
    },
    take: () => lines.splice(0).join(''),
  }
  ;(globalThis as unknown as { effectOrders: EffectOrders }).effectOrders = effectOrders
}
