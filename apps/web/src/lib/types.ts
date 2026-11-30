export type SiteSettings = {
  name: string;
  tagline: string;
  logoUrl: string | null;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string | null;
  heroShowText: boolean;
  footerImageUrl: string | null;
  heroScript: string;
  heroCaption: string;
  headerBadge: string;
  footerScript: string;
  footerQuote: string | null;
  colors: { bg: string; surface: string; primary: string; accent: string; soft: string; text: string };
  contact: { whatsapp: string | null; email: string | null; instagram: string | null };
  pix: { copyPaste: string | null; qrImageUrl: string | null; receiver: string | null };
  legal: {
    companyName: string | null;
    cnpj: string | null;
    address: string | null;
    requireAuthorization: boolean;
    termsText: string;
    privacyText: string;
  };
  footerNote: string | null;
};

export type DiscountTier = { minQty: number; percentOff: number };

export type RaffleStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'DRAWN' | 'CANCELLED';

export type Raffle = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  prize: string;
  images: string[];
  totalNumbers: number;
  priceCents: number;
  minPerOrder: number;
  maxPerOrder: number;
  reservationMinutes: number;
  discountTiers: DiscountTier[];
  quickBuyOptions: number[];
  status: RaffleStatus;
  salesStartAt: string | null;
  salesEndAt: string | null;
  drawAt: string | null;
  legalAuthorization: string | null;
  drawRules: string | null;
  soldCount: number;
  reservedCount?: number;
  featured: boolean;
  drawSeedHash: string;
  createdAt: string;
  draw?: { winningNumber: number; performedAt?: string } | null;
};

export type OrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'REFUND_REQUIRED' | 'REFUNDED';

export type OrderView = {
  id: string;
  code: string;
  status: OrderStatus;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  provider: string;
  pixCode: string | null;
  note: string | null;
  raffle: { id: string; title: string; slug: string; totalNumbers: number; images: string[]; status: RaffleStatus };
  numbers: number[];
  numbersLabel: string[];
};

export type Me = {
  id: string;
  name: string;
  email: string;
  cpf: string | null;
  phone: string | null;
  role: 'USER' | 'ADMIN';
  birthDate: string | null;
  createdAt: string;
};

export type DrawInfo = {
  raffleId: string;
  title: string;
  status: RaffleStatus;
  seedHash: string;
  drawAt: string | null;
  algorithm: string;
  result: null | {
    seed: string;
    externalEntropy: string;
    soldCount: number;
    soldListHash: string;
    digest: string;
    winningNumber: number;
    winningLabel: string;
    performedAt: string;
  };
};
