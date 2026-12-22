import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { groupTimeline, type EntryKind, type TimelineEntry } from '@shared/calendar'
import { dayKey } from '@shared/day'
import { clock, dayTitle, monthDay } from '@shared/format'
import { bucketOf, firstDayOf, isTopLevelWork, type ListSettings } from '@shared/lists'
import { rhythmLabel } from '@shared/schedule'
import type { Clip } from '@shared/clips'
import type { AgentSession, AgentTurn, Item, TimelineEvent } from '@shared/types'
import { listAgentSessions } from '../db/agents'
import { listAllTodoMarks, type AgentTodoMark } from '../db/todoMarks'
import { listAllTurns } from '../db/turns'
import { listDayNotes } from '../db/dayNotes'
import { listEvents } from '../db/events'
import { listAllItems } from '../db/items'
import { listClips } from '../db/clips'
import { listReportFiles, type ReportFile } from '../db/reportFiles'
import { entryOf } from './calendar'
import { clipFilePath } from './clips'
import { safeInline } from './noteSafety'

/** Bumped when the JSON layout changes in a way a reader has to know about. */
export const EXPORT_FORMAT = 1

/** Everything Perch stores about the person's work. Times are Unix milliseconds. */
export interface ExportData {
  readonly app: 'Perch'
  readonly format: number
  readonly version: string
  readonly exportedAt: string
  readonly items: readonly Item[]
  readonly timeline: readonly TimelineEvent[]
  readonly agentSessions: readonly AgentSession[]
  /** What each session was asked and answered, whole; `agentSessionId` is an `agentSessions[].id`. */
  readonly agentTurns: readonly AgentTurn[]
  /** Points of the reports the person ticked off. */
  readonly agentTodoMarks: readonly AgentTodoMark[]
  /** The diary: one note per day (YYYY-MM-DD), oldest first. */
  readonly dayNotes: readonly { readonly day: string; readonly text: string }[]
  /** 暫存, newest first; pictures are copied into the folder next to the files (`file` keeps its name). */
  readonly clips: readonly Clip[]
  /** Notes and PDFs Perch wrote for sessions (存成筆記, 存成 PDF, and the automatic notes), one per session and kind. */
  readonly reports: readonly ReportFile[]
}

export function collectExport(db: DatabaseSync, version: string, now: number): ExportData {
  return {
    app: 'Perch',
    format: EXPORT_FORMAT,
    version,
    exportedAt: new Date(now).toISOString(),
    items: listAllItems(db),
    timeline: listEvents(db, 0, Number.MAX_SAFE_INTEGER),
    agentSessions: listAgentSessions(db, 0),
    agentTurns: listAllTurns(db),
    agentTodoMarks: listAllTodoMarks(db),
    dayNotes: listDayNotes(db).map(({ day, text }) => ({ day, text })),
    clips: listClips(db),
    reports: listReportFiles(db),
  }
}

/** 暫存 in Markdown: text on a line, links as links, pictures shown from the copied folder. */
function clipLines(clips: readonly Clip[], imageFolder: string): string[] {
  return clips.map((c) => {
    const kept = c.kept ? '（保留）' : ''
    if (c.kind === 'image') return `- ${kept}![${oneLine(c.text) || '圖片'}](${imageFolder}/${c.file?.split('/').at(-1) ?? ''})`
    if (c.kind === 'link') return `- ${kept}<${c.text}>`
    return `- ${kept}${oneLine(c.text)}`
  })
}

const KIND_LABEL: Readonly<Record<EntryKind, string>> = {
  done: '完成',
  routine: '例行',
  agent: 'Agent',
  'agent-failed': 'Agent 失敗',
  focus: '專注',
  dropped: '不做了',
  manual: '補記',
  power: '關機',
}

/** Keeps a title on its own list line, with pictures and HTML in it as plain text. */
const oneLine = (text: string): string => safeInline(text.replace(/\s*\r?\n\s*/g, ' '))

function whenLabel(item: Item): string {
  const parts: string[] = []
  if (item.plannedFor) parts.push(`排在 ${dayTitle(item.plannedFor).date}`)
  if (item.dueAt !== null) parts.push(`截止 ${monthDay(item.dueAt)}${item.dueHasTime ? ` ${clock(item.dueAt)}` : ''}`)
  return parts.join(' · ')
}

function workLines(items: readonly Item[], work: readonly Item[]): string[] {
  return work.flatMap((item) => {
    const when = whenLabel(item)
    const steps = items
      .filter((s) => s.parentId === item.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => `  - [${s.doneAt !== null ? 'x' : ' '}] ${oneLine(s.title)}`)
    return [`- [ ] ${oneLine(item.title)}${when ? ` · ${when}` : ''}`, ...steps]
  })
}

function routineLine(r: Item): string {
  const rhythm = rhythmLabel(r)
  const last = r.lastDoneAt !== null ? `上次 ${monthDay(r.lastDoneAt)}` : '還沒做過'
  return `- ${oneLine(r.title)} · ${rhythm}${r.schedule ? '' : ` · ${last}`}`
}

