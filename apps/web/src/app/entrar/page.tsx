'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthShell, Field, useRedirectIfLoggedIn, useReturnTo, useSearchSuffix, validEmail } from '@/components/site/forms';
import { Alert } from '@/components/site/ui';
import { useSession } from '@/components/providers';
import { api } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const { refresh } = useSession();
  const to = useReturnTo();
  const raw = useSearchSuffix();
  useRedirectIfLoggedIn(to);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!validEmail(email)) errs.email = 'Informe um e-mail válido.';
    if (!password) errs.password = 'Informe sua senha.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await api('/auth/login', { method: 'POST', body: { email: email.trim(), password } });
      await refresh();
      router.replace(to);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Entrar"
      subtitle="Acesse sua conta para comprar números e acompanhar seus pedidos."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link href={`/cadastro${raw}`} className="font-medium text-soft hover:underline">
            Cadastre-se
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="E-mail" id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <Field label="Senha" id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <div className="text-right">
          <Link href="/esqueci-senha" className="text-xs text-soft hover:underline">
            Esqueci minha senha
          </Link>
        </div>
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Entrar
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
