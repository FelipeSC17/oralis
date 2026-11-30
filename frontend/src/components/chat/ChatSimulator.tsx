'use client';

import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { ChatStart } from './ChatStart';
import { ChatWindow } from './ChatWindow';

const STORAGE_KEY = 'chat-simulador-conversa';

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function save(id: string | null) {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* armazenamento indisponível: só não lembra a conversa ao recarregar */
  }
}

/** Alterna entre "quem é o paciente" e a janela de conversa; lembra a conversa aberta. */
export function ChatSimulator() {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setConversationId(readSaved());
    setReady(true);
  }, []);

  function open(id: string | null) {
    save(id);
    setConversationId(id);
  }

  if (!ready) return <Skeleton className="mx-auto h-[460px] max-w-3xl rounded-2xl" />;

  return conversationId ? (
    <ChatWindow key={conversationId} conversationId={conversationId} onNewConversation={() => open(null)} />
  ) : (
    <ChatStart onStarted={(conversation) => open(conversation.id)} />
  );
}
