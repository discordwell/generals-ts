// Words of a stranger that people read: the name of a pack, its author, one sentence, the title of a new thing.

/** In one line, without letters that nobody sees or that turn the line around, without halves of a letter, and with three marks upon one letter at most, so that it stays within its line. */
export const tidy = (text: string): string => text.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}]/gu, ' ').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()

/** Letters of other alphabets, digits and signs that look like one of ours. l and i are the same here. */
const TWINS: Record<string, string> = {
  а: 'a', в: 'b', е: 'e', з: 'e', и: 'n', і: 'i', ј: 'i', к: 'k', м: 'm', н: 'h', о: 'o', п: 'n', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ѕ: 's', ԝ: 'w', ш: 'w',
  α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', ω: 'w', ı: 'i', l: 'i', ł: 'i', ø: 'o', đ: 'd', 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '|': 'i', '!': 'i', '€': 'e',
}
const looked = (text: string, twins: Record<string, string>): string => [...text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()].map(letter => twins[letter] ?? letter).join('').replaceAll('vv', 'w')
/** Without digits and signs: 3A and 34 are no EA. */
const LETTERS = Object.fromEntries(Object.entries(TWINS).filter(([letter]) => /\p{L}/u.test(letter)))
/** Whether a name reads like the maker of the game, however it is written. Their guidelines for mods forbid it, and nobody shall take a pack for theirs. */
export function isLikeTheirs(name: string): boolean {
  return /eiectronicarts|westwood/.test(looked(name, TWINS).replace(/[^\p{L}\p{N}]/gu, '')) || /(?<![\p{L}\p{N}])e[.\-_·•*']{0,2}a(?![\p{L}\p{N}])/u.test(looked(name, LETTERS)) || /(?<![\p{L}\p{N}])[EЕΕ] [AАΑ](?![\p{L}\p{N}])/u.test(name.normalize('NFKC'))
}
