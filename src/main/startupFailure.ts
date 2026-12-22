import { app, dialog, shell } from 'electron'
import { dataDir } from './paths'

/** What the person can do when the data file does not open. Nothing has been changed at this point. */
const dataAdvice = (reason: string): string =>
  [
    `原因：${reason}`,
    '',
    '先試：重開電腦，再開一次 Perch。',
    '',
    '還是不行，用備份換回來：',
    '1. 按「開資料夾」',
    '2. 把 tasks.db、tasks.db-wal、tasks.db-shm（有的話）移到別的資料夾留著',
    '3. 從裡面的 backups 複製最新的一份出來，改名成 tasks.db',
  ].join('\n')

/** Perch could not start: says why in a window and quits, instead of staying in the background with nothing to see. */
export function reportStartupFailure(err: unknown, dataOpened: boolean): void {
  const reason = err instanceof Error ? err.message : String(err)
  const choice = dialog.showMessageBoxSync({
    type: 'error',
    title: 'Perch',
    message: dataOpened ? 'Perch 沒有啟動成功' : 'Perch 打不開自己的資料檔，裡面的東西沒有動到',
    detail: dataOpened ? `原因：${reason}\n\n詳細的寫在資料夾裡的 logs。` : dataAdvice(reason),
    buttons: ['開資料夾', '關閉'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })
  if (choice === 0) void shell.openPath(dataDir()).finally(() => app.quit())
  else app.quit()
}
