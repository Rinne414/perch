import type { BriefingPayload } from './briefing'
import type { DayMarks, DayView } from './calendar'
import type { Clip, ClipsPayload } from './clips'
import type { IntegrationsPayload } from './integrations'
import type { MainView, UpcomingEntry } from './mainView'
import type { NowView } from './now'
import type { PhoneSettingsPayload } from './phone'
import type { GpuReading, PowerState } from './power'
import type { ProjectDetail, ProjectSummary } from './projects'
import type { QuotaSnapshot, QuotaWindow } from './quota'
import type { Recap } from './recap'
import type { RestoreList, RestoreSummary } from './restore'
import type { AgentSession, AgentTurn, Item, MonthlyRule, RoutineSchedule } from './types'

/** Where a captured line goes when it carries no date. */
export type CaptureTarget = 'today' | 'inbox'

export type MainTab = 'briefing' | 'today' | 'inbox' | 'stash' | 'agents' | 'projects' | 'routines' | 'calendar' | 'settings'
export const MAIN_TABS: readonly MainTab[] = [
  'briefing',
  'today',
  'inbox',
  'stash',
  'agents',
  'projects',
  'routines',
  'calendar',
  'settings',
]

/** The float's tabs: what to do, what the agents are up to, and what was pasted to keep. */
export type FloatTab = 'todo' | 'agents' | 'stash'
export const FLOAT_TABS: readonly FloatTab[] = ['todo', 'agents', 'stash']

/** A shutdown timer: in so many minutes, or at a typed clock time ("23:30"). */
export type ShutdownWhen = { readonly minutes: number } | { readonly clock: string }

/** "不排" moves a planned item back to the inbox (unless it has a deadline). */
export type PlanTarget = 'today' | 'tomorrow' | 'none'

export type WindowAction = 'minimize' | 'maximize' | 'close'

/** What to do with several past-due items at once. "drop" = 不做了. */
export type BatchTarget = 'today' | 'tomorrow' | 'none' | 'drop'

/** "先做 5 分鐘": the one timer that may be running. */
export interface FocusState {
  readonly itemId: string
  /** The next step it started on; null when the task had no steps. */
  readonly stepId: string | null
  readonly title: string
  readonly startedAt: number
  /** Chose "繼續" at five minutes: keep counting up, no more question. */
  readonly extended: boolean
}

export interface NowPayload {
  readonly view: NowView
  readonly recap: Recap | null
  readonly pinned: boolean
  readonly dayStartHour: number
  readonly focus: FocusState | null
  /** Claude Code's 5-hour window once it is nearly used up; null otherwise. */
  readonly quotaAlert: QuotaWindow | null
  /** The first few things planned or due after today, soonest first. */
  readonly upcoming: readonly UpcomingEntry[]
  readonly upcomingCount: number
  /** The newest few undated ideas (隨手記); `view.inboxCount` has how many there are. */
  readonly ideas: readonly Item[]
  /** Finished today, latest first, so a mistaken check can be taken back. */
  readonly doneToday: readonly Item[]
  /** The last few sessions that finished and no longer wait on anyone, newest first. */
  readonly recentAgents: readonly AgentSession[]
}

export interface MainPayload {
  readonly view: MainView
  readonly attention: readonly AgentSession[]
  /** Sessions still working, most recently active first. */
  readonly running: readonly AgentSession[]
  /** Everything else from the last week (finished, failed, stopped, closed, already seen), newest first. */
  readonly recentAgents: readonly AgentSession[]
  /** Runs another program started for one answer (`isBackgroundRun`), kept apart from the rest, newest first. */
  readonly backgroundRuns: readonly AgentSession[]
  /** Sessions that last reported before this lost their terminal (the last restart or sign-in). */
  readonly cutoffAt: number
  readonly dayStartHour: number
  /** Days untouched before an undated item moves to "舊的". */
  readonly staleDays: number
  readonly focus: FocusState | null
  /** Claude Code's usage limits, only windows that have not reset yet; null when none are known. */
  readonly quota: QuotaSnapshot | null
  /** Every folder agents worked in, most recently touched first (hidden ones included and marked). */
  readonly projects: readonly ProjectSummary[]
  /** Reopening sessions after a restart: null where it is not offered (outside Windows). */
  readonly restore: RestoreSummary | null
}

/** What 在 Windows Terminal 還原 did. */
export interface RestoreResult {
  /** Tabs opened. */
  readonly opened: number
  /** Folders that are gone, so their sessions were left out. */
  readonly missing: readonly string[]
}

