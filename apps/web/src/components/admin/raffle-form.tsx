'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import type { Raffle } from '@/lib/types';
import { ImageManager } from './image-manager';
import { Field, Spinner, Toggle, useToast } from './ui';
import { centsToInput, errMsg, isoToLocalInput, localInputToIso, parseMoneyToCents } from './utils';

type Tier = { minQty: string; percentOff: string };

type FormState = {
  title: string;
  subtitle: string;
  prize: string;
  description: string;
  images: string[];
  totalNumbers: string;
  price: string;
  minPerOrder: string;
  maxPerOrder: string;
  reservationMinutes: string;
  tiers: Tier[];
  quick: string;
  salesStartAt: string;
  salesEndAt: string;
  drawAt: string;
  legalAuthorization: string;
  drawRules: string;
  featured: boolean;
};

const EMPTY: FormState = {
  title: '',
  subtitle: '',
  prize: '',
  description: '',
  images: [],
  totalNumbers: '1000',
  price: '5,00',
  minPerOrder: '1',
  maxPerOrder: '500',
  reservationMinutes: '30',
  tiers: [],
  quick: '5, 10, 25, 50, 100',
  salesStartAt: '',
  salesEndAt: '',
  drawAt: '',
  legalAuthorization: '',
  drawRules: '',
  featured: false,
};

function fromRaffle(r: Raffle): FormState {
  return {
    title: r.title,
    subtitle: r.subtitle ?? '',
    prize: r.prize,
    description: r.description ?? '',
    images: r.images,
    totalNumbers: String(r.totalNumbers),
    price: centsToInput(r.priceCents),
    minPerOrder: String(r.minPerOrder),
    maxPerOrder: String(r.maxPerOrder),
    reservationMinutes: String(r.reservationMinutes),
    tiers: r.discountTiers.map((t) => ({ minQty: String(t.minQty), percentOff: String(t.percentOff) })),
    quick: r.quickBuyOptions.join(', '),
    salesStartAt: isoToLocalInput(r.salesStartAt),
    salesEndAt: isoToLocalInput(r.salesEndAt),
    drawAt: isoToLocalInput(r.drawAt),
    legalAuthorization: r.legalAuthorization ?? '',
    drawRules: r.drawRules ?? '',
    featured: r.featured,
  };
}

const intOf = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
const numOf = (s: string) => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : NaN);

function parseQuick(s: string): number[] {
  return s
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(intOf);
}

type Built = { payload: Record<string, unknown> | null; errors: Record<string, string> };

