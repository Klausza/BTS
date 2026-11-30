'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AdminNav } from '@/components/admin/admin-nav';
import { Skeleton, ToastProvider } from '@/components/admin/ui';
import { useSession } from '@/components/providers';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { me, loading } = useSession();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!loading && !me) router.replace(`/entrar?voltar=${encodeURIComponent(path || '/admin')}`);
  }, [loading, me, router, path]);

  if (loading || !me) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-8" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (me.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Acesso restrito</h1>
        <p className="mt-2 text-sm text-ink/70">Esta área é exclusiva para administradores.</p>
      </div>
    );
  }

  return (
    <ToastProvider>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:flex lg:gap-8">
        <AdminNav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </ToastProvider>
  );
}
