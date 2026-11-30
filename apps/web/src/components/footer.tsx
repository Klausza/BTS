'use client';

import { Heart, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useSite } from './providers';

export function Footer() {
  const site = useSite();
  const { contact, legal } = site;
  return (
    <footer className="mt-16 border-t border-accent/15">
      {site.footerImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.footerImageUrl} alt={site.footerQuote ?? site.name} className="block w-full" />
      ) : (
      <div className="relative overflow-hidden bg-gradient-to-b from-bg to-surface/60">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[radial-gradient(ellipse_at_bottom,rgb(var(--c-primary)/0.45),transparent_70%)]" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 py-10 text-center md:grid-cols-3 md:text-left">
          <div className="flex flex-col items-center gap-2 md:items-start">
            {site.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={site.logoUrl} alt="" className="h-20 w-20 object-contain drop-shadow-[0_0_16px_rgb(var(--c-accent)/0.6)]" />
            ) : (
              <Sparkles className="h-10 w-10 text-accent" />
            )}
            <p className="neon-soft font-display text-2xl font-bold tracking-[0.3em] text-ink">{site.name}</p>
          </div>
          {site.footerScript ? (
            <p className="neon-text neon-pulse flex items-center justify-center gap-3 font-script text-5xl text-ink sm:text-6xl">
              {site.footerScript} <Heart className="h-9 w-9 shrink-0 text-soft drop-shadow-[0_0_8px_rgb(var(--c-accent))]" aria-hidden />
            </p>
          ) : (
            <span />
          )}
          {site.footerQuote && (
            <p className="text-lg text-ink/85 md:text-right">
              “{site.footerQuote}” <Heart className="inline h-4 w-4 text-accent" aria-hidden />
            </p>
          )}
        </div>
      </div>
      )}
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm text-ink/70 md:grid-cols-3">
        <div>
          <p>{site.tagline}</p>
          {(legal.companyName || legal.cnpj) && (
            <p className="mt-2 text-xs text-ink/50">
              {legal.companyName}
              {legal.cnpj && ` · CNPJ ${legal.cnpj}`}
              {legal.address && <><br />{legal.address}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 md:flex-col">
          <Link href="/como-funciona" className="hover:text-soft">Como funciona</Link>
          <Link href="/ganhadores" className="hover:text-soft">Ganhadores</Link>
          <Link href="/termos" className="hover:text-soft">Termos de uso</Link>
          <Link href="/privacidade" className="hover:text-soft">Privacidade (LGPD)</Link>
        </div>
        <div className="flex flex-col gap-2">
          {contact.whatsapp && (
            <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-soft">
              WhatsApp
            </a>
          )}
          {contact.instagram && (
            <a href={`https://instagram.com/${contact.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-soft">
              Instagram {contact.instagram.startsWith('@') ? contact.instagram : `@${contact.instagram}`}
            </a>
          )}
          {contact.email && <a href={`mailto:${contact.email}`} className="hover:text-soft">{contact.email}</a>}
          <p className="text-xs text-ink/50">Proibida a participação de menores de 18 anos. Jogue com responsabilidade.</p>
        </div>
      </div>
      {site.footerNote && <p className="mx-auto max-w-7xl px-4 pb-8 text-xs text-ink/40">{site.footerNote}</p>}
    </footer>
  );
}
