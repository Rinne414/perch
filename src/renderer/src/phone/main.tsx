import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CrashGuard } from '../components/CrashGuard'
import { PhoneApp } from './PhoneApp'
import './phone.css'

// The worker only shows pushed notifications; without it (plain http) the page still works.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => undefined)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashGuard>
      <PhoneApp />
    </CrashGuard>
  </StrictMode>,
)
