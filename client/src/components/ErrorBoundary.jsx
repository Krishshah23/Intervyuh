import { Component } from 'react';
import Button from './Button';

/**
 * Catches render errors, including a lazy page chunk that fails to load
 * (offline, or a new deploy removed the old file), instead of a blank screen.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Something went wrong</h1>
        <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
          This page failed to load. Reloading usually fixes it.
        </p>
        <Button className="mt-2" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }
}
