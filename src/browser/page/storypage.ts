// The campaign of a pack on the page (docs/campaigns.md): over the menu of the game its missions, as far as somebody has come, and before each one its words, its picture and its voice. How far he has come stays in his browser.

import { type Carried, NOTHING } from '../../editor/carry.ts'
import type { Campaign, Mission } from '../../packs/campaign.ts'
import type { Link } from '../link.ts'
import { pictureFor } from './brand.ts'
import { make, press, wear } from './edit/look.ts'
import { ofBrowser } from './kept.ts'
import type { BeginStory, FromStory } from './story.ts'

const STYLE = `
.campaign { position: absolute; inset: 0; z-index: 2; overflow: auto; background: #10100ef2; pointer-events: auto }
.campaign[hidden] { display: none }
.campaign > div { box-sizing: border-box; display: grid; align-content: center; gap: 1.4rem; max-width: 62rem; min-height: 100%; margin: 0 auto; padding: 2rem 1.6rem }
.campaign h2 { margin: 0; font-size: 1.9rem; line-height: 1.15; text-wrap: balance; overflow-wrap: anywhere }
.campaign p { margin: 0; max-width: 34rem; line-height: 1.55; overflow-wrap: anywhere }
.campaign p + p { margin-top: .8rem }
.campaign .both h2 { margin-bottom: .9rem }
.campaign small { color: var(--dim) }
.campaign .both { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; align-items: start }
.campaign .both:not(:has(img)) { grid-template-columns: 1fr }
.campaign img { width: 100%; max-height: 60dvh; object-fit: cover; border-radius: .5rem }
.campaign ol { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; max-width: 34rem }
.campaign li button { display: flex; justify-content: space-between; gap: 1rem; width: 100%; padding: .6rem .8rem; text-align: left }
.campaign li button[aria-pressed=true] { border-color: var(--mark) }
.campaign .acts { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center }
.campaign .acts select { padding: .45rem .6rem; border: 1px solid var(--edge); border-radius: .3rem; background: #131310; color: inherit; font: inherit }
.campaign .wrong { color: #ff9c7a }
.campaign-back { position: absolute; top: .6rem; left: 50%; transform: translateX(-50%); z-index: 2 }
.campaign-back[hidden] { display: none }
@media (max-width: 44rem) { .campaign .both { grid-template-columns: 1fr } }
`
const LEVELS = ['Easy', 'Medium', 'Hard']

/** How far somebody is: each mission that he has come to, with what he brought along, in the order in which he came. */
interface Progress { level: number; reached: [key: string, carried: Carried][]; isOver: boolean }

class Kept {
  private declare readonly name: string
  constructor(author: string, name: string) { this.name = `story ${author}/${name}` }
  read(): Progress | null {
    const read = ofBrowser.read<Progress>(this.name)
    return read && Array.isArray(read.reached) ? read : null
  }
  write(progress: Progress): void { ofBrowser.set(this.name, JSON.stringify(progress)) }
}

export class StoryPage {
  private declare readonly link: Link
  private readonly root = make('section', { className: 'campaign', hidden: true })
  private readonly back = press('', () => this.showList())
  private story: Extract<FromStory, { is: 'here' }> | null = null
  private kept: Kept | null = null
  private progress: Progress = { level: 1, reached: [], isOver: false }
  private chosen = ''
  private voice: HTMLAudioElement | null = null
  private isInMenu = false
  private canInvite = false
  /** The score of the last mission is done with, and the game waits. */
  private isWaiting = false

  constructor(link: Link, canvas: HTMLCanvasElement) {
    this.link = link
    wear('campaign', STYLE)
    this.back.className = 'campaign-back'
    this.back.hidden = true
    canvas.after(this.root, this.back)
    link.on<FromStory>('story', words => this.hear(words))
    // The game hears nothing of what is done here.
    for (const kind of ['mousedown', 'mousemove', 'mouseup', 'wheel', 'contextmenu', 'keydown', 'keyup'] as const) this.root.addEventListener(kind, event => event.stopPropagation())
  }
  end(): void {
    this.hush()
    this.root.remove()
    this.back.remove()
  }

