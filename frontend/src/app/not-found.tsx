import Link from 'next/link';
import { button } from '@/lib/ui';

export default function NotFound() {
  return (
    <div className="glass-card flex flex-col items-center gap-4 p-10 text-center">
      <p className="text-6xl font-bold tracking-tight text-ink">404</p>
      <p className="text-ink-2">Página não encontrada.</p>
      <Link href="/" className={button.dark}>
        Voltar ao painel
      </Link>
    </div>
  );
}
