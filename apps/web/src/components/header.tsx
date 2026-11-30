'use client';

import { Bell, CircleHelp, Gift, Home, LogOut, Menu, Shield, Sparkles, Trophy, User, X } from 'lucide-react';
import Link from 'next/link';
import { isGuest } from '@/lib/format';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession, useSite } from './providers';

const NAV = [
  { href: '/', label: 'Início', Icon: Home },
  { href: '/#sobre', label: 'Sobre a Rifa', Icon: Trophy },
  { href: '/rifas', label: 'Prêmios', Icon: Gift },
  { href: '/ganhadores', label: 'Ganhadores', Icon: Sparkles },
  { href: '/como-funciona', label: 'Dúvidas', Icon: CircleHelp },
];

export function Header() {
  const site = useSite();
  const { me, logout } = useSession();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!me) return setUnread(0);
    const load = () =>
      api<{ unread: number }>('/me/notifications')
        .then((r) => setUnread(r.unread))
        .catch(() => null);
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [me, path]);

  const signOut = async () => {
    await logout();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center gap-4 px-4">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5 font-display text-xl font-bold tracking-[0.2em] text-soft">
          {site.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={site.logoUrl} alt="" className="h-11 w-auto object-contain drop-shadow-[0_0_10px_rgb(var(--c-accent)/0.7)]" />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent shadow-glow transition group-hover:brightness-110">
              <Sparkles className="h-5 w-5 text-white" />
            </span>
          )}
          <span className="neon-soft max-w-[11rem] truncate text-ink">{site.name}</span>
        </Link>

        <nav className="mx-auto hidden items-center gap-1 rounded-full bg-surface/60 p-1 ring-1 ring-accent/20 lg:flex" aria-label="Principal">
          {NAV.map(({ href, label, Icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-soft ${active ? 'bg-gradient-to-r from-primary to-accent text-white shadow-glow' : 'text-ink/75 hover:bg-white/5 hover:text-ink'}`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-accent'}`} /> {label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {site.headerBadge && (
            <span className="hidden whitespace-nowrap rounded-full bg-accent/10 px-4 py-2 text-sm font-medium text-soft ring-1 ring-accent/40 2xl:inline">{site.headerBadge}</span>
          )}
          {me ? (
            <div className="flex items-center gap-1 rounded-full bg-surface/60 p-1 ring-1 ring-accent/20">
              {me.role === 'ADMIN' && (
                <Link href="/admin" className="hidden h-9 w-9 place-items-center rounded-full text-ink/75 transition hover:bg-white/10 hover:text-ink sm:grid" title="Painel administrativo" aria-label="Painel administrativo">
                  <Shield className="h-4 w-4" />
                </Link>
              )}
              <Link href="/minha-conta/notificacoes" className="relative grid h-9 w-9 place-items-center rounded-full text-ink/75 transition hover:bg-white/10 hover:text-ink" aria-label="Notificações">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-bg">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <Link href="/minha-conta" className="hidden items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold transition hover:bg-white/10 sm:flex" title="Minha conta">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-xs font-bold text-white">
                  {me.name.trim()[0]?.toUpperCase() ?? <User className="h-3.5 w-3.5" />}
                </span>
                <span className="max-w-[8rem] truncate">{me.name.split(' ')[0]}</span>
              </Link>
              {!isGuest(me.email) && (
                <button className="hidden h-9 w-9 place-items-center rounded-full text-ink/75 transition hover:bg-rose-500/15 hover:text-rose-200 sm:grid" aria-label="Sair" title="Sair" onClick={signOut}>
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <>
              <Link href={`/entrar?voltar=${encodeURIComponent(path)}`} className="btn-ghost hidden sm:inline-flex">
                Entrar
              </Link>
            </>
          )}
          <button className="btn-ghost !rounded-full !px-3 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div className="h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" aria-hidden />
      {open && (
        <nav className="flex flex-col gap-1 border-t border-accent/15 px-4 py-3 lg:hidden" aria-label="Menu">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-white/5">
              <Icon className="h-4 w-4 text-accent" /> {label}
            </Link>
          ))}
          {me ? (
            <>
              <Link href="/minha-conta" className="rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-white/5">
                Minha conta
              </Link>
              {me.role === 'ADMIN' && (
                <Link href="/admin" className="rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-white/5">
                  Painel administrativo
                </Link>
              )}
              {!isGuest(me.email) && (
                <button className="rounded-lg px-3 py-2 text-left text-sm text-ink/80 hover:bg-white/5" onClick={signOut}>
                  Sair
                </button>
              )}
            </>
          ) : (
            <Link href="/entrar" className="rounded-lg px-3 py-2 text-sm text-ink/80 hover:bg-white/5">
              Entrar
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
