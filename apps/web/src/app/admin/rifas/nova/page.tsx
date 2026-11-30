'use client';

import { RaffleForm } from '@/components/admin/raffle-form';
import { PageHeader } from '@/components/admin/ui';

export default function NewRafflePage() {
  return (
    <div>
      <PageHeader title="Nova rifa" subtitle="A rifa é criada como rascunho. Abra as vendas depois de conferir tudo." />
      <RaffleForm />
    </div>
  );
}
