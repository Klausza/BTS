import { Gift, Heart, ShieldCheck, Zap } from 'lucide-react';
import Link from 'next/link';

export function Features({ raffleId }: { raffleId?: string }) {
  const items = [
    { Icon: Zap, title: 'Pagamento via Pix', text: 'Rápido e seguro', href: '/como-funciona' },
    { Icon: ShieldCheck, title: 'Site seguro', text: 'Seus dados protegidos', href: '/privacidade' },
    { Icon: Gift, title: 'Sorteio transparente', text: 'Confira o resultado você mesmo', href: raffleId ? `/sorteio/${raffleId}` : '/como-funciona' },
    { Icon: Heart, title: 'Boa sorte!', text: 'Torcemos por você', href: '/ganhadores' },
  ];
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ Icon, title, text, href }) => (
        <li key={title}>
          <Link href={href} className="panel group flex h-full items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5 hover:ring-accent/50">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent shadow-glow transition group-hover:brightness-110">
              <Icon className="h-6 w-6 text-white" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-ink/65">{text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
