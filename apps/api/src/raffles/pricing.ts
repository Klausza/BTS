import { z } from 'zod';

export const discountTiersSchema = z
  .array(z.object({ minQty: z.number().int().min(2), percentOff: z.number().min(0.5).max(90) }))
  .max(10)
  .refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, 'Faixas de desconto com quantidade repetida');

export type DiscountTier = z.infer<typeof discountTiersSchema>[number];

export function priceOrder(unitCents: number, qty: number, tiers: DiscountTier[]) {
  const tier = tiers.filter((t) => qty >= t.minQty).sort((a, b) => b.minQty - a.minQty)[0];
  const grossCents = unitCents * qty;
  const discountCents = tier ? Math.floor((grossCents * tier.percentOff) / 100) : 0;
  return { grossCents, discountCents, totalCents: grossCents - discountCents, percentOff: tier?.percentOff ?? 0 };
}

export function readTiers(raw: unknown): DiscountTier[] {
  const r = discountTiersSchema.safeParse(raw);
  return r.success ? r.data : [];
}
