'use client';

import { BadgePercent, CalendarDays, Clock, Gem, Gift, Heart, Loader2, Minus, MousePointerClick, Plus, QrCode, Shuffle, Ticket, Tickets, Trash2, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { dateTime, money, padNumber } from '@/lib/format';
import type { Raffle } from '@/lib/types';
import { useSession } from '../providers';
import { maskPhone } from './forms';
import { NumberGrid } from './number-grid';
import { Alert, ProgressBar } from './ui';

type Quote = { qty: number; grossCents: number; discountCents: number; totalCents: number; percentOff: number };
type Mode = 'quick' | 'manual';

export function RaffleStage({ raffle }: { raffle: Raffle }) {
  const router = useRouter();
  const { me, refresh } = useSession();
  const { minPerOrder: min, maxPerOrder: max } = raffle;
  const available = raffle.totalNumbers - raffle.soldCount - (raffle.reservedCount ?? 0);
  const cap = Math.max(0, Math.min(max, available));
  const opensAt = raffle.salesStartAt ? new Date(raffle.salesStartAt).getTime() : null;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!opensAt) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [opensAt]);
  const notYet = raffle.status === 'ACTIVE' && opensAt !== null && (now === null || opensAt > now);
  const active = raffle.status === 'ACTIVE' && !notYet;

  const [mode, setMode] = useState<Mode>('manual');
  const [quantity, setQuantity] = useState(Math.min(min, cap) || min);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [img, setImg] = useState(0);
  const [buyer, setBuyer] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);

  useEffect(() => {
    if (me && !buyer) setBuyer(me.name);
  }, [me, buyer]);

  const qty = mode === 'quick' ? quantity : selected.size;
  const tiers = useMemo(() => [...raffle.discountTiers].sort((a, b) => a.minQty - b.minQty), [raffle.discountTiers]);
  const nextTier = tiers.find((t) => t.minQty > qty);
  const validQty = qty >= min && qty <= cap;

  useEffect(() => {
    if (!active || qty < 1) {
      setQuote(null);
      return;
    }
    let alive = true;
    const t = setTimeout(() => {
      api<Quote>(`/raffles/${raffle.id}/quote?qty=${qty}`)
        .then((q) => {
          if (!alive) return;
          setQuote(q);
          setQuoteError('');
        })
        .catch((e) => {
          if (!alive) return;
          setQuote(null);
          setQuoteError(e.message);
        });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [qty, raffle.id, active]);

  const toggle = useCallback(
    (n: number) => {
      setNotice('');
      setMode('manual');
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(n)) next.delete(n);
        else if (next.size < max) next.add(n);
        return next;
      });
    },
    [max],
  );

  const setQty = (v: number) => setQuantity(Math.max(1, Math.min(cap || 1, Math.floor(v) || 1)));
  const quick = (n: number) => {
    setSelected(new Set());
    setQty(mode === 'quick' ? quantity + n : n);
    setMode('quick');
  };
  const clear = () => {
    setSelected(new Set());
    setMode('manual');
  };

  const buyerOk = buyer.trim().length >= 2 && terms;

  async function submit() {
    if (!buyerOk) return setError('Informe seu nome e aceite os termos para continuar.');
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const pick = mode === 'quick' ? { quantity } : { numbers: [...selected].sort((a, b) => a - b) };
      const body = { raffleId: raffle.id, ...pick, name: buyer.trim(), phone: phone.replace(/\D/g, ''), acceptTerms: true };
      const order = await api<{ id: string }>('/checkout', { method: 'POST', body });
      await refresh();
      router.push(`/pedido/${order.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && Array.isArray(e.data?.unavailable)) {
        const gone: number[] = e.data.unavailable;
        const one = gone.length === 1;
        setSelected((prev) => new Set([...prev].filter((n) => !gone.includes(n))));
        setRefreshKey((k) => k + 1);
        setNotice(
          `${one ? 'O número' : 'Os números'} ${gone.map((n) => padNumber(n, raffle.totalNumbers)).join(', ')} ${one ? 'acabou de ser reservado' : 'acabaram de ser reservados'} por outra pessoa e ${one ? 'foi removido' : 'foram removidos'} da sua seleção. Escolha outro e tente novamente.`,
        );
      } else {
        setError(e instanceof Error ? e.message : 'Não foi possível criar o pedido.');
      }
      setSubmitting(false);
    }
  }

  const chips = [...selected].sort((a, b) => a - b);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section id="sobre" className="panel min-w-0 scroll-mt-24 p-5 sm:p-6">
        <header className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent shadow-glow">
            <Gift className="h-6 w-6 text-white" aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-2xl font-semibold">Sobre a Rifa</h2>
            <p className="mt-1">
              {raffle.subtitle || raffle.title} <Heart className="inline h-4 w-4 fill-accent text-accent" aria-hidden />
            </p>
            <p className="text-sm text-ink/70">Escolha seus números, faça o pagamento e boa sorte!</p>
          </div>
        </header>

        <div className="mt-6 grid gap-4 md:grid-cols-[1.1fr_1fr]">
          <figure className="tile relative flex min-h-60 flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,rgb(var(--c-primary)/0.35),transparent_65%)] p-4 pt-10">
            <span className="absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-b-lg bg-gradient-to-r from-primary to-accent px-5 py-1 font-display font-semibold text-white">
              Prêmio
            </span>
            {raffle.images.length ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={raffle.images[img]} alt={`${raffle.prize} - imagem ${img + 1}`} className="max-h-56 w-full rounded-lg object-contain" />
            ) : (
              <span className="relative grid h-40 w-40 place-items-center" aria-hidden>
                <span className="absolute inset-0 rounded-full border border-dashed border-accent/40" />
                <span className="absolute inset-4 rounded-full bg-accent/10 ring-1 ring-accent/30" />
                <Gift className="relative h-20 w-20 text-soft drop-shadow-[0_0_24px_rgb(var(--c-accent)/0.9)]" />
              </span>
            )}
            <figcaption className="mt-3 rounded-full bg-bg/60 px-4 py-1.5 text-center text-sm font-semibold ring-1 ring-accent/25">{raffle.prize}</figcaption>
            {raffle.images.length > 1 && (
              <div className="mt-2 flex gap-1.5" role="tablist" aria-label="Imagens do prêmio">
                {raffle.images.map((_, i) => (
                  <button
                    key={i}
                    role="tab"
                    aria-selected={i === img}
                    aria-label={`Imagem ${i + 1}`}
                    onClick={() => setImg(i)}
                    className={`h-2.5 w-2.5 rounded-full transition ${i === img ? 'bg-accent' : 'bg-white/25 hover:bg-white/50'}`}
                  />
                ))}
              </div>
            )}
          </figure>

          <dl className="tile flex flex-col justify-center divide-y divide-accent/10 px-5">
            <Stat Icon={Ticket} label="Valor do Número" value={money(raffle.priceCents)} />
            <Stat Icon={Tickets} label="Total de Números" value={raffle.totalNumbers.toLocaleString('pt-BR')} />
            <Stat Icon={CalendarDays} label="Sorteio" value={raffle.drawAt ? dateTime(raffle.drawAt) : 'Em breve!'} />
            <div className="py-3">
              <div className="mb-1.5 flex justify-between text-xs text-ink/65">
                <span>{raffle.soldCount.toLocaleString('pt-BR')} vendidos</span>
                <span>{Math.round((raffle.soldCount / raffle.totalNumbers) * 100)}%</span>
              </div>
              <ProgressBar sold={raffle.soldCount} total={raffle.totalNumbers} />
            </div>
          </dl>
        </div>

        <div className="mt-6">
          <h3 className="mb-3 flex items-center gap-3 font-display text-xl font-semibold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/30 ring-1 ring-accent/40">
              <Ticket className="h-5 w-5 -rotate-45 text-soft" aria-hidden />
            </span>
            Escolha seus números
          </h3>
          {active ? (
            <NumberGrid raffleId={raffle.id} total={raffle.totalNumbers} selected={selected} onToggle={toggle} refreshKey={refreshKey} />
          ) : notYet ? (
            <p className="tile p-5 text-center text-ink/70">As vendas abrem em {dateTime(raffle.salesStartAt)}. Volte nesse horário para escolher seus números!</p>
          ) : (
            <p className="tile p-5 text-center text-ink/70">
              {raffle.status === 'CLOSED' ? 'As vendas desta rifa estão encerradas. Aguarde o sorteio.' : raffle.status === 'DRAWN' ? 'Esta rifa já foi sorteada.' : 'Esta rifa não está disponível para compra.'}
            </p>
          )}
        </div>
      </section>

      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <div className="panel space-y-5 p-4">
          <h2 className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-primary to-accent/80 px-5 py-4 font-display text-xl font-semibold text-white shadow-glow">
            <Gem className="h-7 w-7 shrink-0" aria-hidden /> {raffle.status === 'DRAWN' ? 'Resultado' : 'Finalize sua compra'}
          </h2>

          {raffle.status === 'DRAWN' ? (
            <div className="px-1 pb-2 text-center">
              <Trophy className="mx-auto h-10 w-10 text-soft" />
              <p className="mt-3 text-sm uppercase tracking-wider text-soft/80">Número sorteado</p>
              <p className="neon-text font-display text-5xl font-bold text-soft">{raffle.draw ? padNumber(raffle.draw.winningNumber, raffle.totalNumbers) : '—'}</p>
              <Link href={`/sorteio/${raffle.id}`} className="btn-ghost mt-5 w-full">
                Conferir sorteio
              </Link>
            </div>
          ) : notYet ? (
            <div className="px-1 pb-2 text-center">
              <Clock className="mx-auto h-10 w-10 text-soft" aria-hidden />
              <p className="mt-3 text-sm uppercase tracking-wider text-soft/80">As vendas abrem em</p>
              <Countdown until={opensAt!} now={now} />
              <p className="mt-2 text-sm text-ink/65">{dateTime(raffle.salesStartAt)}</p>
              {tiers.length > 0 && <TierTable priceCents={raffle.priceCents} tiers={tiers} />}
            </div>
          ) : !active ? (
            <p className="px-1 pb-2 text-center text-ink/70">
              {raffle.status === 'CLOSED' ? 'Vendas encerradas. O sorteio acontece em breve.' : 'Esta rifa não está disponível para compra.'}
            </p>
          ) : (
            <>
              <div className="px-1">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-soft/80">Números selecionados</p>
                <div className={`flex min-h-[4rem] items-center gap-2 rounded-xl px-4 py-2 transition ${chips.length || mode === 'quick' ? 'bg-primary/20 ring-1 ring-accent/50 shadow-neon' : 'border border-dashed border-accent/35 bg-bg/40'}`}>
                  <div className="min-w-0 flex-1" aria-live="polite">
                    {mode === 'quick' ? (
                      <p className="font-display text-lg font-semibold">{quantity} número{quantity === 1 ? '' : 's'} aleatório{quantity === 1 ? '' : 's'}</p>
                    ) : chips.length === 0 ? (
                      <p className="flex items-center gap-2 text-sm text-ink/55">
                        <MousePointerClick className="h-4 w-4 shrink-0 text-accent" /> Toque nos números para escolher
                      </p>
                    ) : chips.length === 1 ? (
                      <p className="text-gradient font-display text-4xl font-bold tracking-wide">{padNumber(chips[0], raffle.totalNumbers)}</p>
                    ) : (
                      <ul className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto py-1" aria-label="Números selecionados">
                        {chips.map((n) => (
                          <li key={n}>
                            <button
                              onClick={() => toggle(n)}
                              aria-label={`Remover número ${padNumber(n, raffle.totalNumbers)}`}
                              className="rounded-lg bg-accent/20 px-2 py-0.5 text-sm font-semibold tabular-nums ring-1 ring-accent/40 hover:bg-rose-500/20"
                            >
                              {padNumber(n, raffle.totalNumbers)}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {(chips.length > 0 || mode === 'quick') && (
                    <button onClick={clear} className="rounded-lg p-1.5 text-accent hover:bg-white/10" aria-label="Limpar seleção">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </div>

                {mode === 'quick' && (
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" className="btn-ghost !px-3" aria-label="Diminuir" disabled={quantity <= 1} onClick={() => setQty(quantity - 1)}>
                      <Minus className="h-4 w-4" />
                    </button>
                    <label className="sr-only" htmlFor="qty">
                      Quantidade de números
                    </label>
                    <input id="qty" className="input text-center font-display text-lg" inputMode="numeric" value={quantity} onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, '')))} />
                    <button type="button" className="btn-ghost !px-3" aria-label="Aumentar" disabled={quantity >= cap} onClick={() => setQty(quantity + 1)}>
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {raffle.quickBuyOptions.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs text-ink/65">
                      <Shuffle className="h-3.5 w-3.5 text-accent" /> Ou deixe a sorte escolher
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {raffle.quickBuyOptions.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="rounded-full bg-accent/10 py-1.5 text-sm font-semibold text-soft ring-1 ring-accent/35 transition hover:bg-gradient-to-r hover:from-primary hover:to-accent hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-soft disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={cap === 0}
                          onClick={() => quick(n)}
                        >
                          +{n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-bg/50 p-4 ring-1 ring-accent/20" aria-live="polite">
                <div className="flex items-center justify-between text-xs text-ink/60">
                  <span>
                    {qty} × {money(raffle.priceCents)}
                  </span>
                  <span className="uppercase tracking-wider text-soft/80">Valor total</span>
                </div>
                <p className="text-gradient mt-1 text-right font-display text-4xl font-bold">{quote ? money(quote.totalCents) : money(0)}</p>
                {quote && quote.discountCents > 0 && (
                  <p className="mt-1 text-center text-sm text-emerald-300">
                    <s className="text-ink/40">{money(quote.grossCents)}</s> · {quote.percentOff}% de desconto
                  </p>
                )}
                {nextTier && qty > 0 && <p className="mt-1 text-center text-xs text-accent">Faltam {nextTier.minQty - qty} números para {nextTier.percentOff}% de desconto!</p>}
                {tiers.length > 0 && qty === 0 && (
                  <p className="mt-1 text-center text-xs text-ink/55">Descontos a partir de {tiers[0].minQty} números ({tiers.map((t) => `${t.minQty}+: ${t.percentOff}%`).join(' · ')})</p>
                )}
              </div>

              {tiers.length > 0 && <TierTable priceCents={raffle.priceCents} tiers={tiers} qty={qty} />}

              <div className="space-y-2.5 px-1">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-soft/80">Seu nome</span>
                  <input className="input" value={buyer} onChange={(e) => setBuyer(e.target.value)} maxLength={80} placeholder="Como quer aparecer no sorteio" autoComplete="name" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-soft/80">WhatsApp (opcional)</span>
                  <input className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" placeholder="Para avisarmos se você ganhar" autoComplete="tel" />
                </label>
                <label className="flex items-start gap-2 text-xs text-ink/70">
                  <input type="checkbox" className="mt-0.5 accent-[rgb(var(--c-accent))]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                  <span>
                    Li e aceito os{' '}
                    <Link href="/termos" target="_blank" className="underline hover:text-soft">
                      termos
                    </Link>{' '}
                    e declaro ter 18 anos ou mais.
                  </span>
                </label>
              </div>

              {quoteError && <Alert tone="warn">{quoteError}</Alert>}
              {qty > 0 && qty < min && <Alert tone="warn">A compra mínima é de {min} número{min === 1 ? '' : 's'}.</Alert>}
              {notice && <Alert tone="warn">{notice}</Alert>}
              {error && <Alert>{error}</Alert>}

              <button
                className="flex w-full items-center justify-center gap-4 rounded-xl bg-gradient-to-r from-primary to-accent px-5 py-3.5 text-white shadow-glow ring-1 ring-soft/40 transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-soft disabled:cursor-not-allowed disabled:from-primary/35 disabled:to-accent/25 disabled:text-white/55 disabled:shadow-none disabled:ring-accent/20"
                disabled={submitting || !validQty || cap === 0 || !buyerOk}
                onClick={submit}
              >
                {submitting ? <Loader2 className="h-8 w-8 animate-spin" /> : <QrCode className="h-8 w-8" />}
                <span className="text-left">
                  <span className="block font-display text-xl font-semibold">Pagar com Pix</span>
                  <span className="block text-xs text-white/80">Pagamento seguro e rápido</span>
                </span>
              </button>
              {qty === 0 && <p className="-mt-2 text-center text-xs text-accent">Escolha pelo menos 1 número para continuar</p>}
              <p className="text-center text-xs text-ink/55">Seus números ficam reservados por {raffle.reservationMinutes} minutos depois de gerar o PIX.</p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Countdown({ until, now }: { until: number; now: number | null }) {
  const left = now === null ? null : Math.max(0, Math.floor((until - now) / 1000));
  const parts = left === null ? ['--', '--', '--', '--'] : [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map((v) => String(v).padStart(2, '0'));
  return (
    <div className="mt-2 grid grid-cols-4 gap-1.5" aria-live="off">
      {['dias', 'horas', 'min', 'seg'].map((u, i) => (
        <div key={u} className="rounded-xl bg-bg/60 py-2 ring-1 ring-accent/30">
          <p className="text-gradient font-display text-2xl font-bold tabular-nums">{parts[i]}</p>
          <p className="text-[0.65rem] uppercase tracking-wider text-ink/55">{u}</p>
        </div>
      ))}
    </div>
  );
}

/** Só mostra a conta; o valor cobrado é sempre recalculado pelo servidor na cotação e no pedido. */
function TierTable({ priceCents, tiers, qty = 0 }: { priceCents: number; tiers: { minQty: number; percentOff: number }[]; qty?: number }) {
  const current = [...tiers].reverse().find((t) => qty >= t.minQty);
  const rows = [{ minQty: 1, percentOff: 0 }, ...tiers];
  return (
    <div className="mt-4 rounded-xl bg-bg/50 p-3 text-left ring-1 ring-accent/20">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-soft/80">
        <BadgePercent className="h-4 w-4 text-accent" aria-hidden /> Quanto mais números, mais desconto
      </p>
      <ul className="space-y-1 text-sm">
        {rows.map((t) => {
          const on = t.percentOff === 0 ? !current && qty > 0 : current?.minQty === t.minQty;
          const each = Math.round((priceCents * (100 - t.percentOff)) / 100);
          return (
            <li key={t.minQty} className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${on ? 'bg-primary/25 ring-1 ring-accent/50' : ''}`}>
              <span className="text-ink/75">
                {t.minQty === 1 ? '1 a ' + (rows[1] ? rows[1].minQty - 1 : '') + ' números' : `${t.minQty}+ números`}
                {t.percentOff > 0 && <span className="ml-1.5 rounded-md bg-emerald-400/15 px-1.5 text-xs font-semibold text-emerald-300">-{t.percentOff}%</span>}
              </span>
              <span className="font-semibold tabular-nums">{money(each)} cada</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Stat({ Icon, label, value }: { Icon: typeof Ticket; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/25 ring-1 ring-accent/40">
        <Icon className="h-6 w-6 text-soft" aria-hidden />
      </span>
      <div>
        <dt className="text-xs uppercase tracking-wider text-ink/60">{label}</dt>
        <dd className="text-gradient font-display text-2xl font-bold">{value}</dd>
      </div>
    </div>
  );
}
