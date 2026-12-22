import { useEffect } from 'react'

/** Saves what is still waiting for its short delay when the window closes; unmounting does not run then. */
export function useFlushOnClose(flush: () => void): void {
  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [flush])
}
