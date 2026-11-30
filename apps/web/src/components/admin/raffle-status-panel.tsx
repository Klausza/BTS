'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { RAFFLE_STATUS, dateTime, money, padNumber } from '@/lib/format';
import type { DrawInfo, Raffle, RaffleStatus } from '@/lib/types';
import { DrawRoulette } from '../site/draw-roulette';
import { Badge, ConfirmDialog, Field, Spinner, useToast } from './ui';
import { useApi } from './use-api';
import { errMsg } from './utils';

export type AdminRaffle = Raffle & { revenueCents: number; paidOrders: number; pendingOrders: number };

type Action = { to: 'ACTIVE' | 'CLOSED' | 'CANCELLED'; label: string; danger?: boolean };

const TRANSITIONS: Record<RaffleStatus, Action[]> = {
  DRAFT: [
    { to: 'ACTIVE', label: 'Abrir vendas' },
    { to: 'CANCELLED', label: 'Cancelar', danger: true },
  ],
  ACTIVE: [
    { to: 'CLOSED', label: 'Encerrar vendas' },
    { to: 'CANCELLED', label: 'Cancelar', danger: true },
  ],
  CLOSED: [
    { to: 'ACTIVE', label: 'Reabrir vendas' },
    { to: 'CANCELLED', label: 'Cancelar', danger: true },
  ],
  DRAWN: [],
  CANCELLED: [],
};

const EXPLAIN: Record<Action['to'], string> = {
  ACTIVE: 'Os números ficam disponíveis para compra imediatamente. Se a opção estiver ligada, o certificado de autorização precisa estar preenchido.',
  CLOSED: 'Novas compras são bloqueadas. Pedidos pendentes ainda podem ser pagos até expirarem; o sorteio só é liberado sem pedidos pendentes.',
  CANCELLED: 'A rifa é cancelada de forma definitiva.',
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg/50 p-3 ring-1 ring-white/10">
      <p className="text-xs uppercase tracking-wider text-soft/80">{label}</p>
      <p className="mt-0.5 font-display text-lg font-semibold">{value}</p>
    </div>
  );
}

