import { CalendarDays, FlaskConical, LayoutGrid, LifeBuoy, MessageCircle, Send, Settings, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Só aparece para o perfil administrador. */
  adminOnly?: boolean;
}

/** Itens agrupados por assunto, para achar as telas mais rápido. */
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Principal',
    items: [
      { href: '/', label: 'Visão geral', icon: LayoutGrid },
      { href: '/agenda', label: 'Agenda', icon: CalendarDays },
    ],
  },
  {
    title: 'Atendimento',
    items: [
      { href: '/atendimento', label: 'Conversas WhatsApp', icon: MessageCircle },
      { href: '/mensagens', label: 'Mensagens enviadas', icon: Send },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { href: '/admin', label: 'Administração', icon: Settings, adminOnly: true },
      { href: '/chat', label: 'Testar a Bia', icon: FlaskConical, adminOnly: true },
      { href: '/suporte', label: 'Suporte', icon: LifeBuoy },
    ],
  },
];
