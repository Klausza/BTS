'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthShell, Field } from '@/components/site/forms';
import { Alert } from '@/components/site/ui';
import { api } from '@/lib/api';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (password.length < 8) errs.password = 'A senha deve ter pelo menos 8 caracteres.';
    if (confirm !== password) errs.confirm = 'As senhas não conferem.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await api('/auth/reset', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Link inválido ou expirado.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Nova senha" subtitle="Crie uma nova senha para acessar sua conta.">
      {!token ? (
        <div className="space-y-4">
          <Alert>Link inválido. Solicite um novo e-mail de recuperação.</Alert>
          <Link href="/esqueci-senha" className="btn-ghost w-full">
            Solicitar novo link
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <Alert tone="success">Senha alterada com sucesso!</Alert>
          <Link href="/entrar" className="btn-primary w-full">
            Entrar
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nova senha" id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint="Mínimo de 8 caracteres." />
          <Field label="Confirmar senha" id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Redefinir senha
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
