import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  fallback?: ReactNode;
};

type State = {
  error: Error | null;
};

/**
 * Keeps an unexpected render/effect error in one section from unmounting the whole dashboard.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI section crashed", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        this.props.fallback ?? (
          <div className="fatal-error">
            <h2>Something went wrong</h2>
            <p>{this.state.error.message}</p>
            <button onClick={() => window.location.reload()}>Reload dashboard</button>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