  private hear(words: FromStory): void {
    switch (words.is) {
      case 'none':
        this.story = null
        return this.close()
      case 'here': {
        this.story = words
        this.kept = new Kept(words.author, words.name)
        const { missions, first } = words.campaign, old = this.kept.read()
        // A new version of the pack may have other missions.
        this.progress = old ?? { level: 1, reached: [], isOver: false }
        this.progress.reached = this.progress.reached.filter(([key]) => missions.has(key))
        if (this.progress.reached.length === 0) this.progress.reached.push([first, NOTHING])
        this.chosen = this.progress.reached.at(-1)![0]
        this.back.textContent = words.name
        return
      }
      case 'menu':
        this.isInMenu = words.isIn
        this.canInvite = words.canInvite
        if (words.isIn) this.showList()
        else if (!this.isWaiting) this.close()
        return
      case 'ended': {
        if (words.next === '') this.progress.isOver = true
        else if (words.next !== words.key) this.reach(words.next, words.carried)
        this.progress.level = words.difficulty
        this.kept?.write(this.progress)
        return
      }
      case 'before':
        this.isWaiting = true
        return this.showBriefing(words.key)
      case 'failed': return this.showList(words.why)
    }
  }
  /** Whoever comes to a mission once more comes with what he has now, and it is his newest. */
  private reach(key: string, carried: Carried): void {
    this.progress.reached = [...this.progress.reached.filter(([old]) => old !== key), [key, carried]]
    this.chosen = key
  }
  private get campaign(): Campaign { return this.story!.campaign }
  private hush(): void {
    this.voice?.pause()
    this.voice = null
  }
  private close(): void {
    this.hush()
    this.root.hidden = true
    this.back.hidden = !this.story || !this.isInMenu
  }
  private show(...parts: (Node | null)[]): void {
    this.hush()
    this.root.replaceChildren(make('div', {}, ...parts))
    this.root.hidden = false
    this.back.hidden = true
    this.root.querySelector<HTMLElement>('button.main')?.focus({ preventScroll: true })
  }

  /** Where he is, and every mission that he has come to */
  private showList(why = ''): void {
    if (!this.story) return
    const { name } = this.story, { missions } = this.campaign, { reached, isOver } = this.progress, level = make('select', { ariaLabel: 'How hard' }, ...LEVELS.map((text, value) => make('option', { value: String(value), textContent: text })))
    level.value = String(this.progress.level)
    level.onchange = () => {
      this.progress.level = Number(level.value)
      this.kept?.write(this.progress)
    }
    const main = press(isOver ? 'Play it again' : reached.length > 1 ? 'Go on' : 'Begin', () => this.showBriefing(this.chosen))
    main.className = 'main'
    this.show(make('h2', { textContent: name }), make('small', { textContent: isOver ? 'You have come to its end.' : reached.length > 1 ? `You have come to ${reached.length} of its ${missions.size} missions.` : `${missions.size} ${missions.size === 1 ? 'mission' : 'missions'}` }),
      reached.length > 1 ? make('ol', {}, ...reached.map(([key]) => {
        const mission = missions.get(key)!, button = make('button', { type: 'button', ariaPressed: String(key === this.chosen), onclick: () => { this.chosen = key; this.showList() }, ondblclick: () => this.showBriefing(key) }, mission.name)
        return make('li', {}, button)
      })) : null,
      why === '' ? null : make('p', { className: 'wrong', textContent: why }), make('div', { className: 'acts' }, main, level, this.canInvite ? press('With friends', () => this.invite(), 'In a room of your own: send them its link') : null, press('Menu of the game', () => this.close())))
  }
  private invite(): void {
    this.close()
    this.link.send('with friends')
  }
  /** What stands before a mission */
  private showBriefing(key: string): void {
    const mission = this.campaign.missions.get(key)
    if (!mission) return this.showList()
    const begin = press('Begin', () => this.begin(mission)), { text, picture, voice } = mission.briefing, { files } = this.story!, image = pictureFor(files.get(picture))
    begin.className = 'main'
    this.chosen = key
    this.show(make('div', { className: 'both' }, make('div', {}, make('h2', { textContent: mission.name }), ...text.split(/\n{2,}/).filter(part => part !== '').map(part => make('p', { textContent: part }))), image),
      make('div', { className: 'acts' }, begin, press('Back', () => this.leave())))
    const spoken = files.get(voice)
    if (!spoken) return
    const address = URL.createObjectURL(new Blob([spoken])), sound = this.voice = new Audio(address)
    for (const over of ['ended', 'error', 'pause'] as const) sound.addEventListener(over, () => URL.revokeObjectURL(address), { once: true })
    void sound.play().catch(() => {}) // Without a click the browser may say no, and the words stand there.
  }
  private leave(): void {
    if (this.isWaiting) {
      this.isWaiting = false
      this.link.send('leave story')
    }
    this.showList()
  }
  private begin({ key }: Mission): void {
    const [, carried = NOTHING] = this.progress.reached.find(([one]) => one === key) ?? []
    this.isWaiting = false
    this.isInMenu = false
    this.close()
    this.link.send('begin story', { key, carried, difficulty: this.progress.level } satisfies BeginStory)
  }
}
