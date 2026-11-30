'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { Badge, EmptyState, ErrorBox, PageHeader, TableSkeleton, TableWrap, td, th } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { RAFFLE_STATUS, dateOnly, money } from '@/lib/format';
import type { Raffle } from '@/lib/types';

export default function AdminRafflesPage() {
  const { data, error, loading, reload } = useApi<Raffle[]>('/admin/raffles');

  return (
    <div>
      <PageHeader
        title="Rifas"
        subtitle="Todas as campanhas, inclusive rascunhos e canceladas."
        actions={
          <Link href="/admin/rifas/nova" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden /> Nova rifa
          </Link>
        }
      />
      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : (
        <TableWrap>
          {loading || !data ? (
            <TableSkeleton />
          ) : data.length === 0 ? (
            <EmptyState title="Nenhuma rifa criada" hint="Crie sua primeira campanha para começar a vender." />
          ) : (
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className={th}>Rifa</th>
                  <th className={th}>Status</th>
                  <th className={th}>Vendidos</th>
                  <th className={th}>Preço</th>
                  <th className={th}>Criada em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.map((r) => {
                  const pct = r.totalNumbers ? Math.min(100, (r.soldCount / r.totalNumbers) * 100) : 0;
                  return (
                    <tr key={r.id} className="hover:bg-white/5">
                      <td className={`${td} max-w-xs`}>
                        <Link href={`/admin/rifas/${r.id}`} className="block truncate font-medium text-ink hover:text-soft">
                          {r.title}
                        </Link>
                        {r.featured && <span className="text-xs text-accent">Destaque</span>}
                      </td>
                      <td className={td}>
                        <Badge tone={RAFFLE_STATUS[r.status]?.tone ?? ''}>{RAFFLE_STATUS[r.status]?.label ?? r.status}</Badge>
                      </td>
                      <td className={td}>
                        <div className="w-32">
                          <span className="text-xs">
                            {r.soldCount}/{r.totalNumbers}
                          </span>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full bg-gradient-to-r from-primary to-accent" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className={td}>{money(r.priceCents)}</td>
                      <td className={td}>{dateOnly(r.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </TableWrap>
      )}
    </div>
  );
}
