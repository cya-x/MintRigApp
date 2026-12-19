import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('MintRig caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading MintRig.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Your account did not have permission to complete that database action. Please sign in again.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Daily database quota has been reached. Quota resets at midnight Pacific.';
      }
      return (
        <div className="min-h-screen bg-[#F5FAF7] text-[#10261E] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#CFE2D8] rounded-3xl p-8 space-y-4">
            <h1 className="text-xl font-bold tracking-tight">Unable to display view</h1>
            <p className="text-sm text-[#48665A] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
