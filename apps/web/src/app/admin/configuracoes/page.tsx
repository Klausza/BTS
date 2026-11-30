'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ImageManager } from '@/components/admin/image-manager';
import { ErrorBox, Field, PageHeader, Skeleton, Spinner, Toggle, useToast } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';
import { errMsg } from '@/components/admin/utils';
import { api } from '@/lib/api';
import type { SiteSettings } from '@/lib/types';

const DEFAULT_COLORS: SiteSettings['colors'] = { bg: '#10091F', surface: '#24113F', primary: '#673AB7', accent: '#A879ED', soft: '#D9C3FF', text: '#F2E9FF' };

const COLOR_LABELS: Record<keyof SiteSettings['colors'], string> = {
  bg: 'Fundo',
  surface: 'Superfície',
  primary: 'Primária',
  accent: 'Destaque',
  soft: 'Suave',
  text: 'Texto',
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const orNull = (s: string | null) => (s && s.trim() ? s.trim() : null);

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-ink/60">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const valid = HEX.test(value);
  return (
    <Field label={label} error={valid ? undefined : 'Use o formato #RRGGBB.'}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input type="color" aria-label={`${label} (seletor)`} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg bg-transparent ring-1 ring-white/10" value={valid ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
          <input id={id} className="input font-mono" value={value} maxLength={7} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-invalid={!valid} />
        </div>
      )}
    </Field>
  );
}

