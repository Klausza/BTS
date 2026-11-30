'use client';

import { CheckCircle2, Loader2, PlayCircle, ShieldCheck, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DrawRoulette } from '@/components/site/draw-roulette';
import { Alert, Skeleton } from '@/components/site/ui';
import { api } from '@/lib/api';
import { dateTime, padNumber } from '@/lib/format';
import type { DrawInfo } from '@/lib/types';

type Check = { label: string; ok: boolean };

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

async function verify(info: DrawInfo): Promise<Check[]> {
  const r = info.result!;
  const res = await fetch(`/api/raffles/${info.raffleId}/draw/sold.txt`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Não foi possível baixar a lista de números vendidos.');
  const sold = (await res.text())
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  const soldListHash = await sha256(sold.join(','));
  const digest = await hmac(r.seed, `${info.raffleId}|${soldListHash}|${r.externalEntropy}`);
  const winner = sold.length ? sold[Number(BigInt(`0x${digest}`) % BigInt(sold.length))] : -1;
  return [
    { label: 'SHA-256 da semente confere com o hash publicado antes das vendas', ok: (await sha256(r.seed)) === info.seedHash },
    { label: `Lista de números vendidos íntegra (${sold.length} números)`, ok: sold.length === r.soldCount && soldListHash === r.soldListHash },
    { label: 'Digest HMAC-SHA256 recalculado', ok: digest === r.digest },
    { label: 'Número vencedor recalculado', ok: winner === r.winningNumber },
  ];
}

export default function DrawPage() {
  const { id } = useParams<{ id: string }>();
  const [info, setInfo] = useState<DrawInfo | null>(null);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [replay, setReplay] = useState<number[] | null>(null);

  useEffect(() => {
    api<DrawInfo>(`/raffles/${id}/draw`)
      .then(setInfo)
      .catch((e) => setError(e.message));
  }, [id]);

  async function run() {
    if (!info) return;
    setVerifying(true);
    setVerifyError('');
    setChecks(null);
    try {
      if (!globalThis.crypto?.subtle) throw new Error('Seu navegador não oferece WebCrypto neste endereço (é necessário HTTPS).');
      setChecks(await verify(info));
    } catch (e) {
      setVerifyError(e instanceof Error ? e.message : 'Falha na verificação.');
    } finally {
      setVerifying(false);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Alert>{error}</Alert>
      </div>
    );
  }
  if (!info) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const r = info.result;
  const total = r ? Math.max(r.winningNumber + 1, 1) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <header>
        <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-soft/70">
          <ShieldCheck className="h-4 w-4" /> Auditoria do sorteio
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">{info.title}</h1>
        <p className="mt-1 text-sm text-ink/60">Algoritmo: {info.algorithm}</p>
      </header>

      {r ? (
        <div className="card p-6 text-center ring-accent/40">
          <p className="text-xs uppercase tracking-wider text-soft/80">Número sorteado</p>
          <p className="font-display text-6xl font-bold text-gradient">{r.winningLabel ?? padNumber(r.winningNumber, total)}</p>
          <p className="mt-1 text-xs text-ink/50">Sorteio realizado em {dateTime(r.performedAt)}</p>
          <button
            type="button"
            className="btn-ghost mt-4 inline-flex"
            onClick={async () => {
              const res = await fetch(`/api/raffles/${info.raffleId}/draw/sold.txt`, { cache: 'no-store' });
              setReplay(res.ok ? (await res.text()).split(',').filter(Boolean).map(Number) : []);
            }}
          >
            <PlayCircle className="h-4 w-4" aria-hidden /> Assistir ao sorteio
          </button>
          {replay && <DrawRoulette numbers={replay} winningNumber={r.winningNumber} total={10 ** (r.winningLabel.length - 1)} onClose={() => setReplay(null)} />}
        </div>
      ) : (
        <Alert tone="info">
          O sorteio ainda não foi realizado{info.drawAt ? `; previsto para ${dateTime(info.drawAt)}` : ''}. Quando acontecer, a semente será revelada aqui e você poderá conferir tudo no seu navegador.
        </Alert>
      )}

      <section className="card space-y-3 p-6">
        <h2 className="font-display text-lg font-semibold">Como garantimos a lisura</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink/75">
          <li>Antes das vendas, geramos uma semente secreta e publicamos apenas o seu hash (compromisso).</li>
          <li>Com as vendas encerradas, a lista final de números vendidos é fixada e recebe um hash.</li>
          <li>Um valor externo e imprevisível (ex.: resultado da Loteria Federal) é combinado com a semente.</li>
          <li>O vencedor é calculado por HMAC-SHA256 e depois a semente é revelada. Qualquer pessoa refaz a conta.</li>
          <li>Na lista técnica de vendidos os números começam em 0: o número exibido no site é o valor da lista + 1.</li>
        </ol>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="font-display text-lg font-semibold">Dados publicados</h2>
        <Item label="Hash da semente (publicado antes das vendas)" value={info.seedHash} />
        {r && (
          <>
            <Item label="Semente revelada" value={r.seed} />
            <Item label="Entropia externa" value={r.externalEntropy} />
            <Item label="Números vendidos" value={String(r.soldCount)} />
            <Item label="Hash da lista de vendidos" value={r.soldListHash} />
            <Item label="Digest (HMAC-SHA256)" value={r.digest} />
          </>
        )}
      </section>

      {r && (
        <section className="card space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold">Verificar no meu navegador</h2>
          <p className="text-sm text-ink/70">
            Baixamos a lista de vendidos e recalculamos tudo localmente com WebCrypto, sem confiar no servidor.
          </p>
          <button className="btn-primary" disabled={verifying} onClick={run}>
            {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Verificar no meu navegador
          </button>
          {verifyError && <Alert>{verifyError}</Alert>}
          {checks && (
            <>
              <ul className="space-y-2" aria-live="polite">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2.5 text-sm">
                    {c.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />}
                    <span className={c.ok ? 'text-ink/85' : 'text-rose-200'}>{c.label}</span>
                  </li>
                ))}
              </ul>
              {checks.every((c) => c.ok) ? (
                <Alert tone="success">Sorteio verificado: o resultado é legítimo e não foi alterado.</Alert>
              ) : (
                <Alert>Alguma verificação falhou. Guarde esta página e entre em contato com o suporte.</Alert>
              )}
            </>
          )}
        </section>
      )}

      <Link href="/ganhadores" className="btn-ghost">
        Ver ganhadores
      </Link>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <code className="block break-all rounded-lg bg-bg/70 p-3 text-xs text-soft">{value}</code>
    </div>
  );
}
