import { Fragment, useState } from 'react'
import { durationLabel, durationParts, stampLabel, type BriefingPayload } from '@shared/briefing'
import { clock } from '@shared/format'
import type { Lane, LaneBar, LanesView } from '@shared/lanes'
import type { SessionState } from '@shared/sessionState'
import { useSelection, type DeckGroup } from './briefingDeck'
import { Glyph } from './BriefingGlyphs'
import { LogPanel } from './BriefingLog'
import { SaveDayButton } from './BriefingSave'

/** A tick label this close to the right edge would run into 現在; on a short ruler (see .bf-tk--late) from earlier on. */
const LAST_LABEL_AT = 0.88
const LATE_LABEL_AT = 0.76
/** More lanes than this scroll inside the band. */
const SHOWN_LANES = 14

const pct = (v: LanesView, at: number): number => (100 * (at - v.from)) / Math.max(1, v.to - v.from)
const place = (v: LanesView, from: number, to: number): React.CSSProperties => ({ left: `${pct(v, from)}%`, width: `${Math.max(0, pct(v, to) - pct(v, from))}%` })

function barTitle(bar: LaneBar, b: BriefingPayload): string {
  const start = stampLabel(bar.start, b.at, b.dayStartHour)
  const span = durationLabel(bar.to - bar.start)
  return bar.open && !bar.silent ? `${start} 到現在，做了 ${span}` : `${start} 到 ${stampLabel(bar.to, b.at, b.dayStartHour)}，做了 ${span}`
}

const END_GLYPH = { done: 'done', wait: 'waiting', fail: 'failed' } as const

function LaneRow({ lane, b }: { lane: Lane; b: BriefingPayload }): React.JSX.Element {
  const { selected, select } = useSelection()
  const v = b.lanes
  return (
    <div className={`bf-lane${selected === lane.id ? ' bf-sel' : ''}`} data-lane={lane.id} onClick={() => select(lane.id)}>
      <button className="bf-lane-nm" aria-pressed={selected === lane.id} title={`${lane.name}：看它的報告`}>
        <Glyph state={lane.state} />
        <span className="bf-nm">{lane.name}</span>
      </button>
      <div className="bf-tr">
        {lane.bars.map((bar) => (
          <Fragment key={bar.start}>
            <i className={`bf-bar bf-bar--${lane.state}${bar.pre ? ' bf-bar--pre' : ''}`} style={place(v, bar.from, bar.to)} title={barTitle(bar, b)} />
            {bar.silent && (
              <i className="bf-silent" style={place(v, bar.silent.from, bar.silent.to)} title={`${stampLabel(bar.silent.from, b.at, b.dayStartHour)} 之後沒有回報`} />
            )}
          </Fragment>
        ))}
        {lane.holdFrom !== null && <i className="bf-hold" style={place(v, lane.holdFrom, v.to)} />}
        {lane.end && (
          <span className={`bf-mk bf-mk--${lane.end.kind}`} style={{ left: `${pct(v, lane.end.at)}%` }}>
            <Glyph state={END_GLYPH[lane.end.kind]} size={lane.end.kind === 'wait' ? 15 : 12} />
          </span>
        )}
      </div>
      <span className={`bf-t${lane.state === 'waiting' ? ' bf-t--wait' : ''}`}>{lane.time}</span>
    </div>
  )
}

function Ruler({ v }: { v: LanesView }): React.JSX.Element {
  return (
    <div className="bf-ruler" aria-hidden="true">
      <span />
      <div className="bf-tr">
        {v.ticks
          .filter((t) => t.label)
          .map((t) => {
            const at = pct(v, t.at) / 100
            return (
              <i key={t.at} className={`bf-tk${at > LATE_LABEL_AT ? ' bf-tk--late' : ''}`} style={{ left: `${at * 100}%` }}>
                {at <= LAST_LABEL_AT && <span>{t.label}</span>}
              </i>
            )
          })}
        <i className="bf-tk bf-tk--now" style={{ left: '100%' }}>
          <span>現在 {clock(v.to)}</span>
        </i>
      </div>
      <span />
    </div>
  )
}

/** The away stretch as a lighter band, the faint hour lines and the 現在 line, under the bars. */
function Underlay({ b }: { b: BriefingPayload }): React.JSX.Element {
  const v = b.lanes
  const { away } = b
  return (
    <div className="bf-lanes-under" aria-hidden="true">
      {away && <div className="bf-away-band" style={place(v, Math.max(v.from, away.from), away.to)} />}
      {v.ticks
        .filter((t) => t.label)
        .map((t) => (
          <i key={t.at} className="bf-hr" style={{ left: `${pct(v, t.at)}%` }} />
        ))}
      <i className="bf-nowl" style={{ left: '100%' }} />
    </div>
  )
}

interface LaneGroup {
  readonly key: string
  readonly name: string
  readonly lanes: readonly Lane[]
}

