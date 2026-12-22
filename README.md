# Perch

A local-first desktop reminder for people who run AI coding agents.

A small glass window perches on your desktop and shows only what needs you **now**: today's fixed schedule, agents that finished or are waiting for your answer, today's work with its next step, and routines you have not done for a while. A main window keeps the rest — what you jotted down, every agent session, routines and their history, and a calendar of what happened and what is coming.

> Early version. Made and used on Windows; macOS and Linux builds are produced by CI and have not been tried on real machines yet. The interface is in Traditional Chinese.

![The float](docs/screenshots/float.png)

![The briefing](docs/screenshots/briefing.png)

![Main window: today with a task opened](docs/screenshots/main-today.png)

## What it does

- **A briefing when you come back.** The main window opens on **簡報**: how long you were away (from keyboard and mouse idle time, sleep, or Perch not running; shown when it was at least 10 minutes and ended in the last 12 hours) and, in one sentence, which session to look at first. At the top, a time track by project of what each session did and where it stopped to wait for you. Below it: the sessions waiting for your decision (longest waiting first, failures marked), the points the reports leave for you (from each report's own "需要你做的事" section; tick one off or put it on today's list, both with undo), the reports in tabs (做完了 / 還在跑 / 放著沒接) with their conclusion, what they leave for you and what to watch, the replies in order, and your open ideas. A session's report is its latest whole reply since your last prompt; a one-line answer to a background notice does not hide it. Programs that start an agent for one question stay off the time track and are only counted there. The sessions left waiting since before the restart can be gone through right there (resume, open the folder, mark seen, all at once with one undo). All of it comes from what Perch already recorded; nothing is sent anywhere.
- **Keep what a session did.** **存成筆記** saves a session as a Markdown note (front matter, its report whole, every prompt you typed, every turn), **存成 PDF** prints the same record on A4, and **存成今天的筆記** saves the whole briefing. Without any setup they go to `output\reports` in the data folder; with an Obsidian folder chosen, notes go to its `Perch\報告` and `Perch\簡報`, and every finished session gets its note by itself (設定 → 資料 → 報告筆記 turns that off). The PDF folder is its own setting.
- **Agents come back to you.** Hooks for Claude Code, Codex, Antigravity (CLI and IDE), Grok Build and OpenCode report when a session finishes, fails or waits for input. You get a notification, and the session waits under **等你處理** until you answer it in its terminal, close it, or mark it seen; a session that closed, or whose terminal went away with a restart, no longer counts. Sessions go by the name the agent gave them (Claude Code's session title, the one `/resume` lists), else their first prompt. The **Agent** tab keeps every session of the week — what it was asked, what came back — with runs other programs started for one answer (`claude -p` from a script) folded into one line, and a **回去** button copies the command that reopens a session in its folder. The trash button takes a session off the list (one-minute undo); the agent's own conversation is never touched and the calendar keeps its replies.
- **Pick up where a restart cut you off (Windows).** The **接回 Agent session** window lists the Claude Code, Codex and Grok Build sessions that were still open when the computer went down, then the ones you closed in the last 12 hours (再早一點: 3 days); sessions open now are never listed. **在 Windows Terminal 接回** opens one Windows Terminal window with a tab per checked session, each in its folder, resuming its conversation (`claude --resume <id>` and so on). After a restart Perch reads the Windows event log and says once how the computer went down: after a crash, power loss, or a restart by Windows Update or an installer, the sessions that were open come checked; after you shut down, restarted or signed out yourself (or a `shutdown` command did), nothing is checked and you pick. Open the window any time from the taskbar icon's menu, the tray menu, the Agent tab, or a desktop shortcut it can make (`Perch.exe --restore`). Perch never opens terminals on its own. OpenCode and Antigravity are left out: they do not report a session closing, so a closed session cannot be told from an open one.
- **A float with three tabs.** **待辦**: today with what is already done, routines due, what comes later and the newest ideas; click a title to rename it, move it or delete it right there. **Agent**: who waits on you and who is still running. **暫存**: memos you wrote and things you pasted to keep. **控制台** opens the main window.
- **Where every project was left.** The **專案** tab sorts the folders your agents worked in by when you last touched them, with what you last asked and how it went; folders left alone for three days or more turn rose. One click opens the folder.
- **Agents can leave you work.** **記下來** on an agent card turns its last line into your own task, filed under its project. Agents can also run `perch-hook add "明天 確認 macOS 版能打開"` themselves; 設定 → 讓 agent 記進 Perch has the lines to paste into `CLAUDE.md` or `AGENTS.md` (Perch never edits those files).
- **暫存 (stash).** Write a memo in the box at the top (Enter saves, Shift+Enter starts a new line), or paste text, links or pictures with `Ctrl+V` and drag pictures in; `#tags` sort them. A memo you wrote is kept for good. What you pasted goes when you have not used it for 30 days (7, 30, 90 days or never in 設定 → 資料), unless you press **保留**. Perch never records the clipboard on its own.
- **Claude Code usage limits.** With the optional status line (設定 → Agent 連線 → 額度), the Agent tab shows how much of the 5-hour and 7-day limits is used and when they reset; the float mentions it only once the 5-hour window passes 80%. Needs a Pro or Max plan.
- **Capture without friction.** `Ctrl+Alt+N` anywhere opens a one-line box (設定 → 快速記錄 changes the keys). Dates are read from what you type, in Chinese or English: `明天下午3點 交報告`, `週五`, `10/2 17:00`. Lines without a date wait in **隨手記** until you give them a day.
- **Fixed schedules.** Work shifts or classes at fixed weekly times ("週三 16:00–19:00, 週四 18:30–21:30"), each day with its own hours. They show on today's list with a countdown and remind you 30 minutes before (adjustable). Typing `每週四 18:30-21:30 上班`, `每週一到五 9:00-18:00` or `每天 晚上10點 寫日記` in any capture box makes one.
- **A real calendar.** The month at a glance, like the Windows tray calendar, as tall as the window; each day says how many project folders agents worked in. Pick a day to see what happened (a timeline and a summary, with an agent's many replies in one project folded into one line, each with a button that opens its folder), fill in what you forgot, or plan something for a day ahead or make it due that day.
- **Shut down later (Windows).** The power button in the float shuts the computer down in 30 minutes to 3 hours, at a time you type (`23:30`), or once every NVIDIA GPU has stayed at or below 10% for 3, 5, 10 or 15 minutes, for example when a ComfyUI render finishes. A 60-second countdown with **取消關機** comes first, and Perch asks Windows for a normal shutdown (`shutdown /s /t 0`, never forced), so a program with unsaved work can still stop it. A failed GPU reading never counts as idle, and a time missed while the computer slept is dropped rather than run on waking. The plan lives only while Perch runs.
- **On your phone (Android, through Tailscale).** 設定 → 手機 (off by default) lets a paired phone see the computer, the GPU, agents waiting or running and today's list, write to 今天 / 隨手記 / 暫存, and plan or cancel a shutdown (it still counts down 60 seconds on the computer). Every notification Perch shows is also pushed to phones that turned notifications on. Perch listens on 127.0.0.1 only; [Tailscale](https://tailscale.com) on both devices brings the phone in over HTTPS (`tailscale serve`), at home and away. Pairing is a one-time QR code; each phone gets its own key (the computer keeps only a hash) and can be removed in 設定. The page is added to the home screen from Chrome; pushes go through Google's push service, encrypted.
- **A note for each day.** Write a line or a page about the day in the calendar; it saves as you type. Optionally Perch writes each day — the note, what got done, what happened — into an [Obsidian](https://obsidian.md) vault as `Perch/<date>.md` (設定 → 資料 → Obsidian).
- **Start instead of finish.** Break a task into small steps; the float shows the next one. **先做 5 分鐘** starts a five-minute timer on it — no pop-up when it ends, no failure state.
- **Honest but gentle.** Overdue work is shown as it is, with calm ways out: move it, take the date away, or **不做了** (let it go without deleting it).
- **"When did I last…?"** Routines either have a goal ("every 3 days", the float reminds you) or only remember the last time (never nags). Each one keeps its history; you can record a time after the fact ("昨天", "前天晚上").
- **Every month.** Bills and subscriptions on fixed days of the month ("每月 5 號", several days allowed; a day a month lacks counts as its last day). From that day, or 1 / 3 / 7 days before, it shows on today's list and in the float with one notification, and stays until you press 做了.
- **Deadlines.** Write a date in any capture box (`週五 交報告`) and it becomes a deadline with a reminder; 今天 rows have a 截止日 button, and a day in the calendar can take 這天截止 items.
- **Glass that stays readable.** The float window and quick capture use a navy-tinted glass that works over bright windows as well as dark wallpapers; 設定 → 浮窗的玻璃濃淡 picks how strong it is.
- **Your data stays yours.** A copy of the database is kept every day and before an update changes it. 設定 → 匯出 writes everything as JSON (complete) and Markdown (readable).
- **Updates when you ask.** 設定 → 檢查更新 looks for a newer release on GitHub and downloads it; 重開更新 installs it, or it installs the next time Perch quits.
- **Nothing leaves your computer.** No account, no server, no network port. The only time Perch goes online is when you press 檢查更新.

![The calendar with a past day opened](docs/screenshots/calendar.png)

![Routines with their history](docs/screenshots/routines.png)

## Install

Everything is on the [Releases](https://github.com/Rinne414/perch/releases) page, or build it yourself (see below). Nothing is code-signed yet, so each system warns the first time:

- **Windows**: run `Perch-Setup-<version>.exe`. At "Windows protected your PC", choose **More info → Run anyway**. Later versions come through 設定 → 檢查更新; until the installer is signed, a downloaded update is checked against the SHA-512 checksum published with the release.
- **macOS** (Apple silicon and Intel): open `Perch-<version>-mac.dmg` and drag Perch to Applications. The first time, macOS refuses to open it; go to System Settings → Privacy & Security and choose **Open Anyway**. 檢查更新 tells you about a new version and opens this page; macOS only lets signed apps replace themselves.
- **Linux**: the `.AppImage` (make it executable, then run it) updates itself through 檢查更新; the `.deb` is updated by installing the new one. On GNOME the tray icon needs the AppIndicator extension. Without a system blur the window is a solid dark blue instead of glass.

設定 → 開機時啟動 starts Perch with the system (on Linux it adds `~/.config/autostart/io.github.rinne414.perch.desktop`).

### Connect your agents

Open the main window (tray menu → 開啟主視窗) → **設定**, then press **安裝** next to each agent.

- This edits the agent's own config (`~/.claude/settings.json`, `~/.codex/hooks.json`, …) and keeps a backup next to it as `*.perch.bak`. **移除** takes our entries out again and leaves everything else as it was.
- The hooks run `node`, so [Node.js](https://nodejs.org) 20 or newer must be on your `PATH` (OpenCode uses a plugin and does not need it).
- **Codex** only runs hooks you trust: after installing, run `/hooks` inside Codex once and trust `perch`.
- **Claude Code usage (額度)** is a separate switch. Claude Code only hands its usage limits to its status line command, so Perch sets `statusLine`. If you already have one (ccstatusline, a script of your own), Perch wraps it: it notes the usage, then runs yours with the same input and prints exactly what yours printed, so Claude Code looks the same as before; **移除** puts yours back as it was. Without one, Perch's shows `5h 23% · 7d 41%` under the prompt.
- **Antigravity** (the `agy` CLI and the Antigravity IDE) reads one global `~/.gemini/config/hooks.json`; Perch adds a named hook `perch` there and leaves other named hooks alone. On Windows the hook is a small `perch-hook.cmd` next to that file, because Antigravity passes quoted commands to `cmd` in a way that breaks paths with spaces. Antigravity has no "waiting for you" event, so its sessions show running, done or failed, never 等你回覆. 回去 copies `agy --conversation <id>`.
- Gemini CLI became Antigravity CLI. 設定 still lists Gemini CLI while an old Perch hook remains in `~/.gemini/settings.json`, so it can be removed.

### Other agents

Anything can report to Perch by writing a JSON file into the inbox folder (`%APPDATA%\Perch\inbox`). The format is public and versioned — see [`src/shared/agentEvent.ts`](src/shared/agentEvent.ts):

```json
{ "v": 1, "agent": "my-agent", "sessionId": "abc123", "status": "done", "cwd": "C:\\code\\app", "title": "fix the login page" }
```

`status` is one of `running`, `needs_input`, `done`, `failed`, `cancelled`. Add `"ended": true` when the session itself closed (not just one turn), so Perch knows it is no longer open in a terminal, and `"name"` for your own name of the session (otherwise the first `title` names it). `"prompt"` is the person's whole prompt when a turn starts (send it only for text a person typed or pasted, not for notices the harness added), and `"reply"` is the agent's whole last message when a turn ends; unlike `title` and `detail`, which stay one short line, they are kept whole, up to 1,000,000 characters (longer text is cut and ends with a note saying how many characters were dropped). Nothing is overwritten: a second `reply` for a turn that already has one (the agent stopped again, or answered a background notice) is kept as a turn of its own. Write to a temporary name first and rename it to `*.json`, so the app never reads half a file.

To leave the person something to do, write an item instead; `title` is read like the capture box, so a date in it makes a dated task and anything else waits in 隨手記, filed under the project in `cwd`:

```json
{ "v": 1, "kind": "item", "agent": "my-agent", "title": "明天 確認 macOS 版能打開", "cwd": "C:\\code\\app" }
```

`node perch-hook.js add "<text>" --inbox <inbox folder>` writes one for you, with the folder it runs in as `cwd`.

## Your data

Everything lives in Perch's data folder — `%APPDATA%\Perch` on Windows, `~/Library/Application Support/Perch` on macOS, `~/.config/Perch` on Linux: a SQLite database (`tasks.db`), the agent inbox, `backups` and `logs`. From an agent report Perch keeps the status, the project folder, the session's name (Claude Code's title for it, read from its transcript, or your first prompt), the first line of your latest prompt, and one line of detail (the agent's last reply, what it is waiting for, or the error). Perch also keeps your whole prompts and the agents' final replies in this local database, turn by turn; nothing leaves the computer. 設定 → 按來源清除資料 deletes everything one agent wrote.

- **Backups.** `backups\tasks-<date>_<time>.db` once a day (the last 7 are kept), and `…-before-update.db` right before a new version changes the database (the last 3). To go back to one, quit Perch from the tray, delete `tasks.db`, `tasks.db-wal` and `tasks.db-shm`, and copy the backup in as `tasks.db`.
- **Log.** `logs\perch.log` records errors and app events (start, update, backup), never task titles or prompts. 設定 → 回報問題 opens a GitHub issue with the version filled in; read the log before attaching it.
- **Export.** The JSON holds every item, the whole timeline, the agent sessions and their turns (prompts and replies), the report points you ticked off (`agentTodoMarks`), the day notes, 暫存, and the session notes and PDFs Perch wrote (`reports`: session, kind, path) (times in Unix milliseconds, `"format": 1`); the Markdown is the same for reading, and the stashed pictures are copied into a folder next to it.
- **暫存 pictures** are files in `clips\<year-month>\`, the rest is in the database. A deleted or cleared picture waits in `clips\.deleted` for 8 days, so restoring a week-old backup still finds it.
- **Obsidian.** Perch only writes inside the `Perch` folder of the vault you pick: one file per day, `報告\<start date> <session name>.md` per session (written by itself when a session finishes, unless 報告筆記 is off) and `簡報\<date>.md` when you save a briefing. It rewrites a file only when its content changed, and a session always finds its own note again (a different session with the same date and name gets `_2`). It is one way: edits made in Obsidian are not read back. If the vault syncs to a cloud, so do these notes (they include the first lines of your agent prompts).
- **Session notes and PDFs** you save go to `output\reports` in the data folder until you choose an Obsidian folder (notes) or a PDF folder (設定 → 資料 → PDF). The export lists every one Perch wrote under `"reports"`.
- **Claude Code usage** is kept in `inbox/quota/claude-code.json`: the used percentages and reset times, nothing else.

## Build from source

Requires Node.js 20+ and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm test            # unit tests
pnpm run typecheck
pnpm run build       # then: node_modules/electron/dist/electron.exe .
pnpm run dist        # Windows installer in dist/ (macOS and Linux: pnpm exec electron-builder --mac / --linux on that system)
pnpm run release     # maintainers: build and publish a GitHub release (gh login, clean and pushed main, a new version)
```

GitHub Actions (`.github/workflows/build.yml`) runs the tests and packages all three systems on every push; when a release is published it adds the macOS and Linux files to it.

If `node_modules/electron/dist/electron.exe` is missing after install, run `node node_modules/electron/install.js`.

Development switches (ignored by an installed copy):

| Variable | Effect |
|---|---|
| `TC_DATA_DIR=<folder>` | Use a throwaway data folder instead of `.data/` |
| `TC_AGENT_HOME=<folder>` | Hook install / remove edits a fake home folder, never your real agent configs |
| `TC_SEED=1` | Fill an empty database with sample data |
| `TC_SCREENSHOT=<file.png>` | Grab the window from the screen once rendered, print its text, and quit |
| `TC_SCREENSHOT_VIEW=float\|main\|capture\|restore`, `TC_SCREENSHOT_TAB=inbox` | Which window and tab to capture |
| `TC_SCREENSHOT_PASTE=1` | Runs the real paste command (what `Ctrl+V` does) with the system clipboard before the grab |
| `TC_SCREENSHOT_JS=<script>` | Run a script in the page first (clicks, typing) |
| `TC_SCREENSHOT_KEYS=<keys>`, `TC_SCREENSHOT_JS_AFTER=<script>` | After that script, real key presses sent to the page only (text, `{enter}`, `{shift+enter}`, `{esc}`), then a second script to check what they did |
| `TC_SCREENSHOT_BACKDROP=wallpaper\|light` | Put a known background (the mockups' wallpaper, or a plain light page) behind the glass |
| `TC_UPDATE_FEED=<url>` | 檢查更新 reads `latest.yml` from this address instead of GitHub; a development run downloads but never installs |
| `TC_EXPORT_DIR=<folder>` | 匯出 writes here without asking for a folder |
| `TC_OBSIDIAN_DIR=<folder>` | 選 Obsidian 資料夾 takes this folder without asking |
| `TC_PDF_DIR=<folder>` | 設定 → PDF → 選資料夾 takes this folder without asking |
| `TC_POWER_MINUTE_MS=<ms>`, `TC_GPU_FAKE=<file>` | Shutdown timer tests: a shorter minute, and a file holding nvidia-smi output (`NVIDIA GeForce RTX 3090, 4`) read instead of the real GPU |
| `TC_SHUTDOWN_REAL=1` | A development run really shuts down; without it, it only writes a line to `shutdown-fake.log` in the data folder |
| `TC_PHONE_PORT=<port>`, `TC_PHONE_PAIR_CODE=<code>` | Phone link tests: another local port (default 47817), and a fixed pairing code that works until used |
| `TC_RESTART_EVENTS=<file.json>` | Read shutdown events from this file instead of the Windows event log, to see the other kinds of restart (`[{"id":41,"at":<epoch ms>,"process":"","type":"","note":""}]` is a crash) |
| `TC_SHORTCUT_DIR=<folder>` | 放一個捷徑到桌面 writes its shortcut here instead of the real desktop |
| `TC_AWAY=<fromEpochMs>,<toEpochMs>` | 簡報 shows this stretch as 你離開了 instead of the one measured from keyboard and mouse idle time, for screenshots |

Why it works the way it does — what was borrowed from Todoist, TickTick, Sunsama, Amazing Marvin, Goblin Tools, Last Time, Super Productivity, Hindsight and Claude Code's Agent View, and what was left out on purpose — is in [`docs/reference-apps.md`](docs/reference-apps.md).

## 中文說明

Perch 是給同時跑好幾個 AI agent 的人用的桌面提醒工具，所有資料都只存在自己的電腦裡。

- 主視窗一打開是「簡報」：你離開了多久（看鍵盤滑鼠多久沒動、電腦睡著或 Perch 沒開的時間；至少 10 分鐘、12 小時內結束的才顯示），再用一句話說先看哪一個。最上面是按專案分的時間軸：每個 session 什麼時候在做事、在哪裡停下來等你。下面是：等你決定的 session（等最久的在前，失敗的會標出來）；報告裡留給你的事（從每份報告「需要你做的事」那一段抓的，可以標成處理了或排到今天，都能復原）；分成「做完了／還在跑／放著沒接」的報告，有結論、留給你的事和要注意的地方；每一次回覆的經過；還有提過還沒做的事。一個 session 的報告是你最後一次提問之後最新的一次完整回覆，背景通知後補的一句話不會蓋掉它。別的程式開來問一句就結束的背景執行不佔時間軸，只寫次數，明細在 Agent 分頁。上次重開機前就停著沒人接的，可以在原地一個一個處理（接回、開資料夾、看完了，或一次全部看完了，都能復原）。全部來自 Perch 已經記下的資料，不會傳出去。
- 「存成筆記」把一個 session 存成 Markdown 筆記（前面有 front matter，接著是它的完整報告、你說過的每一句、每一輪的完整經過），「存成 PDF」把同樣的內容印成 A4，「存成今天的筆記」存整份簡報。不用設定就會放在資料資料夾的 `output\reports`；選了 Obsidian 資料夾以後，筆記改放到它的 `Perch\報告` 和 `Perch\簡報`，而且每個 session 做完會自動寫一份（設定 → 資料 → 報告筆記 可以關掉）。PDF 的資料夾可以另外選。同一個 session 永遠改寫自己那一份，內容有變才改寫；同一天同名的別的 session 會加上 `_2`。匯出的 JSON 會在 `reports` 列出 Perch 寫過的每一份。
- 浮窗分三個分頁：「待辦」（今天的事、做完的劃掉、之後、隨手記，點標題就能就地改名、改日期、刪除）、「Agent」（在等你的、還在跑的）、「暫存」（自己寫的 memo 和貼上的東西）；「控制台」按鈕打開主視窗。
- 「專案」頁從 agent 紀錄自動整理每個資料夾停在哪：最後一次碰是什麼時候、最後問了什麼、結果如何，三天以上沒碰的會變黃，一鍵開資料夾。
- Agent 卡片上的「記下來」把它最後一句話變成你的待辦，掛在那個專案下；agent 自己也能跑 `perch-hook add "明天 …"` 記進來（設定 → 讓 agent 記進 Perch 有可以貼進 CLAUDE.md / AGENTS.md 的說明）。
- 「暫存」：最上面的框可以直接打字記 memo（Enter 存、Shift+Enter 換行），也可以按 Ctrl+V 或把圖片拖進來，文字、連結、圖片都能先放著，用 `#標籤` 分類。自己寫的會一直留著；貼上的 30 天沒用到會清掉（可改 7 / 90 天或永不），按「保留」就一直留著。不會自動記錄剪貼簿。
- 在任何地方按 `Ctrl+Alt+N` 就能記下一件事，日期可以直接用中文寫：「明天下午3點 交報告」；沒寫日期的會先放進「隨手記」。
- 固定行程（例如每週三 16:00–19:00、週四 18:30–21:30 上班）會出現在今天的行程，開始前 30 分鐘提醒；直接打「每週四 18:30-21:30 上班」也能建立。
- 日曆像 Windows 右下角那樣一格一天，撐滿整個視窗，每天標出 agent 在幾個專案做過事：點過去的日子看那天做了什麼和總結，也能補記；點未來的日子看行程、截止，或直接加一件事（排在這天，或這天截止）。同一個專案的 agent 回覆合併成一行，點開才看每一次，旁邊的資料夾按鈕直接打開那個資料夾。
- 每月例行：繳費、訂閱這類每月固定幾號的事（可以選好幾天；沒有那一天的月份算月底）。到了那天（或提早 1 / 3 / 7 天）出現在今天和浮窗、通知一次，按「做了」才算這個月做完。
- 截止日：在任何輸入框寫日期（「週五 交報告」）就是截止日，會提醒；今天頁每一列有「截止日」按鈕，日曆上也能加「這天截止」的事。
- Agent 分頁每張卡片都能從清單刪掉（1 分鐘內可復原），不會動到 agent 的對話，日曆裡的經過會留著。
- 自動關機（Windows）：浮窗的電源按鈕可以 30 分到 3 小時後關機、打幾點關（23:30），或等每張 NVIDIA 顯示卡都連續 3 / 5 / 10 / 15 分鐘低於 10% 再關（例如 ComfyUI 算完圖）。關機前會先倒數 60 秒，可以取消；用的是一般關機（`shutdown /s /t 0`，不強制），有程式沒存檔時 Windows 會停下來問你。讀不到 GPU 時一律當作還在忙；電腦睡著錯過的時間會取消，不會醒來就關。Perch 關掉，排好的關機也跟著取消。
- 手機版（Android，透過 Tailscale）：「設定 → 手機」（預設關閉）配對後，手機能看電腦和 GPU、在等你和正在跑的 agent、今天的待辦，記到今天 / 隨手記 / 暫存，也能排或取消關機（電腦上一樣先倒數 60 秒）。Perch 跳的通知會同步推到開了通知的手機。Perch 只在本機 127.0.0.1 上聽，電腦和手機都裝 Tailscale，由 `tailscale serve` 提供 HTTPS 網址，家裡和外面都能用。配對用一次性的 QR code，每支手機有自己的鑰匙（電腦只存雜湊），可以在設定裡移除。用 Chrome 加到主畫面就像 App；推播經過 Google 的推播伺服器，內容是加密的。
- 每一天都能寫筆記（日記），邊打邊存；也可以選一個 Obsidian 資料夾，每天寫一份 `Perch/日期.md`。
- 「等你處理」只算還開著、輪到你的 session：在終端機回它、關掉它或按「看完了」就離開；已經關掉的、重開機前的都不算。Session 用 agent 自己取的名字（Claude Code 就是 `/resume` 清單裡那個名字），沒有的話用第一句話。
- Agent 分頁列出這週所有 session：問了什麼、回了什麼，一鍵複製回去的指令；別的程式叫 agent 跑一次就關的（例如腳本裡的 `claude -p`）收成一行「背景一次性任務」。裝上 Claude Code 的狀態列後，也看得到 5 小時和 7 天的額度，5 小時用到 80% 浮窗才會提醒。
- 接回 Agent session（Windows）：一個小視窗列出電腦關掉時還開著的 Claude Code、Codex、Grok Build session，下面是最近 12 小時你自己關掉的（「再早一點」看 3 天內）；現在開著的不會列。勾好按「在 Windows Terminal 接回」，就開一個視窗、每個 session 一個分頁，在原本的資料夾接回對話。重開機後 Perch 讀 Windows 事件記錄，通知一次是怎麼關的：當機、斷電、Windows 更新或安裝程式重開的，當時開著的先勾好；你自己關機、重開、登出（或有程式下了 `shutdown` 指令）的，不預先勾，自己挑。工作列的 Perch 按右鍵、系統匣選單、Agent 分頁都能隨時打開，也可以在視窗裡放一個桌面捷徑（`Perch.exe --restore`）。Perch 不會自己打開終端機。OpenCode 和 Antigravity 不會回報 session 關閉，分不出開著還是關了，所以不列。
- Windows 為主；Mac 和 Linux 版由 CI 打包，還沒有在真機上試過。
- 不會催你、不算連續天數；做不到的事可以「不做了」，紀錄還會留著。
- Perch 現在會把你每一輪的完整提問和 agent 的最後回覆存在本機資料庫裡（只存在這台電腦，不會傳出去）；事件格式多了兩個欄位：`"prompt"`（這一輪開始時，你自己打的整段提問，背景通知之類不是你打的字不要送）和 `"reply"`（這一輪結束時 agent 的整段最後回覆）。`title` 和 `detail` 還是一行短字；`prompt` 和 `reply` 整段保留，最多 1,000,000 字，超過會截掉並在最後註明少了幾個字。不會蓋掉任何一次回覆：同一輪再收到 `reply`（agent 又停了一次，或回了背景通知）會另外記成一輪。
- 每天自動備份一份資料庫，更新前也會先備份；設定 → 匯出 可以存成 JSON 和 Markdown。
- 設定 → 檢查更新：只有按下去才會連到 GitHub，找到新版就下載，按「重開更新」就裝好。

安裝方式、連接 agent 的步驟和資料位置請看上面的英文說明。

## License

[GPL-3.0-or-later](LICENSE). You may use, study, change and share it; changed versions you distribute must stay open under the same license.
