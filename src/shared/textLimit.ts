/** The longest line that becomes a task, a step or a title. Longer text belongs in 暫存. */
export const MAX_TEXT = 2000

/** At the start of an error's message when text was too long (an IPC error keeps only its message). */
export const TOO_LONG = 'PERCH_TEXT_TOO_LONG'

const LIMIT = `最多 ${MAX_TEXT} 字。長文可以放「暫存」`

/** What to tell someone whose text is over the limit; null when it fits. */
export const tooLong = (text: string): string | null => (text.length > MAX_TEXT ? `太長了：${text.length} 字，${LIMIT}` : null)

/** Why saving failed: too long says so, since trying again would never help; anything else is `fallback`. */
export const failureText = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message.includes(TOO_LONG) ? `太長了，${LIMIT}` : fallback
