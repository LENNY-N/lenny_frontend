import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Card } from '@/design-system/components';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level error boundary preventing unhandled render exceptions from blanking the Web app.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI ErrorBoundary exception:', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="lenny-container" style={{ paddingBlock: '4rem', maxWidth: '640px' }}>
          <Card padding="lg">
            <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h1 style={{ fontSize: 'var(--text-h2-size)', fontWeight: 700 }}>
                Unable to display this view
              </h1>
              <p style={{ color: 'var(--color-text-secondary)' }}>{this.state.message}</p>
              <div>
                <Button
                  variant="primary"
                  onClick={() => {
                    this.setState({ hasError: false, message: '' });
                    window.location.assign('/');
                  }}
                >
                  Return to Home
                </Button>
              </div>
            </div>
          </Card>
        </main>
      );
    }

    return this.props.children;
  }
}
