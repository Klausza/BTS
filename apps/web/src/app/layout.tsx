import type { Metadata, Viewport } from 'next';
import { Great_Vibes, Inter, Kanit } from 'next/font/google';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { Providers } from '@/components/providers';
import { hexToRgbTriplet } from '@/lib/format';
import { getSite } from '@/lib/server';
import './globals.css';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const display = Kanit({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-display', display: 'swap' });
const script = Great_Vibes({ subsets: ['latin'], weight: '400', variable: '--font-script', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
    description: site.heroSubtitle,
    icons: site.logoUrl ? [{ url: site.logoUrl }] : undefined,
  };
}

export const viewport: Viewport = { themeColor: '#10091F', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  const vars = Object.entries(site.colors)
    .map(([k, v]) => `--c-${k}:${hexToRgbTriplet(v)};`)
    .join('');
  return (
    <html lang="pt-BR" className={`${sans.variable} ${display.variable} ${script.variable}`}>
      <head>
        <style>{`:root{${vars}}`}</style>
      </head>
      <body>
        <div className="stars" aria-hidden />
        <Providers site={site}>
          <div className="relative z-10 flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
