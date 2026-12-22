export interface Toast {
  readonly id: number
  readonly text: string
  /** When it appeared. */
  readonly at: number
  /** It carries a 復原 that has to stay reachable while it works. */
  readonly undo: boolean
}

/** How long a message is shown in full. */
export const FRESH_MS = 6000
/** The main process keeps an undo for a minute from the delete; the button goes a little before that. */
export const UNDO_SHOWN_MS = 57_000

const endOf = (t: Toast): number => t.at + (t.undo ? UNDO_SHOWN_MS : FRESH_MS)
const isFresh = (t: Toast, now: number): boolean => now < t.at + FRESH_MS

/** Plain messages replace each other; an undo never pushes out another undo. */
export const addToast = <T extends Toast>(list: readonly T[], next: T): T[] => [...list.filter((t) => t.undo || next.undo), next]

export const liveToasts = <T extends Toast>(list: readonly T[], now: number): T[] => list.filter((t) => now < endOf(t))

/** What is shown in full, and the older undos that wait behind one small button. */
export const splitToasts = <T extends Toast>(list: readonly T[], now: number): { fresh: T[]; older: T[] } => ({
  fresh: list.filter((t) => isFresh(t, now)),
  older: list.filter((t) => t.undo && !isFresh(t, now)),
})

/** The next moment a toast steps back or goes; null when nothing is shown. */
export function nextChange(list: readonly Toast[], now: number): number | null {
  const moments = list.flatMap((t) => [t.at + FRESH_MS, endOf(t)]).filter((at) => at > now)
  return moments.length ? Math.min(...moments) : null
}
