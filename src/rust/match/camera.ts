// While somebody watches a match of computers the camera goes where the director (director.ts) wants to look. Whoever scrolls, turns the wheel or clicks on the radar has it until he gives it back.

import { Comfort, Coord3D, G, Region3D } from '../../engine/all.ts'
import { Director, type Fight, type Place, type Stands, steady } from './director.ts'

/** So many of them the list names. */
const FIGHTS = 3

const seconds = (): number => performance.now() / 1000

export class Camera {
  /** The player has it. */
  isPlayers = false
  private readonly director: Director
  private readonly onTaken: () => void
  private isSteering = false
  /** What the player has chosen */
  private scrollsAtEdge = false

  /** The view is the player's again, as it was before. */
  readonly end: () => void

  /** `visit`: a base to look at while nobody fights. */
  constructor(visit: () => Place | null, onTaken: () => void) {
    this.onTaken = onTaken
    const all = new Region3D(), view = G.TheTacticalView!
    G.TheTerrainLogic!.getExtent(all)
    // In flight it goes higher than a player's, and he may too.
    const usual = view.m_maxHeightAboveGround, { m_cameraHeight, m_edgeScroll } = Comfort, steered: string[] = []
    this.end = () => {
      for (const name of steered) Reflect.deleteProperty(view, name)
      Object.assign(Comfort, { m_cameraHeight, m_edgeScroll })
      view.limitHeight()
    }
    Comfort.m_cameraHeight = 1.5
    view.limitHeight()
    const high = view.m_maxHeightAboveGround
    this.director = new Director(all.hi.x, all.hi.y, { near: 0.87 * usual, low: usual, usual: Math.min(1.3 * usual, high), high }, visit, visit() ?? view.getPosition_void(), seconds())
    const taken = <K extends 'scrollBy' | 'lookAt' | 'zoomBy' | 'setAngle' | 'setPitch' | 'setLocation'>(name: K, counts = (..._: unknown[]): boolean => true): void => {
      const own = (view[name] as (...words: unknown[]) => void).bind(view)
      steered.push(name)
      Object.assign(view, { [name]: (...words: unknown[]) => {
        if (!this.isSteering && counts(...words)) this.take()
        own(...words)
      } })
    }
    taken('scrollBy', by => (by as Coord3D).x !== 0 || (by as Coord3D).y !== 0)
    for (const name of ['lookAt', 'zoomBy', 'setAngle', 'setPitch', 'setLocation'] as const) taken(name)
    this.step()
  }

  private take(): void {
    if (this.director.isFlying) this.director.comeFrom(G.TheTacticalView!.getPosition_void())
    if (this.isPlayers) return
    this.isPlayers = true
    Comfort.m_edgeScroll = this.scrollsAtEdge
    this.onTaken()
  }
  /** The player gives it back. */
  follow(): void {
    this.isPlayers = false
    this.director.comeFrom(G.TheTacticalView!.getPosition_void())
  }
  /** To this place, where it stays. */
  show(to: Place): void {
    this.take()
    this.director.comeFrom(G.TheTacticalView!.getPosition_void())
    this.director.fly(to, seconds())
  }

  crowd(all: Iterable<Stands>): void { this.director.crowd(all) }
  /** The largest ones, for the list beside the picture. */
  fights: readonly Fight[] = []
  lookForFights(): void { this.fights = steady(this.fights, this.director.fights(FIGHTS)).slice(0, FIGHTS) }
  /** See there. */
  get places(): number { return this.director.places }
  see(at: Place, much: number): void { this.director.see(at, much) }
  launch(to: Place): void { if (!this.isPlayers) this.director.launch(to, seconds()) }

  /** Before each picture */
  step(): void {
    if (this.isPlayers && !this.director.isFlying) return
    // A mouse that lies at the edge of the picture does not mean anything while somebody only watches.
    if (!this.isPlayers && Comfort.m_edgeScroll) {
      this.scrollsAtEdge = true
      Comfort.m_edgeScroll = false
      if (G.TheLookAtTranslator!.m_isScrolling) G.TheLookAtTranslator!.stopScrolling()
    }
    const view = G.TheTacticalView!, { x, y, height } = this.director.step(seconds())
    this.isSteering = true
    view.m_heightAboveGround = Math.fround(height)
    view.lookAt(new Coord3D(Math.fround(x), Math.fround(y), 0))
    this.isSteering = false
  }
}
