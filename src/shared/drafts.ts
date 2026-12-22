/** The part of `localStorage` the drafts need. */
export interface DraftStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface Drafts {
  get(key: string): string | null
  /** Null forgets it. */
  set(key: string, text: string | null): void
}

/** The oldest go first past this many: drafts of tasks that no longer exist must not pile up. */
export const MAX_DRAFTS = 50

function readAll(storage: DraftStorage | null, storageKey: string): Map<string, string> {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(storageKey) ?? '[]')
    if (!Array.isArray(saved)) return new Map()
    return new Map(saved.filter((e): e is [string, string] => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'string'))
  } catch {
    return new Map()
  }
}

/**
 * Text typed but not saved yet, kept on this computer when its field goes away (another tab, a
 * closed window), under a name of its own for each window. Without working storage it lasts as
 * long as the window.
 */
export function createDrafts(storage: DraftStorage | null, name: string): Drafts {
  const storageKey = `perch.drafts.${name}`
  const kept = readAll(storage, storageKey)
  return {
    get: (key) => kept.get(key) ?? null,
    set(key, text) {
      kept.delete(key)
      if (text !== null) kept.set(key, text)
      for (const oldest of [...kept.keys()].slice(0, Math.max(0, kept.size - MAX_DRAFTS))) kept.delete(oldest)
      try {
        storage?.setItem(storageKey, JSON.stringify([...kept]))
      } catch {
        // Full or blocked storage: the copy in memory still covers changing tabs.
      }
    },
  }
}
