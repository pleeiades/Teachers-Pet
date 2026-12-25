import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-3xl font-bold">This page couldn’t open</h1>
        <p className="mt-4">
          Nothing has been deleted. Reload the page to try again. If you’re in a private or incognito
          window, use a normal one, because private windows can’t keep saved work.
        </p>
        <button className="button button-main mt-6" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    )
  }
}
