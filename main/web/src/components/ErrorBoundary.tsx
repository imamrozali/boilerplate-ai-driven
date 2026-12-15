import { Component, type ErrorInfo, type ReactNode } from 'react';
import { logger } from '../lib/logger';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Catches unexpected render errors and shows a calm, accessible recovery screen. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error('Unhandled UI error', {
      message: error.message,
      componentStack: info.componentStack,
    });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        id="main-content"
        className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center text-foreground"
      >
        <div role="alert" className="max-w-md space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight">
            Maaf, halaman mengalami kendala tak terduga
          </h1>
          <p className="text-base text-muted">
            Data yang sudah tersimpan tetap aman. Silakan muat ulang halaman untuk melanjutkan
            pekerjaanmu.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </main>
    );
  }
}
