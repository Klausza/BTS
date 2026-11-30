'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AuthShell, Field, validEmail } from '@/components/site/forms';
import { Alert } from '@/components/site/ui';
import { api } from '@/lib/api';

export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validEmail(email)) return setErr('Informe um e-mail válido.');
    setErr('');
    setBusy(true);
    setError('');
    try {
      await api('/auth/forgot', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : 'Não foi possível enviar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Esqueci minha senha"
      subtitle="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha."
      footer={
        <Link href="/entrar" className="font-medium text-soft hover:underline">
          Voltar para o login
        </Link>
      }
    >
      {sent ? (
        <Alert tone="success">Se existir uma conta com esse e-mail, você receberá as instruções em alguns minutos. Confira também a caixa de spam.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="E-mail" id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err} />
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Enviar link
          </button>
        </form>
      )}
    </AuthShell>
  );
}
