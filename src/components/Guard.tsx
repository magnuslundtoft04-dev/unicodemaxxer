// If a page ever throws while drawing, show a plain line with a way back
// instead of a blank white page. The menu above stays, so you can also just
// pick another page.

import { Component, type ReactNode } from 'react'

interface Props {
  page: string // a new page starts afresh
  message: string
  reload: string
  children: ReactNode
}

export class Guard extends Component<Props, { failed: string | null }> {
  state = { failed: null as string | null }

  static getDerivedStateFromError() {
    return { failed: '' }
  }

  componentDidCatch(err: unknown) {
    console.error(err)
    this.setState({ failed: this.props.page })
  }

  componentDidUpdate(prev: Props) {
    if (prev.page !== this.props.page && this.state.failed !== null) this.setState({ failed: null })
  }

  render() {
    if (this.state.failed === null) return this.props.children
    return (
      <p className="hint">
        {this.props.message}{' '}
        <a href="#" onClick={(e) => { e.preventDefault(); location.reload() }}>{this.props.reload}</a>
      </p>
    )
  }
}
