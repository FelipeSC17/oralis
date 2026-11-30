'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';
import { button } from '@/lib/ui';

/** Erro inesperado em uma página: a barra lateral continua funcionando. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="glass-card flex flex-col items-center gap-4 p-10 text-center">
      <TriangleAlert className="size-8 text-bad" aria-hidden />
      <p className="text-lg font-bold text-ink">Algo deu errado nesta página</p>
      <button type="button" onClick={reset} className={button.lavender}>
        <RotateCcw className="size-4" aria-hidden />
        Tentar novamente
      </button>
    </div>
  );
}
