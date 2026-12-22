/** What the pick needs to know about one turn, oldest first. */
export interface TurnShape {
  readonly id: number
  /** The person typed this turn's prompt. */
  readonly typed: boolean
  /** Characters of its reply; 0 when it has none. */
  readonly replyLength: number
  /** When the reply came; null when that is not known. */
  readonly endedAt: number | null
}

/** Without any typed prompt, this many of the latest turns are looked at. */
const UNTYPED_LOOKBACK = 8

/** A reply this short may be only an acknowledgement ("好，已記下")... */
const SHORT_REPLY = 40
/** ...and so is one below this share of the round's longest reply. */
const SHORT_SHARE = 0.25
/** Among short replies, one at least this share of the longest still says something new. */
const SHORT_ROUND_SHARE = 0.5
/** A long report and the shorter replies this soon after it belong together. */
const REPORT_SPAN_MS = 30 * 60_000

/** The later of two on a tie. */
const longestOf = (turns: readonly TurnShape[]): TurnShape => turns.reduce((best, t) => (t.replyLength >= best.replyLength ? t : best))

/** The report among one round's replies, oldest first. */
function reportOfRound(replies: readonly TurnShape[]): TurnShape {
  const longest = longestOf(replies)
  const saysSomething = (t: TurnShape): boolean =>
    t.replyLength >= longest.replyLength * (t.replyLength >= SHORT_REPLY ? SHORT_SHARE : SHORT_ROUND_SHARE)
  const lastAt = replies.findLastIndex(saysSomething)
  const last = replies[lastAt]
  const together = replies
    .slice(0, lastAt + 1)
    .filter((t) => t.endedAt === null || last.endedAt === null || last.endedAt - t.endedAt <= REPORT_SPAN_MS)
  return longestOf(together)
}

/**
 * Which turn holds a session's report. Not simply the latest reply: a background notice often
 * makes the agent answer again with one line after its real final report. Not simply the longest
 * either: an agent that works on for hours after one prompt leaves long replies its later ones
 * replace. So: among the turns from the last typed prompt onward, the last reply that says
 * something, or a longer one from the half hour before it, a tie going to the later one. When that
 * round has no reply yet (the agent is still working on it), the round before it counts. A
 * session without typed prompts uses its last 8 turns. Null when there is no reply at all.
 */
export function pickReportTurn(turns: readonly TurnShape[]): number | null {
  const typed = turns.flatMap((t, i) => (t.typed ? [i] : []))
  const rounds = typed.length ? typed : [Math.max(0, turns.length - UNTYPED_LOOKBACK)]
  for (let r = rounds.length - 1; r >= 0; r--) {
    const replies = turns.slice(rounds[r], rounds[r + 1] ?? turns.length).filter((t) => t.replyLength > 0)
    if (replies.length) return reportOfRound(replies).id
  }
  return null
}

/**
 * The text of a session's report among its whole turns, trimmed; null without any reply. It picks
 * from the stored lengths, as the briefing's query does, so both always land on the same turn.
 */
export function reportText(turns: readonly { id: number; prompt: string | null; reply: string | null; replyLen: number; endedAt: number | null }[]): string | null {
  const id = pickReportTurn(turns.map((t) => ({ id: t.id, typed: t.prompt !== null, replyLength: t.replyLen, endedAt: t.endedAt })))
  return turns.find((t) => t.id === id)?.reply?.trim() ?? null
}