/** How much the glass tints what is behind it: 淡 / 中 / 濃. */
export type GlassLevel = 'light' | 'mid' | 'dense'
export const GLASS_LEVELS: readonly GlassLevel[] = ['light', 'mid', 'dense']

export interface AppInfo {
  readonly version: string
  readonly dataDir: string
  readonly openAtLogin: boolean
  /** Only an installed copy can start with Windows; a development run cannot. */
  readonly canOpenAtLogin: boolean
  readonly glass: GlassLevel
  /** Electron accelerator of the quick-capture shortcut, e.g. "Control+Alt+N". */
  readonly captureShortcut: string
  /** When the newest backup copy of the database was taken; null before the first one. */
  readonly lastBackupAt: number | null
  /** Where the daily Obsidian notes go (inside its Perch/ folder); null when off. */
  readonly obsidianDir: string | null
  /** 暫存 that is not kept is cleared after this many days unused; null = never. */
  readonly clipRetentionDays: number | null
  /** Where 存成筆記 writes: the Obsidian folder's Perch/報告, else output/reports in the data folder. */
  readonly notesDir: string
  /** Where 存成 PDF writes. */
  readonly pdfDir: string
  readonly pdfDirIsDefault: boolean
  /** With an Obsidian folder chosen, a finished session's note is written by itself. */
  readonly autoReports: boolean
}

/** A note or PDF Perch saved; `written` is false when the file already held exactly this. */
export interface SavedFile {
  readonly path: string
  readonly written: boolean
}

/** One session with every turn, for its full record and its printout. */
export interface SessionRecord {
  readonly session: AgentSession
  readonly turns: readonly AgentTurn[]
}

/** Folders the settings page can open in Explorer. */
export type AppFolder = 'data' | 'backups' | 'logs'
export const APP_FOLDERS: readonly AppFolder[] = ['data', 'backups', 'logs']

/**
 * The update row in 設定. Nothing goes online until the person presses 檢查更新;
 * a newer version then downloads by itself and waits for 重開更新 (or installs when Perch quits).
 */
export type UpdateStatus =
  | { readonly state: 'idle' }
  /** A development run: there is nothing to update. */
  | { readonly state: 'unavailable' }
  | { readonly state: 'checking' }
  | { readonly state: 'latest' }
  | { readonly state: 'downloading'; readonly version: string; readonly percent: number }
  | { readonly state: 'ready'; readonly version: string }
  /** A newer version this system cannot install by itself (macOS without signing, a Linux .deb): download it by hand. */
  | { readonly state: 'manual'; readonly version: string }
  | { readonly state: 'error'; readonly message: string }

/** Where an export was written. */
export interface ExportResult {
  readonly folder: string
  readonly files: readonly string[]
}

export interface RoutineRecord {
  /** Timeline event id, used to take a wrong record back. */
  readonly id: number
  readonly at: number
  /** Recorded afterwards ("I did it yesterday") rather than checked off at the time. */
  readonly backfilled: boolean
}

export interface RoutineHistory {
  /** Newest first. */
  readonly records: readonly RoutineRecord[]
  /** Average days between completions; null until there are three records. */
  readonly averageDays: number | null
}

