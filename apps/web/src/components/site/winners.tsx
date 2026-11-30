import { Trophy } from 'lucide-react';
import Link from 'next/link';
import { dateOnly } from '@/lib/format';

export type Winner = {
  raffle: { id: string; slug: string; title: string; prize: string; images: string[]; totalNumbers: number };
  winningNumber: string;
  winnerName: string;
  winnerCpf: string | null;
  performedAt: string;
};

export function WinnerCard({ w }: { w: Winner }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent shadow-glow">
        <Trophy className="h-6 w-6 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{w.winnerName}</p>
        <p className="truncate text-sm text-ink/60">
          {w.raffle.prize} · <span className="text-soft">Nº {w.winningNumber}</span>
        </p>
        <p className="text-xs text-ink/45">
          {w.winnerCpf ? `CPF ${w.winnerCpf} · ` : ''}
          {dateOnly(w.performedAt)}
        </p>
      </div>
      <Link href={`/sorteio/${w.raffle.id}`} className="btn-ghost shrink-0 !px-3 !py-1.5 text-xs">
        Auditar
      </Link>
    </div>
  );
}
