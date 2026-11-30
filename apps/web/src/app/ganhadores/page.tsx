import type { Metadata } from 'next';
import { PageTitle } from '@/components/site/ui';
import { WinnerCard, type Winner } from '@/components/site/winners';
import { serverGet } from '@/lib/server';

export const metadata: Metadata = { title: 'Ganhadores' };
export const revalidate = 30;

export default async function WinnersPage() {
  const winners = await serverGet<Winner[]>('/winners');
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <PageTitle title="Ganhadores" subtitle="Todos os sorteios podem ser conferidos por qualquer pessoa. Dados pessoais são parcialmente ocultados." />
      {!winners ? (
        <div className="card p-8 text-center text-ink/60">Não foi possível carregar os ganhadores agora.</div>
      ) : winners.length === 0 ? (
        <div className="card p-10 text-center text-ink/60">Ainda não há sorteios realizados. O primeiro ganhador pode ser você!</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {winners.map((w) => (
            <WinnerCard key={w.raffle.id} w={w} />
          ))}
        </div>
      )}
    </div>
  );
}
