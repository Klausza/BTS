import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { padNumber } from '@/lib/format';
import type { Raffle } from '@/lib/types';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-white/5 ${className}`} aria-hidden />;
}

const ALERT_TONES = {
  error: { cls: 'bg-rose-500/10 text-rose-200 ring-rose-400/30', Icon: AlertCircle },
  success: { cls: 'bg-emerald-500/10 text-emerald-200 ring-emerald-400/30', Icon: CheckCircle2 },
  info: { cls: 'bg-accent/10 text-soft ring-accent/30', Icon: Info },
  warn: { cls: 'bg-amber-400/10 text-amber-200 ring-amber-300/30', Icon: AlertCircle },
};

export function Alert({ tone = 'error', children }: { tone?: keyof typeof ALERT_TONES; children: React.ReactNode }) {
  const { cls, Icon } = ALERT_TONES[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm ring-1 ${cls}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ProgressBar({ sold, total, className = '' }: { sold: number; total: number; className?: string }) {
  const pct = total > 0 ? Math.min(100, (sold / total) * 100) : 0;
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bg-white/10 ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label="Números vendidos"
    >
      <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function RaffleCover({ images, title, className = '' }: { images: string[]; title: string; className?: string }) {
  if (images[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={images[0]} alt={title} loading="lazy" className={`object-cover ${className}`} />;
  }
  return (
    <div
      className={`relative grid place-items-center overflow-hidden bg-gradient-to-br from-primary/70 via-surface to-accent/40 ${className}`}
      role="img"
      aria-label={title}
    >
      <div className="absolute inset-0 opacity-60 [background:radial-gradient(1px_1px_at_20%_30%,#fff,transparent),radial-gradient(1.5px_1.5px_at_70%_20%,#fff,transparent),radial-gradient(1px_1px_at_50%_70%,#fff,transparent),radial-gradient(1px_1px_at_85%_80%,#fff,transparent),radial-gradient(1px_1px_at_10%_85%,#fff,transparent)]" />
      <div className="h-16 w-16 rounded-full bg-gradient-to-br from-soft/80 to-accent/60 opacity-70 blur-[2px]" />
    </div>
  );
}

export function winningLabel(r: Pick<Raffle, 'draw' | 'totalNumbers'>) {
  return r.draw ? padNumber(r.draw.winningNumber, r.totalNumbers) : null;
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-ink/70">{subtitle}</p>}
    </div>
  );
}