function build(f: FormState): Built {
  const e: Record<string, string> = {};
  const title = f.title.trim();
  if (title.length < 3 || title.length > 120) e.title = 'Entre 3 e 120 caracteres.';
  if (f.subtitle.trim().length > 160) e.subtitle = 'Máximo de 160 caracteres.';
  const prize = f.prize.trim();
  if (prize.length < 3 || prize.length > 500) e.prize = 'Entre 3 e 500 caracteres.';
  const description = f.description.trim();
  if (description.length < 10) e.description = 'Descreva a rifa com pelo menos 10 caracteres.';

  const total = intOf(f.totalNumbers);
  if (!(total >= 10 && total <= 1_000_000)) e.totalNumbers = 'Entre 10 e 1.000.000.';
  const priceCents = parseMoneyToCents(f.price);
  if (priceCents === null || priceCents < 1 || priceCents > 100_000_000) e.price = 'Informe um valor válido, ex.: 5,00.';

  const min = intOf(f.minPerOrder);
  const max = intOf(f.maxPerOrder);
  if (!(min >= 1 && min <= 10_000)) e.minPerOrder = 'Entre 1 e 10.000.';
  if (!(max >= 1 && max <= 10_000)) e.maxPerOrder = 'Entre 1 e 10.000.';
  if (!e.minPerOrder && !e.maxPerOrder) {
    if (min > max) e.maxPerOrder = 'Máximo menor que o mínimo.';
    else if (!e.totalNumbers && max > total) e.maxPerOrder = 'Máximo maior que o total de números.';
  }
  const reservation = intOf(f.reservationMinutes);
  if (!(reservation >= 5 && reservation <= 1440)) e.reservationMinutes = 'Entre 5 e 1440 minutos (30+ com Mercado Pago).';

  const tiers = f.tiers.map((t) => ({ minQty: intOf(t.minQty), percentOff: numOf(t.percentOff) }));
  if (tiers.some((t) => !(t.minQty >= 2) || !(t.percentOff >= 0.5 && t.percentOff <= 90))) e.tiers = 'Cada faixa precisa de quantidade mínima 2+ e desconto entre 0,5% e 90%.';
  else if (new Set(tiers.map((t) => t.minQty)).size !== tiers.length) e.tiers = 'Há faixas com a mesma quantidade.';
  else if (tiers.length > 10) e.tiers = 'No máximo 10 faixas.';

  const quick = parseQuick(f.quick);
  if (quick.length > 6) e.quick = 'No máximo 6 opções.';
  else if (quick.some((q) => !(q >= 1 && q <= 10_000))) e.quick = 'Use números inteiros separados por vírgula.';

  if (f.images.length > 10) e.images = 'No máximo 10 imagens.';
  if (f.legalAuthorization.trim().length > 120) e.legalAuthorization = 'Máximo de 120 caracteres.';

  const salesStartAt = localInputToIso(f.salesStartAt);
  const salesEndAt = localInputToIso(f.salesEndAt);
  if (salesStartAt && salesEndAt && new Date(salesEndAt) <= new Date(salesStartAt)) e.salesEndAt = 'O fim das vendas deve ser depois do início.';
  const drawAt = localInputToIso(f.drawAt);
  if (salesEndAt && drawAt && new Date(drawAt) < new Date(salesEndAt)) e.drawAt = 'O sorteio deve ser depois do fim das vendas.';

  if (Object.keys(e).length) return { payload: null, errors: e };
  return {
    errors: e,
    payload: {
      title,
      subtitle: f.subtitle.trim() || null,
      description,
      prize,
      images: f.images,
      totalNumbers: total,
      priceCents,
      minPerOrder: min,
      maxPerOrder: max,
      reservationMinutes: reservation,
      discountTiers: tiers,
      quickBuyOptions: quick,
      salesStartAt,
      salesEndAt,
      drawAt,
      legalAuthorization: f.legalAuthorization.trim() || null,
      drawRules: f.drawRules.trim() || null,
      featured: f.featured,
    },
  };
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-ink/60">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function RaffleForm({ raffle, onSaved }: { raffle?: Raffle; onSaved?: (r: Raffle) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState<FormState>(() => (raffle ? fromRaffle(raffle) : EMPTY));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const locked = !!raffle && raffle.status !== 'DRAFT';
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const text = (k: 'title' | 'subtitle' | 'prize' | 'description' | 'totalNumbers' | 'price' | 'minPerOrder' | 'maxPerOrder' | 'reservationMinutes' | 'quick' | 'salesStartAt' | 'salesEndAt' | 'drawAt' | 'legalAuthorization' | 'drawRules') => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value),
  });

  const unit = parseMoneyToCents(f.price);
  const exampleTiers = useMemo(
    () =>
      f.tiers.map((t) => {
        const q = intOf(t.minQty);
        const p = numOf(t.percentOff);
        if (unit === null || !(q >= 2) || !(p > 0)) return null;
        const gross = unit * q;
        return `${q} números: ${money(gross - Math.floor((gross * p) / 100))} (em vez de ${money(gross)})`;
      }),
    [f.tiers, unit],
  );

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (saving) return;
    setServerError(null);
    const { payload, errors: errs } = build(f);
    setErrors(errs);
    if (!payload) {
      toast('Corrija os campos destacados.', 'err');
      document.querySelector('[data-invalid="true"]')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (locked && raffle) {
      payload.totalNumbers = raffle.totalNumbers;
      payload.priceCents = raffle.priceCents;
    }
    setSaving(true);
    try {
      const saved = raffle
        ? await api<Raffle>(`/admin/raffles/${raffle.id}`, { method: 'PATCH', body: payload })
        : await api<Raffle>('/admin/raffles', { method: 'POST', body: payload });
      toast(raffle ? 'Rifa atualizada.' : 'Rifa criada como rascunho.');
      if (raffle) onSaved?.(saved);
      else router.push(`/admin/rifas/${saved.id}`);
    } catch (e) {
      setServerError(errMsg(e));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) => errors[k];
  const invalid = (k: string) => (err(k) ? { 'aria-invalid': true, 'data-invalid': true } : {});

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {serverError && (
        <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200 ring-1 ring-rose-400/30">
          {serverError}
        </p>
      )}

      <Section title="Informações">
        <Field label="Título" error={err('title')} className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={120} {...text('title')} {...invalid('title')} />}
        </Field>
        <Field label="Subtítulo" error={err('subtitle')} hint="Opcional." className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={160} {...text('subtitle')} {...invalid('subtitle')} />}
        </Field>
        <Field label="Prêmio" error={err('prize')} className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={500} {...text('prize')} {...invalid('prize')} />}
        </Field>
        <Field label="Descrição" error={err('description')} className="sm:col-span-2">
          {(id) => <textarea id={id} className="input min-h-32" {...text('description')} {...invalid('description')} />}
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={f.featured} onChange={(v) => set('featured', v)} label="Destacar na página inicial" />
        </div>
      </Section>

      <Section title="Imagens" hint="A primeira imagem é a capa.">
        <div className="sm:col-span-2" {...invalid('images')}>
          <ImageManager images={f.images} onChange={(v) => set('images', v)} />
          {err('images') && <p className="mt-1 text-xs text-rose-300">{err('images')}</p>}
        </div>
      </Section>

      <Section title="Números e preço">
        {locked && (
          <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-100 ring-1 ring-amber-300/30 sm:col-span-2">
            Total de números e preço só podem ser alterados enquanto a rifa é rascunho, para não afetar números já vendidos ou reservados.
          </p>
        )}
        <Field label="Total de números" error={err('totalNumbers')} hint="De 10 a 1.000.000. Numeração começa em 0.">
          {(id) => <input id={id} className="input" inputMode="numeric" disabled={locked} {...text('totalNumbers')} {...invalid('totalNumbers')} />}
        </Field>
        <Field label="Preço por número (R$)" error={err('price')}>
          {(id) => <input id={id} className="input" inputMode="decimal" placeholder="5,00" disabled={locked} {...text('price')} {...invalid('price')} />}
        </Field>
        <Field label="Mínimo por pedido" error={err('minPerOrder')}>
          {(id) => <input id={id} className="input" inputMode="numeric" {...text('minPerOrder')} {...invalid('minPerOrder')} />}
        </Field>
        <Field label="Máximo por pedido" error={err('maxPerOrder')}>
          {(id) => <input id={id} className="input" inputMode="numeric" {...text('maxPerOrder')} {...invalid('maxPerOrder')} />}
        </Field>
        <Field label="Reserva do PIX (minutos)" error={err('reservationMinutes')} hint="Tempo que os números ficam reservados aguardando pagamento.">
          {(id) => <input id={id} className="input" inputMode="numeric" {...text('reservationMinutes')} {...invalid('reservationMinutes')} />}
        </Field>
        <Field label="Compra rápida" error={err('quick')} hint="Até 6 quantidades separadas por vírgula.">
          {(id) => <input id={id} className="input" placeholder="5, 10, 25, 50, 100" {...text('quick')} {...invalid('quick')} />}
        </Field>
      </Section>

      <section className="card p-4 sm:p-5" {...invalid('tiers')}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Descontos por quantidade</h2>
            <p className="mt-0.5 text-sm text-ink/60">Quem compra a partir da quantidade mínima recebe o percentual de desconto.</p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => set('tiers', [...f.tiers, { minQty: '', percentOff: '' }])} disabled={f.tiers.length >= 10}>
            <Plus className="h-4 w-4" aria-hidden /> Adicionar faixa
          </button>
        </div>
        {f.tiers.length === 0 ? (
          <p className="mt-4 text-sm text-ink/50">Nenhuma faixa de desconto.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {f.tiers.map((t, i) => (
              <li key={i} className="flex flex-wrap items-end gap-3">
                <Field label="A partir de (qtd)" className="w-36">
                  {(id) => <input id={id} className="input" inputMode="numeric" value={t.minQty} onChange={(e) => set('tiers', f.tiers.map((x, k) => (k === i ? { ...x, minQty: e.target.value } : x)))} />}
                </Field>
                <Field label="Desconto (%)" className="w-32">
                  {(id) => <input id={id} className="input" inputMode="decimal" value={t.percentOff} onChange={(e) => set('tiers', f.tiers.map((x, k) => (k === i ? { ...x, percentOff: e.target.value } : x)))} />}
                </Field>
                <p className="min-w-0 flex-1 pb-2.5 text-xs text-ink/60">{exampleTiers[i] ?? 'Preencha para ver um exemplo.'}</p>
                <button type="button" className="btn-danger mb-0.5" onClick={() => set('tiers', f.tiers.filter((_, k) => k !== i))} aria-label={`Remover faixa ${i + 1}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {err('tiers') && <p className="mt-3 text-xs text-rose-300">{err('tiers')}</p>}
      </section>

      <Section title="Datas" hint="Horário de Brasília (America/Sao_Paulo).">
        <Field label="Início das vendas" error={err('salesStartAt')} hint="Opcional. Antes disso a página mostra a contagem regressiva e não vende.">
          {(id) => <input id={id} type="datetime-local" className="input" {...text('salesStartAt')} />}
        </Field>
        <Field label="Fim das vendas" error={err('salesEndAt')} hint="Opcional.">
          {(id) => <input id={id} type="datetime-local" className="input" {...text('salesEndAt')} />}
        </Field>
        <Field label="Data do sorteio" error={err('drawAt')} hint="Opcional.">
          {(id) => <input id={id} type="datetime-local" className="input" {...text('drawAt')} {...invalid('drawAt')} />}
        </Field>
      </Section>

      <Section title="Legal e regulamento">
        <Field label="Certificado de autorização (SPA/MF)" error={err('legalAuthorization')} hint="Obrigatório para abrir as vendas quando a opção de exigir autorização estiver ligada em Configurações." className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={120} placeholder="Ex.: 04.123456/2025" {...text('legalAuthorization')} {...invalid('legalAuthorization')} />}
        </Field>
        <Field label="Regras do sorteio" hint="Exibidas na página pública. Informe como o resultado oficial será usado." className="sm:col-span-2">
          {(id) => <textarea id={id} className="input min-h-28" {...text('drawRules')} />}
        </Field>
      </Section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button type="button" className="btn-ghost" onClick={() => router.push('/admin/rifas')} disabled={saving}>
          Voltar
        </button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving && <Spinner />}
          {raffle ? 'Salvar alterações' : 'Criar rifa'}
        </button>
      </div>
    </form>
  );
}
