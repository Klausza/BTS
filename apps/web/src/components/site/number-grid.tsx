'use client';

import { Check, ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { padNumber } from '@/lib/format';

const PAGE = 100;

type Props = {
  raffleId: string;
  total: number;
  selected: Set<number>;
  onToggle: (n: number) => void;
  refreshKey: number;
  disabled?: boolean;
};

export function NumberGrid({ raffleId, total, selected, onToggle, refreshKey, disabled }: Props) {
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const [page, setPage] = useState(0);
  const [taken, setTaken] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [jump, setJump] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const from = page * PAGE;
    const to = Math.min(total, from + PAGE) - 1;
    api<{ taken: [number, string][] }>(`/raffles/${raffleId}/numbers?from=${from}&to=${to}`)
      .then((r) => {
        if (!alive) return;
        setTaken(new Map(r.taken));
        setError('');
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [raffleId, total, page, refreshKey]);

  const items = useMemo(() => {
    const from = page * PAGE;
    return Array.from({ length: Math.min(PAGE, total - from) }, (_, i) => from + i);
  }, [page, total]);

  const goTo = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(jump) - 1;
    if (!Number.isInteger(n) || n < 0 || n >= total) return setError(`Digite um número entre 1 e ${total}.`);
    setError('');
    setPage(Math.floor(n / PAGE));
  };

  const width = String(total).length;
  const cols = width >= 6 ? 'grid-cols-4 sm:grid-cols-5' : width >= 4 ? 'grid-cols-5 sm:grid-cols-8' : 'grid-cols-5 sm:grid-cols-10';

  return (
    <div className="space-y-3">
      {pages > 1 && (
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button className="btn-ghost !px-2.5" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Página anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <RangePicker page={page} pages={pages} total={total} onPick={setPage} />
          <button className="btn-ghost !px-2.5" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Próxima página">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={goTo} className="ml-auto flex items-center gap-1">
          <label className="sr-only" htmlFor="grid-jump">
            Ir para o número
          </label>
          <input
            id="grid-jump"
            className="input !w-28 !py-2"
            inputMode="numeric"
            placeholder="Ir para nº"
            value={jump}
            onChange={(e) => setJump(e.target.value.replace(/\D/g, ''))}
          />
          <button className="btn-ghost !px-2.5" aria-label="Ir para o número">
            <Search className="h-4 w-4" />
          </button>
        </form>
      </div>
      )}

      {error && <p className="text-sm text-rose-300">{error}</p>}

      <div className={`grid gap-2 ${cols} ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
        {items.map((n) => {
          const state = taken.get(n);
          const isSel = selected.has(n);
          const blocked = !!state;
          const label = padNumber(n, total);
          const cls = isSel
            ? 'scale-105 bg-gradient-to-br from-primary to-accent text-white ring-2 ring-soft shadow-neon'
            : state === 'S'
              ? 'bg-white/[0.02] text-ink/25 line-through ring-1 ring-white/5'
              : state === 'R'
                ? 'bg-amber-400/10 text-amber-200/60 ring-1 ring-amber-300/25'
                : 'bg-gradient-to-b from-surface/90 to-bg/80 text-ink ring-1 ring-accent/35 hover:-translate-y-0.5 hover:ring-accent hover:shadow-neon';
          return (
            <button
              key={n}
              type="button"
              disabled={disabled || blocked}
              aria-pressed={isSel}
              aria-label={`Número ${label}${state === 'S' ? ', vendido' : state === 'R' ? ', reservado' : isSel ? ', selecionado' : ''}`}
              onClick={() => onToggle(n)}
              className={`rounded-xl py-2.5 text-center font-display text-base font-semibold tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-soft disabled:cursor-not-allowed ${cls}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-2 text-xs text-ink/70" aria-label="Legenda">
        <Legend cls="bg-accent" text="Disponível" />
        <Legend cls="bg-soft ring-2 ring-primary" text="Selecionado" />
        <Legend cls="bg-amber-300/60" text="Reservado" />
        <Legend cls="bg-white/20" text="Vendido" />
      </ul>
    </div>
  );
}

function Legend({ cls, text }: { cls: string; text: string }) {
  return (
    <li className="flex items-center gap-1.5 rounded-full bg-bg/50 px-3 py-1 ring-1 ring-white/10">
      <span className={`h-2.5 w-2.5 rounded-full ${cls}`} /> {text}
    </li>
  );
}

function RangePicker({ page, pages, total, onPick }: { page: number; pages: number; total: number; onPick: (p: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const label = (p: number) => `${padNumber(p * PAGE, total)} – ${padNumber(Math.min(total, (p + 1) * PAGE) - 1, total)}`;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    box.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Faixa de números: ${label(page)}`}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 rounded-xl bg-bg/60 px-3.5 py-2 font-display text-sm font-semibold tabular-nums ring-1 transition hover:ring-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-soft ${open ? 'ring-accent shadow-neon' : 'ring-accent/40'}`}
      >
        {label(page)}
        <ChevronDown className={`h-4 w-4 text-accent transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-surface p-2 shadow-glow ring-1 ring-accent/40">
          <p className="px-2 pb-2 pt-1 text-xs uppercase tracking-wider text-soft/70">Escolha a faixa</p>
          <div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {Array.from({ length: pages }, (_, p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === page}
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                }}
                className={`flex items-center justify-between gap-1 rounded-lg px-3 py-2 text-sm font-medium tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-soft ${p === page ? 'bg-gradient-to-r from-primary to-accent text-white' : 'bg-bg/50 text-ink/85 ring-1 ring-accent/20 hover:bg-accent/20 hover:text-ink'}`}
              >
                {label(p)}
                {p === page && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
