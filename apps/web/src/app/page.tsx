import { Features } from '@/components/site/features';
import { Hero } from '@/components/site/hero';
import { RaffleStage } from '@/components/site/purchase-panel';
import { getSite, serverGet } from '@/lib/server';
import type { Raffle } from '@/lib/types';

export const revalidate = 30;

export default async function Home() {
  const [site, raffles] = await Promise.all([getSite(), serverGet<Raffle[]>('/raffles')]);
  const list = raffles ?? [];
  const open = list.filter((r) => r.status === 'ACTIVE').sort((a, b) => Number(b.featured) - Number(a.featured));
  const main = open[0] ? await serverGet<Raffle>(`/raffles/${open[0].id}`, 5) : null;

  return (
    <>
      <Hero site={site} />

      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-2">
        {main ? (
          <>
            <RaffleStage raffle={main} />
            <Features raffleId={main.id} />
          </>
        ) : (
          <div className="panel p-10 text-center text-ink/70">
            {raffles ? 'Nenhuma rifa com vendas abertas no momento. Volte em breve!' : 'Não foi possível carregar as rifas agora. Tente novamente em instantes.'}
          </div>
        )}
      </div>

    </>
  );
}
