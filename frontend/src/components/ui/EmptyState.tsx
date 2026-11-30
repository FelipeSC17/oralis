import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Tela ou lista vazia: diz o que vai aparecer ali e, se fizer sentido, o próximo passo. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 rounded-2xl border border-dashed border-lav-200 bg-surface/60 px-5 py-7 text-center', className)}>
      <span className="grid size-11 place-items-center rounded-2xl bg-lav-100 text-lav-600">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="max-w-xs text-xs text-ink-3">{text}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
