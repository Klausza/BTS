import { getSite } from '@/lib/server';
import { PageTitle } from './ui';

export async function LegalPage({ title, kind }: { title: string; kind: 'termsText' | 'privacyText' }) {
  const site = await getSite();
  const { legal } = site;
  const paragraphs = legal[kind].split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const company = [legal.companyName, legal.cnpj && `CNPJ ${legal.cnpj}`, legal.address].filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageTitle title={title} />
      <article className="card space-y-4 p-6 leading-relaxed text-ink/80 sm:p-8">
        {paragraphs.length ? (
          paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))
        ) : (
          <p className="text-ink/60">Este documento ainda não foi publicado.</p>
        )}
      </article>
      {company.length > 0 && (
        <p className="mt-6 text-sm text-ink/55">
          {company.join(' · ')}
        </p>
      )}
    </div>
  );
}
