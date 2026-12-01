import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#050505] px-4 text-center text-[#F5F5F5]">
          <div className="max-w-md rounded-3xl border border-[#D4AF37]/30 bg-[#171717] p-6 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#FFB347]">
              MindQuest Paused Unexpectedly
            </h1>
            <p className="text-sm text-[#9CA3AF]">
              Something went wrong in the interface. Reload to restore your expedition safely.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] w-full rounded-xl bg-[#FF8C00] px-5 font-display text-sm font-bold text-[#050505]"
            >
              Reload MindQuest
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
