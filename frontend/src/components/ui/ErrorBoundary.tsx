'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import { button } from '@/lib/ui';

interface Props {
  children: ReactNode;
  /** Nome do widget, exibido na mensagem de erro. */
  name?: string;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Isola falhas: se um widget quebrar, só ele mostra o aviso de erro
 * e o restante do painel continua funcionando.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary${this.props.name ? `: ${this.props.name}` : ''}]`, error, info.componentStack);
  }

  private reset = () => this.setState({ hasError: false });

  override render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div role="alert" className="glass-card flex flex-col items-start gap-3 p-6">
        <div className="flex items-center gap-2 text-bad">
          <TriangleAlert className="size-5" aria-hidden />
          <p className="font-semibold">
            Não foi possível carregar {this.props.name ? `"${this.props.name}"` : 'este bloco'}.
          </p>
        </div>
        <button type="button" onClick={this.reset} className={button.lavender}>
          <RotateCcw className="size-4" aria-hidden />
          Tentar novamente
        </button>
      </div>
    );
  }
}
