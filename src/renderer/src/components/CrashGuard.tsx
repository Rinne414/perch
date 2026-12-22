import { Component, type ReactNode } from 'react'
import './crash-guard.css'

interface Props {
  readonly children: ReactNode
  /** Around a whole window: it has no title bar left, so the message can be dragged and closed. */
  readonly window?: boolean
}

interface State {
  readonly error: Error | null
}

/** Keeps one broken part from blanking the window: says so, and draws it again on request. React writes the cause to the console, which the main process logs. */
export class CrashGuard extends Component<Props, State> {
  override state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  override render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className={`crash${this.props.window ? ' crash--window' : ''}`} role="alert">
        <p className="crash-title">這裡出錯了，畫不出來</p>
        <p>記下的東西都還在。再試一次還是這樣，重開 Perch 看看。</p>
        <p className="crash-why">{error.message}</p>
        <div className="crash-acts">
          <button onClick={() => this.setState({ error: null })}>再試一次</button>
          {this.props.window && <button onClick={() => window.close()}>關掉這個視窗</button>}
        </div>
      </div>
    )
  }
}
