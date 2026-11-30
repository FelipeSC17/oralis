'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { button, chip } from '@/lib/ui';

/** Flor decorativa (pétalas giradas em lilás com toque de pêssego), como o enfeite da referência. */
function Flower() {
  return (
    <svg viewBox="0 0 200 200" className="size-full" aria-hidden>
      <defs>
        <linearGradient id="petal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#cbbdf1" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#a891e6" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#faebe1" />
          <stop offset="100%" stopColor="#efc9b2" />
        </radialGradient>
      </defs>
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse
          key={i}
          cx="100"
          cy="56"
          rx="22"
          ry="50"
          fill="url(#petal)"
          transform={`rotate(${i * 30} 100 100)`}
          opacity="0.7"
        />
      ))}
      <circle cx="100" cy="100" r="18" fill="url(#core)" />
    </svg>
  );
}

export function WelcomeBanner() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="card-dark relative overflow-hidden p-6 sm:p-8"
      aria-labelledby="banner-title"
    >
      {/* Brilhos suaves de fundo */}
      <div className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-lav-500/40 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 right-24 size-64 rounded-full bg-blush-300/25 blur-3xl" aria-hidden />

      <motion.div
        className="pointer-events-none absolute -right-8 -top-14 hidden size-72 sm:block"
        animate={{ rotate: 360 }}
        transition={{ duration: 120, repeat: Infinity, ease: 'linear' }}
      >
        <Flower />
      </motion.div>

      <div className="relative max-w-xl">
        <span className={`${chip} bg-white/10 text-lav-200 ring-1 ring-white/15`}>
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
          Bia online agora
        </span>
        <h2 id="banner-title" className="mt-3 text-2xl font-bold leading-tight tracking-tight text-white sm:text-[2rem]">
          Atendimento que encanta,
          <br className="hidden sm:block" /> agenda sempre cheia
        </h2>
        <p className="mt-2 max-w-md text-sm text-white/70 sm:text-[0.95rem]">
          A Bia conversa com os pacientes, tira dúvidas e marca consultas sozinha. Acompanhe tudo por aqui.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/atendimento" className={`${button.lavender} ring-0`}>
            <MessageCircle className="size-4" aria-hidden />
            Ver conversas
          </Link>
          <Link href="/agenda" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-white">
            Ver agenda
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
