import { useState } from 'react'
import { parseInline } from '@shared/markdown'
import { failureText } from '@shared/textLimit'
import { agentName, resumeCommand, sessionLabel, STATUS_LABEL } from '@shared/agents'
import { ago } from '@shared/format'
import { endLabel } from '@shared/now'
import { projectName } from '@shared/projects'
import type { PlanTarget } from '@shared/ipc'
import type { AgentSession } from '@shared/types'
import { forgetDraft, useDraft } from '../hooks/useDraft'
import { Inline } from './Markdown'
import { FolderIcon, TrashIcon } from './Icons'
import { useAction, useToast } from './Toast'
import './agent-card.css'

/** Which list a session sits in decides its time label and whether it can be marked as seen. */
export type AgentGroup = 'attention' | 'running' | 'recent'

/** Where the buttons go: beside the time (wide windows) or under the reply (the narrow float). */
export type ActsLayout = 'side' | 'below'

function timeLabel(s: AgentSession, group: AgentGroup, at: number): string {
  if (group === 'running') {
    const took = ago(s.startedAt, at)
    return took === '剛剛' ? '剛開始' : `跑了 ${took}`
  }
  const took = ago(group === 'attention' ? (s.attentionAt ?? s.updatedAt) : s.updatedAt, at)
  return took === '剛剛' ? took : `${took}前`
}

/** A session was seen when it once needed the person and they marked it. */
const wasSeen = (s: AgentSession): boolean =>
  s.attentionAt !== null && s.acknowledgedAt !== null && s.acknowledgedAt >= s.attentionAt

/** How long "已複製" stays on the button. */
const COPIED_MS = 1500

interface ResumeProps {
  readonly session: AgentSession
  /** What the button says before it is pressed. */
  readonly label?: string
  readonly className?: string
}

/** Copies the command that reopens the session, so going back is one paste away. */
export function ResumeButton({ session, label = '回去', className = 'later resume' }: ResumeProps): React.JSX.Element | null {
  const [copied, setCopied] = useState(false)
  const command = resumeCommand(session)
  if (!command) return null
  return (
    <button
      className={className}
      title={`複製回到這個 session 的指令，貼到終端機就能繼續：\n${command}`}
      onClick={() => {
        window.api.copyText(command)
        setCopied(true)
        setTimeout(() => setCopied(false), COPIED_MS)
      }}
    >
      {copied ? '已複製' : label}
    </button>
  )
}

interface FolderProps {
  readonly cwd: string
  readonly labelled?: boolean
  /** The labelled button's class. */
  readonly className?: string
}

/**
 * Opens the folder the agent worked in, in Explorer (Finder, the file manager).
 * An icon in lists; with `labelled`, a button that says 開資料夾.
 */
export function FolderButton({ cwd, labelled = false, className = 'btn folder' }: FolderProps): React.JSX.Element {
  const show = useToast()
  const open = (): void => {
    window.api
      .openProjectFolder(cwd)
      .then((ok) => ok || show('找不到這個資料夾了，可能已經搬走或刪掉'))
      .catch(() => show('沒有打開，再試一次看看'))
  }
  if (labelled) {
    return (
      <button className={className} title={cwd} onClick={open}>
        <FolderIcon />
        開資料夾
      </button>
    )
  }
  return (
    <button className="act icon folder" aria-label={`開資料夾：${projectName(cwd) ?? cwd}`} title={`開資料夾：${cwd}`} onClick={open}>
      <FolderIcon />
    </button>
  )
}

/**
 * Takes the session off Perch's list right away, with a one-minute undo. The agent's own
 * conversation is untouched, and the replies stay on the calendar.
 */
function RemoveButton({ session }: { session: AgentSession }): React.JSX.Element {
  const show = useToast()
  const label = sessionLabel(session)
  const remove = (): void => {
    const undo = (): Promise<void> =>
      window.api.undoRemoveAgent(session.id).then((ok) => {
        if (!ok) throw new Error('Undo window passed')
      })
    window.api
      .removeAgent(session.id)
      .then(() => show(`已從清單刪掉「${label}」`, undo))
      .catch(() => show('沒有刪成功，再試一次看看'))
  }
  return (
    <button
      className="act icon remove"
      aria-label={`從清單刪掉：${label}`}
      title={'從 Perch 的清單刪掉，1 分鐘內可以復原\n不會動到 agent 的對話；日曆裡的經過會留著'}
      onClick={remove}
    >
      <TrashIcon />
    </button>
  )
}

interface CardProps {
  readonly session: AgentSession
  readonly group: AgentGroup
  readonly at: number
  readonly layout?: ActsLayout
  /** The last restart; finished sessions from before it that never closed say so. */
  readonly cutoffAt?: number
}

