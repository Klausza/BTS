'use client';

import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, ConfirmDialog, EmptyState, ErrorBox, PageHeader, Pagination, TableSkeleton, TableWrap, td, th, useToast } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { errMsg, maskCpf } from '@/components/admin/utils';
import { api } from '@/lib/api';
import { dateOnly } from '@/lib/format';

type AdminUser = { id: string; name: string; email: string; cpf: string | null; phone: string | null; role: 'USER' | 'ADMIN'; createdAt: string; _count: { orders: number } };
type Page = { items: AdminUser[]; total: number; page: number; size: number };

export default function AdminUsersPage() {
  const toast = useToast();
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const qs = new URLSearchParams({ page: String(page) });
  if (q) qs.set('q', q);
  const { data, error: loadError, loading, reload } = useApi<Page>(`/admin/users?${qs}`);

  const close = () => {
    setTarget(null);
    setError(null);
  };

  const change = async () => {
    if (!target || busy) return;
    const role = target.role === 'ADMIN' ? 'USER' : 'ADMIN';
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/users/${target.id}/role`, { method: 'PATCH', body: { role } });
      toast(role === 'ADMIN' ? `${target.name} agora é administrador.` : `${target.name} deixou de ser administrador.`);
      close();
      reload();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const promoting = target?.role !== 'ADMIN';

  return (
    <div>
      <PageHeader title="Usuários" subtitle="Clientes cadastrados e administradores." />
      <div className="mb-4 max-w-md">
        <label htmlFor="u-q" className="label">
          Buscar
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" aria-hidden />
          <input id="u-q" className="input !pl-9" placeholder="Nome, e-mail ou telefone" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
      </div>

      {loadError ? (
        <ErrorBox message={loadError} onRetry={reload} />
      ) : (
        <TableWrap>
          {loading && !data ? (
            <TableSkeleton />
          ) : !data || data.items.length === 0 ? (
            <EmptyState title="Nenhum usuário encontrado" />
          ) : (
            <>
              <table className={`min-w-full transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <thead>
                  <tr>
                    <th className={th}>Nome</th>
                    <th className={th}>E-mail</th>
                    <th className={th}>CPF</th>
                    <th className={th}>Telefone</th>
                    <th className={th}>Pedidos</th>
                    <th className={th}>Papel</th>
                    <th className={th}>Cadastro</th>
                    <th className={th}>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.items.map((u) => (
                    <tr key={u.id} className="hover:bg-white/5">
                      <td className={`${td} font-medium`}>{u.name}</td>
                      <td className={td}>{u.email}</td>
                      <td className={`${td} font-mono text-xs`}>{maskCpf(u.cpf)}</td>
                      <td className={td}>{u.phone ?? '—'}</td>
                      <td className={td}>{u._count.orders}</td>
                      <td className={td}>
                        <Badge tone={u.role === 'ADMIN' ? 'bg-accent/20 text-soft ring-accent/40' : 'bg-white/5 text-ink/70 ring-white/10'}>{u.role === 'ADMIN' ? 'Administrador' : 'Usuário'}</Badge>
                      </td>
                      <td className={td}>{dateOnly(u.createdAt)}</td>
                      <td className={td}>
                        <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={() => setTarget(u)}>
                          {u.role === 'ADMIN' ? 'Rebaixar' : 'Promover'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />
            </>
          )}
        </TableWrap>
      )}

      <ConfirmDialog
        open={!!target}
        title={promoting ? 'Promover a administrador' : 'Remover acesso de administrador'}
        confirmLabel={promoting ? 'Promover' : 'Rebaixar'}
        danger={!promoting}
        busy={busy}
        error={error}
        onConfirm={change}
        onClose={close}
      >
        {target && (
          <p>
            {promoting ? (
              <>
                <strong className="text-ink">{target.name}</strong> ({target.email}) terá acesso total ao painel: rifas, pedidos, usuários e configurações.
              </>
            ) : (
              <>
                <strong className="text-ink">{target.name}</strong> ({target.email}) perderá o acesso ao painel administrativo.
              </>
            )}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
