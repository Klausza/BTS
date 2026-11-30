'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useState } from 'react';
import { EmptyState, ErrorBox, PageHeader, Pagination, TableSkeleton, TableWrap, td, th } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { dateTime } from '@/lib/format';

const ENTITIES = ['Raffle', 'Order', 'User', 'Setting', 'Payment'];

type Entry = { id: string; actorId: string | null; action: string; entity: string; entityId: string | null; data: unknown; ip: string | null; createdAt: string };
type Page = { items: Entry[]; total: number; page: number; size: number };

export default function AdminAuditPage() {
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page) });
  if (entity) qs.set('entity', entity);
  const { data, error, loading, reload } = useApi<Page>(`/admin/audit?${qs}`);

  return (
    <div>
      <PageHeader title="Auditoria" subtitle="Registro das ações administrativas e eventos do sistema." />
      <div className="mb-4 w-full max-w-xs">
        <label htmlFor="a-entity" className="label">
          Entidade
        </label>
        <select
          id="a-entity"
          className="input"
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
            setOpen(null);
          }}
        >
          <option value="">Todas</option>
          {ENTITIES.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : (
        <TableWrap>
          {loading && !data ? (
            <TableSkeleton />
          ) : !data || data.items.length === 0 ? (
            <EmptyState title="Nenhum registro" />
          ) : (
            <>
              <table className={`min-w-full transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <thead>
                  <tr>
                    <th className={th}>
                      <span className="sr-only">Detalhes</span>
                    </th>
                    <th className={th}>Data</th>
                    <th className={th}>Ação</th>
                    <th className={th}>Entidade</th>
                    <th className={th}>ID</th>
                    <th className={th}>Autor</th>
                    <th className={th}>IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.items.map((a) => {
                    const expanded = open === a.id;
                    const hasData = a.data !== null && a.data !== undefined;
                    return (
                      <Fragment key={a.id}>
                        <tr className="hover:bg-white/5">
                          <td className={td}>
                            {hasData && (
                              <button type="button" className="rounded p-1 text-ink/70 hover:bg-white/10" aria-expanded={expanded} aria-label={expanded ? 'Ocultar dados' : 'Mostrar dados'} onClick={() => setOpen(expanded ? null : a.id)}>
                                {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            )}
                          </td>
                          <td className={td}>{dateTime(a.createdAt)}</td>
                          <td className={`${td} font-mono text-xs`}>{a.action}</td>
                          <td className={td}>{a.entity}</td>
                          <td className={`${td} font-mono text-xs`}>{a.entityId ?? '—'}</td>
                          <td className={`${td} font-mono text-xs`}>{a.actorId ? a.actorId.slice(0, 8) : 'sistema'}</td>
                          <td className={td}>{a.ip ?? '—'}</td>
                        </tr>
                        {expanded && (
                          <tr className="bg-bg/40">
                            <td colSpan={7} className="px-4 py-3">
                              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-black/30 p-3 font-mono text-xs text-ink/80">{JSON.stringify(a.data, null, 2)}</pre>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              <Pagination page={data.page} size={data.size} total={data.total} onPage={(p) => { setPage(p); setOpen(null); }} />
            </>
          )}
        </TableWrap>
      )}
    </div>
  );
}
