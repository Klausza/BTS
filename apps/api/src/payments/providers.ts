import type { SettingsService } from '../settings/settings.service';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config';

export type PixCharge = { paymentId: string; pixCode: string };
export type PaymentState = {
  status: 'approved' | 'pending' | 'rejected' | 'cancelled' | 'refunded' | 'unknown';
  amountCents: number;
  externalReference: string | null;
};

export interface PaymentProvider {
  readonly name: string;
  createPix(p: {
    orderId: string;
    amountCents: number;
    description: string;
    expiresAt: Date;
    payer: { email: string; name: string; cpf: string | null };
  }): Promise<PixCharge>;
  getPayment(paymentId: string): Promise<PaymentState>;
}

/** Formato exigido pelo Mercado Pago em date_of_expiration: yyyy-MM-ddTHH:mm:ss.SSS-03:00 */
export function mpDate(d: Date) {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().replace('Z', '-03:00');
}

export class MercadoPagoProvider implements PaymentProvider {
  readonly name = 'mercadopago';
  private readonly base = 'https://api.mercadopago.com';

  async createPix(p: Parameters<PaymentProvider['createPix']>[0]): Promise<PixCharge> {
    const [firstName, ...rest] = p.payer.name.trim().split(/\s+/);
    const res = await fetch(`${this.base}/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': p.orderId,
      },
      body: JSON.stringify({
        transaction_amount: p.amountCents / 100,
        description: p.description.slice(0, 250),
        payment_method_id: 'pix',
        external_reference: p.orderId,
        notification_url: `${env.PUBLIC_API_URL}/api/payments/webhook/mercadopago`,
        date_of_expiration: mpDate(p.expiresAt),
        payer: {
          email: p.payer.email,
          first_name: firstName,
          last_name: rest.join(' ') || undefined,
          identification: p.payer.cpf ? { type: 'CPF', number: p.payer.cpf } : undefined,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) throw new Error(`Mercado Pago recusou a cobrança (${res.status}): ${body?.message ?? 'sem detalhe'}`);
    const pixCode = body?.point_of_interaction?.transaction_data?.qr_code;
    if (!body?.id || !pixCode) throw new Error('Mercado Pago não devolveu o código PIX');
    return { paymentId: String(body.id), pixCode };
  }

  async getPayment(paymentId: string): Promise<PaymentState> {
    const res = await fetch(`${this.base}/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Mercado Pago: consulta do pagamento falhou (${res.status})`);
    const b = (await res.json()) as any;
    const map: Record<string, PaymentState['status']> = {
      approved: 'approved',
      pending: 'pending',
      in_process: 'pending',
      authorized: 'pending',
      rejected: 'rejected',
      cancelled: 'cancelled',
      refunded: 'refunded',
      charged_back: 'refunded',
    };
    return {
      status: map[b.status] ?? 'unknown',
      amountCents: Math.round(Number(b.transaction_amount) * 100),
      externalReference: b.external_reference ?? null,
    };
  }
}

/**
 * Assinatura do webhook do Mercado Pago: header x-signature "ts=...,v1=..." e o template
 * "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" assinado com HMAC-SHA256 pela chave secreta.
 */
export function verifyMercadoPagoSignature(p: {
  secret: string;
  signatureHeader: string | undefined;
  requestId: string | undefined;
  dataId: string | undefined;
  maxAgeMs?: number;
}): boolean {
  if (!p.signatureHeader || !p.dataId) return false;
  const parts = Object.fromEntries(
    p.signatureHeader.split(',').map((kv) => {
      const [k, ...v] = kv.trim().split('=');
      return [k, v.join('=')];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  if (p.maxAgeMs) {
    const tsMs = ts.length > 10 ? Number(ts) : Number(ts) * 1000;
    if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > p.maxAgeMs) return false;
  }
  const id = /^[a-z0-9]+$/i.test(p.dataId) ? p.dataId.toLowerCase() : p.dataId;
  let manifest = `id:${id};`;
  if (p.requestId) manifest += `request-id:${p.requestId};`;
  manifest += `ts:${ts};`;
  const expected = createHmac('sha256', p.secret).update(manifest).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(v1, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** PIX simulado para desenvolvimento: aprovação manual por /payments/mock/:orderId/approve. */
export class MockProvider implements PaymentProvider {
  readonly name = 'mock';
  private readonly charges = new Map<string, { orderId: string; amountCents: number; approved: boolean }>();

  async createPix(p: Parameters<PaymentProvider['createPix']>[0]): Promise<PixCharge> {
    const paymentId = 'mock_' + randomBytes(8).toString('hex');
    this.charges.set(paymentId, { orderId: p.orderId, amountCents: p.amountCents, approved: false });
    const pixCode = `00020126580014BR.GOV.BCB.PIX0136${paymentId}5204000053039865406${(p.amountCents / 100).toFixed(2)}5802BR5911BTS GALAXY6009SAO PAULO62070503***6304TEST`;
    return { paymentId, pixCode };
  }

  approve(paymentId: string) {
    const c = this.charges.get(paymentId);
    if (c) c.approved = true;
  }

  async getPayment(paymentId: string): Promise<PaymentState> {
    const c = this.charges.get(paymentId);
    if (!c) return { status: 'unknown', amountCents: 0, externalReference: null };
    return { status: c.approved ? 'approved' : 'pending', amountCents: c.amountCents, externalReference: c.orderId };
  }
}

/**
 * PIX manual: o comprador paga no PIX do dono (código e QR das configurações) e o administrador confirma
 * o pedido no painel. Não há consulta automática, então o pagamento fica "pendente" até a confirmação.
 */
export class ManualPixProvider implements PaymentProvider {
  readonly name = 'manual';

  constructor(private readonly settings: SettingsService) {}

  async createPix(p: Parameters<PaymentProvider['createPix']>[0]): Promise<PixCharge> {
    const { pix } = await this.settings.site();
    if (!pix.copyPaste && !pix.qrImageUrl) throw new Error('PIX manual sem código nem QR Code nas configurações');
    return { paymentId: `manual_${p.orderId}`, pixCode: pix.copyPaste ?? '' };
  }

  async getPayment(): Promise<PaymentState> {
    return { status: 'pending', amountCents: 0, externalReference: null };
  }
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export function createProvider(settings: SettingsService): PaymentProvider {
  if (env.PAYMENT_PROVIDER === 'mercadopago') return new MercadoPagoProvider();
  if (env.PAYMENT_PROVIDER === 'manual') return new ManualPixProvider(settings);
  return new MockProvider();
}
