// Teste de concorrência contra o banco real: 30 pedidos simultâneos disputando os mesmos números.
// Uso: npm run test:concurrency (com o Postgres rodando e as migrações aplicadas).
import { PrismaClient } from '@prisma/client';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { claimNumbers } from '../src/orders/tickets';

try {
  process.loadEnvFile();
} catch {
  // sem .env
}

const prisma = new PrismaClient();
const tag = randomBytes(4).toString('hex');

async function main() {
  const raffle = await prisma.raffle.create({
    data: { slug: `conc-${tag}`, title: 'conc', description: 'teste de concorrência', prize: 'x', totalNumbers: 100, priceCents: 100, drawSeed: 's', drawSeedHash: 'h', status: 'ACTIVE' },
  });
  const users = await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      prisma.user.create({ data: { name: `u${i}`, email: `conc-${tag}-${i}@t.local`, passwordHash: 'x', acceptedTermsAt: new Date() } }),
    ),
  );
  const wanted = [1, 2, 3, 4, 5];
  const expiresAt = new Date(Date.now() + 600_000);

  const results = await Promise.allSettled(
    users.map((u) =>
      prisma.$transaction(async (tx) => {
        const o = await tx.order.create({
          data: { code: `${tag}${u.id.slice(-6)}`, userId: u.id, raffleId: raffle.id, quantity: 5, unitPriceCents: 100, discountCents: 0, totalCents: 500, expiresAt, provider: 'test' },
        });
        const got = await claimNumbers(tx, { raffleId: raffle.id, orderId: o.id, userId: u.id, numbers: wanted, sold: false, reservedUntil: expiresAt });
        if (got.length < wanted.length) throw new Error('conflito');
        return o.id;
      }),
    ),
  );

  const winners = results.filter((r) => r.status === 'fulfilled');
  const owners = await prisma.ticket.groupBy({ by: ['orderId'], where: { raffleId: raffle.id } });
  assert.equal(winners.length, 1, `esperado 1 pedido vencedor, veio ${winners.length}`);
  assert.equal(owners.length, 1, 'números divididos entre pedidos diferentes');
  assert.equal(await prisma.ticket.count({ where: { raffleId: raffle.id } }), 5);

  // Reserva vencida pode ser tomada por outro pedido.
  await prisma.ticket.updateMany({ where: { raffleId: raffle.id }, data: { reservedUntil: new Date(Date.now() - 1000) } });
  const late = await prisma.order.create({
    data: { code: `${tag}LATE`, userId: users[0].id, raffleId: raffle.id, quantity: 5, unitPriceCents: 100, discountCents: 0, totalCents: 500, expiresAt, provider: 'test' },
  });
  const stolen = await prisma.$transaction((tx) =>
    claimNumbers(tx, { raffleId: raffle.id, orderId: late.id, userId: users[0].id, numbers: wanted, sold: false, reservedUntil: expiresAt }),
  );
  assert.equal(stolen.length, 5, 'reserva vencida deveria ser liberada');

  console.log(`OK: 30 pedidos simultâneos, 1 vencedor, nenhum número duplicado; reserva vencida reaproveitada.`);

  await prisma.ticket.deleteMany({ where: { raffleId: raffle.id } });
  await prisma.order.deleteMany({ where: { raffleId: raffle.id } });
  await prisma.raffle.delete({ where: { id: raffle.id } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `conc-${tag}` } } });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
