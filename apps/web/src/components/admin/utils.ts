export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function parseMoneyToCents(input: string): number | null {
  const s = input.replace(/[R$\s]/g, '');
  if (!s) return null;
  const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(norm);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

const SP_OFFSET_MS = 3 * 60 * 60 * 1000;

export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? '' : new Date(t - SP_OFFSET_MS).toISOString().slice(0, 16);
}

export function localInputToIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(`${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export const maskCpf = (cpf: string | null) => {
  const d = (cpf ?? '').replace(/\D/g, '');
  return d.length === 11 ? `***.${d.slice(3, 6)}.***-**` : '—';
};

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado.');
