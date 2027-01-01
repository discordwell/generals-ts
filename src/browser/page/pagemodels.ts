// The models of our own that come with the page (docs/own-models.md). They lie beside its scripts, and one is fetched when the game first shows the model in whose place it stands.

/** What models.json has for each: the models of the game in whose place it stands, and its address. */
export interface PageModel { replaces: string[]; address: string }

/** Their addresses, by the names of the game's. */
export async function pageModels(): Promise<Map<string, string>> {
  const answer = await fetch(new URL('models.json', import.meta.url)).catch(() => null)
  const models = answer?.ok ? ((await answer.json()) as PageModel[]) : []
  return new Map(models.flatMap(({ replaces, address }) => replaces.map(name => [name, address] as const)))
}
