import { createHash, createHmac, randomBytes } from 'node:crypto';

export const DRAW_ALGORITHM = 'HMAC-SHA256(seed, raffleId|soldListHash|externalEntropy) mod soldCount -> índice na lista ordenada de números vendidos';

export function newSeed() {
  const seed = randomBytes(32).toString('hex');
  return { seed, seedHash: sha256(seed) };
}

export function sha256(s: string) {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

/**
 * Sorteio por compromisso e revelação: o hash da semente é público desde a criação da rifa, e a entropia
 * externa (ex.: resultado da Loteria Federal) só é conhecida no dia, então ninguém controla o resultado.
 * Qualquer pessoa refaz a conta com a semente revelada, a lista de vendidos e a entropia.
 */
export function computeDraw(input: { seed: string; raffleId: string; soldNumbers: number[]; externalEntropy: string }) {
  const sorted = [...input.soldNumbers].sort((a, b) => a - b);
  if (sorted.length === 0) throw new Error('Nenhum número vendido');
  const soldListHash = sha256(sorted.join(','));
  const message = `${input.raffleId}|${soldListHash}|${input.externalEntropy}`;
  const digest = createHmac('sha256', Buffer.from(input.seed, 'utf8')).update(message, 'utf8').digest('hex');
  const index = Number(BigInt('0x' + digest) % BigInt(sorted.length));
  return { winningNumber: sorted[index], index, soldListHash, digest, soldCount: sorted.length };
}
