const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const money = (cents: number) => brl.format(cents / 100);

/** Exibição começa em 1: o número interno 0 aparece como 01 (ou 001...). */
export const padNumber = (n: number, total: number) => String(n + 1).padStart(String(total).length, '0');

export const dateTime = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—';

export const dateOnly = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';

export function hexToRgbTriplet(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export const ORDER_STATUS: Record<string, { label: string; tone: string }> = {
  PENDING: { label: 'Aguardando pagamento', tone: 'bg-amber-400/15 text-amber-200 ring-amber-300/30' },
  PAID: { label: 'Pago', tone: 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/30' },
  EXPIRED: { label: 'Expirado', tone: 'bg-white/5 text-ink/60 ring-white/10' },
  CANCELLED: { label: 'Cancelado', tone: 'bg-white/5 text-ink/60 ring-white/10' },
  REFUND_REQUIRED: { label: 'Reembolso pendente', tone: 'bg-rose-400/15 text-rose-200 ring-rose-300/30' },
  REFUNDED: { label: 'Reembolsado', tone: 'bg-sky-400/15 text-sky-200 ring-sky-300/30' },
};

export const RAFFLE_STATUS: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: 'Rascunho', tone: 'bg-white/5 text-ink/70 ring-white/10' },
  ACTIVE: { label: 'Vendas abertas', tone: 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/30' },
  CLOSED: { label: 'Vendas encerradas', tone: 'bg-amber-400/15 text-amber-200 ring-amber-300/30' },
  DRAWN: { label: 'Sorteada', tone: 'bg-accent/20 text-soft ring-accent/40' },
  CANCELLED: { label: 'Cancelada', tone: 'bg-rose-400/15 text-rose-200 ring-rose-300/30' },
};

/** Quem comprou sem cadastro recebe um e-mail interno nesse domínio; não tem senha nem e-mail real. */
export const isGuest = (email: string | null | undefined) => !!email && email.endsWith('@convidado.invalid');
