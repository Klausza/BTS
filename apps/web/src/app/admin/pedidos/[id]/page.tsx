'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, ConfirmDialog, ErrorBox, PageHeader, Skeleton, useToast } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { errMsg, maskCpf } from '@/components/admin/utils';
import { api } from '@/lib/api';
import { ORDER_STATUS, dateTime, money } from '@/lib/format';
import type { OrderView } from '@/lib/types';

type AdminOrderView = OrderView & {
  paymentId: string | null;
  user: { id: string; name: string; email: string; phone: string | null; cpf: string | null };
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-ink/60">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </>
  );
}

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, error, reload } = useApi<AdminOrderView>(`/admin/orders/${id}`);
  const [dialog, setDialog] = useState<'cancel' | 'refunded' | 'confirm' | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const close = () => {
    setDialog(null);
    setActionError(null);
  };

  const run = async () => {
    if (!dialog || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const path = dialog === 'confirm' ? 'confirm-payment' : dialog;
      const out = await api<{ status?: string }>(`/admin/orders/${id}/${path}`, { method: 'POST' });
      toast(
        dialog === 'cancel'
          ? 'Pedido cancelado.'
          : dialog === 'refunded'
            ? 'Pedido marcado como reembolsado.'
            : out?.status === 'PAID'
              ? 'Pagamento confirmado. Os números são do comprador.'
              : 'Pagamento registrado, mas não havia números livres: o pedido foi para reembolso.',
      );
      close();
      reload();
    } catch (e) {
      setActionError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link href="/admin/pedidos" className="mb-3 inline-flex items-center gap-1 text-sm text-ink/60 hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Pedidos
      </Link>
      {error && !data ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data ? (
        <div aria-busy="true" className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          <PageHeader
            title={`Pedido ${data.code}`}
            subtitle={`Criado em ${dateTime(data.createdAt)}`}
            actions={
              <>
                <Badge tone={ORDER_STATUS[data.status]?.tone ?? ''}>{ORDER_STATUS[data.status]?.label ?? data.status}</Badge>
                {['PENDING', 'EXPIRED', 'CANCELLED'].includes(data.status) && (
                  <button type="button" className="btn-primary" onClick={() => setDialog('confirm')}>
                    Confirmar pagamento
                  </button>
                )}
                {data.status === 'PENDING' && (
                  <button type="button" className="btn-danger" onClick={() => setDialog('cancel')}>
                    Cancelar pedido
                  </button>
                )}
                {data.status === 'REFUND_REQUIRED' && (
                  <button type="button" className="btn-primary" onClick={() => setDialog('refunded')}>
                    Marcar como reembolsado
                  </button>
                )}
              </>
            }
          />

          {data.status === 'REFUND_REQUIRED' && (
            <p className="mb-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-100 ring-1 ring-rose-400/30">
              Este pedido precisa de reembolso. Devolva {money(data.totalCents)} no painel do Mercado Pago{data.paymentId ? ` (pagamento ${data.paymentId})` : ''} e só depois marque como reembolsado.
            </p>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-4 sm:p-5">
              <h2 className="mb-3 font-display text-lg font-semibold">Cliente</h2>
              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
                <Row label="Nome">{data.user.name}</Row>
                <Row label="E-mail">
                  <a href={`mailto:${data.user.email}`} className="text-soft hover:underline">
                    {data.user.email}
                  </a>
                </Row>
                <Row label="Telefone">{data.user.phone ?? '—'}</Row>
                <Row label="CPF">{maskCpf(data.user.cpf)}</Row>
              </dl>
            </section>

            <section className="card p-4 sm:p-5">
              <h2 className="mb-3 font-display text-lg font-semibold">Pagamento</h2>
              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
                <Row label="Rifa">
                  <Link href={`/admin/rifas/${data.raffle.id}`} className="text-soft hover:underline">
                    {data.raffle.title}
                  </Link>
                </Row>
                <Row label="Quantidade">{data.quantity}</Row>
                <Row label="Valor unitário">{money(data.unitPriceCents)}</Row>
                <Row label="Desconto">{money(data.discountCents)}</Row>
                <Row label="Total">
                  <strong>{money(data.totalCents)}</strong>
                </Row>
                <Row label="Provedor">{data.provider}</Row>
                <Row label="ID do pagamento">
                  <span className="font-mono text-xs">{data.paymentId ?? '—'}</span>
                </Row>
                <Row label="Pago em">{dateTime(data.paidAt)}</Row>
                <Row label="Expira em">{dateTime(data.expiresAt)}</Row>
                <Row label="Observação">{data.note ?? '—'}</Row>
              </dl>
            </section>
          </div>

          <section className="card mt-6 p-4 sm:p-5">
            <h2 className="mb-3 font-display text-lg font-semibold">Números ({data.numbersLabel.length})</h2>
            {data.numbersLabel.length === 0 ? (
              <p className="text-sm text-ink/60">Nenhum número atribuído.</p>
            ) : (
              <ul className="flex max-h-60 flex-wrap gap-1.5 overflow-auto">
                {data.numbersLabel.map((n) => (
                  <li key={n} className="rounded-lg bg-white/5 px-2 py-1 font-mono text-xs ring-1 ring-white/10">
                    {n}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ConfirmDialog
            open={dialog === 'cancel'}
            title="Cancelar pedido"
            confirmLabel="Cancelar pedido"
            danger
            busy={busy}
            error={actionError}
            onConfirm={run}
            onClose={close}
          >
            <p>Os números reservados voltam a ficar disponíveis. Só pedidos aguardando pagamento podem ser cancelados.</p>
          </ConfirmDialog>
          <ConfirmDialog open={dialog === 'confirm'} title="Confirmar pagamento" confirmLabel="Recebi o PIX" busy={busy} error={actionError} onConfirm={run} onClose={close}>
            <p>
              Confirme só depois de ver {money(data.totalCents)} no extrato do seu banco. Os números do pedido passam a ser do comprador e isso não pode ser desfeito pelo site.
            </p>
            {data.status !== 'PENDING' && <p className="text-amber-200">A reserva deste pedido já venceu: se os números foram pegos por outra pessoa, o site escolhe outros livres.</p>}
          </ConfirmDialog>
          <ConfirmDialog open={dialog === 'refunded'} title="Marcar como reembolsado" confirmLabel="Já reembolsei" busy={busy} error={actionError} onConfirm={run} onClose={close}>
            <p>
              Confirme apenas se o reembolso de <strong className="text-ink">{money(data.totalCents)}</strong> já foi feito no Mercado Pago. Esta ação apenas atualiza o status aqui; ela não devolve o dinheiro.
            </p>
          </ConfirmDialog>
        </>
      )}
    </div>
  );
}
