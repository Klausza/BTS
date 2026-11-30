import { z } from 'zod';

try {
  process.loadEnvFile();
} catch {
  // sem .env: usa só as variáveis do ambiente
}

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
    PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
    PAYMENT_PROVIDER: z.enum(['mock', 'mercadopago', 'manual']).default('mock'),
    MP_ACCESS_TOKEN: z.string().optional(),
    MP_WEBHOOK_SECRET: z.string().optional(),
    SMTP_URL: z.string().optional(),
    /** E-mail enviado ao Mercado Pago no PIX de quem comprou sem cadastro (o campo é obrigatório lá). */
    PIX_PAYER_EMAIL: z.string().email().optional(),
    MAIL_FROM: z.string().default('BTS GALAXY <nao-responda@btsgalaxy.local>'),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    S3_BUCKET: z.string().optional(),
    S3_REGION: z.string().default('auto'),
    S3_ENDPOINT: z.string().optional(),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
    S3_PUBLIC_URL: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.PAYMENT_PROVIDER === 'mercadopago' && (!v.MP_ACCESS_TOKEN || !v.MP_WEBHOOK_SECRET)) {
      ctx.addIssue({ code: 'custom', message: 'PAYMENT_PROVIDER=mercadopago exige MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET' });
    }
    if (v.NODE_ENV === 'production' && v.PAYMENT_PROVIDER === 'mock') {
      ctx.addIssue({ code: 'custom', message: 'PIX simulado (mock) não pode rodar em produção' });
    }
    if (v.STORAGE_DRIVER === 's3' && (!v.S3_BUCKET || !v.S3_ACCESS_KEY || !v.S3_SECRET_KEY || !v.S3_PUBLIC_URL)) {
      ctx.addIssue({ code: 'custom', message: 'STORAGE_DRIVER=s3 exige S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY e S3_PUBLIC_URL' });
    }
  });

export const env = schema.parse(process.env);
export const isProd = env.NODE_ENV === 'production';
