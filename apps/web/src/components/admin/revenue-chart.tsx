import { money } from '@/lib/format';

export type DailyPoint = { day: string; cents: number; orders: number };

const label = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export function RevenueChart({ data }: { data: DailyPoint[] }) {
  const max = Math.max(1, ...data.map((d) => d.cents));
  const total = data.reduce((s, d) => s + d.cents, 0);
  if (!data.length) return <p className="py-10 text-center text-sm text-ink/60">Sem dados no período.</p>;
  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm text-ink/70">
        <span>Receita diária (30 dias)</span>
        <span className="font-semibold text-ink">{money(total)}</span>
      </figcaption>
      <div className="flex h-44 items-end gap-[3px]" role="img" aria-label={`Receita diária dos últimos 30 dias, total ${money(total)}, máximo ${money(max)} em um dia`}>
        {data.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${label(d.day)}: ${money(d.cents)} · ${d.orders} pedido(s)`}>
            <div className="w-full rounded-t bg-gradient-to-t from-primary to-accent transition group-hover:brightness-125" style={{ height: `${d.cents > 0 ? Math.max(3, (d.cents / max) * 100) : 1}%`, opacity: d.cents > 0 ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink/50">
        <span>{label(data[0].day)}</span>
        <span>pico {money(max)}</span>
        <span>{label(data[data.length - 1].day)}</span>
      </div>
    </figure>
  );
}
