'use client';

import { Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Badge, EmptyState, ErrorBox, PageHeader, Pagination, TableSkeleton, TableWrap, td, th } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { ORDER_STATUS, dateTime, money } from '@/lib/format';
import type { OrderStatus, Raffle } from '@/lib/types';

const SIZE = 20;

type AdminOrder = {
  id: string;
  code: string;
  status: OrderStatus;
  quantity: number;
  totalCents: number;
  createdAt: string;
  user: { id: string; name: string; email: string };
  raffle: { id: string; title: string };
};
type Page = { items: AdminOrder[]; total: number; page: number; size: number };

function OrdersList() {
  const params = useSearchParams();
  const initial = params.get('status') ?? '';
  const [status, setStatus] = useState(initial in ORDER_STATUS ? initial : '');
  const [raffleId, setRaffleId] = useState(params.get('raffleId') ?? '');
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const raffles = useApi<Raffle[]>('/admin/raffles');
  const qs = new URLSearchParams({ page: String(page), size: String(SIZE) });
  if (status) qs.set('status', status);
  if (raffleId) qs.set('raffleId', raffleId);
  if (q) qs.set('q', q);
  const { data, error, loading, reload } = useApi<Page>(`/admin/orders?${qs}`);

  return (
    <div>
      <PageHeader title="Pedidos" subtitle="Acompanhe pagamentos, cancelamentos e reembolsos." />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[200px_1fr_1fr]">
        <div>
          <label htmlFor="f-status" className="label">
            Status
          </label>
          <select
            id="f-status"
            className="input"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos</option>
            {Object.entries(ORDER_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-raffle" className="label">
            Rifa
          </label>
          <select
            id="f-raffle"
            className="input"
            value={raffleId}
            onChange={(e) => {
              setRaffleId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas</option>
            {raffles.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="f-q" className="label">
            Buscar
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" aria-hidden />
            <input id="f-q" className="input !pl-9" placeholder="Código, nome ou e-mail" value={qInput} onChange={(e) => setQInput(e.target.value)} />
          </div>
        </div>
      </div>

      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : (
        <TableWrap>
          {loading && !data ? (
            <TableSkeleton />
          ) : !data || data.items.length === 0 ? (
            <EmptyState title="Nenhum pedido encontrado" hint="Ajuste os filtros para ver outros resultados." />
          ) : (
            <>
              <table className={`min-w-full transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <thead>
                  <tr>
                    <th className={th}>Código</th>
                    <th className={th}>Cliente</th>
                    <th className={th}>Rifa</th>
                    <th className={th}>Qtd</th>
                    <th className={th}>Total</th>
                    <th className={th}>Status</th>
                    <th className={th}>Criado em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.items.map((o) => (
                    <tr key={o.id} className="hover:bg-white/5">
                      <td className={td}>
                        <Link href={`/admin/pedidos/${o.id}`} className="font-mono text-soft hover:underline">
                          {o.code}
                        </Link>
                      </td>
                      <td className={td}>
                        <div className="font-medium">{o.user.name}</div>
                        <div className="text-xs text-ink/60">{o.user.email}</div>
                      </td>
                      <td className={`${td} max-w-[14rem] truncate`}>{o.raffle.title}</td>
                      <td className={td}>{o.quantity}</td>
                      <td className={td}>{money(o.totalCents)}</td>
                      <td className={td}>
                        <Badge tone={ORDER_STATUS[o.status]?.tone ?? ''}>{ORDER_STATUS[o.status]?.label ?? o.status}</Badge>
                      </td>
                      <td className={td}>{dateTime(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
            </>
          )}
        </TableWrap>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <OrdersList />
    </Suspense>
  );
}