/** Everything the renderer may ask of the main process. Exposed as `window.api`. */
export interface Api {
  getNow(): Promise<NowPayload>
  getMain(): Promise<MainPayload>
  /** 簡報: what happened while the person was away. */
  getBriefing(): Promise<BriefingPayload>
  /** Every turn of one agent session, oldest first. */
  getSessionTurns(sessionId: string): Promise<readonly AgentTurn[]>
  /** One session and its turns (the print view reads this). */
  getSessionRecord(sessionId: string): Promise<SessionRecord>
  /** 存成筆記: the session as a Markdown note in the notes folder. */
  saveSessionNote(sessionId: string): Promise<SavedFile>
  /** 存成 PDF: the session printed to A4 in the PDF folder. */
  saveSessionPdf(sessionId: string): Promise<SavedFile>
  /** 存成今天的筆記: the whole briefing as the day's note. */
  saveBriefingNote(): Promise<SavedFile>
  /** Shows a file this run saved in Explorer; other paths are ignored. */
  showSavedFile(path: string): void
  /** Asks for the folder 存成 PDF writes to; null when cancelled. */
  pickPdfFolder(): Promise<AppInfo | null>
  /** Back to output/reports in the data folder. */
  resetPdfFolder(): Promise<AppInfo>
  setAutoReports(on: boolean): Promise<AppInfo>
  capture(text: string, target: CaptureTarget): Promise<Item>
  complete(id: string): Promise<void>
  reopen(id: string): Promise<void>
  postpone(id: string): Promise<void>
  plan(id: string, target: PlanTarget): Promise<void>
  /** Parses a date out of `text`; null clears the deadline. */
  setDue(id: string, text: string | null): Promise<void>
  rename(id: string, title: string): Promise<void>
  /** "不做了": closes it without counting it as done; `reopen` picks it back up. */
  drop(id: string): Promise<void>
  /** Several past-due items at once; returns a token for `undoBatch` (valid for a minute). */
  rescheduleOverdue(ids: readonly string[], target: BatchTarget): Promise<string>
  undoBatch(token: string): Promise<boolean>
  /** Deletes an item and its steps; `undoRemove` brings it back for a minute. */
  remove(id: string): Promise<void>
  undoRemove(id: string): Promise<boolean>
  addStep(parentId: string, title: string): Promise<void>
  /**
   * A null interval makes a tracker that only remembers when it last happened; a schedule makes
   * fixed weekly times, a monthly rule fixed days of every month.
   */
  createRoutine(title: string, intervalDays: number | null, schedule?: RoutineSchedule | null, monthly?: MonthlyRule | null): Promise<void>
  updateRoutine(
    id: string,
    title: string,
    intervalDays: number | null,
    schedule?: RoutineSchedule | null,
    monthly?: MonthlyRule | null,
  ): Promise<void>
  getRoutineHistory(id: string): Promise<RoutineHistory>
  /** Records a completion from typed text ("昨天", "前天晚上"). */
  recordRoutine(id: string, when: string): Promise<void>
  removeRoutineRecord(recordId: number): Promise<void>
  startFocus(itemId: string, stepId: string | null): Promise<void>
  extendFocus(): Promise<void>
  /** Returns the whole minutes that were logged (0 when under a minute). */
  stopFocus(): Promise<number>
  getPower(): Promise<PowerState>
  armShutdownTimer(when: ShutdownWhen): Promise<PowerState>
  /** Shuts down once every GPU stayed at or below 10% for that many minutes (3, 5, 10 or 15). */
  armShutdownOnGpu(idleMinutes: number): Promise<PowerState>
  cancelShutdown(): Promise<PowerState>
  /** 現在關 in the countdown window; does nothing when no countdown runs. */
  shutdownNow(): Promise<void>
  /** A live reading for the panel; null when nvidia-smi is missing or failed. */
  readGpus(): Promise<readonly GpuReading[] | null>
  getPhone(): Promise<PhoneSettingsPayload>
  setPhoneEnabled(on: boolean): Promise<PhoneSettingsPayload>
  /** A new one-time pairing code (and QR code); the old one stops working. */
  newPhoneCode(): Promise<PhoneSettingsPayload>
  removePhone(id: string): Promise<PhoneSettingsPayload>
  /** Turns the Tailscale forwarding to Perch on or off; rejects with what Tailscale said. */
  setPhoneServe(on: boolean): Promise<PhoneSettingsPayload>
  /** Marks for every day from `from` to `to` (YYYY-MM-DD, inclusive, at most 60 days). */
  getMonth(from: string, to: string): Promise<DayMarks[]>
  getDay(day: string): Promise<DayView>
  /** A line typed on a calendar day: planned for that day unless it names its own date; with `due`, due that day. */
  captureOn(text: string, day: string, due?: boolean): Promise<void>
  /** Fills in something that happened on a past day ("下午3點 開會"). */
  addManualEntry(day: string, text: string): Promise<void>
  removeManualEntry(entryId: number): Promise<void>
  /** Saves the day's note (the diary); an empty text removes it. */
  setDayNote(day: string, text: string): Promise<void>
  /** 處理了: ticks one point of a session's report off (`key` is its todoKey). */
  markTodo(sessionId: string, key: string): Promise<void>
  /** 復原 for `markTodo`. */
  unmarkTodo(sessionId: string, key: string): Promise<void>
  /** Marks sessions as seen; returns a token for `undoAcknowledge` (valid for a minute). */
  acknowledgeAgents(ids: readonly string[]): Promise<string>
  /** Puts back the seen marks of one `acknowledgeAgents` call; false when the minute has passed. */
  undoAcknowledge(token: string): Promise<boolean>
  /** Takes a session off Perch's list (its replies stay on the calendar); `undoRemoveAgent` puts it back for a minute. */
  removeAgent(id: string): Promise<void>
  undoRemoveAgent(id: string): Promise<boolean>
  /** What the reopen window lists, reaching back `rangeHours` (12 or 72). */
  listRestore(rangeHours: number): Promise<RestoreList>
  /**
   * Reopens `open` (from the list for `rangeHours`) in one Windows Terminal window, a tab each;
   * the cut-off ones in `skip` will not be offered as cut off again.
   */
  restoreSessions(open: readonly string[], skip: readonly string[], rangeHours: number): Promise<RestoreResult>
  /** 這次都不要: these sessions cut off by the restart will not be offered as cut off again. */
  skipRestore(ids: readonly string[]): Promise<void>
  /** Opens (or brings forward) the reopen window. */
  openRestore(): Promise<void>
  /** Puts a shortcut to the reopen window on the desktop; resolves with its path. */
  makeRestoreShortcut(): Promise<string>
  /** 暫存: everything written or pasted to keep, newest first, and how long unkept ones stay. */
  getClips(): Promise<ClipsPayload>
  /** Pasted text (temporary), or a memo written by hand with `kept` true. */
  addTextClip(text: string, kept?: boolean): Promise<Clip>
  /** The picture's bytes (PNG, JPEG, GIF or WebP, at most 20 MB). */
  addImageClip(bytes: Uint8Array): Promise<Clip>
  /** New text, link or picture caption; #tags in it become the clip's tags. */
  editClip(id: string, text: string): Promise<Clip>
  /** 保留 (never cleared on its own) or back to temporary. */
  keepClip(id: string, kept: boolean): Promise<Clip>
  /** Puts the text or the picture on the clipboard; counts as a use. */
  copyClip(id: string): Promise<void>
  /** Shows a picture's file in Explorer. */
  showClipInFolder(id: string): Promise<void>
  /** 變成待辦: the first line waits in 隨手記. */
  clipToTask(id: string): Promise<Item>
  /** Deletes at once; `undoRemoveClip` brings it back for a minute. */
  removeClip(id: string): Promise<void>
  undoRemoveClip(id: string): Promise<boolean>
  /** 7, 30 or 90 days unused, or null to keep everything. */
  setClipRetention(days: number | null): Promise<AppInfo>
  /** 記下來 on an agent card: a task or idea in the person's words, filed under that agent's folder. */
  noteFromAgent(sessionId: string, text: string, plan: PlanTarget): Promise<Item>
  /** Opens a folder an agent worked in; false when no agent reported it or it no longer exists. */
  openProjectFolder(cwd: string): Promise<boolean>
  /** One project's latest sessions and open work; null when no agent worked in that folder. */
  getProjectDetail(cwd: string): Promise<ProjectDetail | null>
  /** "不再列出" (true) or list it again (false). */
  setProjectHidden(cwd: string, hidden: boolean): Promise<void>
  /** A line typed in a project's panel: its task when it names a date, otherwise its idea. */
  captureForProject(text: string, cwd: string): Promise<Item>
  dismissRecap(): Promise<void>
  getIntegrations(): Promise<IntegrationsPayload>
  /** Installs (on = true) or removes an agent's hook; returns the fresh state. */
  setHook(agent: string, on: boolean): Promise<IntegrationsPayload>
  /** Deletes everything one agent wrote; returns how many rows went. */
  clearAgentData(agent: string): Promise<number>
  /** Installs (on = true) or removes Claude Code's status line that reports its usage limits. */
  setStatusline(on: boolean): Promise<IntegrationsPayload>
  getAppInfo(): Promise<AppInfo>
  setOpenAtLogin(on: boolean): Promise<AppInfo>
  setGlass(level: GlassLevel): Promise<AppInfo>
  /** Moves the quick-capture shortcut; null (and the old one kept) when another program holds the new one. */
  setCaptureShortcut(accelerator: string): Promise<AppInfo | null>
  openFolder(folder: AppFolder): void
  /** Asks for a folder and writes a JSON and a Markdown copy of everything; null when cancelled. */
  exportData(): Promise<ExportResult | null>
  /** Asks for an Obsidian folder, then writes the last 30 days into its Perch/ folder; null when cancelled. */
  pickObsidianFolder(): Promise<{ readonly info: AppInfo; readonly written: number } | null>
  /** Stops writing Obsidian notes; files already written stay. */
  clearObsidianFolder(): Promise<AppInfo>
  /** Opens a new GitHub issue with the version and Windows build filled in. */
  reportProblem(): void
  getUpdateStatus(): Promise<UpdateStatus>
  /** Looks for a newer version on GitHub and starts downloading it. */
  checkForUpdate(): Promise<UpdateStatus>
  /** Restarts into the downloaded version. */
  installUpdate(): void
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void
  copyText(text: string): void
  setPinned(on: boolean): Promise<void>
  openMain(tab?: MainTab): void
  windowAction(action: WindowAction): void
  hideWindow(): void
  onChanged(listener: () => void): () => void
  onNavigate(listener: (tab: MainTab) => void): () => void
  /** A notification was clicked: the float shows the tab it is about. */
  onFloatTab(listener: (tab: FloatTab) => void): () => void
  /** The planned shutdown changed (armed, GPU reading, countdown, cancelled). */
  onPower(listener: (state: PowerState) => void): () => void
}

