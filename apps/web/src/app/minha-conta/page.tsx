'use client';

import { Trophy } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, RaffleCover, Skeleton } from '@/components/site/ui';
import { api } from '@/lib/api';
import { RAFFLE_STATUS } from '@/lib/format';
import type { RaffleStatus } from '@/lib/types';

type Ticket = {
  raffle: { id: string; title: string; slug: string; status: RaffleStatus; totalNumbers: number; images: string[]; draw: { winningNumber: number } | null };
  numbers: string[];
  won: boolean;
};

export default function MyTicketsPage() {
  const [items, setItems] = useState<Ticket[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Ticket[]>('/me/tickets')
      .then(setItems)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!items) return <Skeleton className="h-48" />;
  if (!items.length) {
    return (
      <div className="card p-10 text-center">
        <p className="text-ink/70">Você ainda não tem números pagos.</p>
        <Link href="/rifas" className="btn-primary mt-5">
          Ver rifas
        </Link>
      </div>
    );
  }

  const sorted = [...items].sort((a, b) => Number(b.won) - Number(a.won));
  return (
    <div className="space-y-5">
      {sorted.map((t) => {
        const st = RAFFLE_STATUS[t.raffle.status];
        return (
          <article key={t.raffle.id} className={`card overflow-hidden ${t.won ? 'ring-2 ring-accent shadow-glow' : ''}`}>
            <div className="flex items-center gap-4 p-4">
              <RaffleCover images={t.raffle.images} title={t.raffle.title} className="h-16 w-16 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <Link href={`/rifas/${t.raffle.slug}`} className="block truncate font-display text-lg font-semibold hover:text-soft">
                  {t.raffle.title}
                </Link>
                <span className={`badge mt-1 ${st.tone}`}>{st.label}</span>
              </div>
              <Link href={`/sorteio/${t.raffle.id}`} className="btn-ghost shrink-0 !px-3 !py-1.5 text-xs">
                Sorteio
              </Link>
            </div>
            {t.won && (
              <div className="flex items-center gap-2 bg-gradient-to-r from-primary/40 to-accent/30 px-4 py-2.5 text-sm font-semibold">
                <Trophy className="h-4 w-4" /> Parabéns, você ganhou! Nossa equipe entrará em contato.
              </div>
            )}
            <div className="border-t border-white/5 p-4">
              <p className="label">
                {t.numbers.length} número{t.numbers.length === 1 ? '' : 's'}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {t.numbers.map((n) => {
                  const win = t.won && t.raffle.draw && Number(n) - 1 === t.raffle.draw.winningNumber;
                  return (
                    <li
                      key={n}
                      className={`rounded-lg px-2.5 py-1 text-sm font-medium tabular-nums ring-1 ${win ? 'bg-gradient-to-br from-primary to-accent text-white ring-soft' : 'bg-white/5 text-ink/85 ring-white/10'}`}
                    >
                      {n}
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
}
