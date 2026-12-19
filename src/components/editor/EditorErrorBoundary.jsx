import { Component } from 'react'
import { AlertTriangle, ArrowLeft, RefreshCw, RotateCcw } from 'lucide-react'

/**
 * React Error Boundary wrapping the InkSpace editor so unexpected render or
 * lifecycle errors never blank the application and always offer safe recovery.
 */
export class EditorErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = {
      hasError: false,
      errorMessage: '',
    }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected editor error occurred.',
    }
  }

  componentDidCatch(error, info) {
    this.props.onError?.(error, info)
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' })
    this.props.onRecover?.()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const { onBack, onReloadSaved, boardName } = this.props

    return (
      <div
        role="alert"
        className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-bg-app)] p-6 text-[var(--color-text-primary)]"
      >
        <div className="w-full max-w-md rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-card)] p-6 shadow-[var(--shadow-md)]">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold">
                InkSpace Editor Recovery
              </h1>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {boardName ? `Board: ${boardName}` : 'Workspace interrupted'}
              </p>
            </div>
          </div>

          <p className="mb-3 text-sm text-[var(--color-text-secondary)]">
            An unexpected editor error occurred. Your saved board data in local
            storage has not been overwritten.
          </p>

          {this.state.errorMessage && (
            <div className="mb-4 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 font-mono text-xs text-[var(--color-text-muted)]">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="flex items-center justify-center gap-2 rounded-lg bg-[var(--color-accent-primary)] px-4 py-2 text-sm font-medium text-neutral-950 transition hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" />
              Try Recovering Editor
            </button>

            {onReloadSaved && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' })
                  onReloadSaved()
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] transition hover:border-[var(--color-border-strong)]"
              >
                <RotateCcw className="h-4 w-4" />
                Reopen Last Saved State
              </button>
            )}

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-subtle)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }
}
