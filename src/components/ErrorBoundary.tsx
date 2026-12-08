import React from 'react';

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

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Civix ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.includes('Quota exceeded')) {
        friendly =
          'Daily database free-tier quota was reached. Quota resets daily at midnight Pacific time.';
      } else if (friendly.startsWith('{')) {
        try {
          const parsed = JSON.parse(friendly) as { error?: string; path?: string };
          friendly = parsed.error
            ? `Database operation failed (${parsed.path || 'unknown'}): ${parsed.error}`
            : friendly;
        } catch {
          // keep original
        }
      }

      return (
        <div className="min-h-screen bg-[#05070B] flex items-center justify-center p-6">
          <div className="max-w-lg w-full civix-glass rounded-2xl p-8 space-y-5">
            <h1 className="font-display text-2xl font-bold text-[#F4F7FB]">
              Civix encountered an error
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#22D3EE] text-[#05070B] rounded-xl hover:bg-[#67E8F9] transition-colors cursor-pointer"
            >
              Reload Civix
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
