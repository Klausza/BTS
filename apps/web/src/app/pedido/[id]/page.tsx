'use client';

import { CheckCircle2, Clock, Copy, Loader2, MessageCircle, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Skeleton } from '@/components/site/ui';
import { useSession, useSite } from '@/components/providers';
import { api, ApiError } from '@/lib/api';
import { dateTime, money, ORDER_STATUS } from '@/lib/format';
import type { OrderView } from '@/lib/types';

function useCountdown(iso: string | undefined) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [iso]);
  return left;
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function OrderPage() {
  const site = useSite();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me, loading: sessionLoading } = useSession();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const left = useCountdown(order?.status === 'PENDING' ? order.expiresAt : undefined);

  const load = useCallback(async () => {
    try {
      setOrder(await api<OrderView>(`/orders/${id}`));
      setError('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return router.replace(`/entrar?voltar=${encodeURIComponent(`/pedido/${id}`)}`);
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o pedido.');
    }
  }, [id, router]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!me) return router.replace(`/entrar?voltar=${encodeURIComponent(`/pedido/${id}`)}`);
    void load();
  }, [sessionLoading, me, id, load, router]);

  const pending = order?.status === 'PENDING';
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [pending, load]);

  useEffect(() => {
    if (pending && left === 0) void load();
  }, [pending, left, load]);

  async function act(path: string) {
    setBusy(true);
    setError('');
    try {
      setOrder(await api<OrderView>(path, { method: 'POST' }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na operação.');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!order?.pixCode) return;
    try {
      await navigator.clipboard.writeText(order.pixCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Não foi possível copiar. Selecione o código e copie manualmente.');
    }
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12">
        {error ? <Alert>{error}</Alert> : (
          <>
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-64" />
            <Skeleton className="h-40" />
          </>
        )}
      </div>
    );
  }

  const st = ORDER_STATUS[order.status];
  const whatsapp = (site.contact.whatsapp ?? '').replace(/\D/g, '');
  const gross = order.unitPriceCents * order.quantity;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-soft/70">Pedido</p>
          <h1 className="font-display text-3xl font-bold">{order.code}</h1>
        </div>
        <span className={`badge px-3 py-1 text-sm ${st.tone}`}>{st.label}</span>
      </header>

      {error && <Alert>{error}</Alert>}

      {pending && (
        <section className="card space-y-5 p-6" aria-label="Pagamento PIX">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">Pague com PIX</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-sm font-medium text-amber-200 ring-1 ring-amber-300/30" role="timer">
              <Clock className="h-4 w-4" /> {left === null ? '--:--' : mmss(left)}
            </span>
          </div>
          {order.provider === 'manual' && (
            <div className="rounded-xl bg-primary/15 p-4 text-center ring-1 ring-accent/40">
              <p className="text-xs uppercase tracking-wider text-soft/80">Valor a pagar</p>
              <p className="text-gradient font-display text-4xl font-bold">{money(order.totalCents)}</p>
              <p className="mt-1 text-sm text-ink/70">Pague exatamente esse valor{site.pix.receiver ? ` para ${site.pix.receiver}` : ''}.</p>
            </div>
          )}
          {order.pixCode || (order.provider === 'manual' && site.pix.qrImageUrl) ? (
            <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
              <div className="mx-auto rounded-2xl bg-white p-3">
                {order.provider === 'manual' && site.pix.qrImageUrl && !order.pixCode ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={site.pix.qrImageUrl} alt="QR Code do PIX" className="h-[196px] w-[196px] object-contain" />
                ) : (
                  <QRCodeSVG value={order.pixCode ?? ''} size={196} level="M" />
                )}
              </div>
              <div className="min-w-0 space-y-3">
                <p className="text-sm text-ink/70">
                  Abra o app do seu banco, escolha <strong>PIX</strong> e leia o QR Code ou use o PIX copia e cola.
                </p>
                {order.pixCode && (
                  <>
                    <label className="label" htmlFor="pix">
                      PIX copia e cola
                    </label>
                    <textarea id="pix" readOnly rows={4} value={order.pixCode} className="input resize-none break-all font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                    <button className="btn-primary w-full" onClick={copy}>
                      {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? 'Código copiado!' : 'Copiar código PIX'}
                    </button>
                  </>
                )}
                {order.provider === 'manual' && whatsapp && (
                  <a
                    className="btn-ghost w-full"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Paguei o pedido ${order.code} (${money(order.totalCents)}). Segue o comprovante.`)}`}
                  >
                    <MessageCircle className="h-4 w-4" /> Enviar comprovante no WhatsApp
                  </a>
                )}
              </div>
            </div>
          ) : (
            <Alert tone="info">O código PIX ainda não está disponível. Atualize a página em instantes.</Alert>
          )}
          <p className="flex items-center gap-2 text-xs text-ink/55">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />{' '}
            {order.provider === 'manual'
              ? 'Depois de pagar, aguarde: o organizador confere o PIX e confirma seus números. Esta página atualiza sozinha.'
              : 'Aguardando confirmação do pagamento. Esta página atualiza sozinha.'}
          </p>
          {order.provider === 'mock' && (
            <div className="rounded-xl border border-dashed border-amber-300/40 bg-amber-400/5 p-3">
              <p className="mb-2 text-xs text-amber-200">Apenas para desenvolvimento: este pedido usa PIX simulado.</p>
              <button className="btn-ghost w-full" disabled={busy} onClick={() => act(`/payments/mock/${order.id}/approve`)}>
                Simular pagamento (ambiente de teste)
              </button>
            </div>
          )}
          <button className="btn-danger w-full sm:w-auto" disabled={busy} onClick={() => confirm('Cancelar este pedido e liberar os números?') && act(`/orders/${order.id}/cancel`)}>
            Cancelar pedido
          </button>
        </section>
      )}

      {order.status === 'PAID' && (
        <Alert tone="success">
          <p className="font-semibold">Pagamento confirmado{order.paidAt ? ` em ${dateTime(order.paidAt)}` : ''}!</p>
          <p className="mt-0.5">Seus números estão garantidos. Boa sorte!</p>
        </Alert>
      )}
      {order.status === 'EXPIRED' && (
        <Alert tone="warn">O tempo para pagamento acabou e os números foram liberados. Se você pagou, entre em contato com o suporte informando o código do pedido.</Alert>
      )}
      {order.status === 'CANCELLED' && <Alert tone="info">Este pedido foi cancelado e os números foram liberados.</Alert>}
      {order.status === 'REFUND_REQUIRED' && (
        <Alert>O pagamento foi recebido, mas os números não puderam ser confirmados. O reembolso será feito pela nossa equipe.</Alert>
      )}
      {order.status === 'REFUNDED' && <Alert tone="info">O valor deste pedido foi reembolsado.</Alert>}
      {order.note && (order.status === 'REFUND_REQUIRED' || order.status === 'REFUNDED' || order.status === 'EXPIRED') && (
        <p className="text-sm text-ink/60">Observação: {order.note}</p>
      )}

      <section className="card space-y-4 p-6" aria-label="Resumo do pedido">
        <div>
          <p className="label">Rifa</p>
          <Link href={`/rifas/${order.raffle.slug}`} className="font-display text-lg font-semibold text-soft hover:underline">
            {order.raffle.title}
          </Link>
        </div>
        <div>
          <p className="label">
            {order.quantity} número{order.quantity === 1 ? '' : 's'}
          </p>
          {order.status === 'EXPIRED' || order.status === 'CANCELLED' ? (
            <p className="text-sm text-ink/55">Números liberados.</p>
          ) : (
            <ul className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
              {order.numbersLabel.map((n) => (
                <li key={n} className="rounded-lg bg-accent/15 px-2.5 py-1 text-sm font-medium tabular-nums text-soft ring-1 ring-accent/30">
                  {n}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-1.5 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between text-ink/70">
            <span>
              {order.quantity} × {money(order.unitPriceCents)}
            </span>
            <span>{money(gross)}</span>
          </div>
          {order.discountCents > 0 && (
            <div className="flex justify-between text-emerald-300">
              <span>Desconto</span>
              <span>− {money(order.discountCents)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-semibold">Total</span>
            <span className="font-display text-2xl font-bold">{money(order.totalCents)}</span>
          </div>
          <p className="pt-1 text-xs text-ink/45">Criado em {dateTime(order.createdAt)}</p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/minha-conta/pedidos" className="btn-ghost">
          Meus pedidos
        </Link>
        {(order.status === 'EXPIRED' || order.status === 'CANCELLED') && (
          <Link href={`/rifas/${order.raffle.slug}`} className="btn-primary">
            <XCircle className="h-4 w-4" /> Comprar novamente
          </Link>
        )}
      </div>
    </div>
  );
}
