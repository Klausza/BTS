import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';

try {
  process.loadEnvFile();
} catch {
  // sem .env
}

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@btsgalaxy.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error('Defina ADMIN_PASSWORD (8+ caracteres) no .env');

  await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN' },
    create: { name: 'Administração', email, passwordHash: await bcrypt.hash(password, 11), role: 'ADMIN', acceptedTermsAt: new Date() },
  });

  // Em produção SEED_DEMO=false: cria só o administrador, sem a rifa de exemplo.
  if (process.env.SEED_DEMO !== 'false' && (await prisma.raffle.count()) === 0) {
    const seed = randomBytes(32).toString('hex');
    await prisma.raffle.create({
      data: {
        slug: 'rifa-demonstracao',
        title: 'Rifa de demonstração',
        subtitle: 'Exemplo para testar o fluxo completo',
        description: 'Campanha criada pelo seed para testar a compra, o PIX simulado e o sorteio. Edite ou cancele pelo painel.',
        prize: 'Prêmio de exemplo',
        images: [],
        totalNumbers: 1000,
        priceCents: 500,
        discountTiers: [
          { minQty: 10, percentOff: 5 },
          { minQty: 50, percentOff: 10 },
          { minQty: 100, percentOff: 15 },
        ],
        legalAuthorization: 'DEMO - substitua pelo certificado de autorização',
        status: 'ACTIVE',
        featured: true,
        drawSeed: seed,
        drawSeedHash: createHash('sha256').update(seed, 'utf8').digest('hex'),
      },
    });
  }
  console.log(`Seed ok. Admin: ${email}`);
}

main().finally(() => prisma.$disconnect());
