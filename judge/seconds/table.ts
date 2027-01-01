/** Says what compare.ts has found: on the screen with all names, in the repository without any, since these are the game's. */
import { writeFileSync } from 'node:fs'
import type { Comparison, Difference } from './compare.ts'

const ABOUT: Record<string, string> = {
  fire: 'Rate of fire, first shot, flight and harm, at each rank and with each upgrade', armour: 'Harm to each kind of armour', aim: 'First shot at what is behind, beside or far away; turrets', bonus: 'Each bonus of a weapon', notice: 'Who sees an enemy, and when he shoots',
  pause: 'What is loaded meanwhile', kill: 'Until somebody is dead', after: 'Fire, poison, sliding and disabling when the shooting is over', defend: 'Shooting down rockets, leading them away', rise: 'Ranks', drive: 'Setting off, speed, turning, stopping',
  leave: 'Driving on after shooting, packing up', march: 'Attacking on the way', fall: 'Falling', inside: 'Going in and out, shooting from inside', sortie: 'From the airfield and back, loading there', make: 'Units, from the click to the door', poor: 'Units with too little power', build: 'Buildings',
  research: 'Upgrades', sell: 'Selling', income: 'Money', heal: 'Healing by itself', mend: 'Healing and repair by others', hide: 'Hiding and being seen again', find: 'Finding who hides', die: 'Dying, wrecks', power: 'What special powers do', again: 'Until a power is ready again',
  see: 'What a power uncovers', chase: 'Shooting at who drives across', row: 'Four units one after the other', then: 'Orders while an ability is at work and after it', stand: 'Standing on mines', sneak: 'Thieves and saboteurs', life: 'How long fields, wrecks and crates stay', step: 'Mines, traps, crates',
}
const show = ({ here, there, unit }: Difference): string => `${[here, there].map(n => (Number.isNaN(n) ? 'nothing' : `${Number(n.toFixed(3))}${unit === 's' ? ' s' : ''}`)).join(' here, there ')}`
const part = (same: number, all: number): string => (all === 0 ? '-' : same === all ? 'all' : `${Math.floor((1000 * same) / all) / 10} of 100`)

export function tell({ same, byChance, differences, about, missing }: Comparison, to?: string): void {
  const all = same + differences.length, red = process.stdout.isTTY ? (text: string): string => `\x1b[31m${text}\x1b[0m` : (text: string): string => text
  console.log(`${same} of ${all} numbers are the same (${byChance} of them differ from game to game, and agree within that)${missing.length ? `, and ${missing.length} small games are missing` : ''}`)
  // First each thing once, with its worst, so that no long list of one hides the next.
  const seen = new Set<string>()
  for (const difference of differences) {
    const key = `${difference.about} ${difference.kind} ${difference.what}`
    if (seen.has(key)) continue
    seen.add(key)
    const more = differences.filter(({ about, kind, what }) => `${about} ${kind} ${what}` === key).length - 1
    console.log(red(`${difference.title}: ${difference.what}: ${show(difference)}${difference.isChance ? ', by chance?' : ''}${more ? `, and ${more} more like it` : ''}`))
  }
  for (const [name, { same, all }] of about) console.log(`${name.padEnd(10)} ${String(same).padStart(7)} of ${String(all).padStart(7)}  ${ABOUT[name] ?? ''}`)
  if (!to) return
  const rows = [...about].map(([name, { same, all }]) => {
    const worst = differences.find(({ about, worth }) => about === name && Number.isFinite(worth)), lost = differences.filter(({ about, worth }) => about === name && !Number.isFinite(worth)).length
    return `| ${ABOUT[name] ?? name} | ${all.toLocaleString('en')} | ${part(same, all)} | ${worst ? `${worst.unit === 's' ? `${(1000 * Math.abs(worst.there - worst.here)).toFixed(0)} ms` : `${((100 * Math.abs(worst.there - worst.here)) / Math.abs(worst.here)).toFixed(1)} of 100`}${lost ? `, and ${lost} happen in one of them only` : ''}` : lost ? `${lost} happen in one of them only` : ''} |`
  })
  writeFileSync(to, [`**${same.toLocaleString('en')} of ${all.toLocaleString('en')} things are the same.**`, '', '| What | Numbers | The same | The worst |', '|---|---:|---:|---|', ...rows, ''].join('\n'))
}