export function RaffleStatusPanel({ raffle, onChanged }: { raffle: AdminRaffle; onChanged: () => void }) {
  const toast = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const st = RAFFLE_STATUS[raffle.status];

  const close = () => {
    setAction(null);
    setError(null);
  };

  const run = async () => {
    if (!action || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/raffles/${raffle.id}/status`, { method: 'POST', body: { status: action.to } });
      toast(`Status atualizado: ${action.label}.`);
      close();
      onChanged();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const actions = TRANSITIONS[raffle.status];

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-lg font-semibold">Status</h2>
          <Badge tone={st?.tone ?? ''}>{st?.label ?? raffle.status}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/rifas/${raffle.slug}`} target="_blank" className="btn-ghost">
            Página pública <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
          <Link href={`/sorteio/${raffle.id}`} target="_blank" className="btn-ghost">
            Auditoria do sorteio <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Receita" value={money(raffle.revenueCents)} />
        <Stat label="Vendidos" value={`${raffle.soldCount}/${raffle.totalNumbers}`} />
        <Stat label="Pedidos pagos" value={String(raffle.paidOrders)} />
        <Stat label="Pedidos pendentes" value={String(raffle.pendingOrders)} />
      </div>

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {actions.map((a) => (
            <button key={a.to} type="button" className={a.danger ? 'btn-danger' : 'btn-primary'} onClick={() => setAction(a)}>
              {a.label}
            </button>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!action}
        title={action?.label ?? ''}
        confirmLabel={action?.label ?? 'Confirmar'}
        danger={action?.danger}
        requireText={action?.to === 'CANCELLED' ? 'CANCELAR' : undefined}
        busy={busy}
        error={error}
        onConfirm={run}
        onClose={close}
      >
        {action && <p>{EXPLAIN[action.to]}</p>}
        {action?.to === 'CANCELLED' && (
          <p className="rounded-lg bg-rose-500/10 p-2.5 text-rose-200 ring-1 ring-rose-400/30">
            Atenção: pedidos já pagos desta rifa passam para &quot;reembolso pendente&quot; e precisam ser devolvidos manualmente no Mercado Pago. Pedidos pendentes são cancelados.
          </p>
        )}
      </ConfirmDialog>
    </section>
  );
}

export function RaffleDrawPanel({ raffle, onChanged }: { raffle: AdminRaffle; onChanged: () => void }) {
  const toast = useToast();
  const drawn = raffle.status === 'DRAWN' || !!raffle.draw;
  const info = useApi<DrawInfo>(drawn ? `/raffles/${raffle.id}/draw` : null);
  const [entropy, setEntropy] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [spin, setSpin] = useState<number | null>(null);

  if (!drawn && raffle.status !== 'CLOSED' && raffle.status !== 'ACTIVE') return null;

  const soldOut = raffle.soldCount >= raffle.totalNumbers;
  const canDraw = soldOut && raffle.status === 'CLOSED' && raffle.pendingOrders === 0;

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const draw = await api<{ winningNumber: number }>(`/admin/raffles/${raffle.id}/draw`, { method: 'POST', body: { externalEntropy: entropy.trim() } });
      setOpen(false);
      setSpin(draw.winningNumber);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const result = info.data?.result;

  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">Sorteio</h2>

      {drawn ? (
        info.loading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-ink/60">
            <Spinner /> Carregando resultado...
          </p>
        ) : result ? (
          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-xl bg-gradient-to-r from-primary/30 to-accent/20 p-4 ring-1 ring-accent/40">
              <p className="text-xs uppercase tracking-wider text-soft/80">Número sorteado</p>
              <p className="font-display text-4xl font-bold text-gradient">{result.winningLabel ?? padNumber(result.winningNumber, raffle.totalNumbers)}</p>
              <p className="mt-1 text-xs text-ink/60">Realizado em {dateTime(result.performedAt)}</p>
            </div>
            <dl className="grid gap-2 sm:grid-cols-[auto_1fr]">
              <dt className="text-ink/60">Entropia externa</dt>
              <dd className="break-all">{result.externalEntropy}</dd>
              <dt className="text-ink/60">Números vendidos</dt>
              <dd>{result.soldCount}</dd>
              <dt className="text-ink/60">Digest</dt>
              <dd className="break-all font-mono text-xs">{result.digest}</dd>
            </dl>
            <Link href={`/sorteio/${raffle.id}`} className="btn-ghost inline-flex">
              Ver página de auditoria
            </Link>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink/60">{info.error ?? 'Resultado indisponível.'}</p>
        )
      ) : (
        <div className="mt-3 space-y-4">
          <p className="text-sm text-ink/70">
            O sorteio só é liberado quando todos os números forem vendidos ({raffle.soldCount}/{raffle.totalNumbers}) e não houver pedido pendente. Ao clicar, a roleta gira e para no número que o servidor sorteou; o resultado pode ser conferido publicamente.
          </p>
          <Field label="Valor externo (opcional)" hint="Deixe vazio para o servidor gerar um valor aleatório na hora. Se o regulamento usar a Loteria Federal, digite o resultado aqui.">
            {(id) => <input id={id} className="input" value={entropy} onChange={(e) => setEntropy(e.target.value)} placeholder="Vazio = gerado na hora" maxLength={200} />}
          </Field>
          {!soldOut && <p className="text-sm text-amber-200">Faltam {raffle.totalNumbers - raffle.soldCount} número(s) para liberar o sorteio.</p>}
          {raffle.pendingOrders > 0 && <p className="text-sm text-amber-200">Há {raffle.pendingOrders} pedido(s) pendente(s). Aguarde expirar ou cancele-os antes de sortear.</p>}
          <button type="button" className="btn-primary" disabled={!canDraw} onClick={() => setOpen(true)}>
            Sortear com roleta
          </button>
        </div>
      )}

      {spin !== null && (
        <DrawRoulette
          numbers={Array.from({ length: raffle.totalNumbers }, (_, i) => i)}
          winningNumber={spin}
          total={raffle.totalNumbers}
          onClose={() => {
            setSpin(null);
            toast('Sorteio realizado.');
            onChanged();
          }}
        />
      )}

      <ConfirmDialog open={open} title="Realizar sorteio" confirmLabel="Sortear agora" busy={busy} error={error} onConfirm={run} onClose={() => !busy && setOpen(false)}>
        <p>O sorteio é irreversível e não poderá ser refeito.</p>
        <p>
          Valor externo: <strong className="break-all text-ink">{entropy.trim() || 'gerado na hora pelo servidor'}</strong>
        </p>
      </ConfirmDialog>
    </section>
  );
}
