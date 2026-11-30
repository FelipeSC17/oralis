import { Sparkles } from 'lucide-react';

/** Marcador de tela que será construída em uma etapa futura. */
export function ComingSoon({ stage, description }: { stage: number; description: string }) {
  return (
    <div className="glass-card relative flex flex-col items-center gap-3 overflow-hidden p-10 text-center">
      <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-gradient-to-br from-lav-100 to-blush-100" aria-hidden />
      <div className="relative grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-lav-200 to-lav-300 text-lav-700 ring-4 ring-lav-50">
        <Sparkles className="size-6" aria-hidden />
      </div>
      <p className="relative text-xl font-bold text-ink">Chega na Etapa {stage}</p>
      <p className="relative max-w-md text-sm text-ink-2">{description}</p>
    </div>
  );
}
