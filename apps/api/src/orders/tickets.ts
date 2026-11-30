import { Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';

type Tx = Prisma.TransactionClient;

// O Prisma grava DateTime como timestamp sem fuso em UTC; comparar com now() puro dependeria do fuso da sessão.
const NOW_UTC = Prisma.sql`(now() AT TIME ZONE 'UTC')`;

/**
 * Grava os números para o pedido de forma atômica. Um número só é tomado se estiver livre ou com reserva vencida;
 * a chave primária (raffleId, number) garante que dois pedidos concorrentes nunca levam o mesmo número.
 */
export async function claimNumbers(
  tx: Tx,
  p: { raffleId: string; orderId: string; userId: string; numbers: number[]; sold: boolean; reservedUntil: Date | null },
): Promise<number[]> {
  if (p.numbers.length === 0) return [];
  if (new Set(p.numbers).size !== p.numbers.length) throw new Error('claimNumbers: números repetidos');
  const status = p.sold ? 'SOLD' : 'RESERVED';
  const until = p.reservedUntil?.toISOString() ?? null;
  const rows = await tx.$queryRaw<{ number: number }[]>`
    INSERT INTO "Ticket" ("raffleId", "number", "orderId", "userId", "status", "reservedUntil", "createdAt")
    SELECT ${p.raffleId}, n, ${p.orderId}, ${p.userId}, ${status}::"TicketStatus", ${until}::timestamp(3), ${NOW_UTC}
    FROM unnest(${p.numbers}::int[]) AS n
    ON CONFLICT ("raffleId", "number") DO UPDATE
      SET "orderId" = EXCLUDED."orderId",
          "userId" = EXCLUDED."userId",
          "status" = EXCLUDED."status",
          "reservedUntil" = EXCLUDED."reservedUntil",
          "createdAt" = ${NOW_UTC}
      WHERE ("Ticket"."status" = 'RESERVED' AND "Ticket"."reservedUntil" < ${NOW_UTC})
         OR ("Ticket"."orderId" = ${p.orderId} AND "Ticket"."status" = 'RESERVED')
    RETURNING "number"`;
  return rows.map((r) => r.number);
}

export async function takenNumbers(tx: Tx, raffleId: string): Promise<Set<number>> {
  const rows = await tx.$queryRaw<{ number: number }[]>`
    SELECT "number" FROM "Ticket"
    WHERE "raffleId" = ${raffleId} AND ("status" = 'SOLD' OR "reservedUntil" >= ${NOW_UTC})`;
  return new Set(rows.map((r) => r.number));
}

/** Sorteia `count` números livres em [0, total) com gerador criptográfico. */
export function pickRandom(total: number, taken: Set<number>, count: number): number[] {
  const free = total - taken.size;
  if (free < count) return [];
  const chosen = new Set<number>();
  if (free >= count * 3) {
    while (chosen.size < count) {
      const n = randomInt(0, total);
      if (!taken.has(n)) chosen.add(n);
    }
    return [...chosen];
  }
  const pool: number[] = [];
  for (let n = 0; n < total; n++) if (!taken.has(n)) pool.push(n);
  for (let i = 0; i < count; i++) {
    const j = i + randomInt(0, pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
