import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { describeFirestoreError } from '../services/firebase';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: describeFirestoreError(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h1 className="text-lg font-semibold font-display">Сталася непередбачена помилка</h1>
                <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                  {this.state.message || 'Спробуйте оновити сторінку. Збережена чернетка у браузері не втрачена.'}
                </p>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Оновити сторінку
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
