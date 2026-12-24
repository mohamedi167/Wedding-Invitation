import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PLATFORM_NAME } from '../types/wedding';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let message = 'حدث خطأ غير متوقع، يرجى إعادة تحميل الصفحة.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.includes('permission') || parsed.error.includes('insufficient')) {
          message = 'لا تملك صلاحية تنفيذ هذا الإجراء.';
        } else if (parsed.error.includes('offline')) {
          message = 'لا يوجد اتصال بقاعدة البيانات حالياً.';
        }
      }
    } catch {
      // Keep default friendly Arabic message
    }
    return { hasError: true, message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#6D0F24] text-[#EEDB9A] p-6 text-center"
        >
          <div className="max-w-md w-full border border-[#D4AF37]/40 bg-[#4E0919]/85 p-8 rounded-2xl shadow-2xl space-y-5">
            <h1 className="font-ruqaa text-3xl text-[#D4AF37]">تنبيه</h1>
            <p className="font-amiri text-lg leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 py-2.5 rounded-full border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#4E0919] transition-colors font-amiri text-base cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <p className="font-brand text-xs tracking-[0.22em] text-[#D4AF37]/65 pt-2">
              {PLATFORM_NAME}
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
