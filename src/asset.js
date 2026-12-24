// The portable build embeds the same public assets as data URLs.
export function asset(name) {
  return globalThis.KAIYUAN_FILES?.[name] || './' + name
}
