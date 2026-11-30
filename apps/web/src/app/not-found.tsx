import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-display text-7xl font-bold text-gradient">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold">Perdido no espaço</h1>
      <p className="mt-2 text-ink/65">Não encontramos a página que você procura. Ela pode ter sido movida ou nunca existiu.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">
          Voltar ao início
        </Link>
        <Link href="/rifas" className="btn-ghost">
          Ver rifas
        </Link>
      </div>
    </div>
  );
}
