'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RaffleForm } from '@/components/admin/raffle-form';
import { RaffleDrawPanel, RaffleStatusPanel, type AdminRaffle } from '@/components/admin/raffle-status-panel';
import { ErrorBox, PageHeader, Skeleton } from '@/components/admin/ui';
import { useApi } from '@/components/admin/use-api';

export default function EditRafflePage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<AdminRaffle>(`/admin/raffles/${id}`);

  return (
    <div>
      <Link href="/admin/rifas" className="mb-3 inline-flex items-center gap-1 text-sm text-ink/60 hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Rifas
      </Link>
      {error && !data ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data ? (
        <div aria-busy="true" className="space-y-4">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-40" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <>
          <PageHeader title={data.title} subtitle={`/rifas/${data.slug}`} />
          <div className="space-y-6">
            <RaffleStatusPanel raffle={data} onChanged={reload} />
            <RaffleDrawPanel raffle={data} onChanged={reload} />
            <RaffleForm key={`${data.id}-${data.status}`} raffle={data} onSaved={reload} />
          </div>
        </>
      )}
    </div>
  );
}
