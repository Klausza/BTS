import { Trophy } from 'lucide-react';
import Link from 'next/link';
import { money, RAFFLE_STATUS } from '@/lib/format';
import type { Raffle } from '@/lib/types';
import { ProgressBar, RaffleCover, winningLabel } from './ui';

export function RaffleCard({ raffle }: { raffle: Raffle }) {
  const st = RAFFLE_STATUS[raffle.status];
  const win = winningLabel(raffle);
  const pct = raffle.totalNumbers ? Math.round((raffle.soldCount / raffle.totalNumbers) * 100) : 0;
  return (
    <Link
      href={`/rifas/${raffle.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <RaffleCover images={raffle.images} title={raffle.title} className="h-full w-full transition duration-500 group-hover:scale-105" />
        <span className={`badge absolute left-3 top-3 backdrop-blur ${st.tone}`}>{st.label}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-display text-lg font-semibold leading-snug">{raffle.title}</h3>
          <p className="mt-0.5 line-clamp-1 text-sm text-ink/60">{raffle.prize}</p>
        </div>
        <div className="mt-auto space-y-2">
          <ProgressBar sold={raffle.soldCount} total={raffle.totalNumbers} />
          <div className="flex items-center justify-between text-xs text-ink/60">
            <span>
              {raffle.soldCount.toLocaleString('pt-BR')} / {raffle.totalNumbers.toLocaleString('pt-BR')} ({pct}%)
            </span>
            {win ? (
              <span className="inline-flex items-center gap-1 text-soft">
                <Trophy className="h-3.5 w-3.5" /> Nº {win}
              </span>
            ) : null}
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-xs uppercase tracking-wider text-soft/70">Cada número</span>
            <span className="font-display text-xl font-bold text-soft">{money(raffle.priceCents)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function RaffleGridSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="card h-72 animate-pulse" />
      ))}
    </div>
  );
}
