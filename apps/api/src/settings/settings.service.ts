import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../prisma.service';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor no formato #RRGGBB');
const optText = (max: number) => z.string().trim().max(max).nullable().optional();

export const siteSchema = z.object({
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(160),
  logoUrl: optText(500),
  heroTitle: z.string().trim().max(120),
  heroSubtitle: z.string().trim().max(300),
  heroImageUrl: optText(500),
  heroShowText: z.boolean(),
  footerImageUrl: optText(500),
  heroScript: z.string().trim().max(60),
  heroCaption: z.string().trim().max(120),
  headerBadge: z.string().trim().max(40),
  footerScript: z.string().trim().max(60),
  footerQuote: optText(200),
  colors: z.object({ bg: hex, surface: hex, primary: hex, accent: hex, soft: hex, text: hex }),
  contact: z.object({ whatsapp: optText(30), email: optText(160), instagram: optText(80) }),
  legal: z.object({
    companyName: optText(160),
    cnpj: optText(20),
    address: optText(300),
    requireAuthorization: z.boolean(),
    termsText: z.string().max(50_000),
    privacyText: z.string().max(50_000),
  }),
  footerNote: optText(500),
  pix: z
    .object({ copyPaste: optText(600), qrImageUrl: optText(500), receiver: optText(160) })
    .default({ copyPaste: null, qrImageUrl: null, receiver: null }),
});

export type SiteSettings = z.infer<typeof siteSchema>;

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
  legal: {
    companyName: null,
    cnpj: null,
    address: null,
    requireAuthorization: true,
    termsText:
      'Ao participar você declara ter 18 anos ou mais. Cada rifa só é vendida com o certificado de autorização informado na página da campanha. ' +
      'Números reservados e não pagos dentro do prazo são liberados automaticamente. O sorteio segue o regulamento de cada campanha e pode ser conferido publicamente na página do sorteio.',
    privacyText:
      'Tratamos seus dados pessoais (nome, CPF, e-mail e telefone) conforme a Lei 13.709/2018 (LGPD), apenas para identificar o participante, processar pagamentos, ' +
      'entregar prêmios e cumprir obrigações legais. Você pode pedir acesso, correção ou exclusão dos seus dados pelos nossos canais de contato.',
  },
  footerNote: null,
  pix: { copyPaste: null, qrImageUrl: null, receiver: null },
};

@Injectable()
export class SettingsService {
  private cache: { value: SiteSettings; at: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async site(): Promise<SiteSettings> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const row = await this.prisma.setting.findUnique({ where: { key: 'site' } });
    const parsed = siteSchema.safeParse({ ...DEFAULT_SITE, ...((row?.value as object) ?? {}) });
    const value = parsed.success ? parsed.data : DEFAULT_SITE;
    this.cache = { value, at: Date.now() };
    return value;
  }

  async saveSite(value: SiteSettings) {
    await this.prisma.setting.upsert({ where: { key: 'site' }, create: { key: 'site', value }, update: { value } });
    this.cache = null;
    return this.site();
  }
}
