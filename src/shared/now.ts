import { ATTENTION_STATUSES } from './agents'
import { dayKey, daysBetween } from './day'
import { bucketOf, dueDayOf, isTopLevelWork, nextSteps, routineState, type ListSettings, type RoutineState } from './lists'
import { occurrencesOn, type Occurrence } from './schedule'
import type { AgentSession, Item } from './types'

export type NowSettings = ListSettings

export interface TodayEntry {
  readonly item: Item
  /** Days past the due date; 0 when not overdue. */
  readonly overdueDays: number
  readonly nextStep: Item | null
}

export interface RoutineEntry {
  readonly item: Item
  /** Null when the routine has never been done. */
  readonly daysSince: number | null
  /** Days beyond the wanted interval or date (0 = due today; negative inside a monthly reminder lead). */
  readonly overdueBy: number
  /** The interval, or the days between two dates of a monthly routine. */
  readonly cycleDays: number
  /** Monthly routines: the date it is due for. */
  readonly dueOn: string | null
}

/** A due routine as the lists show it. */
export const routineEntry = (s: RoutineState): RoutineEntry => ({
  item: s.item,
  daysSince: s.daysSince,
  overdueBy: -(s.dueIn ?? 0),
  cycleDays: Math.max(1, s.cycleDays ?? 1),
  dueOn: s.dueOn,
})

export interface NowView {
  readonly day: string
  readonly attention: readonly AgentSession[]
  readonly running: readonly AgentSession[]
  readonly today: readonly TodayEntry[]
  readonly routines: readonly RoutineEntry[]
  /** Fixed-time routines of today that have not ended yet. */
  readonly schedule: readonly Occurrence[]
  readonly inboxCount: number
  readonly staleCount: number
}

/** A session that stopped reporting this long ago is treated as gone, not running. */
const RUNNING_TTL_MS = 12 * 3_600_000
/** A session at work reports with every tool it uses; one that only reported within this of its start... */
const ONLY_START_MS = 60_000
/** ...and then nothing for this long never said that it ended. One long first command stays below it. */
const ONLY_START_SILENT_MS = 3 * 3_600_000

const wentSilentAtStart = (s: AgentSession, now: number): boolean =>
  s.status === 'running' &&
  s.endedAt === null &&
  Math.max(s.updatedAt, s.reopenedAt ?? 0) - s.startedAt < ONLY_START_MS &&
  now - s.updatedAt >= ONLY_START_SILENT_MS

/*
 * `cutoff` is the last restart (or sign-in): a session that last reported before it lost its
 * terminal then, so it is neither running nor waiting, whatever it said last.
 */

export const isRunning = (s: AgentSession, now: number, cutoff = 0): boolean =>
  s.status === 'running' && now - s.updatedAt < RUNNING_TTL_MS && s.updatedAt >= cutoff && !wentSilentAtStart(s, now)

/** Waiting on the person: still open, and not marked as seen since it started waiting. */
export const needsAttention = (s: AgentSession, cutoff = 0): boolean =>
  ATTENTION_STATUSES.has(s.status) &&
  s.attentionAt !== null &&
  s.endedAt === null &&
  s.updatedAt >= cutoff &&
  (s.acknowledgedAt === null || s.acknowledgedAt < s.attentionAt)

/** Finished, failed, stopped or closed, and nobody needs to look at it any more. */
export const isSettled = (s: AgentSession, now: number, cutoff = 0): boolean =>
  !needsAttention(s, cutoff) && !isRunning(s, now, cutoff)

/**
 * How a session that is no longer open went away. One last seen before the restart went with
 * it, even when Perch marked it closed later (這次都不要, a folder that was gone).
 */
export function endLabel(s: AgentSession, cutoff: number): '已關' | '關機時斷掉' | null {
  const lastActive = Math.max(s.updatedAt, s.reopenedAt ?? 0)
  if (lastActive < cutoff && (s.endedAt === null || s.endedAt >= cutoff)) return '關機時斷掉'
  return s.endedAt !== null ? '已關' : null
}

/** Closed this soon after its last answer... */
const ONE_SHOT_CLOSE_MS = 60_000
/** ...and this soon after it started. */
const ONE_SHOT_SPAN_MS = 10 * 60_000

/**
 * A run another program started for one answer (`claude -p`, scripts calling grok): it closed
 * within a minute of answering, less than ten minutes after it began.
 */
export const isOneShot = (s: AgentSession): boolean =>
  s.endedAt !== null && s.endedAt - s.updatedAt < ONE_SHOT_CLOSE_MS && s.endedAt - s.startedAt < ONE_SHOT_SPAN_MS

/**
 * A one-shot run, or one since the last restart that reported its start and never anything again
 * (killed, or its end was lost). Lists of what happened keep these apart from the person's own.
 */
export const isBackgroundRun = (s: AgentSession, now: number, cutoff = 0): boolean =>
  isOneShot(s) || (wentSilentAtStart(s, now) && s.updatedAt >= cutoff)

export function byUrgency(a: TodayEntry, b: TodayEntry): number {
  if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays
  const at = a.item.dueHasTime ? (a.item.dueAt ?? Infinity) : Infinity
  const bt = b.item.dueHasTime ? (b.item.dueAt ?? Infinity) : Infinity
  if (at !== bt) return at - bt
  const ap = a.item.priority ?? 1
  const bp = b.item.priority ?? 1
  if (ap !== bp) return ap - bp
  return a.item.createdAt - b.item.createdAt
}

/** Today's work, most urgent first, each with its next step. */
export function todayEntries(items: readonly Item[], day: string, settings: ListSettings): TodayEntry[] {
  const next = nextSteps(items)
  return items
    .filter((i) => isTopLevelWork(i) && bucketOf(i, day, settings) === 'today')
    .map((item) => {
      const dueDay = dueDayOf(item, settings.dayStartHour)
      const overdueDays = dueDay !== null && dueDay < day ? daysBetween(dueDay, day) : 0
      return { item, overdueDays, nextStep: next.get(item.id) ?? null }
    })
    .sort(byUrgency)
}

/** What the float shows: only things that concern today. */
export function buildNow(
  items: readonly Item[],
  sessions: readonly AgentSession[],
  now: number,
  settings: NowSettings,
  /** The last restart; sessions from before it are gone (see `isRunning`). */
  cutoff = 0,
): NowView {
  const day = dayKey(now, settings.dayStartHour)

  let inboxCount = 0
  let staleCount = 0
  for (const item of items.filter(isTopLevelWork)) {
    const bucket = bucketOf(item, day, settings)
    if (bucket === 'inbox') inboxCount++
    else if (bucket === 'old') staleCount++
  }

  const routines = items
    .filter((i) => i.kind === 'routine' && i.parentId === null)
    .map((i) => routineState(i, day, settings.dayStartHour))
    .filter((s) => s.isDue)
    .map(routineEntry)
    .sort((a, b) => b.overdueBy / b.cycleDays - a.overdueBy / a.cycleDays)

  return {
    day,
    attention: sessions.filter((s) => needsAttention(s, cutoff)).sort((a, b) => b.attentionAt! - a.attentionAt!),
    running: sessions.filter((s) => isRunning(s, now, cutoff)),
    today: todayEntries(items, day, settings),
    routines,
    schedule: occurrencesOn(items, day).filter((o) => o.endAt > now),
    inboxCount,
    staleCount,
  }
}
