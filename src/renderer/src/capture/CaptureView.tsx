import { useCallback, useEffect, useRef, useState } from 'react'
import { clock, dueDate } from '@shared/format'
import type { Item } from '@shared/types'
import { CaptureField } from '../components/CaptureField'
import './capture.css'

/** Short enough to read, long enough to trust that it saved. */
const CONFIRM_MS = 900

const savedText = (item: Item): string => {
  if (item.dueAt === null) return item.kind === 'idea' ? '已記到隨手記' : '已加到今天'
  return `已記下，${dueDate(item.dueAt, Date.now())}${item.dueHasTime ? ` ${clock(item.dueAt)}` : ''} 截止`
}

const FIELD_ID = 'quick-capture'

export function CaptureView(): React.JSX.Element {
  const [dayStartHour, setDayStartHour] = useState(4)
  const [saved, setSaved] = useState<string | null>(null)
  const hiding = useRef<number | undefined>(undefined)

  /** The window is in use again: it must not hide under what is being typed. */
  const stay = useCallback((): void => {
    window.clearTimeout(hiding.current)
    setSaved(null)
  }, [])

  useEffect(() => {
    void window.api.getNow().then((p) => setDayStartHour(p.dayStartHour))
    // The window is reused; put the cursor back in the field every time it reappears.
    const onFocus = (): void => {
      stay()
      document.getElementById(FIELD_ID)?.focus()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [stay])

  return (
    <main className="capture" onInput={stay}>
      <p className="capture-title">{saved ?? '記下來，之後再整理'}</p>
      <CaptureField
        id={FIELD_ID}
        target="inbox"
        dayStartHour={dayStartHour}
        placeholder="想到什麼就打… 有日期會自動抓"
        autoFocus
        onSaved={(item) => {
          setSaved(savedText(item))
          window.clearTimeout(hiding.current)
          hiding.current = window.setTimeout(() => {
            setSaved(null)
            window.api.hideWindow()
          }, CONFIRM_MS)
        }}
        onEscape={() => window.api.hideWindow()}
      />
    </main>
  )
}
