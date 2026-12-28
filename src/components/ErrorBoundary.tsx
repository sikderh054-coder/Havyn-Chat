import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorStack: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Havyn Chat ErrorBoundary]', error, info.componentStack);
    this.setState((prev) => ({
      ...prev,
      errorStack: [error?.stack, info?.componentStack].filter(Boolean).join('\n\n'),
    }));
  }

  private handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '', errorStack: '' });
  };

  private handleResetAndReload = () => {
    try {
      localStorage.clear();
    } catch {
      // ignore
    }
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    try {
      window.location.reload();
    } catch {
      this.handleRecover();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#FFFFFF] dark:bg-[#050507] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col items-center justify-center px-5 py-8 text-center overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-slate-50 dark:bg-[#15171C] border border-slate-200 dark:border-white/10 p-5 shadow-xl text-left">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-lg font-bold tracking-tight">
                  Havyn Chat Crash Caught
                </h1>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Exact runtime details below
                </p>
              </div>
            </div>

            <p className="text-[13.5px] font-semibold text-red-600 dark:text-red-400 break-words mb-3">
              {this.state.errorMessage || 'Unknown rendering error'}
            </p>

            {this.state.errorStack && (
              <pre className="mb-4 p-3 rounded-xl bg-slate-950 text-slate-100 text-[11px] leading-relaxed max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono">
                {this.state.errorStack}
              </pre>
            )}

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="flex-1 min-w-[155px] h-10 px-4 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Cache & Reload</span>
              </button>
              <button
                type="button"
                onClick={this.handleRecover}
                className="h-10 px-4 rounded-full bg-neutral-200 dark:bg-white/10 text-neutral-800 dark:text-neutral-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
