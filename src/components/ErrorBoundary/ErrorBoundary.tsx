import { Component, ErrorInfo, ReactNode } from 'react';
import type { AppError } from '~alias~/lib/types';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: AppError) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const appError: AppError = {
      message: error.message,
      code: error.name,
      timestamp: Date.now(),
    };

    // Log error for debugging
    console.error('[ErrorBoundary] Caught an error:', {
      error,
      errorInfo,
      appError,
    });

    // Call optional error handler
    if (this.props.onError) {
      this.props.onError(appError);
    }

    // Update state with error info
    this.setState({
      errorInfo,
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="status-page" role="alert">
          <h1>Trang gặp lỗi</h1>
          <p>Bấm thử lại. Nếu vẫn lỗi, hãy tải lại trang.</p>
          <div className="status-page-actions">
            <button type="button" onClick={this.handleReset}>Thử lại</button>
            <a href="/">Về trang chủ</a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
