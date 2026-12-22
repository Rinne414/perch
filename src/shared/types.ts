export type ItemKind = 'task' | 'idea' | 'routine'

/** 0 = urgent, 1 = this week, 2 = later (same meaning as the original float). */
export type Priority = 0 | 1 | 2

/** One weekly time slot of a fixed routine, in local time. weekday: 0 = Sunday. */
export interface ScheduleSlot {
  readonly weekday: number
  /** "HH:MM" */
  readonly start: string
  /** "HH:MM"; earlier than the start means it ends the next day. */
  readonly end: string
}

/** A routine that happens at fixed times each week (work shifts, classes). */
export interface RoutineSchedule {
  readonly slots: readonly ScheduleSlot[]
  /** Minutes before a start to remind; null = never. */
  readonly remindMinutes: number | null
}

/** A routine due on fixed days of every month (bills, subscriptions). */
export interface MonthlyRule {
  /** Days of the month, 1-31, ascending; a day a month lacks (31 in April) means its last day. */
  readonly days: readonly number[]
  /** How many days before each date it starts showing and reminds; 0 = on the day. */
  readonly leadDays: number
}

export interface Item {
  readonly id: string
  readonly kind: ItemKind
  readonly title: string
  readonly notes: string | null
  /** Set on steps that break a bigger item down; the first open step is the item's "next step". */
  readonly parentId: string | null
  readonly sortOrder: number
  readonly priority: Priority | null
  readonly createdAt: number
  readonly updatedAt: number
  readonly dueAt: number | null
  /** False when only a date was given; the reminder then fires at the configured morning hour. */
  readonly dueHasTime: boolean
  /** Local day key (YYYY-MM-DD) the user picked this item for. */
  readonly plannedFor: string | null
  readonly doneAt: number | null
  /** Set when the user let it go ("不做了"): closed like a done item, but not counted as done. */
  readonly droppedAt: number | null
  /** How many times an unfinished plan rolled over to the next day. */
  readonly postponeCount: number
  /** Routines only: the gap the user wants between two completions. */
  readonly intervalDays: number | null
  /** Routines only: routines never finish, they only record their latest completion. */
  readonly lastDoneAt: number | null
  readonly notifiedAt: number | null
  /** Who wrote the item: "user", "import:legacy", "agent:<name>", "mcp". */
  readonly source: string
  /** Routines only: fixed weekly times. Such a routine has no interval and is never "due". */
  readonly schedule: RoutineSchedule | null
  /** Routines only: due on fixed days of every month, until done. Such a routine has no interval. */
  readonly monthly: MonthlyRule | null
  /** The folder of the agent project it belongs to (see the 專案 tab); null for most items. */
  readonly project: string | null
}

export interface NewItem {
  readonly kind: ItemKind
  readonly title: string
  readonly notes?: string | null
  readonly parentId?: string | null
  readonly priority?: Priority | null
  readonly dueAt?: number | null
  readonly dueHasTime?: boolean
  readonly plannedFor?: string | null
  readonly intervalDays?: number | null
  readonly lastDoneAt?: number | null
  readonly source?: string
  readonly schedule?: RoutineSchedule | null
  readonly monthly?: MonthlyRule | null
  readonly project?: string | null
}

export type ItemPatch = Partial<
  Pick<
    Item,
    | 'title'
    | 'notes'
    | 'priority'
    | 'dueAt'
    | 'dueHasTime'
    | 'plannedFor'
    | 'intervalDays'
    | 'schedule'
    | 'monthly'
    | 'sortOrder'
    | 'kind'
    | 'notifiedAt'
  >
>

export type TimelineEventType =
  | 'item.created'
  | 'item.done'
  | 'item.reopened'
  | 'item.dropped'
  | 'focus'
  | 'routine.done'
  | 'agent.status'
  | 'manual'
  | 'power.off'

export interface TimelineEvent {
  readonly id: number
  readonly at: number
  readonly type: TimelineEventType
  readonly title: string
  readonly itemId: string | null
  readonly agentSessionId: string | null
  readonly source: string
  readonly data: Record<string, unknown> | null
}

export type AgentStatus = 'running' | 'needs_input' | 'done' | 'failed' | 'cancelled'

export interface AgentSession {
  /** `${agent}:${sessionId}` */
  readonly id: string
  readonly agent: string
  readonly sessionId: string
  readonly cwd: string | null
  /**
   * What the session is called: the agent's own name for it (Claude Code's session title, the
   * one /resume lists), else its first prompt. Null for sessions recorded before names existed.
   */
  readonly name: string | null
  /** The latest prompt. */
  readonly title: string | null
  readonly status: AgentStatus
  readonly detail: string | null
  readonly startedAt: number
  readonly updatedAt: number
  /** When the session last started waiting on the user (needs input, finished, failed). */
  readonly attentionAt: number | null
  readonly acknowledgedAt: number | null
  /** When the session itself was closed, or found closed after a restart; null while it may still be open. */
  readonly endedAt: number | null
  /** When Perch last reopened it in a terminal after a restart. */
  readonly reopenedAt: number | null
}

/** One turn of an agent session: what the person asked and what the agent answered when it stopped. */
export interface AgentTurn {
  readonly id: number
  /** The `AgentSession.id` it belongs to. */
  readonly agentSessionId: string
  readonly startedAt: number
  /** The person's whole prompt; null when nobody typed one (session older than turns, a background notice, or a second reply). */
  readonly prompt: string | null
  /** When the agent last stopped in this turn; null while it has not. */
  readonly endedAt: number | null
  /** The agent's whole last message of the turn. A later reply never replaces it; it becomes a turn of its own. */
  readonly reply: string | null
  /** Length of the trimmed reply, 0 for none or blank: what the report pick compares. */
  readonly replyLen: number
}

/** A session at a glance, for a list of sessions. */
export interface SessionBrief {
  readonly agentSessionId: string
  /** The first prompt a person typed in the session. */
  readonly firstPrompt: string | null
  /** The latest prompt a person typed. */
  readonly latestPrompt: string | null
  /** The latest reply the agent gave, from whichever turn it came. */
  readonly latestReply: string | null
  /** When that reply was given. */
  readonly latestReplyAt: number | null
  /** Its report: the last real reply since the last typed prompt (see `pickReportTurn`). */
  readonly reportReply: string | null
  /** When that report was given. */
  readonly reportReplyAt: number | null
  /** How many prompts the person typed in it. */
  readonly promptCount: number
  /** How many turns Perch kept for it, typed or not; 0 for sessions recorded before turns existed. */
  readonly turnCount: number
}
