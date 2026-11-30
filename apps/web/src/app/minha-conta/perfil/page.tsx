'use client';

import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Field, maskPhone } from '@/components/site/forms';
import { Alert } from '@/components/site/ui';
import { useSession } from '@/components/providers';
import { api } from '@/lib/api';
import { isGuest } from '@/lib/format';

const maskedCpf = (c: string | null) => {
  const d = (c ?? '').replace(/\D/g, '');
  return d.length === 11 ? `***.${d.slice(3, 6)}.***-${d.slice(9)}` : '—';
};

export default function ProfilePage() {
  const { me, refresh } = useSession();
  const [name, setName] = useState(me?.name ?? '');
  const [phone, setPhone] = useState(maskPhone(me?.phone ?? ''));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [pwMsg, setPwMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  if (!me) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setMsg({ tone: 'error', text: 'Informe seu nome.' });
    setSaving(true);
    setMsg(null);
    try {
      const digits = phone.replace(/\D/g, '');
      await api('/auth/me', { method: 'PATCH', body: { name: name.trim(), ...(digits ? { phone: digits } : {}) } });
      await refresh();
      setMsg({ tone: 'success', text: 'Perfil atualizado.' });
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Falha ao salvar.' });
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (!pw.current) return setPwErr('Informe a senha atual.');
    if (pw.next.length < 8) return setPwErr('A nova senha deve ter pelo menos 8 caracteres.');
    if (pw.next !== pw.confirm) return setPwErr('As senhas não conferem.');
    setPwErr('');
    setPwBusy(true);
    try {
      await api('/auth/password', { method: 'POST', body: { current: pw.current, next: pw.next } });
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ tone: 'success', text: 'Senha alterada com sucesso.' });
    } catch (err) {
      setPwMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Falha ao alterar a senha.' });
    } finally {
      setPwBusy(false);
    }
  }

  if (isGuest(me.email)) {
    return (
      <form onSubmit={save} className="card mx-auto max-w-xl space-y-4 p-6" noValidate>
        <div>
          <h2 className="font-display text-lg font-semibold">Seus dados</h2>
          <p className="mt-1 text-sm text-ink/60">É assim que você aparece no sorteio. O WhatsApp é usado só para avisar se você ganhar.</p>
        </div>
        <Field label="Seu nome" id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="WhatsApp (opcional)" id="phone" type="tel" inputMode="numeric" placeholder="(00) 00000-0000" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} />
        <p className="rounded-xl bg-bg/50 p-3 text-xs text-ink/60 ring-1 ring-white/10">
          Você comprou sem cadastro: seus pedidos ficam ligados a este navegador. Para acompanhar, volte ao site por este mesmo aparelho.
        </p>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
        </button>
      </form>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={save} className="card space-y-4 p-6" noValidate>
        <h2 className="font-display text-lg font-semibold">Dados pessoais</h2>
        <Field label="Nome completo" id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Telefone" id="phone" type="tel" inputMode="numeric" placeholder="(00) 00000-0000" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} />
        <Field label="E-mail" id="email" value={me.email} readOnly disabled hint="O e-mail não pode ser alterado." />
        <Field label="CPF" id="cpf" value={maskedCpf(me.cpf)} readOnly disabled />
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar alterações
        </button>
      </form>

      <form onSubmit={changePassword} className="card space-y-4 self-start p-6" noValidate>
        <h2 className="font-display text-lg font-semibold">Alterar senha</h2>
        <Field label="Senha atual" id="current" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <Field label="Nova senha" id="next" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="Mínimo de 8 caracteres." />
        <Field label="Confirmar nova senha" id="confirm" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} error={pwErr} />
        {pwMsg && <Alert tone={pwMsg.tone}>{pwMsg.text}</Alert>}
        <button className="btn-primary" disabled={pwBusy}>
          {pwBusy && <Loader2 className="h-4 w-4 animate-spin" />} Alterar senha
        </button>
      </form>
    </div>
  );
}
