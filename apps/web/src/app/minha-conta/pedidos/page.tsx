'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, Skeleton } from '@/components/site/ui';
import { api } from '@/lib/api';
import { dateTime, money, ORDER_STATUS } from '@/lib/format';

type Row = {
  id: string;
  code: string;
  status: string;
  quantity: number;
  totalCents: number;
  createdAt: string;
  raffle: { title: string; slug: string };
};
type Page = { items: Row[]; total: number; page: number; size: number };

const SIZE = 10;

export default function OrdersPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api<Page>(`/orders?page=${page}&size=${SIZE}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page]);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Skeleton className="h-64" />;
  if (!data.total) {
    return (
      <div className="card p-10 text-center">
        <p className="text-ink/70">Você ainda não fez nenhum pedido.</p>
        <Link href="/rifas" className="btn-primary mt-5">
          Ver rifas
        </Link>
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(data.total / SIZE));
  return (
    <div className="space-y-3">
      {data.items.map((o) => {
        const st = ORDER_STATUS[o.status];
        return (
          <Link key={o.id} href={`/pedido/${o.id}`} className="card flex flex-wrap items-center gap-x-4 gap-y-2 p-4 transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{o.raffle.title}</p>
              <p className="text-xs text-ink/55">
                {o.code} · {dateTime(o.createdAt)} · {o.quantity} número{o.quantity === 1 ? '' : 's'}
              </p>
            </div>
            <span className={`badge ${st?.tone ?? ''}`}>{st?.label ?? o.status}</span>
            <span className="w-24 text-right font-display font-bold">{money(o.totalCents)}</span>
          </Link>
        );
      })}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-3">
          <button className="btn-ghost !px-3" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-ink/70">
            {page} de {pages}
          </span>
          <button className="btn-ghost !px-3" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Próxima página">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
