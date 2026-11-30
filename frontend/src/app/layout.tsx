import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { AuthGate } from '@/components/auth/AuthGate';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: 'Oralis — Gestão Odontológica Inteligente',
  description: 'Agenda, atendimento e a assistente Bia em um só lugar para clínicas odontológicas',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="font-sans">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-night focus:px-4 focus:py-2 focus:text-white"
        >
          Pular para o conteúdo
        </a>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
