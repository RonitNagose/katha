import React from 'react';
import { reportError } from '../../lib/monitoring';
import { Wordmark } from './Wordmark';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    reportError(error, { componentStack: info.componentStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6 text-center">
          <Wordmark subtitle="Wedding Archives" />
          <h1 className="mt-8 font-serif-editorial text-4xl font-normal">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-[#737373] max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-8 px-6 py-3 bg-[#111111] text-white text-xs tracking-[0.18em] uppercase rounded-sm"
          >
            Reload Application
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
