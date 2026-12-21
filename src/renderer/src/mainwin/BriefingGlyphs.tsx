import type { SessionState } from '@shared/sessionState'

interface GlyphProps {
  readonly state: SessionState
  readonly size?: number
  readonly className?: string
}

/** The state shapes of 簡報: diamond waits, a play triangle runs, a dot is done, a ring was left, a cross failed. */
function shape(state: SessionState): React.JSX.Element {
  switch (state) {
    case 'waiting':
      return <path className="bf-g-wait" d="M9 1l8 8-8 8-8-8z" />
    case 'running':
      return <path className="bf-g-run" d="M3.5 2.2L16 9 3.5 15.8z" />
    case 'done':
      return <circle className="bf-g-done" cx="9" cy="9" r="7" />
    case 'unattended':
      return <circle className="bf-g-left" cx="9" cy="9" r="6" fill="none" strokeWidth="2.6" />
    case 'failed':
      return <path className="bf-g-fail" d="M3.5 3.5l11 11M14.5 3.5l-11 11" strokeWidth="3" strokeLinecap="round" />
  }
}

export function Glyph({ state, size = 14, className }: GlyphProps): React.JSX.Element {
  return (
    <svg className={className ?? 'bf-g'} aria-hidden="true" width={size} height={size} viewBox="0 0 18 18">
      {shape(state)}
    </svg>
  )
}

interface PanelProps {
  readonly id: string
  readonly title: string
  /** A short line on what the panel holds, after the title in a label's tone. */
  readonly hint?: string
  readonly count?: number
  /** `grow` lets the panel take the column's free height. */
  readonly variant?: 'grow'
  readonly children: React.ReactNode
}

/** One section of the deck: a heading with its count and hint, then the body. */
export function Panel({ id, title, hint, count, variant, children }: PanelProps): React.JSX.Element {
  return (
    <section className={['bf-pn', variant && `bf-pn--${variant}`].filter(Boolean).join(' ')} aria-labelledby={id}>
      <div className="bf-pn-h">
        <h2 id={id} tabIndex={-1}>
          {title}
        </h2>
        {count !== undefined && <span className="bf-n">{count}</span>}
        {hint && (
          <span className="bf-hint" title={hint}>
            {hint}
          </span>
        )}
      </div>
      <div className="bf-pn-b">{children}</div>
    </section>
  )
}
