import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { failureText } from '@shared/textLimit'
import { addToast, liveToasts, nextChange, splitToasts, type Toast } from '@shared/toasts'
import { WindowIcon } from './Icons'
import './toast.css'

/** The one button a toast may carry: 復原, or something like 開資料夾. */
interface ToastAction {
  readonly label: string
  readonly run: () => Promise<unknown>
  /** Said when the action fails. */
  readonly failed: string
  /** It takes something back, so it stays reachable for as long as that works. */
  readonly undo?: boolean
}

interface ToastMessage extends Toast {
  readonly action?: ToastAction
}

type Show = (text: string, undo?: () => Promise<unknown>) => void
type Post = (text: string, action?: ToastAction) => void

const ToastContext = createContext<Post>(() => undefined)

/** Shows short confirmations ("已刪除…"); one with an undo stays within reach for the minute it works. */
export function useToast(): Show {
  const post = useContext(ToastContext)
  return useCallback<Show>((text, undo) => post(text, undo && { label: '復原', run: undo, failed: '沒辦法復原了', undo: true }), [post])
}

/** A confirmation with its own button, such as 開資料夾 after saving a file. */
export function useNotice(): (text: string, label: string, run: () => Promise<unknown>) => void {
  const post = useContext(ToastContext)
  return useCallback((text, label, run) => post(text, { label, run, failed: '沒有成功，再試一次看看' }), [post])
}

/** Runs an action and reports a failure in the toast instead of failing silently. */
export function useAction(): (action: () => Promise<unknown>) => void {
  const show = useToast()
  return useCallback(
    (action) => {
      action().catch((err: unknown) => show(failureText(err, '沒有成功，再試一次看看')))
    },
    [show],
  )
}

/** The messages on screen; it redraws by itself when one steps back or goes. */
function useToasts(): { list: readonly ToastMessage[]; now: number; post: Post; dismiss: (id: number) => void } {
  const [state, setState] = useState<{ list: readonly ToastMessage[]; now: number }>({ list: [], now: 0 })
  const seq = useRef(0)
  const post = useCallback<Post>((text, action) => {
    const now = Date.now()
    const next: ToastMessage = { id: ++seq.current, text, at: now, undo: action?.undo === true, action }
    setState((s) => ({ list: addToast(liveToasts(s.list, now), next), now }))
  }, [])
  const dismiss = useCallback((id: number) => setState((s) => ({ ...s, list: s.list.filter((t) => t.id !== id) })), [])

  useEffect(() => {
    const at = nextChange(state.list, state.now)
    if (at === null) return
    const timer = setTimeout(() => {
      const now = Math.max(at, Date.now())
      setState((s) => ({ list: liveToasts(s.list, now), now }))
    }, at - Date.now())
    return () => clearTimeout(timer)
  }, [state])
  return { ...state, post, dismiss }
}

interface ToastLineProps {
  readonly toast: ToastMessage
  readonly onAct: (toast: ToastMessage) => void
  readonly onDismiss: (id: number) => void
}

function ToastLine({ toast, onAct, onDismiss }: ToastLineProps): React.JSX.Element {
  return (
    <div className="toast">
      <span>{toast.text}</span>
      {toast.action && (
        <button className="btn" onClick={() => onAct(toast)}>
          {toast.action.label}
        </button>
      )}
      {toast.undo && (
        <button className="toast-x" aria-label="收掉這則提示" onClick={() => onDismiss(toast.id)}>
          <WindowIcon kind="close" />
        </button>
      )}
    </div>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { list, now, post, dismiss } = useToasts()
  const [open, setOpen] = useState(false)
  const { fresh, older } = splitToasts(list, now)
  useEffect(() => {
    if (older.length === 0) setOpen(false)
  }, [older.length])

  const act = (toast: ToastMessage): void => {
    dismiss(toast.id)
    toast.action?.run().catch(() => post(toast.action!.failed))
  }
  const line = (t: ToastMessage): React.JSX.Element => <ToastLine key={t.id} toast={t} onAct={act} onDismiss={dismiss} />

  return (
    <ToastContext.Provider value={post}>
      {children}
      <div className="toast-slot">
        {older.length > 0 && (
          <button className="toast-more" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? '收起' : `${older.length} 件還可以復原`}
          </button>
        )}
        <div className={open ? 'toast-list open' : 'toast-list'} aria-live="polite">
          {open && older.map(line)}
          {fresh.map(line)}
        </div>
      </div>
    </ToastContext.Provider>
  )
}
