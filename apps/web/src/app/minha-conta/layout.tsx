'use client';

import { Bell, Receipt, Ticket, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Skeleton } from '@/components/site/ui';
import { useSession } from '@/components/providers';

const TABS = [
  { href: '/minha-conta', label: 'Meus números', Icon: Ticket },
  { href: '/minha-conta/pedidos', label: 'Pedidos', Icon: Receipt },
  { href: '/minha-conta/notificacoes', label: 'Notificações', Icon: Bell },
  { href: '/minha-conta/perfil', label: 'Perfil', Icon: UserRound },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const { me, loading } = useSession();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!loading && !me) router.replace(`/entrar?voltar=${encodeURIComponent(path)}`);
  }, [loading, me, path, router]);

  if (!me) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12">
        <Skeleton className="h-28" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  const first = me.name.trim().split(/\s+/)[0] || me.name;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <header className="panel relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/20 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent font-display text-2xl font-bold text-white shadow-glow" aria-hidden>
            {first.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.2em] text-soft/70">Minha área</p>
            <h1 className="truncate font-display text-2xl font-bold sm:text-3xl">
              Olá, <span className="text-gradient">{first}</span>
            </h1>
            <p className="text-sm text-ink/60">Acompanhe seus números, pedidos e avisos do sorteio.</p>
          </div>
        </div>

        <nav className="relative mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-bg/50 p-1.5 ring-1 ring-white/10 sm:grid-cols-4" aria-label="Minha conta">
          {TABS.map(({ href, label, Icon }) => {
            const on = path === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? 'page' : undefined}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-soft ${
                  on ? 'bg-gradient-to-r from-primary to-accent text-white shadow-glow' : 'text-ink/70 hover:bg-white/5 hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>
      <div className="mt-8">{children}</div>
    </div>
  );
}
