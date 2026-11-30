import type { Metadata } from 'next';
import { PageTitle } from '@/components/site/ui';
import { RaffleCard } from '@/components/site/raffle-card';
import { serverGet } from '@/lib/server';
import type { Raffle } from '@/lib/types';

export const metadata: Metadata = { title: 'Rifas' };
export const revalidate = 30;

export default async function RifasPage() {
  const raffles = (await serverGet<Raffle[]>('/raffles')) ?? [];
  const open = raffles.filter((r) => r.status === 'ACTIVE');
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <PageTitle title="Rifas" subtitle="Escolha uma rifa, reserve seus números e pague por PIX." />
      <h2 className="mb-4 font-display text-xl font-semibold">Vendas abertas</h2>
      {open.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {open.map((r) => (
            <RaffleCard key={r.id} raffle={r} />
          ))}
        </div>
      ) : (
        <div className="card p-8 text-center text-ink/60">Nenhuma rifa com vendas abertas agora.</div>
      )}
    </div>
  );
}