/** Why a finished session is no longer open: closed, or cut off by a restart. */
const endTag = (s: AgentSession, group: AgentGroup, cutoffAt: number | undefined): string | null =>
  group === 'recent' ? endLabel(s, cutoffAt ?? 0) : null

const NOTE_PLANS: readonly { plan: PlanTarget; label: string }[] = [
  { plan: 'today', label: '今天' },
  { plan: 'tomorrow', label: '明天' },
  { plan: 'none', label: '不排' },
]

/**
 * 記下來: turns what the agent left (its last line, ready to edit) into the person's own task,
 * filed under the folder the agent worked in.
 */
function NoteForm({ session, onClose }: { session: AgentSession; onClose: () => void }): React.JSX.Element {
  const draftKey = `note:${session.id}`
  const { text, setText } = useDraft(draftKey, session.detail ?? session.title ?? '')
  const [plan, setPlan] = useState<PlanTarget>('none')
  const show = useToast()
  const where = projectName(session.cwd)

  const save = (): void => {
    const line = text.trim()
    if (!line) return
    onClose()
    window.api
      .noteFromAgent(session.id, line, plan)
      .then((item) => {
        forgetDraft(draftKey)
        show(`記下了「${item.title}」`, () => window.api.remove(item.id))
      })
      .catch((err: unknown) => show(failureText(err, '沒有記成功，再試一次看看')))
  }

  return (
    <div
      className="note-form"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
    >
      <input
        className="field"
        value={text}
        autoFocus
        placeholder="接下來要做什麼？句子裡可以寫日期（明天、週五）"
        aria-label="記成待辦"
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()}
      />
      <div className="chips">
        {NOTE_PLANS.map((p) => (
          <button key={p.plan} className={`chip${plan === p.plan ? ' on' : ''}`} aria-pressed={plan === p.plan} onClick={() => setPlan(p.plan)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="note-line">
        <span className="note-where">{where ? `放進 ${where} 專案` : ''}</span>
        <button
          className="btn ghost"
          onClick={() => {
            forgetDraft(draftKey)
            onClose()
          }}
        >
          取消
        </button>
        <button className="btn primary" disabled={!text.trim()} onClick={save}>
          記下來
        </button>
      </div>
    </div>
  )
}

/** One agent session: what it was asked, what came back, and the ways back into it. */
export function AgentCard({ session, group, at, layout = 'side', cutoffAt }: CardProps): React.JSX.Element {
  const run = useAction()
  const [noting, setNoting] = useState(false)
  const where = projectName(session.cwd)
  const seen = group === 'recent' && wasSeen(session)
  const tag = endTag(session, group, cutoffAt)
  const acts = (
    <span className={`agent-acts${layout === 'below' ? ' below' : ''}`}>
      {group === 'attention' && (
        <button className="ack" onClick={() => run(() => window.api.acknowledgeAgents([session.id]))}>
          看完了
        </button>
      )}
      <button className="later to-note" title="把接下來要做的事記成待辦" onClick={() => setNoting(true)}>
        記下來
      </button>
      <ResumeButton session={session} />
      {session.cwd && <FolderButton cwd={session.cwd} />}
      <RemoveButton session={session} />
    </span>
  )
  return (
    <li className={`row agent agent-${session.status}${seen ? ' seen' : ''}`}>
      <span className="dot" aria-hidden="true" />
      <div className="main">
        <div className="title">{sessionLabel(session)}</div>
        <div className="sub">
          <em>{STATUS_LABEL[session.status]}</em>
          {where && ` · ${where}`}
          {` · ${agentName(session.agent)}`}
          {tag && <span className="tag">{tag}</span>}
        </div>
        {session.detail && <div className="res">
            <Inline parts={parseInline(session.detail)} />
          </div>}
        {layout === 'below' && acts}
        {noting && <NoteForm session={session} onClose={() => setNoting(false)} />}
      </div>
      <div className="end">
        <span>{timeLabel(session, group, at)}</span>
        {layout === 'side' && acts}
      </div>
    </li>
  )
}

interface SectionProps {
  readonly id: string
  readonly title: string
  readonly note: string
  readonly sessions: readonly AgentSession[]
  readonly group: AgentGroup
  readonly at: number
  readonly layout?: ActsLayout
  /** A button beside the heading, such as "全部看完了". */
  readonly extra?: React.ReactNode
  readonly cutoffAt?: number
}

export function AgentSection({ id, title, note, sessions, group, at, layout, extra, cutoffAt }: SectionProps): React.JSX.Element | null {
  if (sessions.length === 0) return null
  return (
    <section className="sec" aria-labelledby={id}>
      <h2 id={id}>
        {title}
        <small>{note}</small>
        {extra}
      </h2>
      <ul>
        {sessions.map((s) => (
          <AgentCard key={s.id} session={s} group={group} at={at} layout={layout} cutoffAt={cutoffAt} />
        ))}
      </ul>
    </section>
  )
}