export default function AdminSettingsPage() {
  const toast = useToast();
  const { data, error, reload } = useApi<SiteSettings>('/admin/settings');
  const [s, setS] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data) setS(data);
  }, [data]);

  if (error && !s) return <ErrorBox message={error} onRetry={reload} />;
  if (!s) {
    return (
      <div aria-busy="true" className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const patch = (p: Partial<SiteSettings>) => setS((v) => (v ? { ...v, ...p } : v));
  const setColor = (k: keyof SiteSettings['colors'], v: string) => setS((cur) => (cur ? { ...cur, colors: { ...cur.colors, [k]: v } } : cur));
  const setContact = (k: keyof SiteSettings['contact'], v: string) => setS((cur) => (cur ? { ...cur, contact: { ...cur.contact, [k]: v } } : cur));
  const setLegal = <K extends keyof SiteSettings['legal']>(k: K, v: SiteSettings['legal'][K]) => setS((cur) => (cur ? { ...cur, legal: { ...cur.legal, [k]: v } } : cur));

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (saving) return;
    setSaveError(null);
    if (s.name.trim().length < 2) return setSaveError('Informe o nome do site (mínimo 2 caracteres).');
    if (Object.values(s.colors).some((c) => !HEX.test(c))) return setSaveError('Corrija as cores inválidas (#RRGGBB).');
    setSaving(true);
    try {
      const body: SiteSettings = {
        ...s,
        name: s.name.trim(),
        logoUrl: orNull(s.logoUrl),
        heroImageUrl: orNull(s.heroImageUrl),
        footerQuote: orNull(s.footerQuote),
        footerImageUrl: orNull(s.footerImageUrl),
        contact: { whatsapp: orNull(s.contact.whatsapp), email: orNull(s.contact.email), instagram: orNull(s.contact.instagram) },
        legal: { ...s.legal, companyName: orNull(s.legal.companyName), cnpj: orNull(s.legal.cnpj), address: orNull(s.legal.address) },
        footerNote: orNull(s.footerNote),
        pix: { copyPaste: orNull(s.pix.copyPaste), qrImageUrl: orNull(s.pix.qrImageUrl), receiver: orNull(s.pix.receiver) },
      };
      const saved = await api<SiteSettings>('/admin/settings', { method: 'PUT', body });
      setS(saved);
      toast('Configurações salvas. As cores novas aparecem após recarregar a página.');
    } catch (e) {
      setSaveError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <PageHeader title="Configurações" subtitle="Identidade, cores, contato e textos legais do site." />

      {saveError && (
        <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200 ring-1 ring-rose-400/30">
          {saveError}
        </p>
      )}

      <Section title="Identidade">
        <Field label="Nome do site">{(id) => <input id={id} className="input" maxLength={60} value={s.name} onChange={(e) => patch({ name: e.target.value })} />}</Field>
        <Field label="Slogan">{(id) => <input id={id} className="input" maxLength={160} value={s.tagline} onChange={(e) => patch({ tagline: e.target.value })} />}</Field>
        <Field label="Título da home">{(id) => <input id={id} className="input" maxLength={120} value={s.heroTitle} onChange={(e) => patch({ heroTitle: e.target.value })} />}</Field>
        <Field label="Subtítulo da home">{(id) => <input id={id} className="input" maxLength={300} value={s.heroSubtitle} onChange={(e) => patch({ heroSubtitle: e.target.value })} />}</Field>
        <div className="sm:col-span-2">
          <span className="label">Logo</span>
          <ImageManager images={s.logoUrl ? [s.logoUrl] : []} max={1} onChange={(v) => patch({ logoUrl: v[0] ?? null })} />
        </div>
      </Section>

      <Section title="Banner e rodapé" hint="Use imagem própria ou licenciada (recomendado 1920×600). Sem imagem, o banner mostra o fundo galáxia.">
        <div className="sm:col-span-2">
          <span className="label">Imagem do banner</span>
          <ImageManager images={s.heroImageUrl ? [s.heroImageUrl] : []} max={1} onChange={(v) => patch({ heroImageUrl: v[0] ?? null })} />
        </div>
        <div className="sm:col-span-2">
          <Toggle checked={s.heroShowText} onChange={(v) => patch({ heroShowText: v })} label="Escrever nome e textos sobre o banner" description="Desligue quando a imagem do banner já tiver o nome e as frases desenhados nela." />
        </div>
        <Field label="Texto manuscrito do banner">{(id) => <input id={id} className="input" maxLength={60} value={s.heroScript} onChange={(e) => patch({ heroScript: e.target.value })} />}</Field>
        <Field label="Frase abaixo do banner">{(id) => <input id={id} className="input" maxLength={120} value={s.heroCaption} onChange={(e) => patch({ heroCaption: e.target.value })} />}</Field>
        <Field label="Selo do topo" hint="Aparece ao lado do menu em telas largas.">
          {(id) => <input id={id} className="input" maxLength={40} value={s.headerBadge} onChange={(e) => patch({ headerBadge: e.target.value })} />}
        </Field>
        <Field label="Texto manuscrito do rodapé">{(id) => <input id={id} className="input" maxLength={60} value={s.footerScript} onChange={(e) => patch({ footerScript: e.target.value })} />}</Field>
        <div className="sm:col-span-2">
          <span className="label">Imagem do rodapé</span>
          <ImageManager images={s.footerImageUrl ? [s.footerImageUrl] : []} max={1} onChange={(v) => patch({ footerImageUrl: v[0] ?? null })} />
          <p className="mt-1 text-xs text-ink/55">Quando houver imagem, ela substitui o nome, o texto manuscrito e a frase do rodapé.</p>
        </div>
        <Field label="Frase do rodapé" className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={200} value={s.footerQuote ?? ''} onChange={(e) => patch({ footerQuote: e.target.value })} />}
        </Field>
      </Section>

      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold">Cores</h2>
            <p className="mt-0.5 text-sm text-ink/60">As cores novas aparecem no site depois de recarregar a página.</p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => patch({ colors: DEFAULT_COLORS })}>
            Restaurar paleta padrão
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(COLOR_LABELS) as (keyof SiteSettings['colors'])[]).map((k) => (
            <ColorField key={k} label={COLOR_LABELS[k]} value={s.colors[k]} onChange={(v) => setColor(k, v)} />
          ))}
        </div>
        <div className="mt-5 overflow-hidden rounded-xl ring-1 ring-white/10" aria-label="Pré-visualização da paleta" style={{ background: HEX.test(s.colors.bg) ? s.colors.bg : undefined }}>
          <div className="p-4" style={{ color: HEX.test(s.colors.text) ? s.colors.text : undefined }}>
            <p className="text-xs opacity-70">Pré-visualização</p>
            <div className="mt-2 rounded-lg p-4" style={{ background: HEX.test(s.colors.surface) ? s.colors.surface : undefined }}>
              <p className="font-semibold" style={{ color: HEX.test(s.colors.soft) ? s.colors.soft : undefined }}>
                {s.name || 'Nome do site'}
              </p>
              <p className="mt-1 text-sm">Sua chance entre as estrelas</p>
              <div className="mt-3 flex gap-2">
                <span className="rounded-lg px-3 py-1.5 text-sm font-semibold text-white" style={{ background: HEX.test(s.colors.primary) ? s.colors.primary : undefined }}>
                  Comprar
                </span>
                <span className="rounded-lg px-3 py-1.5 text-sm font-semibold" style={{ background: HEX.test(s.colors.accent) ? s.colors.accent : undefined, color: HEX.test(s.colors.bg) ? s.colors.bg : undefined }}>
                  Destaque
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Section title="PIX para receber" hint="Aparece para o comprador na tela do pedido. Ele paga no seu PIX e você confirma o pedido em Pedidos.">
        <Field label="PIX copia e cola" hint="Cole o código do seu banco (começa com 000201). Sem valor fixo, o comprador digita o valor do pedido." className="sm:col-span-2">
          {(id) => (
            <textarea
              id={id}
              className="input min-h-24 font-mono text-xs"
              maxLength={600}
              value={s.pix.copyPaste ?? ''}
              onChange={(e) => setS((cur) => (cur ? { ...cur, pix: { ...cur.pix, copyPaste: e.target.value } } : cur))}
            />
          )}
        </Field>
        <Field label="Quem recebe" hint="Ex.: Maria Silva · chave e-mail maria@exemplo.com">
          {(id) => (
            <input id={id} className="input" maxLength={160} value={s.pix.receiver ?? ''} onChange={(e) => setS((cur) => (cur ? { ...cur, pix: { ...cur.pix, receiver: e.target.value } } : cur))} />
          )}
        </Field>
        <div>
          <p className="label">Imagem do QR Code (opcional)</p>
          <ImageManager images={s.pix.qrImageUrl ? [s.pix.qrImageUrl] : []} max={1} onChange={(v) => setS((cur) => (cur ? { ...cur, pix: { ...cur.pix, qrImageUrl: v[0] ?? null } } : cur))} />
          <p className="mt-1 text-xs text-ink/55">Sem imagem, o site gera o QR Code a partir do código acima.</p>
        </div>
      </Section>

      <Section title="Contato">
        <Field label="WhatsApp" hint="Com DDI e DDD, ex.: 5511999999999.">
          {(id) => <input id={id} className="input" inputMode="tel" maxLength={30} value={s.contact.whatsapp ?? ''} onChange={(e) => setContact('whatsapp', e.target.value)} />}
        </Field>
        <Field label="E-mail">{(id) => <input id={id} type="email" className="input" maxLength={160} value={s.contact.email ?? ''} onChange={(e) => setContact('email', e.target.value)} />}</Field>
        <Field label="Instagram" hint="Usuário, sem @.">
          {(id) => <input id={id} className="input" maxLength={80} value={s.contact.instagram ?? ''} onChange={(e) => setContact('instagram', e.target.value)} />}
        </Field>
      </Section>

      <Section title="Dados legais">
        <Field label="Razão social">{(id) => <input id={id} className="input" maxLength={160} value={s.legal.companyName ?? ''} onChange={(e) => setLegal('companyName', e.target.value)} />}</Field>
        <Field label="CNPJ">{(id) => <input id={id} className="input" inputMode="numeric" maxLength={20} value={s.legal.cnpj ?? ''} onChange={(e) => setLegal('cnpj', e.target.value)} />}</Field>
        <Field label="Endereço" className="sm:col-span-2">
          {(id) => <input id={id} className="input" maxLength={300} value={s.legal.address ?? ''} onChange={(e) => setLegal('address', e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={s.legal.requireAuthorization} onChange={(v) => setLegal('requireAuthorization', v)} label="Exigir certificado de autorização para abrir vendas" description="Cada rifa só pode ser aberta com o certificado de autorização (SPA/MF) preenchido." />
          {!s.legal.requireAuthorization && (
            <p className="mt-3 flex gap-2 rounded-xl bg-amber-400/10 p-3 text-sm text-amber-100 ring-1 ring-amber-300/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Com esta opção desligada, o sistema deixa de impedir a abertura de rifas sem autorização. Cumprir a legislação de promoções comerciais e sorteios é de responsabilidade exclusiva do operador.
            </p>
          )}
        </div>
        <Field label="Termos de uso" className="sm:col-span-2">
          {(id) => <textarea id={id} className="input min-h-40" value={s.legal.termsText} onChange={(e) => setLegal('termsText', e.target.value)} />}
        </Field>
        <Field label="Política de privacidade" className="sm:col-span-2">
          {(id) => <textarea id={id} className="input min-h-40" value={s.legal.privacyText} onChange={(e) => setLegal('privacyText', e.target.value)} />}
        </Field>
      </Section>

      <Section title="Rodapé">
        <Field label="Nota de rodapé" className="sm:col-span-2">
          {(id) => <textarea id={id} className="input min-h-20" maxLength={500} value={s.footerNote ?? ''} onChange={(e) => patch({ footerNote: e.target.value })} />}
        </Field>
      </Section>

      <div className="sticky bottom-3 z-20 flex justify-end">
        <button type="submit" className="btn-primary shadow-xl" disabled={saving}>
          {saving && <Spinner />}
          Salvar configurações
        </button>
      </div>
    </form>
  );
}
