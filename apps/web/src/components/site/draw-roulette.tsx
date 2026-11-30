'use client';

import { PartyPopper, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { padNumber } from '@/lib/format';

const SPIN_MS = 9000;
const STRIP = 90;
const WIN_AT = STRIP - 6;

/**
 * Só a encenação do sorteio: o vencedor já foi calculado e gravado no servidor antes de a roleta girar,
 * então a animação sempre para no número oficial.
 */
export function DrawRoulette({ numbers, winningNumber, total, onClose }: { numbers: number[]; winningNumber: number; total: number; onClose: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [done, setDone] = useState(false);

  const strip = useMemo(() => {
    const pool = numbers.length ? numbers : [winningNumber];
    const out: number[] = [];
    for (let i = 0; i < STRIP; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);
    out[WIN_AT] = winningNumber;
    return out;
  }, [numbers, winningNumber]);

  useEffect(() => {
    const track = trackRef.current;
    const view = viewRef.current;
    if (!track || !view) return;
    const item = track.children[0] as HTMLElement | undefined;
    if (!item) return;
    const step = item.offsetWidth + parseFloat(getComputedStyle(track).columnGap || '0');
    const target = -(WIN_AT * step) + view.offsetWidth / 2 - item.offsetWidth / 2;
    const start = requestAnimationFrame(() => {
      setSpinning(true);
      setOffset(target);
    });
    const end = setTimeout(() => setDone(true), SPIN_MS + 150);
    return () => {
      cancelAnimationFrame(start);
      clearTimeout(end);
    };
  }, [strip]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && done && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, onClose]);

  const label = padNumber(winningNumber, total);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Sorteio" className="fixed inset-0 z-[100] grid place-items-center bg-[#0b0614] p-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(var(--c-primary)/0.35),transparent_60%)]" />

      <div className="relative w-full max-w-4xl text-center">
        <p className="flex items-center justify-center gap-2 font-display text-sm uppercase tracking-[0.3em] text-soft/80">
          <Sparkles className="h-4 w-4 text-accent" aria-hidden /> {done ? 'Temos um ganhador' : 'Sorteando'}
        </p>
        <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{done ? 'Número sorteado' : 'Boa sorte a todos!'}</h2>

        <div ref={viewRef} className="relative mt-8 overflow-hidden rounded-2xl bg-bg/70 py-6 ring-1 ring-accent/40 shadow-glow">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[#0b0614] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#0b0614] to-transparent" />
          <div className="pointer-events-none absolute inset-y-2 left-1/2 z-20 w-[6.5rem] -translate-x-1/2 rounded-xl ring-2 ring-soft shadow-[0_0_30px_rgb(var(--c-accent)/0.8)]" />
          <div
            ref={trackRef}
            className="flex gap-3 will-change-transform"
            style={{
              transform: `translateX(${offset}px)`,
              transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.08, 0.82, 0.12, 1)` : 'none',
            }}
          >
            {strip.map((n, i) => (
              <span
                key={i}
                className={`grid h-20 w-24 shrink-0 place-items-center rounded-xl font-display text-3xl font-bold tabular-nums ring-1 transition-colors duration-500 ${
                  done && i === WIN_AT ? 'bg-gradient-to-br from-primary to-accent text-white ring-soft' : 'bg-primary/15 text-soft ring-accent/25'
                }`}
              >
                {padNumber(n, total)}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-8 min-h-[9rem]" aria-live="polite">
          {done && (
            <>
              <p className="neon-text font-display text-7xl font-bold text-soft">{label}</p>
              <p className="mt-2 flex items-center justify-center gap-2 text-ink/70">
                <PartyPopper className="h-5 w-5 text-accent" aria-hidden /> Parabéns ao dono do número {label}!
              </p>
              <button type="button" className="btn-primary mt-6" onClick={onClose}>
                <X className="h-4 w-4" aria-hidden /> Fechar
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
