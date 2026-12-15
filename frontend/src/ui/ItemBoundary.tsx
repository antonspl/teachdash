import { Component, type ReactNode } from 'react'

type Props = {
  // A change of any value starts the item again: another item, or the same item with other
  // content (web-student-content R3-S4, design.md decision 7).
  resetKeys: readonly unknown[]
  fallback: ReactNode
  children: ReactNode
}

// Keeps a throwing item `View` or `AnswerResult` from taking the page down. It logs nothing:
// the item's content is the student's text (constitution section 5).
export class ItemBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous: Props) {
    const changed =
      previous.resetKeys.length !== this.props.resetKeys.length ||
      previous.resetKeys.some(
        (value, at) => !Object.is(value, this.props.resetKeys[at]),
      )
    if (this.state.failed && changed) {
      this.setState({ failed: false })
    }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
