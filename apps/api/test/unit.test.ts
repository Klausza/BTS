import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';

import { isValidCpf } from '../src/common/validation';
import { computeDraw, sha256 } from '../src/draws/draw-algorithm';
import { pickRandom } from '../src/orders/tickets';
import { mpDate, verifyMercadoPagoSignature } from '../src/payments/providers';
import { priceOrder } from '../src/raffles/pricing';

test('desconto progressivo usa a maior faixa atingida', () => {
  const tiers = [
    { minQty: 10, percentOff: 5 },
    { minQty: 50, percentOff: 10 },
  ];
  assert.deepEqual(priceOrder(500, 9, tiers), { grossCents: 4500, discountCents: 0, totalCents: 4500, percentOff: 0 });
  assert.equal(priceOrder(500, 10, tiers).totalCents, 4750);
  assert.equal(priceOrder(500, 60, tiers).totalCents, 27000);
});

test('sorteio é determinístico, verificável e independe da ordem da lista', () => {
  const input = { seed: 'abc', raffleId: 'r1', soldNumbers: [7, 3, 99, 42], externalEntropy: '12345' };
  const a = computeDraw(input);
  const b = computeDraw({ ...input, soldNumbers: [42, 99, 3, 7] });
  assert.deepEqual(a, b);
  assert.equal(a.soldListHash, sha256('3,7,42,99'));
  const digest = createHmac('sha256', 'abc').update(`r1|${a.soldListHash}|12345`).digest('hex');
  assert.equal(a.digest, digest);
  assert.equal(a.winningNumber, [3, 7, 42, 99][Number(BigInt('0x' + digest) % 4n)]);
  assert.notEqual(computeDraw({ ...input, externalEntropy: '12346' }).digest, a.digest);
});

test('CPF valida dígitos verificadores', () => {
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(isValidCpf('529.982.247-24'), false);
  assert.equal(isValidCpf('111.111.111-11'), false);
});

test('assinatura do webhook do Mercado Pago', () => {
  const secret = 'segredo';
  const ts = String(Math.floor(Date.now() / 1000));
  const v1 = createHmac('sha256', secret).update(`id:123456;request-id:req-1;ts:${ts};`).digest('hex');
  const ok = { secret, signatureHeader: `ts=${ts},v1=${v1}`, requestId: 'req-1', dataId: '123456', maxAgeMs: 60_000 };
  assert.equal(verifyMercadoPagoSignature(ok), true);
  assert.equal(verifyMercadoPagoSignature({ ...ok, dataId: '123457' }), false);
  assert.equal(verifyMercadoPagoSignature({ ...ok, secret: 'outro' }), false);
  assert.equal(verifyMercadoPagoSignature({ ...ok, signatureHeader: undefined }), false);
});

test('data de expiração no formato do Mercado Pago', () => {
  assert.equal(mpDate(new Date('2026-01-01T15:00:00.000Z')), '2026-01-01T12:00:00.000-03:00');
});

test('escolha aleatória nunca repete nem pega número ocupado', () => {
  const taken = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
  const dense = pickRandom(10, taken, 2).sort();
  assert.deepEqual(dense, [8, 9]);
  const sparse = pickRandom(100_000, taken, 500);
  assert.equal(new Set(sparse).size, 500);
  assert.ok(sparse.every((n) => !taken.has(n) && n >= 0 && n < 100_000));
  assert.deepEqual(pickRandom(10, taken, 3), []);
});
