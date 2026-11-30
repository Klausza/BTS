import { BadRequestException } from '@nestjs/common';
import { z, ZodTypeAny } from 'zod';

export function parse<T extends ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const issues = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw new BadRequestException({ message: issues[0]?.message ?? 'Dados inválidos', issues });
  }
  return r.data;
}

export function isValidCpf(raw: string): boolean {
  const cpf = raw.replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export const cpfSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ''))
  .refine(isValidCpf, 'CPF inválido');

export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v.length === 10 || v.length === 11, 'Telefone inválido (DDD + número)');

export const emailSchema = z.string().trim().toLowerCase().email('E-mail inválido').max(160);

export const passwordSchema = z.string().min(8, 'A senha precisa de pelo menos 8 caracteres').max(128);

export function maskCpf(cpf: string | null | undefined): string | null {
  if (!cpf) return null;
  return `***.${cpf.slice(3, 6)}.***-**`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function pageParams(q: { page?: string; size?: string }, maxSize = 100) {
  const page = Math.max(1, Number(q.page) || 1);
  const size = Math.min(maxSize, Math.max(1, Number(q.size) || 20));
  return { skip: (page - 1) * size, take: size, page, size };
}

const ORDER_STATUSES = ['PENDING', 'PAID', 'EXPIRED', 'CANCELLED', 'REFUND_REQUIRED', 'REFUNDED'] as const;
export type OrderStatusName = (typeof ORDER_STATUSES)[number];

export function orderStatusFilter(v: string | undefined): { status?: OrderStatusName } {
  return v && (ORDER_STATUSES as readonly string[]).includes(v) ? { status: v as OrderStatusName } : {};
}
