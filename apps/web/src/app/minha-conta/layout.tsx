'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Skeleton } from '@/components/site/ui';
import { useSession } from '@/components/providers';

const TABS = [
  { href: '/minha-conta', label: 'Meus números' },
  { href: '/minha-conta/pedidos', label: 'Pedidos' },
  { href: '/minha-conta/notificacoes', label: 'Notificações' },
  { href: '/minha-conta/perfil', label: 'Perfil' },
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
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">Olá, {me.name.split(' ')[0]}</h1>
      <nav className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-white/10 px-4" aria-label="Minha conta">
        {TABS.map((t) => {
          const on = path === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:text-soft ${on ? 'border-accent text-soft' : 'border-transparent text-ink/65 hover:text-ink'}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-8">{children}</div>
    </div>
  );
}
