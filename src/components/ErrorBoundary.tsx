import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Application error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center">
          <h1 className="text-2xl font-bold text-[#0B172A]">حدث خطأ غير متوقع</h1>
          <p className="mt-2 max-w-md text-sm text-slate-600">
            تعذر عرض هذه الصفحة مؤقتاً. يرجى إعادة تحميل الصفحة أو العودة إلى الرئيسية.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
            className="mt-5 rounded-md bg-[#0B172A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            إعادة التحميل
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
