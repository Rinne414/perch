import { useCallback, useRef, useState } from 'react'
import { createDrafts, type DraftStorage } from '@shared/drafts'

function storage(): DraftStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Each window keeps its own: two open windows must not overwrite each other's drafts. */
const drafts = createDrafts(storage(), new URLSearchParams(location.search).get('view') ?? location.pathname.split('/').at(-1) ?? '')

export const draftOf = (key: string): string | null => drafts.get(key)
export const keepDraft = (key: string, text: string | null): void => drafts.set(key, text)
export const forgetDraft = (key: string): void => drafts.set(key, null)

export interface Draft {
  readonly text: string
  readonly setText: (text: string) => void
  /**
   * Hands the text over and empties the field at once, so a second Enter saves nothing twice and
   * what is typed meanwhile stays. When saving fails the text comes back, unless there is a new one.
   */
  readonly send: <T>(save: (text: string) => Promise<T>) => Promise<T>
}

/**
 * A text field whose unsaved words are still there after changing tabs, closing the panel or the
 * window. A component showing another thing under a new `key` needs that as its React key too.
 */
export function useDraft(key: string, initial = ''): Draft {
  const [text, show] = useState(() => drafts.get(key) ?? initial)
  /** Text already on its way. A second tap can come before the emptied field is drawn, while `text` still has it. */
  const handedOver = useRef(false)
  const setText = useCallback(
    (next: string) => {
      handedOver.current = false
      drafts.set(key, next === initial ? null : next)
      show(next)
    },
    [key, initial],
  )
  const send = <T,>(save: (text: string) => Promise<T>): Promise<T> => {
    if (handedOver.current) return new Promise<T>(() => undefined) // The first one answers for both.
    setText('')
    handedOver.current = true
    return save(text).catch((err: unknown) => {
      if (!drafts.get(key)) setText(text)
      throw err
    })
  }
  return { text, setText, send }
}
