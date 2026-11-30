import { Crown, Heart, Sparkles } from 'lucide-react';
import type { SiteSettings } from '@/lib/types';

export function Hero({ site }: { site: SiteSettings }) {
  if (site.heroImageUrl && !site.heroShowText) {
    return (
      <section className="relative isolate overflow-hidden border-b border-accent/15" aria-label={site.heroTitle || site.name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={site.heroImageUrl} alt={site.heroTitle || site.name} className="block h-auto max-h-[36rem] w-full object-cover object-center" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-bg to-transparent" aria-hidden />
      </section>
    );
  }
  return (
    <section className="relative isolate overflow-hidden border-b border-accent/15" aria-label={site.heroTitle || site.name}>
      {site.heroImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.heroImageUrl} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-center" />
      ) : (
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_40%,rgb(var(--c-primary)/0.55),transparent_60%),radial-gradient(ellipse_at_80%_20%,rgb(var(--c-accent)/0.35),transparent_55%)]" aria-hidden>
          <Heart className="absolute left-[6%] top-[18%] h-10 w-10 text-accent/60" />
          <Crown className="absolute left-[32%] top-[12%] h-14 w-14 text-accent/50" />
          <Heart className="absolute left-[60%] top-[60%] h-8 w-8 text-accent/40" />
          <Sparkles className="absolute left-[18%] top-[65%] h-8 w-8 text-soft/50" />
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-bg/30 via-bg/10 to-bg/85" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-bg to-transparent" aria-hidden />

      <div className="mx-auto flex min-h-[19rem] max-w-7xl items-center justify-end px-4 py-10 sm:min-h-[24rem]">
        <div className="flex max-w-xl flex-col items-center text-center">
          {site.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={site.logoUrl} alt="" className="h-24 w-24 object-contain drop-shadow-[0_0_20px_rgb(var(--c-accent)/0.8)] sm:h-32 sm:w-32" />
          ) : null}
          <p className="neon-text font-display text-3xl font-bold tracking-[0.25em] text-ink sm:whitespace-nowrap sm:text-5xl">{site.name}</p>
          {site.heroScript && <h1 className="neon-text neon-pulse -mt-1 font-script text-6xl leading-tight text-ink sm:text-7xl">{site.heroScript}</h1>}
          {site.heroCaption && (
            <p className="mt-1 text-lg text-ink/90 sm:text-xl">
              {site.heroCaption}
              <span className="mx-auto mt-1 block h-1 w-2/3 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent" aria-hidden />
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
