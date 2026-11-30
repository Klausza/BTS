'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { RevenueChart, type DailyPoint } from '@/components/admin/revenue-chart';
import { Badge, ErrorBox, PageHeader, Skeleton } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { money } from '@/lib/format';
import { RAFFLE_STATUS } from '@/lib/format';
import type { RaffleStatus } from '@/lib/types';

type Dashboard = {
  revenueCents: number;
  numbersSold: number;
  paidOrders: number;
  users: number;
  ordersByStatus: Record<string, number>;
  rafflesByStatus: Record<string, number>;
  daily: DailyPoint[];
  top: { id: string; title: string; soldCount: number; totalNumbers: number; priceCents: number; status: RaffleStatus }[];
};

function Kpi({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <div className="card h-full p-4 transition hover:ring-accent/40">
      <p className="text-xs uppercase tracking-wider text-soft/80">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink/50">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default function AdminDashboardPage() {
  const { data, error, loading, reload } = useApi<Dashboard>('/admin/dashboard');

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading || !data) {
    return (
      <div aria-busy="true">
        <PageHeader title="Dashboard" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="mt-6 h-64" />
      </div>
    );
  }

  const pending = data.ordersByStatus.PENDING ?? 0;
  const refunds = data.ordersByStatus.REFUND_REQUIRED ?? 0;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Visão geral das vendas e da operação." />

      {refunds > 0 && (
        <Link href="/admin/pedidos?status=REFUND_REQUIRED" className="mb-4 flex items-center gap-3 rounded-xl bg-rose-500/10 p-4 text-sm text-rose-100 ring-1 ring-rose-400/30 hover:bg-rose-500/15">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
          <span>
            <strong>{refunds}</strong> {refunds === 1 ? 'pedido exige' : 'pedidos exigem'} reembolso. Clique para revisar.
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Receita total" value={money(data.revenueCents)} />
        <Kpi label="Números vendidos" value={data.numbersSold.toLocaleString('pt-BR')} />
        <Kpi label="Pedidos pagos" value={data.paidOrders.toLocaleString('pt-BR')} />
        <Kpi label="Usuários" value={data.users.toLocaleString('pt-BR')} href="/admin/usuarios" />
        <Kpi label="Pedidos pendentes" value={String(pending)} href="/admin/pedidos?status=PENDING" />
        <Kpi label="Reembolsos pendentes" value={String(refunds)} href="/admin/pedidos?status=REFUND_REQUIRED" />
      </div>

      <section className="card mt-6 p-4 sm:p-5">
        <RevenueChart data={data.daily} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-4 sm:p-5 lg:col-span-2">
          <h2 className="mb-3 font-display text-lg font-semibold">Rifas com mais vendas</h2>
          {data.top.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink/60">Nenhuma rifa com vendas ainda.</p>
          ) : (
            <ul className="space-y-4">
              {data.top.map((r) => {
                const pct = r.totalNumbers ? Math.min(100, (r.soldCount / r.totalNumbers) * 100) : 0;
                return (
                  <li key={r.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <Link href={`/admin/rifas/${r.id}`} className="min-w-0 truncate font-medium text-ink hover:text-soft">
                        {r.title}
                      </Link>
                      <span className="flex items-center gap-2 text-xs text-ink/60">
                        {r.soldCount}/{r.totalNumbers} · {money(r.priceCents)}
                        <Badge tone={RAFFLE_STATUS[r.status]?.tone ?? ''}>{RAFFLE_STATUS[r.status]?.label ?? r.status}</Badge>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${r.title}: ${Math.round(pct)}% vendido`}>
                      <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Rifas por status</h2>
          <ul className="space-y-2 text-sm">
            {Object.entries(RAFFLE_STATUS).map(([k, v]) => (
              <li key={k} className="flex items-center justify-between">
                <Badge tone={v.tone}>{v.label}</Badge>
                <span className="font-semibold text-ink">{data.rafflesByStatus[k] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