export const CHANNELS = {
  getNow: 'now:get',
  getMain: 'main:get',
  getBriefing: 'briefing:get',
  getSessionTurns: 'agent:turns',
  getSessionRecord: 'agent:record',
  saveSessionNote: 'report:note',
  saveSessionPdf: 'report:pdf',
  saveBriefingNote: 'report:briefing',
  showSavedFile: 'report:show',
  pickPdfFolder: 'report:pdf-folder',
  resetPdfFolder: 'report:pdf-folder-reset',
  setAutoReports: 'report:auto',
  capture: 'item:capture',
  complete: 'item:complete',
  reopen: 'item:reopen',
  postpone: 'item:postpone',
  plan: 'item:plan',
  setDue: 'item:due',
  rename: 'item:rename',
  remove: 'item:remove',
  drop: 'item:drop',
  rescheduleOverdue: 'item:reschedule-overdue',
  undoBatch: 'item:undo-batch',
  undoRemove: 'item:undo-remove',
  addStep: 'item:add-step',
  createRoutine: 'routine:create',
  updateRoutine: 'routine:update',
  getRoutineHistory: 'routine:history',
  recordRoutine: 'routine:record',
  removeRoutineRecord: 'routine:remove-record',
  startFocus: 'focus:start',
  extendFocus: 'focus:extend',
  stopFocus: 'focus:stop',
  getPower: 'power:get',
  armShutdownTimer: 'power:timer',
  armShutdownOnGpu: 'power:gpu',
  cancelShutdown: 'power:cancel',
  shutdownNow: 'power:now',
  readGpus: 'power:gpus',
  powerChanged: 'power:changed',
  getPhone: 'phone:get',
  setPhoneEnabled: 'phone:enabled',
  newPhoneCode: 'phone:code',
  removePhone: 'phone:remove',
  setPhoneServe: 'phone:serve',
  getMonth: 'calendar:month',
  getDay: 'calendar:day',
  captureOn: 'calendar:capture',
  addManualEntry: 'calendar:add-entry',
  removeManualEntry: 'calendar:remove-entry',
  setDayNote: 'calendar:note',
  markTodo: 'agent:mark-todo',
  unmarkTodo: 'agent:unmark-todo',
  acknowledgeAgents: 'agent:acknowledge',
  undoAcknowledge: 'agent:undo-acknowledge',
  removeAgent: 'agent:remove',
  undoRemoveAgent: 'agent:undo-remove',
  restoreSessions: 'agent:restore',
  skipRestore: 'agent:skip-restore',
  listRestore: 'restore:list',
  openRestore: 'restore:open',
  restoreShortcut: 'restore:shortcut',
  getClips: 'clip:list',
  addTextClip: 'clip:add-text',
  addImageClip: 'clip:add-image',
  editClip: 'clip:edit',
  keepClip: 'clip:keep',
  copyClip: 'clip:copy',
  showClipInFolder: 'clip:show',
  clipToTask: 'clip:to-task',
  removeClip: 'clip:remove',
  undoRemoveClip: 'clip:undo-remove',
  setClipRetention: 'clip:retention',
  noteFromAgent: 'agent:note',
  openProjectFolder: 'agent:open-folder',
  getProjectDetail: 'project:detail',
  setProjectHidden: 'project:hide',
  captureForProject: 'project:capture',
  dismissRecap: 'recap:dismiss',
  getIntegrations: 'integrations:get',
  setHook: 'integrations:hook',
  clearAgentData: 'integrations:clear',
  setStatusline: 'integrations:statusline',
  getAppInfo: 'app:info',
  setOpenAtLogin: 'app:open-at-login',
  setGlass: 'app:glass',
  setCaptureShortcut: 'app:capture-shortcut',
  openFolder: 'app:open-folder',
  exportData: 'app:export',
  pickObsidianFolder: 'app:obsidian-pick',
  clearObsidianFolder: 'app:obsidian-clear',
  reportProblem: 'app:report-problem',
  getUpdateStatus: 'update:get',
  checkForUpdate: 'update:check',
  installUpdate: 'update:install',
  updateStatus: 'update:status',
  copyText: 'app:copy',
  setPinned: 'float:pin',
  openMain: 'main:open',
  windowAction: 'window:action',
  hideWindow: 'window:hide',
  changed: 'now:changed',
  navigate: 'main:navigate',
  floatTab: 'float:tab',
} as const
