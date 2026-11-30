'use client';

import { CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Skeleton } from '@/components/site/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';

type Notification = { id: string; title: string; body: string; link: string | null; read: boolean; createdAt: string };
type Data = { items: Notification[]; unread: number };

export default function NotificationsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Data>('/me/notifications')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function readAll() {
    setBusy(true);
    try {
      await api('/me/notifications/read', { method: 'POST' });
      setData((d) => d && { items: d.items.map((n) => ({ ...n, read: true })), unread: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao marcar como lidas.');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink/70">{data.unread > 0 ? `${data.unread} não lida${data.unread === 1 ? '' : 's'}` : 'Tudo em dia'}</p>
        <button className="btn-ghost" disabled={busy || data.unread === 0} onClick={readAll}>
          <CheckCheck className="h-4 w-4" /> Marcar todas como lidas
        </button>
      </div>
      {data.items.length === 0 ? (
        <div className="card p-10 text-center text-ink/60">Você não tem notificações.</div>
      ) : (
        <ul className="space-y-2">
          {data.items.map((n) => {
            const inner = (
              <>
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-accent'}`} aria-label={n.read ? undefined : 'Não lida'} />
                  <div className="min-w-0 flex-1">
                    <p className={n.read ? 'font-medium text-ink/80' : 'font-semibold'}>{n.title}</p>
                    <p className="mt-0.5 whitespace-pre-line text-sm text-ink/65">{n.body}</p>
                    <p className="mt-1 text-xs text-ink/40">{dateTime(n.createdAt)}</p>
                  </div>
                </div>
              </>
            );
            const safeLink = n.link && n.link.startsWith('/') && !n.link.startsWith('//') ? n.link : null;
            return (
              <li key={n.id}>
                {safeLink ? (
                  <Link href={safeLink} className="card block p-4 transition hover:bg-surface">
                    {inner}
                  </Link>
                ) : (
                  <div className="card p-4">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
