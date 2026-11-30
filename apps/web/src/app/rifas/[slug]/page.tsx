import { ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Features } from '@/components/site/features';
import { RaffleStage } from '@/components/site/purchase-panel';
import { RAFFLE_STATUS } from '@/lib/format';
import { serverGet } from '@/lib/server';
import type { Raffle } from '@/lib/types';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const r = await serverGet<Raffle>(`/raffles/${encodeURIComponent(slug)}`, 30);
  return r ? { title: r.title, description: r.subtitle ?? r.prize } : { title: 'Rifa' };
}

export default async function RafflePage({ params }: Params) {
  const { slug } = await params;
  const raffle = await serverGet<Raffle>(`/raffles/${encodeURIComponent(slug)}`, 5);
  if (!raffle) notFound();
  const st = RAFFLE_STATUS[raffle.status];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <header>
        <nav className="mb-3 text-sm text-ink/55" aria-label="Navegação">
          <Link href="/rifas" className="hover:text-soft">
            Prêmios
          </Link>{' '}
          / <span className="text-ink/80">{raffle.title}</span>
        </nav>
        <span className={`badge ${st.tone}`}>{st.label}</span>
        <h1 className="neon-soft mt-2 font-display text-3xl font-bold sm:text-4xl">{raffle.title}</h1>
      </header>

      <RaffleStage raffle={raffle} />
      <Features raffleId={raffle.id} />

      <div className="grid gap-6 lg:grid-cols-2">
        {raffle.description && (
          <section className="panel p-5">
            <h2 className="mb-3 font-display text-xl font-semibold">Descrição</h2>
            <p className="whitespace-pre-line leading-relaxed text-ink/80">{raffle.description}</p>
          </section>
        )}
        {raffle.drawRules && (
          <section className="panel p-5">
            <h2 className="mb-3 font-display text-xl font-semibold">Regras do sorteio</h2>
            <p className="whitespace-pre-line leading-relaxed text-ink/80">{raffle.drawRules}</p>
          </section>
        )}
        <section className="panel p-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <ShieldCheck className="h-5 w-5 text-accent" /> Sorteio auditável
          </h2>
          <p className="mt-2 text-sm text-ink/70">
            Antes das vendas começarem, publicamos o hash de uma semente secreta. Depois do sorteio, a semente é revelada e qualquer pessoa pode conferir que o resultado não foi alterado.
          </p>
          <p className="label mt-4">Hash da semente (SHA-256)</p>
          <code className="block break-all rounded-lg bg-bg/70 p-3 text-xs text-soft">{raffle.drawSeedHash}</code>
          <Link href={`/sorteio/${raffle.id}`} className="btn-ghost mt-4">
            Ver auditoria do sorteio
          </Link>
        </section>
        {raffle.legalAuthorization && (
          <section className="panel flex gap-3 p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <p className="text-sm">
              <span className="font-semibold">Certificado de autorização:</span> {raffle.legalAuthorization}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
