'use client';

import { Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useBackendStatus } from '@/hooks/useBackendStatus';
import { useRealtimeStatus } from '@/hooks/useRealtime';
import { AI_NAMES } from '@/lib/schemas/health';

/**
 * Indicador compacto no pé da barra lateral: servidor, canal (WhatsApp/simulador),
 * tempo real e IA. Os detalhes aparecem ao passar o mouse ou focar com o teclado.
 */
export function ConnectionStatus() {
  const status = useBackendStatus();
  const realtime = useRealtimeStatus();

  const online = status.state === 'online';
  const healthy = online && realtime === 'connected';

  const lines =
    status.state === 'loading'
      ? ['Verificando o servidor...']
      : status.state === 'offline'
        ? ['Servidor offline', status.error]
        : [
            status.health.whatsapp === 'evolution' ? 'WhatsApp configurado' : 'WhatsApp não configurado (só simulador)',
            realtime === 'connected' ? 'Tempo real ativo' : 'Tempo real desconectado',
            status.health.bia === 'provisoria' ? 'Bia sem IA' : `Bia com IA (${AI_NAMES[status.health.bia]})`,
          ];

  return (
    <div
      tabIndex={0}
      role="status"
      aria-live="polite"
      aria-label={lines.join('. ')}
      className="group relative grid size-9 place-items-center rounded-full bg-white/8 ring-1 ring-white/10 outline-none"
    >
      {status.state === 'offline' ? (
        <WifiOff className="size-4 text-white/70" aria-hidden />
      ) : (
        <Wifi className="size-4 text-white/70" aria-hidden />
      )}
      <span
        className={cn(
          'absolute right-1 top-1 size-2.5 rounded-full ring-2 ring-night',
          status.state === 'loading' ? 'bg-ink-3' : healthy ? 'bg-emerald-400' : online ? 'bg-amber-400' : 'bg-rose-500',
        )}
        aria-hidden
      />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-0 left-full z-50 ml-4 w-56 rounded-2xl bg-night p-3 text-xs text-white/80 opacity-0 shadow-xl ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {lines.map((line) => (
          <span key={line} className="block py-0.5 first:font-semibold">
            {line}
          </span>
        ))}
      </span>
    </div>
  );
}