/** Lanes under their project, in the map's order (most urgent project first); lanes no project holds go last. */
function groupLanes(b: BriefingPayload): LaneGroup[] {
  const placed = new Set<string>()
  const groups: LaneGroup[] = []
  for (const bay of b.bays) {
    const ids = new Set(bay.rows.map((r) => r.id))
    const lanes = b.lanes.lanes.filter((l) => ids.has(l.id) && !placed.has(l.id))
    lanes.forEach((l) => placed.add(l.id))
    if (lanes.length) groups.push({ key: bay.key, name: bay.name, lanes })
  }
  const rest = b.lanes.lanes.filter((l) => !placed.has(l.id))
  if (rest.length) groups.push({ key: '<rest>', name: '其他', lanes: rest })
  return groups
}

/** "18 小時 22 分" with the numbers set apart. */
function Duration({ ms }: { ms: number }): React.JSX.Element {
  const parts = durationParts(ms)
  if (!parts.length) return <b>不到 1 分</b>
  return (
    <b>
      {parts.map((p) => (
        <span key={p.unit}>
          {p.value}
          <small>{p.unit}</small>
        </span>
      ))}
    </b>
  )
}

const COUNTERS: readonly { group: DeckGroup; state: SessionState; label: string }[] = [
  { group: 'waiting', state: 'waiting', label: '等你決定' },
  { group: 'done', state: 'done', label: '做完了' },
  { group: 'running', state: 'running', label: '還在跑' },
  { group: 'left', state: 'unattended', label: '放著沒接' },
]

const countOf = (b: BriefingPayload, group: DeckGroup): number => ({ waiting: b.waiting, done: b.done, running: b.running, left: b.left })[group].length

interface HeadProps {
  readonly b: BriefingPayload
  readonly onPick: (group: DeckGroup) => void
  readonly log: boolean
  readonly onLog: () => void
}

function BandHead({ b, onPick, log, onLog }: HeadProps): React.JSX.Element {
  const { away, window: w } = b
  return (
    <div className="bf-band-h">
      <h2 id="bf-h-lane" tabIndex={-1}>
        {away ? (
          <>
            你離開的 <Duration ms={away.to - away.from} />
          </>
        ) : (
          '這 12 小時'
        )}
        <small>
          {stampLabel(w.from, b.at, b.dayStartHour)} 到 {stampLabel(w.to, b.at, b.dayStartHour)}
        </small>
      </h2>
      <div className="bf-cnt">
        {COUNTERS.map((c) => {
          const n = countOf(b, c.group)
          return (
            <button key={c.group} className={`bf-cnt-${c.state}`} disabled={n === 0} title={n ? `看第一個${c.label}的` : `沒有${c.label}的`} onClick={() => onPick(c.group)}>
              <Glyph state={c.state} />
              <b>{n}</b>
              {c.label}
            </button>
          )
        })}
      </div>
      {b.lanes.workMs > 0 && (
        <span className="bf-stat" title={away ? '你不在的時候，它們加起來做了這麼久' : '這 12 小時它們加起來做了這麼久'}>
          <Duration ms={b.lanes.workMs} />
          它們做了
        </span>
      )}
      <span className="bf-band-acts">
        {b.timeline.length > 0 && (
          <button className="bf-b bf-b--ghost" aria-expanded={log} onClick={onLog}>
            {log ? '收起經過' : `看經過（${b.timeline.length} 則）`}
          </button>
        )}
        <SaveDayButton />
      </span>
    </div>
  )
}

interface Props {
  readonly briefing: BriefingPayload
  readonly onPick: (group: DeckGroup) => void
}

/** The top of 簡報: how long the person was away, the counts, and one lane per session under its project. */
export function TimelineBand({ briefing: b, onPick }: Props): React.JSX.Element {
  const [log, setLog] = useState(false)
  const v = b.lanes
  const groups = groupLanes(b)
  const scrolls = v.lanes.length > SHOWN_LANES
  return (
    <section className="bf-pn bf-tl" aria-labelledby="bf-h-lane">
      <BandHead b={b} onPick={onPick} log={log} onLog={() => setLog(!log)} />
      {v.lanes.length === 0 ? (
        <p className="bf-note">這段時間沒有 agent 做事。</p>
      ) : (
        <div className={`bf-lanes${scrolls ? ' bf-lanes--scroll' : ''}`} tabIndex={scrolls ? 0 : undefined} aria-label="每個 session 這段時間做事的時間">
          <Ruler v={v} />
          <div className="bf-lanes-in">
            <Underlay b={b} />
            {groups.map((g) => (
              <Fragment key={g.key}>
                <div className="bf-proj" title={g.key.startsWith('<') ? g.name : g.key}>
                  {g.name}
                </div>
                {g.lanes.map((lane) => (
                  <LaneRow key={lane.id} lane={lane} b={b} />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      )}
      <div className="bf-tl-foot">
        {v.idle > 0 && <span>另外 {v.idle} 個這段時間沒動過</span>}
        {b.backgroundRuns > 0 && <span>背景執行 {b.backgroundRuns} 次，列在 Agent 分頁</span>}
        {v.quiet && (
          <span className="bf-quiet">
            「{v.quiet.name}」{durationLabel(v.quiet.ms)}沒回報，可能卡住了
          </span>
        )}
        <span className="bf-legend">實線是它在做事，虛線是它在等你，點一列看它的報告</span>
      </div>
      {log && <LogPanel briefing={b} />}
    </section>
  )
}
