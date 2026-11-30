'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { OralisLogo } from '@/components/brand/OralisLogo';
import { apiGet } from '@/lib/api';
import { LegalFooter } from './LegalFooter';

const clinicSchema = z.object({ name: z.string(), address: z.string(), phone: z.string(), whatsapp: z.string() });
export type PublicClinic = z.infer<typeof clinicSchema>;

/** Nome e contatos da clínica (dados públicos), para os documentos citarem quem é a responsável. */
export function usePublicClinic(): PublicClinic {
  const [clinic, setClinic] = useState<PublicClinic>({ name: 'a clínica', address: '', phone: '', whatsapp: '' });
  useEffect(() => {
    apiGet('/api/publico/clinica', clinicSchema)
      .then(setClinic)
      .catch(() => undefined);
  }, []);
  return clinic;
}

export const UPDATED_AT = '04 de novembro de 2026';

/** Moldura das páginas públicas (privacidade e termos): legível, sem login. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Oralis — início">
            <OralisLogo />
          </Link>
        </header>
        <main id="conteudo" className="glass-card p-6 sm:p-10">
          <h1 className="text-3xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-ink-3">Última atualização: {UPDATED_AT}</p>
          <div className="legal-text mt-8 space-y-4 text-[15px] leading-relaxed text-ink-2">{children}</div>
        </main>
        <LegalFooter className="mt-6 px-2" />
      </div>
    </div>
  );
}

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-6 pt-4 text-xl font-bold text-ink">
      {children}
    </h2>
  );
}
