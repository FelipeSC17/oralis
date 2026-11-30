import { cn } from '@/lib/cn';

/** Bloco cinza pulsante exibido enquanto um conteúdo carrega. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-field', className)} aria-hidden />;
}

export function StatCardSkeleton() {
  return (
    <div className="glass-card p-6" role="status" aria-label="Carregando indicador">
      <div className="flex items-start justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="size-9 rounded-full" />
      </div>
      <Skeleton className="mt-4 h-9 w-20" />
      <Skeleton className="mt-4 h-5 w-32" />
    </div>
  );
}
