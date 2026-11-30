import { CreditCard, ListChecks, ShieldCheck, UserPlus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageTitle } from '@/components/site/ui';

export const metadata: Metadata = { title: 'Como funciona' };

const STEPS = [
  { Icon: UserPlus, title: 'Crie sua conta', text: 'Cadastro rápido com nome, e-mail e telefone. É necessário ter 18 anos ou mais.' },
  { Icon: ListChecks, title: 'Escolha seus números', text: 'Compre uma quantidade e receba números aleatórios, ou escolha manualmente cada um.' },
  { Icon: CreditCard, title: 'Pague com PIX', text: 'Gere o QR Code, pague no app do seu banco e a confirmação é automática.' },
  { Icon: ShieldCheck, title: 'Acompanhe o sorteio', text: 'O sorteio é auditável e você pode conferir o resultado no seu navegador.' },
];

const FAQ = [
  { q: 'Como pago?', a: 'O pagamento é feito exclusivamente por PIX. Após criar o pedido, você recebe um QR Code e o código copia e cola. Assim que o banco confirma, seus números são garantidos.' },
  { q: 'Por quanto tempo meus números ficam reservados?', a: 'Ao criar o pedido, os números ficam reservados por um tempo limitado, informado na página da rifa (em geral alguns minutos). Passado esse prazo sem pagamento, o pedido expira e os números voltam a ficar disponíveis.' },
  { q: 'Como funcionam os descontos progressivos?', a: 'Quanto mais números você compra no mesmo pedido, maior o desconto sobre o total. A tabela de faixas aparece na página de cada rifa e o valor final é calculado antes de você pagar.' },
  { q: 'O que é sorteio auditável?', a: 'Antes das vendas, publicamos o hash de uma semente secreta. No sorteio, a semente é combinada com a lista de números vendidos e com um valor externo imprevisível. Depois, a semente é revelada e qualquer pessoa pode refazer o cálculo na página do sorteio.' },
  { q: 'Quem pode participar?', a: 'Apenas pessoas maiores de 18 anos. O CPF é opcional no cadastro.' },
  { q: 'Paguei e meu pedido expirou. E agora?', a: 'Se o pagamento for identificado após a expiração e os números não puderem ser confirmados, o pedido fica marcado para reembolso e nossa equipe devolve o valor.' },
  { q: 'Como saberei se ganhei?', a: 'Você recebe uma notificação na sua conta e o ganhador aparece na página de ganhadores. Nossa equipe também entra em contato pelos dados do seu cadastro.' },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <PageTitle title="Como funciona" subtitle="Participar é simples, rápido e transparente." />
      <ol className="grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ Icon, title, text }, i) => (
          <li key={title} className="card flex gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent">
              <Icon className="h-5 w-5 text-white" />
            </span>
            <div>
              <h2 className="font-semibold">
                {i + 1}. {title}
              </h2>
              <p className="mt-1 text-sm text-ink/65">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mb-4 mt-14 font-display text-2xl font-bold">Perguntas frequentes</h2>
      <div className="space-y-3">
        {FAQ.map((f) => (
          <details key={f.q} className="card group p-4 open:ring-accent/40">
            <summary className="cursor-pointer list-none font-medium marker:hidden focus-visible:outline-none focus-visible:text-soft [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between gap-3">
                {f.q}
                <span className="text-accent transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">{f.a}</p>
          </details>
        ))}
      </div>

      <div className="mt-12 text-center">
        <Link href="/rifas" className="btn-primary px-8 py-3">
          Ver rifas disponíveis
        </Link>
      </div>
    </div>
  );
}