export const entryLine = (e: TimelineEntry): string =>
  `- ${e.hasTime ? `${clock(e.at)} ` : ''}${KIND_LABEL[e.kind]}：${oneLine(e.title)}${e.detail ? `（${oneLine(e.detail)}）` : ''}`

/** A day's lines: each event, with an agent's many replies in one project folded into one line. */
export function dayLines(entries: readonly TimelineEntry[]): string[] {
  return groupTimeline(entries).map((line) => {
    if (line.kind === 'entry') return entryLine(line.entry)
    const [first, last] = [line.replies[0], line.replies[line.replies.length - 1]]
    return `- ${clock(first.at)} Agent：${oneLine(line.title)}（${line.replies.length} 次回覆，到 ${clock(last.at)}）`
  })
}

/** The day's note as a quote, so it reads apart from the timeline. */
export const noteLines = (note: string): string[] =>
  note.trim() ? [...note.trim().split(/\r?\n/).map((l) => (l ? `> ${l}` : '>')), ''] : []

function timelineLines(events: readonly TimelineEvent[], notes: ExportData['dayNotes'], dayStartHour: number): string[] {
  const days = new Map<string, TimelineEntry[]>()
  for (const e of events) {
    const entry = entryOf(e)
    if (!entry) continue
    const key = dayKey(e.at, dayStartHour)
    days.set(key, [...(days.get(key) ?? []), entry])
  }
  const noteOf = new Map(notes.map((n) => [n.day, n.text]))
  return [...new Set([...days.keys(), ...noteOf.keys()])]
    .sort()
    .reverse()
    .flatMap((key) => {
      const { weekday } = dayTitle(key)
      return [`### ${key} ${weekday}`, '', ...noteLines(noteOf.get(key) ?? ''), ...dayLines(days.get(key) ?? []), '']
    })
}

const section = (title: string, lines: readonly string[], empty: string): string[] => [
  `## ${title}`,
  '',
  ...(lines.length ? lines : [empty]),
  '',
]

/** A readable copy: what is still open, what waits in 隨手記, the routines, 暫存, then every day newest first. */
export function toMarkdown(data: ExportData, settings: ListSettings, now: number, imageFolder = 'clips'): string {
  const today = dayKey(now, settings.dayStartHour)
  const open = data.items.filter(isTopLevelWork)
  const dated = open
    .filter((i) => ['today', 'upcoming'].includes(bucketOf(i, today, settings)))
    .sort((a, b) => (firstDayOf(a, settings.dayStartHour) ?? '').localeCompare(firstDayOf(b, settings.dayStartHour) ?? ''))
  const undated = open.filter((i) => !dated.includes(i))
  const routines = data.items.filter((i) => i.kind === 'routine' && i.parentId === null)
  const stamp = `${dayKey(now, 0)} ${clock(now)}`

  return [
    '# Perch 匯出',
    '',
    `${stamp} · Perch ${data.version}`,
    '',
    ...section('還沒做完', workLines(data.items, dated), '（沒有）'),
    ...section('隨手記', workLines(data.items, undated), '（沒有）'),
    ...section('例行', routines.map(routineLine), '（沒有）'),
    ...section('暫存', clipLines(data.clips, imageFolder), '（沒有）'),
    '## 紀錄',
    '',
    ...timelineLines(data.timeline, data.dayNotes, settings.dayStartHour),
  ]
    .join('\n')
    .trimEnd()
    .concat('\n')
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** Copies the 暫存 pictures into `target`; returns it, or null when there were none. */
function copyClipImages(clips: readonly Clip[], clipsDir: string, target: string): string | null {
  const files = clips.map((c) => clipFilePath(clipsDir, c)).filter((f): f is string => f !== null && existsSync(f))
  if (files.length === 0) return null
  mkdirSync(target, { recursive: true })
  for (const file of files) copyFileSync(file, join(target, basename(file)))
  return target
}

/**
 * Writes perch-export-<date>-<time>.json and .md into `folder`, and the 暫存 pictures into
 * perch-export-<date>-<time>-clips/ beside them when `clipsDir` is given.
 */
export function writeExport(
  db: DatabaseSync,
  folder: string,
  version: string,
  settings: ListSettings,
  now: number,
  clipsDir?: string,
): { json: string; markdown: string; images: string | null } {
  const data = collectExport(db, version, now)
  const d = new Date(now)
  const base = `perch-export-${dayKey(now, 0)}-${pad(d.getHours())}${pad(d.getMinutes())}`
  mkdirSync(folder, { recursive: true })
  const json = join(folder, `${base}.json`)
  const markdown = join(folder, `${base}.md`)
  writeFileSync(json, `${JSON.stringify(data, null, 2)}\n`)
  writeFileSync(markdown, toMarkdown(data, settings, now, `${base}-clips`))
  const images = clipsDir ? copyClipImages(data.clips, clipsDir, join(folder, `${base}-clips`)) : null
  return { json, markdown, images }
}
