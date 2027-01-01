/** Writes the state of the port's simulation as tools/original/judge.patch does it with the reference's: XferJudge.h says what a dump is. */
import { asciiBytes, G, GetGameLogicRandomSeedCRC, Object as GameObject, RandomValue, wideBytes, Xfer, XferMode, type Coord3D, type Matrix3D, type Ref, type Snapshot } from '../src/engine/all.ts'

const BASIS = 2166136261 | 0

export class XferJudge extends Xfer {
  private sum = BASIS
  private detail = false
  private declare readonly out: (text: string) => void
  private text = ''
  private draws: string[] = []
  private declare readonly first: number
  private declare readonly last: number
  /** May be changed while it runs. */
  declare every: number
  private declare readonly from: number
  private declare readonly client: boolean
  private declare readonly countClient: boolean
  private declare readonly view: Snapshot | null

  /** `out` gets the text in large pieces. With `every` above 1 the blocks and objects come only in each frame that it divides, in those of `detail`, and in all beginning with `from`. With `client` also what the client puts into a saved game, and `view` in every frame. */
  constructor(out: (text: string) => void, detail: string | undefined, every = 1, from = Infinity, client = false, countClient = false, view: Snapshot | null = null) {
    super()
    this.m_xferMode = XferMode.XFER_SAVE
    this.out = out
    const range = /^(\d+)-(\d+)$/.exec(detail ?? '')
    this.first = range ? Number(range[1]) : 1
    this.last = range ? Number(range[2]) : 0
    this.every = every
    this.from = from
    this.client = client
    this.countClient = countClient
    this.view = view
    if (range) RandomValue.TheJudgeDrawLog = (kind, lo, hi, value) => { this.draws.push(`draw ${where()} ${kind} ${lo} ${hi} ${value}\n`) }
  }

  override close(): void {}
  override beginBlock(): number { return 0 }
  override endBlock(): void {}
  override skip(_dataSize: number): void {}
  finish(): void {
    this.write('end\n')
    this.out(this.text)
  }

  /** A stream would keep a whole game in memory, since nothing here waits. */
  private write(text: string): void {
    this.text += text
    if (this.text.length < 1 << 20) return
    this.out(this.text)
    this.text = ''
  }

  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    let sum = this.sum
    for (let i = 0; i < dataSize; i++) sum = Math.imul(sum ^ data[i]!, 16777619)
    this.sum = sum
    if (this.detail) this.write(`. ${where()} raw ${Array.from(data.subarray(0, dataSize), byte => byte.toString(16).padStart(2, '0')).join('')}\n`)
  }

  // The reference's dump hands these over in a form of its own.
  override xferAsciiString(text: Ref<string>): void {
    this.xferImplementation(asciiBytes(text.value), text.value.length)
  }
  override xferUnicodeString(text: Ref<string>): void {
    this.xferImplementation(wideBytes(text.value), text.value.length * 2)
  }
  override xferDrawableID(_id: Ref<number>): void {}
  override xferMatrix3D(mtx: Matrix3D): void {
    const rows = new Float32Array(12)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) rows[r * 4 + c] = mtx.at(r, c)
    this.xferImplementation(new Uint8Array(rows.buffer), 48)
  }
  override xferCoord3D(c: Coord3D): void {
    this.xferImplementation(new Uint8Array(new Float32Array([c.x, c.y, c.z]).buffer), 12)
  }

  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot === null) return
    if (!(snapshot instanceof GameObject)) return snapshot.xfer(this)
    const around = this.sum
    this.sum = BASIS
    snapshot.xfer(this)
    this.end('object', `${snapshot.getID()} ${snapshot.getTemplate()!.getName()}`)
    this.sum = around
  }

  private end(what: string, name: string): void {
    this.write(`${what} ${name} ${hex(this.sum)}\n`)
    this.sum = BASIS
  }

  protected scripts(): [string, Snapshot | null][] { return [['ScriptEngine', G.TheScriptEngine], ['SidesList', G.TheSidesList]] }

  /** To be called when a frame of the logic is done. */
  frame(): void {
    const now = G.TheGameLogic!.getFrame()
    this.detail = now >= this.first && now <= this.last
    this.write(`frame ${now} draws ${RandomValue.TheJudgeLogicDraws} seed ${hex(GetGameLogicRandomSeedCRC())}\n`)
    if (this.countClient) this.write(`client ${RandomValue.TheJudgeClientDraws}\n`)
    if (this.detail) this.write(this.draws.join(''))
    this.draws = []
    const whole = now % this.every === 0 || now >= this.from || this.detail
    for (const [name, block] of [...(!whole ? [] : [['TeamFactory', G.TheTeamFactory], ['Players', G.ThePlayerList], ['GameLogic', G.TheGameLogic], ...this.scripts(),
      ['Partition', G.ThePartitionManager],
      ...(this.client ? [['TerrainLogic', G.TheTerrainLogic], ['Radar', G.TheRadar], ['TacticalView', G.TheTacticalView], ['GameClient', G.TheGameClient], ['InGameUI', G.TheInGameUI]] : [])]), ...(this.view ? [['View', this.view]] : [])] as [string, Snapshot | null][]) {
      this.sum = BASIS
      this.xferSnapshot(block)
      this.end('block', name)
    }
  }
}

const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0')

/** The function that handed the field over or drew the number, for the comparison to name. It is asked a million times in some thirty frames, so no stack is written out as text. Only V8 can say it. */
export function where(): string {
  const usual = Error.prepareStackTrace
  let place = '?'
  Error.prepareStackTrace = (_, sites) => {
    const site = sites.find(at => !/(?:xfer|dump|randomvalue|rustturns)\.ts$/.test(at.getFileName() ?? ''))
    if (site) place = `${[site.getTypeName(), site.getFunctionName()].filter(Boolean).join('.')}@${site.getFileName()?.split('/').at(-1)}:${site.getLineNumber()}`
    return ''
  }
  const at = {} as { stack: string }
  Error.captureStackTrace?.(at, where)
  void at.stack
  Error.prepareStackTrace = usual
  return place
}
