import type { SiteSettings } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/** Leitura pública no servidor (SSR). Falha de rede não derruba a página. */
export async function serverGet<T>(path: string, revalidate = 30): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const DEFAULT_SITE: SiteSettings = {
  name: 'BTS GALAXY',
  tagline: 'Rifas online com sorteio auditável',
  logoUrl: null,
  heroTitle: 'Sua chance entre as estrelas',
  heroSubtitle: 'Escolha seus números, pague por PIX em segundos e acompanhe o sorteio com transparência total.',
  heroImageUrl: null,
  heroShowText: true,
  footerImageUrl: null,
  heroScript: 'Rifa Especial',
  heroCaption: 'Concorra a um prêmio incrível!',
  headerBadge: 'Boa sorte! 💜',
  footerScript: 'Purple You',
  footerQuote: 'Sempre juntos, em todas as nossas fases.',
  colors: { bg: '#10091F', surface: '#24113F', primary: '#673AB7', accent: '#A879ED', soft: '#D9C3FF', text: '#F2E9FF' },
  contact: { whatsapp: null, email: null, instagram: null },
  legal: { companyName: null, cnpj: null, address: null, requireAuthorization: true, termsText: '', privacyText: '' },
  footerNote: null,
  pix: { copyPaste: null, qrImageUrl: null, receiver: null },
};

export async function getSite() {
  return (await serverGet<SiteSettings>('/settings')) ?? DEFAULT_SITE;
}
